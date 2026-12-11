import { useNavigate } from 'react-router-dom'
import { formatDate, initials, photoUrl, relativeDate } from '../api'
import StatusBadge from './StatusBadge'
import Icon from './Icon'

function Thumb({ lead, size = 'h-12 w-12' }) {
  return lead.photos?.[0] ? (
    <img src={photoUrl(lead.photos[0].url, 160)} alt="" loading="lazy" decoding="async"
      className={`${size} shrink-0 rounded-2xl object-cover ring-1 ring-line`} />
  ) : (
    <div className={`${size} flex shrink-0 items-center justify-center rounded-2xl bg-accent-soft font-[family-name:var(--font-display)] text-[0.9375rem] font-bold text-accent`}>
      {initials(lead.ownerName)}
    </div>
  )
}

// Leads as an iOS-style list on phones/tablets and as a table on desktops.
// showStaff: add who collected it (All Leads). onDelete: show a delete button (My Leads).
export default function LeadTable({ leads, showStaff = false, onDelete }) {
  const navigate = useNavigate()
  const open = (id) => navigate(`/leads/${id}`, { viewTransition: true })

  const DeleteBtn = ({ lead }) => (
    <button
      onClick={(e) => { e.stopPropagation(); onDelete(lead) }}
      className="icon-btn h-10 w-10 text-bad hover:bg-bad-soft"
      aria-label={`Delete lead ${lead.ownerName}`}
      title="Delete"
    >
      <Icon name="trash" className="h-[1.125rem] w-[1.125rem]" />
    </button>
  )

  return (
    <>
      {/* Phones & tablets */}
      <ul className="group-list xl:hidden">
        {leads.map((l) => (
          <li key={l._id}>
            <div
              role="link"
              tabIndex={0}
              onClick={() => open(l._id)}
              onKeyDown={(e) => e.key === 'Enter' && open(l._id)}
              className="flex cursor-pointer items-center gap-3.5 px-4 py-3 transition-colors active:bg-surface-2"
            >
              <Thumb lead={l} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate t-headline">{l.ownerName}</span>
                  <span className="shrink-0 t-caption text-faint">{relativeDate(l.createdAt)}</span>
                </div>
                <div className="truncate text-sm text-muted">
                  {l.area && <span className="font-semibold text-fg/80">{l.area} · </span>}{l.address}
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <StatusBadge status={l.status} />
                  {showStaff && <span className="truncate t-caption text-faint">by <span className="font-semibold text-muted">{l.createdBy?.name || 'Unknown'}</span></span>}
                </div>
              </div>
              {onDelete ? <DeleteBtn lead={l} /> : <Icon name="chevronRight" className="h-4 w-4 shrink-0 text-faint" strokeWidth={2.5} />}
            </div>
          </li>
        ))}
      </ul>

      {/* Laptops & desktops */}
      <div className="card hidden overflow-x-auto xl:block">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead>
            <tr className="t-overline text-faint">
              <th className="px-5 py-3.5 font-bold">Owner</th>
              <th className="hidden px-4 py-3.5 font-bold 2xl:table-cell">Phone</th>
              <th className="px-4 py-3.5 font-bold">Area</th>
              <th className="px-4 py-3.5 font-bold">Address</th>
              <th className="px-4 py-3.5 font-bold">Status</th>
              {showStaff && <th className="px-4 py-3.5 font-bold">Collected by</th>}
              <th className="px-4 py-3.5 font-bold">Date</th>
              {onDelete && <th className="w-12 px-2"><span className="sr-only">Delete</span></th>}
            </tr>
          </thead>
          <tbody>
            {leads.map((l) => (
              <tr key={l._id} onClick={() => open(l._id)} className="cursor-pointer border-t border-line transition-colors hover:bg-surface-2">
                <td className="px-5 py-3">
                  <div className="flex items-center gap-3">
                    <Thumb lead={l} size="h-10 w-10" />
                    <span className="max-w-[12rem] truncate font-semibold">{l.ownerName}</span>
                  </div>
                </td>
                <td className="hidden px-4 py-3 text-muted tabular-nums 2xl:table-cell">{l.phone}</td>
                <td className="max-w-[9rem] truncate px-3 py-3 font-semibold">{l.area || <span className="font-normal text-faint">—</span>}</td>
                <td className="max-w-[14rem] truncate px-3 py-3 text-muted">{l.address}</td>
                <td className="px-3 py-3"><StatusBadge status={l.status} /></td>
                {showStaff && <td className="px-4 py-3 font-semibold">{l.createdBy?.name || 'Unknown'}</td>}
                <td className="px-4 py-3 whitespace-nowrap text-muted">{formatDate(l.createdAt)}</td>
                {onDelete && <td className="px-2 py-3 text-right"><DeleteBtn lead={l} /></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
