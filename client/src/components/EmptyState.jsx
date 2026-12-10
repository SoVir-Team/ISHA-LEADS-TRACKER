import Icon from './Icon'

export default function EmptyState({ icon = 'search', title, text, children }) {
  return (
    <div className="card flex flex-col items-center px-6 py-12 text-center animate-rise">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
        <Icon name={icon} className="h-7 w-7" />
      </span>
      <p className="mt-4 t-headline">{title}</p>
      {text && <p className="mt-1 max-w-xs text-sm text-muted">{text}</p>}
      {children}
    </div>
  )
}
