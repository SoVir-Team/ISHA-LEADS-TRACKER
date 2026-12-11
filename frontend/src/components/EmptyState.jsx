'use client'
import Icon from './Icon'

export default function EmptyState({ icon = 'search', title, text, children }) {
  return (
    <div className="card flex flex-col items-center px-6 py-14 text-center animate-rise">
      <span className="flex h-16 w-16 items-center justify-center rounded-full text-gold-strong ring-1 ring-[#c9a96c]/40">
        <Icon name={icon} className="h-7 w-7" weight="light" />
      </span>
      <p className="mt-5 t-title">{title}</p>
      {text && <p className="mt-1.5 max-w-xs text-sm text-muted">{text}</p>}
      {children}
    </div>
  )
}
