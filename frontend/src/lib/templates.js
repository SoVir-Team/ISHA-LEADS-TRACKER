// Saved WhatsApp messages: limits (the server checks the same), filling in the name, and the link.
export const MAX_TEMPLATES = 10
export const TITLE_MAX = 30
export const BODY_MAX = 1000
export const NAME_TAG = '{name}'

export const fillName = (text, name) => text.replace(/\{\s*name\s*\}/gi, () => name.trim())

// wa.me opens the client's chat; ?text= puts the message in the typing box, unsent.
export const whatsappHref = (phone, text = '') => `https://wa.me/91${phone}${text ? `?text=${encodeURIComponent(text)}` : ''}`

// The lead's status picks which messages are suggested: they go first, the rest keep their order.
export function forLead(templates, status) {
  const marked = templates.map((t) => ({ ...t, suggested: Boolean(t.status) && t.status === status }))
  return [...marked.filter((t) => t.suggested), ...marked.filter((t) => !t.suggested)]
}
