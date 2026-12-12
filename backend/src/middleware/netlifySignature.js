import { timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';

// On the VPS, the API only accepts requests that came through one of the website's proxies:
// Netlify, or the Cloudflare forwarder (frontend/functions/api), which sends CLOUDFLARE_PROXY_SECRET.
// netlify.toml's `signed = "API_SIGNATURE_TOKEN"` makes Netlify add an `x-nf-sign` header:
// a short JWT signed with that secret. The same value is set here as NETLIFY_SIGNATURE_SECRET.
// Without it, anyone could call the server directly and fake the client-IP headers
// that the login limit relies on.
// Turned off when neither secret is set (local dev, and the Netlify Function used by previews).
const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function requireNetlifySignature(req, res, next) {
  const secret = process.env.NETLIFY_SIGNATURE_SECRET;
  const cloudflare = process.env.CLOUDFLARE_PROXY_SECRET;
  if ((!secret && !cloudflare) || req.path === '/api/health') return next();
  if (cloudflare && same(String(req.headers['x-proxy-secret'] || ''), cloudflare)) return next();
  try {
    const payload = jwt.verify(String(req.headers['x-nf-sign'] || ''), secret, { algorithms: ['HS256'] });
    if (payload.iss !== 'netlify') throw new Error('wrong issuer');
    next();
  } catch {
    res.status(401).json({ message: 'Not allowed' });
  }
}
