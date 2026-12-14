'use client'
import { leadHref, useNavigate } from '@/lib/router'
import { formatDate, initials, photoUrl, relativeDate } from '@/lib/api'
import StatusBadge from './StatusBadge'
import Icon from './Icon'

function Thumb({ lead, size = 'h-12 w-12' }) {
  return lead.photos?.[0] ? (
    <img src={photoUrl(lead.photos[0].url, 160)} alt="" loading="lazy" decoding="async"
      className={`${size} shrink-0 rounded-full object-cover ring-1 ring-line`} />
  ) : (
    <div className={`${size} flex shrink-0 items-center justify-center rounded-full bg-navy font-[family-name:var(--font-display)] text-[0.9375rem] text-champagne ring-1 ring-[#c9a96c]/40`}>
      {initials(lead.ownerName)}
    </div>
  )
}

// Leads as an iOS-style list on phones/tablets and as a table on desktops.
// showStaff: add who collected it (All Leads). onDelete: show a delete button (My Leads).
// startAt: show serial numbers (My Leads, All Leads), starting from this one so they carry on across pages.
export default function LeadTable({ leads, showStaff = false, onDelete, startAt }) {
  const numbered = startAt != null
  const navigate = useNavigate()
  const open = (id) => navigate(leadHref(id))

  const DeleteBtn = ({ lead }) => (
    <button
      onClick={(e) => { e.stopPropagation(); onDelete(lead) }}
      className="icon-btn h-10 w-10 text-faint hover:text-bad"
      aria-label={`Delete lead ${lead.ownerName}`}
      title="Delete"
    >
      <Icon name="trash" className="h-5 w-5" />
    </button>
  )

  return (
    <>
      {/* Phones & tablets */}
      <ul className="group-list xl:hidden">
        {leads.map((l, i) => (
          <li key={l._id}>
            <div
              role="link"
              tabIndex={0}
              onClick={() => open(l._id)}
              onKeyDown={(e) => e.key === 'Enter' && open(l._id)}
              className="row-hover flex cursor-pointer items-center gap-3.5 px-4 py-3.5 transition-colors active:bg-surface-2 sm:px-5"
            >
              {numbered && (
                <span className="-mr-1 min-w-[2ch] shrink-0 text-right t-caption font-medium text-faint tabular-nums">
                  <span className="sr-only">Serial number </span>{startAt + i}
                </span>
              )}
              <Thumb lead={l} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate t-headline">{l.ownerName}</span>
                  <span className="shrink-0 t-caption text-faint">{relativeDate(l.createdAt)}</span>
                </div>
                <div className="truncate text-sm text-muted">
                  {l.area && <span className="font-medium text-fg/80">{l.area} · </span>}{l.address}
                </div>
                <div className="mt-1.5 flex items-center gap-3">
                  <StatusBadge status={l.status} />
                  {showStaff && <span className="truncate t-caption text-faint">by <span className="font-medium text-muted">{l.createdBy?.name || 'Unknown'}</span></span>}
                </div>
              </div>
              {onDelete ? <DeleteBtn lead={l} /> : <Icon name="chevronRight" className="h-4 w-4 shrink-0 text-faint" />}
            </div>
          </li>
        ))}
      </ul>

      {/* Laptops & desktops */}
      <div className="card hidden overflow-x-auto xl:block">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead>
            <tr className="t-overline text-muted">
              {numbered && <th className="w-px py-4 pr-2 pl-6 text-right font-medium">S.No.</th>}
              <th className={`${numbered ? 'px-4' : 'px-6'} py-4 font-medium`}>Owner</th>
              <th className="hidden px-4 py-4 font-medium 2xl:table-cell">Phone</th>
              <th className="px-4 py-4 font-medium">Area</th>
              <th className="px-4 py-4 font-medium">Address</th>
              <th className="px-4 py-4 font-medium">Status</th>
              {showStaff && <th className="px-4 py-4 font-medium">Collected by</th>}
              <th className="px-4 py-4 font-medium">Date</th>
              {onDelete && <th className="w-12 px-2"><span className="sr-only">Delete</span></th>}
            </tr>
          </thead>
          <tbody>
            {leads.map((l, i) => (
              <tr key={l._id} onClick={() => open(l._id)} className="row-hover cursor-pointer border-t border-line transition-colors">
                {numbered && <td className="py-3.5 pr-2 pl-6 text-right text-muted tabular-nums">{startAt + i}</td>}
                <td className={`${numbered ? 'px-4' : 'px-6'} py-3.5`}>
                  <div className="flex items-center gap-3">
                    <Thumb lead={l} size="h-10 w-10" />
                    <span className="max-w-[12rem] truncate font-medium">{l.ownerName}</span>
                  </div>
                </td>
                <td className="hidden px-4 py-3 text-muted tabular-nums 2xl:table-cell">{l.phone}</td>
                <td className="max-w-[9rem] truncate px-4 py-3">{l.area || <span className="text-faint">—</span>}</td>
                <td className="max-w-[14rem] truncate px-4 py-3 text-muted">{l.address}</td>
                <td className="px-4 py-3"><StatusBadge status={l.status} /></td>
                {showStaff && <td className="px-4 py-3">{l.createdBy?.name || 'Unknown'}</td>}
                <td className="px-4 py-3 whitespace-nowrap text-muted tabular-nums">{formatDate(l.createdAt)}</td>
                {onDelete && <td className="px-2 py-3 text-right"><DeleteBtn lead={l} /></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
