// Runs after `next build`. Live (production) builds send /api to the VPS through netlify.toml.
// Branch and preview deploys must not touch live data, so they keep using the Netlify Function,
// which has its own test-database MONGODB_URI. Netlify reads out/_redirects before netlify.toml,
// so this one line overrides the VPS rule for previews only. CONTEXT is set by Netlify.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export function previewRedirects(context) {
  if (!context || context === 'production') return null;
  return '/api/*  /.netlify/functions/api/:splat  200!\n';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const rules = previewRedirects(process.env.CONTEXT);
  if (rules) {
    writeFileSync(new URL('../out/_redirects', import.meta.url), rules);
    console.log(`_redirects: /api goes to the Netlify Function (${process.env.CONTEXT})`);
  }
}
