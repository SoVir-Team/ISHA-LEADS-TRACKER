<div align="center">

<img src="frontend/public/leads-logo.png" alt="Leads by Isha" width="260" />

### The ISHA sales team's site-visit notebook, as a phone app.

[![Live app](https://img.shields.io/badge/Live_app-isha--leads--tracker.netlify.app-003080?style=for-the-badge)](https://isha-leads-tracker.netlify.app)

![Next.js](https://img.shields.io/badge/Next.js-React_+_Tailwind-000000?logo=nextdotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-Node.js-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)
![Cloudinary](https://img.shields.io/badge/Photos-Cloudinary-3448C5?logo=cloudinary&logoColor=white)
![Netlify](https://img.shields.io/badge/Hosted_on-Netlify-00C7B7?logo=netlify&logoColor=white)
![PWA](https://img.shields.io/badge/Installable-PWA-5A0FC8?logo=pwa&logoColor=white)

</div>

---

## 📖 The story in 30 seconds

> **Before:** ISHA salespeople visit homes and construction sites every day and write each lead (owner, phone, address, interest) in a notebook. As the notebooks fill up, leads get lost and are hard to find.
>
> **After:** staff open **Leads by Isha** on their phone, fill a short form, snap up to 3 photos, and tap **Submit**. Every lead is stored safely in one place, and the admin can search and filter every lead from every salesperson in seconds.

---

## 🗺️ How the project was built

```mermaid
flowchart LR
    A["💡 Idea<br/>Replace paper notebooks"] --> B["📝 Plan<br/>Features, roles,<br/>stack, hosting"]
    B --> C["🛠️ Build<br/>Web app + API"]
    C --> D["☁️ Connect<br/>Database + photo<br/>storage"]
    D --> E["🚀 Go live<br/>GitHub → Netlify"]
    E --> F["📱 PWA<br/>Installable app<br/>with new logo"]
```

| Step | What happened |
|---|---|
| **1. Plan** | Listed the features (login, create lead, my leads, all leads, add staff) and two roles. Chose a stack that's **free to host**, handles **5,000+ leads with photos**, and works well on **phones**. |
| **2. Build** | Built the web app with a mobile-first design in ISHA's navy and gold, and tested it with **5,000 sample leads** (every search answered in under 25 ms). |
| **3. Connect** | Set up **MongoDB Atlas** for lead data and **Cloudinary** for photos, both on free plans. |
| **4. Go live** | Pushed the code to GitHub. **Netlify** builds and publishes the site automatically on every push. |
| **5. PWA** | Made it installable with the **"Leads by Isha"** icon, an offline banner, update notifications and automatic login renewal. |
| **6. Team access** | Every staff member can see every lead. Only a lead's creator or an admin can edit it. Each save records who made it. |

---

## 👥 Who can do what

| | 👷 Staff | 🧑‍💼 Admin |
|---|:---:|:---:|
| Create a lead (with up to 3 photos) | ✅ | ✅ |
| Open a colleague's lead (not in the Bin) | Only if the admin allows | ✅ |
| Edit **their own** leads, including photos | ✅ | ✅ |
| Edit **anyone's** lead, including photos | ❌ | ✅ |
| Change **their own** password | ✅ | ✅ |
| Delete **their own** leads (Undo for 10 minutes) | ✅ | ✅ |
| Delete **anyone's** lead | ❌ | ✅ |
| Restore deleted leads from the **Bin** (kept 30 days) | ❌ | ✅ |
| See **all leads** from everyone, with search and filters | Only if the admin allows | ✅ |
| Export the **whole team's** leads | ❌ | ✅ |
| Choose which staff can view all leads | ❌ | ✅ |
| Add, deactivate or reactivate staff | ❌ | ✅ |
| Reset a staff member's forgotten password | ❌ | ✅ |

There's no public sign-up. Only an admin can create accounts.

---

## 🏗️ The big picture

```mermaid
flowchart TB
    subgraph Phone["📱 Staff phone / browser"]
        UI["Leads by Isha app<br/>(React PWA)"]
    end

    subgraph Netlify["☁️ Netlify (free)"]
        CDN["Website files<br/>served worldwide"]
    end

    subgraph VPS["🖥️ Hostinger VPS"]
        API["API (Express, 2 copies)<br/>leads-api.sovirtechnologies.in"]
    end

    DB[("🗄️ MongoDB Atlas<br/>lead and user data<br/>(Mumbai)")]
    IMG[("🖼️ Cloudinary<br/>lead photos")]

    UI -- "loads app" --> CDN
    UI -- "login, leads, staff<br/>(via Netlify, signed)" --> API
    API --> DB
    UI -- "uploads photos directly" --> IMG
    API -. "gives upload permission<br/>and deletes old photos" .-> IMG
```

**Simply put:**
- **Netlify** serves the app. Its `/api` requests are passed on to the **API** on our Hostinger server: the part that checks logins and permissions. ([Why](docs/decisions/ADR-001-api-on-vps.md))
- **MongoDB Atlas** stores the text: leads and user accounts.
- **Cloudinary** stores the photos. The database keeps only a link to each photo, which keeps it small and fast.

---

## ✨ Main features and how they work

### 🔐 1. Login and roles

```mermaid
sequenceDiagram
    actor U as Staff / Admin
    participant App
    participant API
    participant DB as Database

    U->>App: Email + password
    App->>API: Log in
    API->>DB: Find user, check password
    DB-->>API: User found (role: staff or admin)
    API-->>App: Login pass (valid 7 days) + role
    App-->>U: Home screen with the right buttons
    Note over App,API: Every later request carries the login pass.<br/>The API checks it AND the role every time.
```

- Passwords are stored **scrambled (hashed)**, never as plain text.
- **Permissions are checked on the server**, so hiding a button isn't the only protection. Staff can never reach admin data, even by trying the API directly.
- Each time the app is opened, the login is **renewed for another 7 days**.
- **Password guessing is blocked:** after 10 wrong passwords for one account (or 30 from one network), login pauses for 15 minutes.
- **Changing or resetting a password** signs that person out on all their other phones.

---

### 📝 2. Create a lead (with photos)

```mermaid
sequenceDiagram
    actor S as Staff
    participant App
    participant API
    participant C as Cloudinary
    participant DB as Database

    S->>App: Fill form + pick photos
    App->>App: Shrink each photo<br/>(~4 MB → ~250 KB)
    App->>API: May I upload?
    API-->>App: One-time signed permission
    App->>C: Upload photo directly
    C-->>App: Photo link
    S->>App: Tap Submit
    App->>API: Save lead + photo links
    API->>DB: Store lead (linked to this staff member)
    App-->>S: ✅ "Lead created successfully"
```

**Form fields:** owner name · phone (10-digit check; one lead per number) · site address (with a **📍 Use my current location** button) · area (required; suggests areas already in use) · status (**Interested / Not Interested / 1st, 2nd or 3rd Follow-up / Completed**) · remarks · up to 3 photos (optional).

**Why this design?**
- Photos are **compressed on the phone**, so uploads stay fast even on mobile data.
- Photos go **straight to Cloudinary**, not through our server, which keeps the server light and free.
- If saving fails (bad signal), **everything typed stays in the form**. Just tap Submit again.
- **No duplicate leads:** a phone number can be on only one lead. Saving a number that's already there shows who added it, with an **Open lead** button. Leads in the Bin don't count, and one isn't restored over a newer lead with the same number.

**📍 Use my current location** (under Site address, on Create and Edit):

```mermaid
sequenceDiagram
    actor S as Staff
    participant App
    participant API
    participant G as Geoapify
    S->>App: Tap "Use my current location"
    App->>S: Phone asks permission (first time only)
    App->>App: Read GPS position
    App->>API: Address for this spot? (lat, lng only)
    API->>G: Reverse lookup (key stays on the server)
    G-->>API: Street, area, city, PIN
    API-->>App: One-line address + area
    App-->>S: Address filled · Undo
```

- The address box **stays editable**; staff fix anything the lookup got wrong. **Undo** puts back what was there before.
- **Area** is filled only when it's empty, using the spelling the team already uses ("udupi" → "Udupi").
- The GPS point is saved with the lead, so **Map** opens the exact spot. Older leads without one still search by address.
- If location is **blocked** for the app, the button turns into a short help card: on Chrome 144+ it shows Chrome's own location button, which can ask again; elsewhere it lists the steps to allow it, with **Try again**.
- If the signal is weak or the lookup fails, a clear message appears and staff type the address as before. The point is still saved as the pin.
- Each person can do 20 lookups per 10 minutes, so one person or a misbehaving phone can't use up Geoapify's free 3,000 a day.

**🗺 Maps** (next to Current location, on Create and Edit) is for setting the pin later, for example back at the office after a site with no network:

1. Tap **Maps**: Google Maps opens at the current pin, else the typed address, else the Area.
2. Press and hold the client's exact spot until a pin drops, tap **Share**, then **Copy link**. (On a laptop: click the spot, then Share, then Copy link.)
3. Come back and tap **Paste**: the pin is set and the address fills in, exactly as with Current location, with **Undo**.

This is the same on Android, iPhone, Windows and Mac. The Maps tap also shows these steps in the app.

- Share links (`maps.app.goo.gl`) hide the point, so the server opens them (`GET /api/address/maps-link`, `backend/src/lib/mapsLink.js`). Only https Google Maps addresses are ever opened, redirects are followed by hand (at most 5, 4 seconds each) and any redirect to another site stops it.
- A link to a **named place** (like "Chitpady") gives the place's centre, which can be a street or more from the client. The app says so and asks "Try again" or "Use it anyway". A link from a dropped pin is used straight away.
- It also takes numbers (like `13.6251, 74.6903`), degrees (`13°37'30.4"N 74°41'25.1"E`) and Plus Codes. A plain address is not accepted, because it could put the pin in the wrong place.
- A Plus Code is coordinates written another way. The short kind needs the town beside it, so the server looks up just the town name with Geoapify and works out the exact spot.
- **Maps** is always shown and never disabled, so it can be used again at any time to fix a wrong pin: the newest point replaces the old one. There is no Remove pin.
- If the phone reloads the app while Google Maps is open, what was typed comes back (kept for 2 hours in that browser tab only).
- It's free: Google Maps is only opened as a normal link, and the address lookup is the same Geoapify call.

---

### 📋 3. My Leads and the lead details page

```mermaid
flowchart LR
    A["My Leads"] -->|"20 per page,<br/>newest first"| B["📱 Phone: cards<br/>💻 Desktop: table"]
    B -->|"tap a lead"| C["Lead details<br/>all fields + photos"]
    C --> D["📞 Call / WhatsApp / Map / Share"]
    C --> E["✏️ Edit<br/>(creator or admin)"]
    C --> F["🗑️ Delete<br/>(creator or admin)"]
    F --> G["Photos also removed<br/>from Cloudinary"]
```

The details page shows who added the lead and who last edited it. Only the lead's creator or an admin can edit it, including adding or removing photos; staff who are allowed to view all leads see it read-only, and other staff can't open it.

---

### 🔎 4. All Leads (admin, and staff the admin allows)

Staff see only their own leads until the admin turns on **View all leads** for them on the **Team** page. Without it, All Leads says "You are not authorised to view other staff's leads. Contact admin for permission.", Home hides the **Whole team** numbers, and the server refuses the data itself. Staff with it can view and search, but still edit, delete and export only their own leads. Anyone adding a phone number that is already recorded is still told who added it, so two people don't visit the same client.

```mermaid
flowchart LR
    A["Allowed user opens All Leads"] --> B{"Filters"}
    B --> B1["🔍 Search<br/>name / phone / address"]
    B --> B2["👤 Staff member"]
    B --> B3["🏷️ Status"]
    B --> B4["📅 Date range"]
    B --> B5["📍 Area"]
    B1 & B2 & B3 & B4 & B5 --> C["API asks the database<br/>for only the matching page"]
    C --> D["Results with a<br/>Staff Name column"]
```

- Filtering happens **in the database**, and only 20 rows are sent at a time, so it stays fast with **thousands of leads**.
- Filters are kept in the page address, so opening a lead and pressing back keeps your filters.
- **Area:** every lead has an Area (Udupi, Manipal…). While typing it, the form suggests areas already used, so one place is always spelled one way. All Leads shows the busiest areas as one-tap chips; Home shows the admin's **Top areas**. Leads saved before the Area field existed show under **No area**.

#### 🗑️ Deleting and the Bin

```mermaid
flowchart LR
    A["Delete a lead"] --> B["Moves to the Bin<br/>(photos kept)"]
    B -->|"Undo, within 10 min"| C["Back in the list"]
    B -->|"Admin: Restore"| C
    B -->|"Admin: Delete for good"| D["Gone, photos removed"]
    B -->|"After 30 days"| D
```

#### 📤 Export to Excel or PDF

**Export** on My Leads (and, for the admin, All Leads) makes a file of exactly the leads the filters show, every page of them (up to 1000).

1. **Filter first.** My Leads and All Leads show one row of filter buttons under the search box: **Status**, **Date**, **Area** (and **Collected by** on All Leads). Each opens its choices only when tapped (a bottom sheet on a phone, a small menu on a laptop) and shows what is chosen, for example "Date: Last 7 days". **Clear** removes them all. Date is by the day the lead was added (Any time, Today, Last 7 days, Last 30 days, This month, Custom From/To).
2. **Tap Export.** A check comes first, straight away: "Are you sure you want the data from 16 Nov 2026 to 15 Dec 2026?", with the number of leads and a **Change dates** link. Only after **Yes, continue** does the Excel / PDF choice appear.
3. **Limits.** Staff who have chosen no dates get the **last 30 days** automatically. Staff can export at most **31 days** at a time (the server enforces it); a longer range offers "Use the latest 31 days". The admin can export any range, including all dates.

| File | What's in it |
|---|---|
| **Excel** | S.No., owner, phone, area, address, status, remarks, date, collected by, links to the map and the lead |
| **PDF** | An A4 report: header (who, when, which filters, how many), a table per area with repeating column headings, tappable phone and map, and a footer with page numbers |

- The file is made on the phone or computer; nothing is stored on the server. Then **Download**, or **Share** where the device can. If a device refuses to share the file, it is downloaded instead.
- Each export is recorded (who, when, how many, which filters). Admins see this under **Account → Export history**. See `docs/decisions/ADR-003-lead-export.md`.
- Text in the PDF can't be searched or copied, so that names in any script come out right. The Excel file has the text.

---

### 👤 5. Add staff (admin)

```mermaid
flowchart LR
    A["Admin enters<br/>name, email, password"] --> B["API checks:<br/>valid email, not a duplicate"]
    B --> C["New staff account<br/>(password hashed)"]
    C --> D["Admin shares login<br/>with the staff member"]
    C -.-> E["Deactivate later<br/>if someone leaves:<br/>can't log in, leads stay"]
```

---

### 📱 6. Installable app (PWA)

```mermaid
flowchart TB
    A["Open the website<br/>on a phone"] --> B{"Phone type"}
    B -->|"Android / computer"| C["Tap 'Install' → confirm<br/>(one tap)"]
    B -->|"iPhone / iPad"| D["Tap 'Install' → app shows<br/>Share → Add to Home Screen"]
    C & D --> E["'Leads by Isha' icon<br/>on the home screen"]

    E --> F["Opens full-screen,<br/>like a normal app"]
    F --> G["App files stored on the phone<br/>→ opens instantly"]
    F --> H["No signal?<br/>App still opens + offline banner"]
    F --> I["New version deployed?<br/>'Refresh' prompt"]
```

| What's stored on the phone | Why |
|---|---|
| ✅ App files (screens, styles, logo) | Opens instantly |
| ✅ Up to 150 photo thumbnails | Lists load faster |
| ❌ Lead data | Always live from the server, so nothing sensitive stays on the phone |

---

### ⏰ 7. Reminders

Staff tap **Remind me** on a lead (or **New reminder** on the Reminders screen), write a note and pick a time. At that time their phone shows a notification titled **Isha · Reminder** and rings twice, 5 seconds apart, with its usual notification sound, even if the app is closed. Each person sees only their own reminders.

- The server checks for due reminders every 5 seconds and sends them by Web Push (free). Quick times (10 min, 1 hour…) land on the exact minute shown.
- The phone asks for notification permission when the first reminder is saved. iPhone needs the app added to the Home Screen.
- Signing out stops notifications on that phone.
- Sending needs `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` on the server; the Netlify preview builds don't send.

### 💬 8. Saved WhatsApp messages

Tapping **WhatsApp** on a lead shows the staff member's saved messages by title. Picking one opens WhatsApp on the client's number with the text already in the typing box; they check it and tap Send. **Custom message** opens an empty chat, as before.

- Each person saves up to 10 messages (title up to 30 characters, text up to 1,000), from the WhatsApp panel, the lead page or **Account**. Only they see them, on any phone they sign in on.
- `{name}` in a message becomes the client's name.
- A message can be linked to a status: for leads with that status it is shown first, marked **Suggested**.
- The app can't tell whether a message was actually sent, so it records nothing about sending.

---
## 🗄️ What's stored

**Privacy:** a lead's site location is the customer's personal data. It is taken only when staff tap the button, only the two numbers (and, for a pasted short Plus Code, the town name) go to Geoapify (never client names or phones), and it is kept and deleted together with the lead. See `docs/decisions/ADR-002-site-location-geoapify.md`.

```mermaid
erDiagram
    USER ||--o{ LEAD : "adds"
    USER ||--o{ LEAD : "last edits"
    USER ||--o{ TEMPLATE : "saves up to 10"
    USER ||--o{ EXPORTLOG : "exports"
    USER {
        string name
        string email
        string password "hashed"
        string role "admin or staff"
        bool isActive
    }
    LEAD {
        string ownerName
        string phone
        string address
        string status "Interested / Not Interested / 1st-3rd Follow-up / Completed"
        string remarks
        string area
        list photos "up to 3 Cloudinary links"
        object location "site GPS point (optional)"
        ref createdBy "staff who added it"
        ref updatedBy "who last edited it"
        date createdAt
        date updatedAt
        date deletedAt "set while in the Bin"
    }
    EXPORTLOG {
        string userName "who exported"
        string format "Excel or PDF"
        object filters
        number count "how many leads, never the leads"
        date createdAt "deleted after a year"
    }
    TEMPLATE {
        string title
        string body "WhatsApp message text"
        string status "suggested for this status (optional)"
    }
```

---

## 🧰 Tech stack, and why

| Layer | Tool | Why it was chosen |
|---|---|---|
| App (frontend) | **Next.js (React) + Tailwind**, exported as static files | Fast on phones, no server to pay for, every screen pre-built |
| Design | **Ivory & Champagne**: Arial, Phosphor icons | A calm, premium look that follows the phone's light/dark setting |
| API (backend) | **Node.js + Express** | Simple, and the team already knows the MERN stack |
| Database | **MongoDB Atlas** (free M0, Mumbai) | Free, and lead text is tiny (5,000 leads ≈ 5 MB) |
| Photos | **Cloudinary** (free) | Keeps heavy images out of the database, resizes on the fly |
| Address lookup | **Geoapify** (free) | Turns the phone's GPS into a street address; free plan allows business use |
| Hosting | **Netlify** (free) | No sleeping server, global CDN, allowed for company use |
| Installable app | **Web app manifest + Workbox service worker** | App icon, opens offline, "new version" prompt |

---

## 💰 Running cost: ₹0 extra

| Service | Plan | Our expected use |
|---|---|---|
| Netlify | Free: monthly credit allowance | Light: website files only |
| Hostinger VPS | Already paid (shared with other sites) | API: ~200 MB memory |
| MongoDB Atlas | 512 MB | ~5 MB for 5,000 leads |
| Cloudinary | 25 credits / month | ~12–15 at 5,000 leads with photos |
| Geoapify | Free: 3,000 lookups / day | One lookup per tap of 📍 |

**Built-in safety nets:**
- 🗓️ **Weekly backup** of all leads every Monday (GitHub Actions), since the free database has no backups of its own
- 🔎 Usage alerts and uptime monitoring are recommended but not set up in this repo yet
- 🔁 **No lock-in:** the same API also runs as a Netlify Function (used by previews)

---

## 📲 Install the app (for staff)

Open **isha-leads-tracker.netlify.app** and tap **Install** (on the login screen, Home or Account).

| Device | What happens |
|---|---|
| **Android** (Chrome, Edge, Samsung) | The phone's install box opens: tap **Install**. Done. |
| **Windows / Mac computer** (Chrome, Edge) | The browser's install box opens: click **Install**. |
| **iPhone / iPad** (any browser) | Apple doesn't let websites install themselves, so the app shows the exact steps for your phone: **⋯ → Share → Add to Home Screen**. |
| **Opened from WhatsApp / Gmail** | The app offers **Open in Safari / Chrome** first, since in-app browsers can't install. |
| **Safari on Mac** | **File → Add to Dock** (shown in the app). |

The installed app opens full-screen with its own launch screen, follows the phone's light/dark mode, and works on phones, tablets and computers.

---

## ⚙️ For developers

<details>
<summary><b>Run it on your computer (no accounts needed)</b></summary>

Needs **Node.js 20+**.

```bash
npm install              # installs frontend/ and backend/ (npm workspaces)
cp .env.example .env     # set USE_MEMORY_DB=1, JWT_SECRET, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD
npm run dev
```

Open **http://localhost:5173**. The API listens on port 5000 (change it with `API_PORT`). `USE_MEMORY_DB=1` uses a temporary database (wiped on restart) and creates the admin automatically. Add `DEMO_LEADS=5000` for sample data. Photo upload needs the Cloudinary keys.
</details>

<details>
<summary><b>Go live (one-time setup)</b></summary>

1. **MongoDB Atlas:** free M0 cluster (Mumbai) → database user → Network Access `0.0.0.0/0` → copy the connection string.
2. **Cloudinary:** free account → copy Cloud name, API key, API secret.
3. **First admin:** put the real values in `.env`, remove `USE_MEMORY_DB`, then run `npm run seed`.
4. **Netlify:** Import from Git → pick the repo (settings come from `netlify.toml`) → add these environment variables:
   `MONGODB_URI` · `JWT_SECRET` · `CLOUDINARY_CLOUD_NAME` · `CLOUDINARY_API_KEY` · `CLOUDINARY_API_SECRET` · `GEOAPIFY_API_KEY` (optional)
   → Deploy → set **visibility to Public**.
5. **Backups:** nothing to add; the weekly job uses the `MONGODB_URI` secret of the `production` environment.
6. *(Optional)* **Custom domain:** add `leads.ishaliving.co.in` in Netlify, plus a CNAME record at Hostinger pointing to the Netlify address.

**Second website on Cloudflare Pages:** see [docs/cloudflare-setup.md](docs/cloudflare-setup.md).

Netlify should only publish `production` (Branch deploys: **None**). If you ever turn previews on, give the **Branch deploys** context its own `MONGODB_URI` (a test database) first: previews use the Netlify Function, not the server.

7. *(Once, optional)* **Areas for older leads:** `npm run backfill-areas` prints the area it would give each older lead (taken from the end of the address). Nothing changes until you run `npm run backfill-areas -- --apply`.
</details>

<details>
<summary><b>Release and the API server</b></summary>

**Branches:** work on `main` and test on your computer (`npm run dev`); pushes to `main` only run CI. Merge into `production` to release.
- Netlify publishes the website from `production`.
- **GitHub Actions** (`Deploy API`) deploys the API to the VPS when `backend/` or `deploy/` changed: tests → build → upload → restart the two copies one at a time → health check. If the new version fails, it switches back by itself.
- **CI** runs lint, tests, build and a dependency audit on every push and pull request.

**One-time server setup** (the server also hosts other sites; this only adds its own user, PM2, Nginx site and certificate):
1. DNS: an A record `leads-api` → the VPS IP.
2. On the VPS: `sudo bash deploy/bootstrap.sh leads-api.sovirtechnologies.in` (copy the `deploy/` folder there first). It prints the values for step 3.
3. GitHub → Settings → Environments → **production**:
   - Variable `API_HOST`
   - Secrets `SSH_PRIVATE_KEY`, `SSH_KNOWN_HOSTS`, `MONGODB_URI`, `JWT_SECRET`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `NETLIFY_SIGNATURE_SECRET`, `GEOAPIFY_API_KEY` (optional: without it the location button says lookup is not set up), `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` (optional: without them reminders don't send; make the pair once with `npx web-push generate-vapid-keys`)
4. Netlify → Environment variables: `API_SIGNATURE_TOKEN` = the same value as `NETLIFY_SIGNATURE_SECRET` (a long random string).
5. Actions → **Deploy API** → Run workflow on `production`, then release as usual.

**Making a new deploy key** (if the deploy says `SSH_PRIVATE_KEY` is not readable, or to replace the key). Made on your PC, so the private key never has to be copied off a terminal screen:
1. PowerShell: `ssh-keygen -t ed25519 -C github-actions-isha-leads -N '""' -f D:\isha-deploy-key`
2. `Get-Content D:\isha-deploy-key -Raw | Set-Clipboard`, then paste into GitHub secret `SSH_PRIVATE_KEY` (Update).
3. `Get-Content D:\isha-deploy-key.pub` and copy that one line. On the VPS as root:
   `sed -i '/github-actions-isha-leads/d' /home/isha/.ssh/authorized_keys && echo 'no-port-forwarding,no-agent-forwarding,no-X11-forwarding <that line>' >> /home/isha/.ssh/authorized_keys`
4. Delete `D:\isha-deploy-key` and `D:\isha-deploy-key.pub`.

**Roll back:** Actions → Deploy API → Run workflow with the commit SHA of one of the last 3 releases. For an instant fix, re-publish an earlier deploy in Netlify.

**Removing it from the server:**
- `sudo -u isha pm2 kill`, `sudo pm2 unstartup systemd -u isha`, `sudo deluser --remove-home isha`
- delete `/etc/nginx/sites-{enabled,available}/isha-leads-api`, then `sudo systemctl reload nginx`
</details>

<details>
<summary><b>Tests</b></summary>

```bash
npm test                     # all: backend, frontend, deploy scripts
npm test -w backend          # API: permissions, area rules, delete/undo/Bin, photo rules (uses a temporary database)
npm test -w frontend         # app: install logic and redirect rules
npm run build && npm start -w frontend   # the built site on http://localhost:4173 (needs the API running)
```
</details>

<details>
<summary><b>Project folders</b></summary>

```
frontend/                 the app people use (Next.js PWA)
  app/                    routes: one folder per screen, root layout, manifest
  src/screens/            the screens (Home, My Leads, All Leads, Lead, Account…)
  src/components/         shared UI: tab bar, sidebar, sheets, lists, icons
  src/lib/                API client, routing helpers, install logic (+ tests)
  public/                 icons and iPhone launch screens
  scripts/                service worker build, local preview server
backend/                  the API: logins, leads, staff, photo permissions
  src/                    Express app, models, routes, rules (+ tests)
  scripts/                seed admin, weekly backup, area backfill
  functions/api.js        the same API as a Netlify Function (previews)
deploy/                   API server: setup script, PM2, Nginx site, deploy script
docs/decisions/           why things are the way they are (ADRs)
netlify.toml              build, redirects and headers for Netlify
.github/workflows/        CI, API deploy, weekly database backup
```
</details>

---

## 🛣️ What's next

- [ ] **Full offline saving:** save leads and photos with no signal and upload automatically later (only if staff need it)
- [ ] **Duplicate phone check** when a number is already on file
- [ ] **Clean up abandoned photo uploads** (photos uploaded but never saved with a lead)
- [ ] **Clear message for deactivated accounts** at login (now shows "Wrong email or password")
- [ ] **Hide login timing:** an unknown email answers faster, which reveals which emails exist
- [ ] **Session limit:** logins renew on every app open and never expire on their own
- [ ] **Back from a colleague's lead** should return to All Leads, not My Leads
- [ ] **Company address:** move to `leads.ishaliving.co.in` (best done before everyone installs the app)

<div align="center">
<br/>
<sub>Built for the ISHA Home Automation sales team · <b>Leads by Isha</b></sub>
</div>
