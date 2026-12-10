import { useNavigate } from 'react-router-dom'
import Icon from './Icon'

// Page title with a back button. `back` is where the button goes (defaults to the previous page).
export default function PageHeader({ title, subtitle, back, action }) {
  const navigate = useNavigate()
  return (
    <div className="mb-5 flex items-center gap-2">
      <button
        onClick={() => (back ? navigate(back) : navigate(-1))}
        className="-ml-2 rounded-lg p-2 text-navy hover:bg-navy/10"
        aria-label="Go back"
      >
        <Icon name="back" className="h-6 w-6" />
      </button>
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-2xl font-bold text-navy-dark">{title}</h1>
        {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}
