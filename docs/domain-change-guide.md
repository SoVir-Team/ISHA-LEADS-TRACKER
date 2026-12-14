# How we moved the app to ishaleads.dpdns.org

Written on 14 December 2026.

## In short

The website of "Leads by Isha" now also runs on Cloudflare, at our own address:

**https://ishaleads.dpdns.org**

No leads, photos or accounts were moved or changed. Only the address of the website is new.

## Why we did it

The website was on Netlify. Netlify ran out of free build credits, so we could not release
updates there until January 2027. We moved the website to Cloudflare Pages, which is free.

## The addresses

| Address | What it is | Status |
|---|---|---|
| `ishaleads.dpdns.org` | The new address we chose | Live |
| `isha-leads-tracker.pages.dev` | Cloudflare's default address | Still works |
| `isha-leads-tracker.netlify.app` | The old app the staff installed | Still works, but no new updates |

All three use the same server and the same database, so they show the same leads.

## What stayed the same

- The server (Hostinger VPS)
- The database (MongoDB Atlas)
- The photos (Cloudinary)
- Staff accounts and passwords
- The company domain `sovirtechnologies.in` (we did not touch it)

## Part 1: Put the website on Cloudflare

1. Downloaded a backup of the data.
2. Created a Cloudflare account and an API token (the key GitHub uses to publish the website).
3. Added the Cloudflare secrets in GitHub (Settings → Environments → production).
4. Changed the server code so it accepts requests from Cloudflare as well as Netlify.
5. Added the GitHub variable `CLOUDFLARE_PAGES_PROJECT` = `isha-leads-tracker`.
6. Ran the **Deploy website** workflow on the `production` branch.
7. Fixed old lead links, which did not open correctly on Cloudflare at first.

More detail: [cloudflare-setup.md](cloudflare-setup.md)

## Part 2: Change the address to ishaleads.dpdns.org

A domain's **nameservers** decide who manages its settings. We moved that job from
DigitalPlat (where we got the domain) to Cloudflare (where the website is).

1. **Got the free domain.** At DigitalPlat, registered `ishaleads.dpdns.org` using the free slot.
2. **Added it to Cloudflare.** Chose the Free plan and added no DNS records.
   Cloudflare gave us two nameservers.
3. **Changed the nameservers at DigitalPlat.** Domain List → the domain → DNS →
   Nameservers. Replaced the DigitalPlat names with these, then clicked
   **Update nameservers**:
   - `bethany.ns.cloudflare.com`
   - `patryk.ns.cloudflare.com`
4. **Waited** until Cloudflare showed the domain as **Active**.
5. **Connected it to the app.** Compute → Workers & Pages → `isha-leads-tracker` →
   Custom domains → Set up a custom domain → **Activate domain**.
6. **Fixed one cache setting.** Domains → the domain → Caching → Configuration →
   Browser Cache TTL → **Respect Existing Headers**. Without this, phones could keep
   old app files for up to 4 hours after an update.

## Problems we met

| Problem | What fixed it |
|---|---|
| Deploy failed: wrong Cloudflare Account ID | Pasted the correct ID into GitHub |
| Deploy failed: bad API token | Made a new token and pasted it into GitHub |
| Nameservers did not change the first time | Typed the Cloudflare names in again and clicked Update |

## Checked and working

- The new site opens with `https`.
- It connects to the server, and a wrong password is refused.
- Old lead links open the right page.
- The files needed for offline use all load.
- The old Netlify and `pages.dev` addresses still answer.

## Still to do

- [ ] Test on one phone: sign in, add and delete a `TEST` lead with a photo, and check
      that a 10 minute reminder arrives.
- [ ] Move one staff member, then the others.
- [ ] Keep Netlify running until everyone has moved.

## How a staff member moves to the new address

1. **Log out** of the old app, then remove it from the phone.
2. Open `https://ishaleads.dpdns.org` in Chrome (Android) or Safari (iPhone).
3. Sign in with the same email and password.
4. Install the app (or use **Add to Home screen**).
5. Allow notifications and location.

## Things to remember

- **The domain expires on 14 December 2027.** Free renewal opens around
  **16 August 2027**. Set a reminder. If the domain lapses, the installed app stops working.
- It is a free domain, so DigitalPlat's rules apply to it. If it ever stops working,
  staff can use `isha-leads-tracker.pages.dev` in the meantime.
- **Never change the server's firewall** because Cloudflare's setup page suggests it.
  It would break the old app and could affect other websites on the same server.
- To release an update, merge `main` into `production`. The new website deploys from there.
