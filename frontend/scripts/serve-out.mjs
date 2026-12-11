// Serves the built site (out/) on http://localhost:4173 like Netlify does,
// and forwards /api/* to the local Express API on :5000. For local testing only.
import { createServer, request } from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../out/', import.meta.url))
const PORT = Number(process.env.PORT) || 4173
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.txt': 'text/plain',
}

function resolveFile(pathname) {
  const safe = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, '')
  const p = join(ROOT, safe)
  if (!p.startsWith(ROOT.slice(0, -1))) return null
  if (existsSync(p) && statSync(p).isFile()) return p
  if (existsSync(join(p, 'index.html'))) return join(p, 'index.html')
  if (existsSync(`${p}.html`)) return `${p}.html`
  return null
}

createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost')
  if (url.pathname.startsWith('/api/')) {
    const up = request({ host: '127.0.0.1', port: 5000, path: req.url, method: req.method, headers: req.headers }, (r) => {
      res.writeHead(r.statusCode, r.headers)
      r.pipe(res)
    })
    up.on('error', () => { res.writeHead(502); res.end('API not running on :5000') })
    return req.pipe(up)
  }
  // Same old-link redirects as netlify.toml
  const old = url.pathname.match(/^\/leads\/([^/]+)(\/edit)?\/?$/)
  if (old && !['new', 'mine', 'all'].includes(old[1])) {
    res.writeHead(301, { Location: `/lead/${old[2] ? 'edit/' : ''}?id=${old[1]}` })
    return res.end()
  }
  const file = resolveFile(url.pathname)
  if (!file) {
    res.writeHead(404, { 'Content-Type': TYPES['.html'] })
    const nf = join(ROOT, '404.html')
    return existsSync(nf) ? createReadStream(nf).pipe(res) : res.end('Not found')
  }
  res.writeHead(200, {
    'Content-Type': TYPES[extname(file)] || 'application/octet-stream',
    'Cache-Control': file.endsWith('sw.js') || file.endsWith('.html') ? 'no-cache' : 'public, max-age=3600',
  })
  createReadStream(file).pipe(res)
}).listen(PORT, () => console.log(`Serving out/ on http://localhost:${PORT} (API -> :5000)`))
