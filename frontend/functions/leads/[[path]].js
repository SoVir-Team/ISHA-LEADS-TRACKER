// Cloudflare Pages: old lead links (/leads/<id>) from before the Next.js move, as netlify.toml
// redirects them. Done in code because Cloudflare's _redirects file left ":id" unfilled.
const PAGES = ['new', 'mine', 'all'] // real pages, never a lead id

export function onRequest({ request, next }) {
  const url = new URL(request.url)
  const [, id, action, ...rest] = url.pathname.split('/').filter(Boolean)
  if (!id || PAGES.includes(id) || rest.length || (action && action !== 'edit')) return next()
  const target = new URL(action ? '/lead/edit/' : '/lead/', url)
  target.search = `?id=${id}`
  return Response.redirect(target, 301)
}
