import { useNavigate } from 'react-router-dom'
import { formatDate, photoUrl } from '../api'
import StatusBadge from './StatusBadge'
import Icon from './Icon'

// Leads as a table on larger screens and as tappable cards on phones.
// showStaff: add a "Staff" column (All Leads). onDelete: show a delete button per row (admin's My Leads).
export default function LeadTable({ leads, showStaff = false, onDelete }) {
  const navigate = useNavigate()
  const open = (id) => navigate(`/leads/${id}`)

  const DeleteBtn = ({ lead }) => (
    <button
      onClick={(e) => { e.stopPropagation(); onDelete(lead) }}
      className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"
      aria-label={`Delete lead ${lead.ownerName}`}
      title="Delete"
    >
      <Icon name="trash" />
    </button>
  )

  const Thumb = ({ lead }) =>
    lead.photos?.[0] ? (
      <img src={photoUrl(lead.photos[0].url, 120)} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
    ) : (
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-mist text-navy/40">
        <Icon name="image" />
      </div>
    )

  return (
    <>
      {/* Phones: cards */}
      <ul className="space-y-3 md:hidden">
        {leads.map((l) => (
          <li key={l._id}>
            <div role="button" tabIndex={0} onClick={() => open(l._id)} onKeyDown={(e) => e.key === 'Enter' && open(l._id)}
              className="card flex items-center gap-3 p-3 active:bg-slate-50">
              <Thumb lead={l} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-bold">{l.ownerName}</span>
                  <StatusBadge status={l.status} />
                </div>
                <div className="truncate text-sm text-slate-600">{l.phone} · {l.address}</div>
                <div className="mt-0.5 text-xs text-slate-400">
                  {formatDate(l.createdAt)}
                  {showStaff && <> · by <span className="font-semibold text-navy">{l.createdBy?.name || 'Unknown'}</span></>}
                </div>
              </div>
              {onDelete ? <DeleteBtn lead={l} /> : <Icon name="chevronRight" className="h-5 w-5 shrink-0 text-slate-300" />}
            </div>
          </li>
        ))}
      </ul>

      {/* Tablets and desktop: table */}
      <div className="card hidden overflow-hidden md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-navy text-xs uppercase tracking-wider text-white">
            <tr>
              <th className="px-4 py-3 font-semibold">Owner</th>
              <th className="px-4 py-3 font-semibold">Phone</th>
              <th className="px-4 py-3 font-semibold">Address</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              {showStaff && <th className="px-4 py-3 font-semibold">Staff</th>}
              <th className="px-4 py-3 font-semibold">Date</th>
              {onDelete && <th className="px-4 py-3"><span className="sr-only">Delete</span></th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {leads.map((l) => (
              <tr key={l._id} onClick={() => open(l._id)} className="cursor-pointer hover:bg-mist/70">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Thumb lead={l} />
                    <span className="font-semibold">{l.ownerName}</span>
                  </div>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">{l.phone}</td>
                <td className="max-w-[16rem] truncate px-4 py-3 text-slate-600">{l.address}</td>
                <td className="px-4 py-3"><StatusBadge status={l.status} /></td>
                {showStaff && <td className="px-4 py-3 font-semibold text-navy">{l.createdBy?.name || 'Unknown'}</td>}
                <td className="px-4 py-3 whitespace-nowrap text-slate-500">{formatDate(l.createdAt)}</td>
                {onDelete && <td className="px-2 py-3 text-right"><DeleteBtn lead={l} /></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
