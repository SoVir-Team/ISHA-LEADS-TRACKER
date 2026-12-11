# ADR-001: Run the API on the Hostinger VPS, keep the website on Netlify

## Status
Accepted

## Date
2026-12-11

## Context
- The Express API ran as a Netlify Function. The website (Next.js static export) is on Netlify.
- The company already pays for a Hostinger KVM 2 VPS (2 vCPU, 8 GB). It hosts six other sites behind Nginx, with other users' PM2 apps.
- Wanted:
  - deploys from the `production` branch
  - no data kept on the server
  - steady performance as use grows
  - nothing that could disturb the other sites

## Decision
- **Website:** stays on Netlify. `main` gets a preview, `production` is live.
- **API:** runs on the VPS at `leads-api.sovirtechnologies.in`.
  - Netlify proxies `/api/*` there with a signed header (`x-nf-sign`), and the API refuses any request without a valid signature.
  - Everything belongs to a separate `isha` user with no sudo rights:
    - its own PM2 (two copies on `127.0.0.1:5001` and `:5002`)
    - one Nginx site file
    - its own folder (`~isha/isha-leads`)
- **Deploys:** GitHub Actions (`deploy-api.yml`) runs them on pushes to `production`.
  - It tests, builds on GitHub and streams the release to the server.
  - It restarts the two copies one at a time, and switches back automatically if the new version fails its health check.
- **Data:** stays in MongoDB Atlas and Cloudinary.
  - The server holds only the code, the secrets file (rewritten from GitHub on each deploy) and small rotated logs.
  - Nginx writes no access log for the API.
- **Previews (`main`):** keep using the Netlify Function with a separate test database, so testing never touches live data.

## Alternatives considered
- **Cloudflare Workers:** the free plan's 10 ms CPU limit per request is below the ~85 ms a bcrypt login check takes. The paid plan works, but every request would open a new MongoDB connection (~300 ms).
- **Stay on Netlify Functions:** no server to look after, but slower (often a new database connection per request), and it leaves the VPS unused.
- **Docker on the VPS:** rejected to keep the setup simple.
- **Caddy:** rejected because Nginx already owns ports 80/443 for the other sites.
- **Whole app on the VPS:** this would lose Netlify's free previews and global file hosting.

## Consequences
- The API depends on one server. If the VPS is down, logins and saves fail until it is back. The website still loads.
- Server security updates (Ubuntu, Node, Nginx) are shared with the other sites and done by whoever runs the server.
- The login limit relies on the client IP that Netlify forwards. That is only trustworthy because unsigned requests are refused.
- Rollback options:
  - re-publish an earlier Netlify deploy, which sends `/api` back to the Netlify Function
  - run "Deploy API" with an earlier commit SHA (the last 3 releases are kept)
