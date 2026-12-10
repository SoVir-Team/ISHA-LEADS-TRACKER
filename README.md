# Leads by Isha

A simple, mobile-friendly web app where ISHA sales staff record leads from site visits (owner, phone, address, status, remarks, up to 3 photos), and admins see every lead in one place.

**Stack:** React (Vite + Tailwind) · Express · MongoDB Atlas · Cloudinary (photos) · Netlify (hosting)

## Features
- **Login** for Admin and Staff (no public sign-up; admins create staff accounts)
- **Staff:** Create Lead, My Leads (table on desktop / cards on phone), lead detail with photos, edit own leads
- **Admin:** all of the above, plus delete own leads, **All Leads** (staff name column, search, filter by staff / status / date) and **Add Staff** (create, deactivate, reactivate logins)
- Photos are compressed on the phone (~250 KB) and uploaded straight to Cloudinary; only the URL is stored in MongoDB

## Project layout
```
server/app.js              Express app (all API routes)       server/index.js   local / VPS server
server/models, routes      data models and API endpoints      server/scripts    seed admin, backup
netlify/functions/api.js   runs server/app.js on Netlify      netlify.toml      build + redirects
client/                    React app (pages, components)
```

## Run locally (no accounts needed)
Needs Node.js 20+.
```bash
npm install
npm --prefix client install
cp .env.example .env        # then set USE_MEMORY_DB=1, JWT_SECRET, SEED_ADMIN_EMAIL/PASSWORD
npm run dev
```
Open http://localhost:5173. With `USE_MEMORY_DB=1` the app uses a temporary database (wiped on restart) and creates the seed admin automatically. Add `DEMO_LEADS=5000` to fill it with test leads. Photo upload needs the Cloudinary keys (step 2 below).

## Going live: one-time setup

### 1. MongoDB Atlas (database)
1. Create a free account at mongodb.com/atlas, then create an **M0 (free)** cluster in **Mumbai (ap-south-1)**.
2. *Database Access*: add a database user with a strong password.
3. *Network Access*: allow `0.0.0.0/0` (Netlify functions have no fixed IP).
4. *Connect → Drivers*: copy the connection string, put `isha_leads` before the `?`, and use it as `MONGODB_URI`.

### 2. Cloudinary (photos)
1. Create a free account at cloudinary.com.
2. From the dashboard, copy **Cloud name**, **API key** and **API secret** into `CLOUDINARY_*`.

### 3. Create the first admin
Put the real `MONGODB_URI` in `.env`, remove `USE_MEMORY_DB`, set `SEED_ADMIN_*`, then run:
```bash
npm run seed
```

### 4. Netlify (hosting)
1. Push this folder to a GitHub repository.
2. On netlify.com: *Add new site → Import from GitHub* → pick the repo. The build settings come from `netlify.toml` automatically.
3. *Site configuration → Environment variables*: add `MONGODB_URI`, `JWT_SECRET`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.
4. Deploy. Every push to the main branch redeploys. Each deploy uses free-plan credits, so test locally and push finished work.
5. **Custom domain (recommended):** *Domain management → Add domain* e.g. `leads.ishaliving.co.in`, then add the CNAME record Netlify shows at your domain provider. Keeping one address means staff never have to reinstall the app later (PWA) or after a move to a VPS.
6. Turn on usage alerts in Netlify billing, and add a free UptimeRobot monitor for `https://<your-site>/api/health`.

### 5. Weekly backups
In the GitHub repo: *Settings → Secrets and variables → Actions → New secret* `MONGODB_URI`. The workflow `.github/workflows/backup.yml` exports all leads every Monday 02:00 IST (download from the *Actions* tab; kept 90 days). Run `npm run backup` to back up manually.

## Moving to a VPS later
The same code runs as a normal server: install Node, `npm ci && npm run build`, start `node server/index.js` with PM2, let Nginx serve `client/dist` and proxy `/api` to port 5000, add HTTPS with Let's Encrypt, then point the domain's DNS at the VPS.

## Notes
- Phone numbers: 10-digit Indian mobile numbers (starting 6–9).
- Deleting a lead also deletes its photos from Cloudinary. A photo removed from the form before submitting stays in Cloudinary (harmless, uses a little storage).
- Deactivated staff can't log in; their leads stay visible to admins.
