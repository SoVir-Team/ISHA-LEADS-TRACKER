# Moving the website to Cloudflare Pages

The website gets a second home on Cloudflare Pages. The Netlify site keeps running, both talk to
the same API on the VPS, and no data moves (MongoDB Atlas and Cloudinary stay as they are).

## How it works
- `.github/workflows/deploy-web.yml` builds the website on GitHub and uploads it to Cloudflare
  on pushes to `production`.
- `frontend/functions/api/[[path]].js` passes `/api/*` on to the VPS with a shared secret. The API
  accepts that secret (`CLOUDFLARE_PROXY_SECRET`) as well as Netlify's signature.
- `frontend/cloudflare/_headers` holds the cache rules, and `frontend/functions/leads/` redirects old
  lead links, both as `netlify.toml` does.

## Setup, in this order

### 1. Back up the data
GitHub → **Actions** → **Weekly database backup** → **Run workflow**. Download the file under **Artifacts**.

### 2. Cloudflare
1. Create a free account at https://dash.cloudflare.com/sign-up.
2. Copy your **Account ID** (on the Workers & Pages overview page).
3. **My Profile → API Tokens → Create Token → Custom token**, with the single permission
   **Account · Cloudflare Pages · Edit**. Copy the token; it is shown once.

### 3. A new shared secret
Make one on your PC and keep it private:

    node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

### 4. GitHub secrets
**Settings → Environments → production → Add secret**:
`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_PROXY_SECRET`.

### 5. Update the server
Release to `production`. **Deploy API** must finish green. Then open the current app and check that
login and leads still work. Rollback: run **Deploy API** with the previous commit SHA.

### 6. Publish the website
1. **Settings → Secrets and variables → Actions → Variables → New repository variable**:
   `CLOUDFLARE_PAGES_PROJECT` = `isha-leads-tracker`.
2. **Actions → Deploy website → Run workflow** on `production`.
3. The run ends with a smoke test of `https://isha-leads-tracker.pages.dev`.
   (If Cloudflare gave the project a different `pages.dev` address, the test fails: note the address.)

### 7. Try it on one phone
The test address uses the **live data**: name your test lead `TEST` and delete it afterwards.
Check login, add a lead with a photo, a reminder, a saved WhatsApp message, an old lead link,
and that the installed app opens with the internet off.

### 8. Final address
The final address is `ishaleads.dpdns.org` (a free DigitalPlat domain). It was set up in this order;
the full story is in [domain-change-guide.md](domain-change-guide.md).

1. Cloudflare → **Add a domain** → `ishaleads.dpdns.org`, Free plan, no DNS records.
2. DigitalPlat → the domain → **DNS → Nameservers**: replace theirs with the two Cloudflare gave.
3. Once Cloudflare shows **Active**: the Pages project → **Custom domains** → add the domain.
4. The domain → **Caching → Configuration → Browser Cache TTL** → **Respect Existing Headers**.
5. Repeat step 7 there.

The domain expires on 14 December 2027; renew it from about 16 August 2027.

### 9. Move the staff
One person first, then the rest. Each: save any half-filled lead, **log out** of the old app and
remove it, open the new address, sign in (the admin can set a new password on **Team**), install,
then allow notifications and location.

### 10. Keep Netlify for a few weeks
Change nothing there. It is the fallback.
