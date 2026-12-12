// Cloudflare Pages Function: passes /api/* on to the API on the VPS, as netlify.toml does on Netlify.
// The API only accepts it because of PROXY_SECRET (the same value as the server's
// CLOUDFLARE_PROXY_SECRET). Netlify never runs this file.
export async function onRequest({ request, env }) {
  const url = new URL(request.url)
  const headers = new Headers(request.headers)
  headers.delete('host')
  // Set here, so a visitor can't supply their own. The API's login limit reads the IP header.
  headers.set('x-proxy-secret', env.PROXY_SECRET || '')
  headers.set('x-nf-client-connection-ip', request.headers.get('cf-connecting-ip') || '')
  headers.delete('x-nf-sign')
  return fetch(new URL(url.pathname + url.search, env.API_ORIGIN || 'https://leads-api.sovirtechnologies.in'), {
    method: request.method,
    headers,
    // API bodies are small JSON (photos go straight to Cloudinary), so read them whole.
    body: ['GET', 'HEAD'].includes(request.method) ? undefined : await request.arrayBuffer(),
    redirect: 'manual',
  })
}
