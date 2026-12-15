'use client'
import { STATUSES } from '@/lib/api'
import { isPicked } from '@/lib/statuses'
import { dateLabel } from '@/lib/dateRange'
import DateRangeBar from './DateRangeBar'
import FilterMenu, { FilterOptions } from './FilterMenu'

export const NO_AREA = '__none'
export const areaLabel = (a) => (a === NO_AREA || !a ? 'No area' : a)

// The filter buttons under the search box on My Leads and All Leads: Status, Date, Area, and (when a
// staff list is given) Collected by. Each opens its choices only when tapped. `update` changes the
// address (so Back keeps the filters); `onClear` clears everything.
export default function LeadFilters({ status, area, from, to, staff, areas = [], staffList, update, onClear }) {
  const staffName = staffList?.find((s) => s.id === staff)?.name
  const anyOn = Boolean(status || area || from || to || staff)
  const pick = (close, changes) => { update(changes); close() }

  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filters">
      <FilterMenu label="Status" value={status} title="Filter by status">
        {({ close }) => (
          <FilterOptions
            options={[{ value: '', label: 'All statuses' }, ...STATUSES.map((s) => ({ value: s, label: s }))]}
            selected={(o) => (o.value ? isPicked(status, o.value) : !status)}
            onPick={(value) => pick(close, { status: status === value ? '' : value })} />
        )}
      </FilterMenu>

      <FilterMenu label="Date" value={dateLabel(from, to)} title="Date added">
        {({ close }) => (
          <div className="space-y-3">
            <DateRangeBar from={from} to={to} onChange={update} onPick={close} scroll={false} showLabel={false} />
            <button type="button" className="btn-primary w-full" onClick={() => close()}>Done</button>
          </div>
        )}
      </FilterMenu>

      {(areas.length > 1 || area) && (
        <FilterMenu label="Area" value={area ? areaLabel(area) : ''} title="Filter by area">
          {({ close }) => (
            <FilterOptions find="Find an area"
              options={[{ value: '', label: 'All areas' }, ...areas.map((a) => ({ value: a.area || NO_AREA, label: areaLabel(a.area), count: a.count }))]}
              selected={(o) => (o.value ? area === o.value : !area)}
              onPick={(value) => pick(close, { area: area === value ? '' : value })} />
          )}
        </FilterMenu>
      )}

      {staffList && (
        <FilterMenu label="Collected by" value={staff ? staffName || 'Staff' : ''} title="Collected by">
          {({ close }) => (
            <FilterOptions find="Find a person"
              options={[{ value: '', label: 'Everyone' }, ...staffList.map((s) => ({ value: s.id, label: s.name }))]}
              selected={(o) => (o.value ? staff === o.value : !staff)}
              onPick={(value) => pick(close, { staff: staff === value ? '' : value })} />
          )}
        </FilterMenu>
      )}

      {anyOn && <button type="button" className="px-2 text-sm font-medium text-muted underline underline-offset-2" onClick={onClear}>Clear</button>}
    </div>
  )
}
