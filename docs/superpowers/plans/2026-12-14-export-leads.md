# Export leads to Excel and PDF

## Context
No export exists today (checked code, git history and both branches). Staff need to take the leads they've filtered and use them outside the app: an Excel file, or a printable PDF call sheet. Exports carry customer names and phone numbers out of the app, so each one is recorded and only admins can see that record. The previous plan in this file (Maps button) is finished and replaced.

## Where it goes
| Page | Change |
|---|---|
| My Leads | **Export** button in the header, next to **+** |
| All Leads | **Export** button in the header, next to Bin |
| New admin page **Export history** | who, when, how many, which filters |
| Account and desktop sidebar (admin) | link to Export history |

Home, the lead page, forms and Bin don't change.

## What staff do
1. Filter and search as usual, then tap **Export**.
2. A sheet shows the count and the filters being used, for example "23 leads - Follow-up, Kundapura", with two buttons: **Excel file** and **PDF file**.
3. The app makes the file ("Preparing page 3 of 6…" for long PDFs).
4. Then **Download**, and **Share** where the phone can share that file.

## Both formats follow the filters
| Page | Filters carried into Excel and PDF |
|---|---|
| My Leads | search, status, area |
| All Leads | search, collected by, status, area, date from and to |

Any combination works, all pages of the result are included (not just the 20 on screen), and with no filters you get everything. Newest first, so S.No. matches the screen. The file name and header say which filters were used.

## Every screen size and device
- **Real files on every device.** The PDF is made inside the app, not through the phone's print screen (which is unconfirmed on installed iPhone apps). So Android, iPhone and desktop behave the same.
- **Any language.** PDF pages are drawn with the phone's own text engine, so Kannada and other scripts come out right with no extra fonts. The trade-off: text in the PDF can't be searched or copied. The Excel file has the text.
- **Layout:** checked at 320, 375, 768, 1024 and 1440 px wide. On phones the header button is an icon; on desktop it says Export. The sheet is a bottom sheet on phones and a dialog on larger screens (existing `Sheet`).
- **Getting the file out:**

| Device | PDF | Excel |
|---|---|---|
| Android | Share or Download | Download, then attach from Downloads. Chrome may not offer Share for spreadsheets |
| iPhone | Share (WhatsApp, Mail, Save to Files) | Share, same choices |
| Desktop | Download | Download |

The app asks the phone what it can share (`navigator.canShare`) and only shows **Share** when it can. These device rows are what I expect, not yet tested; see Verification.

## File contents
**Excel** (`Leads - Kundapura - Follow-up - 14 Dec 2026.xlsx`):
- Row 1: `ISHA confidential - exported by <name> on <date> - <filters>`. Row 2: headers. Both frozen.
- Columns: S.No., Owner, Phone, Area, Address, Status, Remarks, Date added, Collected by, Map, Open in app.
- Phone is text, Date added is a real date, long text wraps, widths set, no photos.
- Map and Open in app are real clickable links. Map opens the saved pin, else searches the address.

**PDF call sheet** (same name, `.pdf`): A4, grouped by area (A-Z, "No area" last). Each lead has S.No., owner, phone, status, address, remarks and lines for notes; phone and map are tappable. Every page has the confidential line and page number. Long names and addresses wrap, and a lead is never split across two pages.

## Server (API)
### `POST /api/leads/export` (any signed-in user)
`POST`, because it writes the history record. Declared before `/:id` in `backend/src/routes/leads.js`.
- Body: `{ scope: 'mine' | 'all', format: 'xlsx' | 'pdf', search?, staff?, status?, area?, from?, to? }`
- 200: `{ items: [{ _id, ownerName, phone, area, address, status, remarks, createdAt, location, createdBy: { name } }], total, exportedBy, exportedAt }`
- Errors use the app's `{ message }`:
  - 400: bad `scope`, `format` or date
  - 404: nothing matches
  - 413: more than **1000** leads ("Narrow the filters"), never a silently cut file
  - 429: more than **10** exports in 10 minutes
- Every value is turned into a string before use, so no query objects reach MongoDB.
- **Same filters as the screens:** move the filter building out of `GET /mine` and `GET /` into `mineFilter(user, query)` and `allFilter(query)`. The list routes and export share them, and `live()` keeps Bin leads out.
- `scope: 'mine'` is always the signed-in user's own leads; a `staff` value can't change it.

### History record: `backend/src/models/ExportLog.js` (new)
`{ user, userName, scope, format, filters, count, createdAt }`, deleted automatically after 365 days. It stores counts and filters, never the lead data. The 10-per-10-minutes limit counts these records (same pattern as `AddressLookup`).

### `GET /api/exports?page=` (admin only)
New `backend/src/routes/exports.js`, mounted with `requireAuth, requireRole('admin')`. Returns `{ items, total, page, pages }`, 20 per page, newest first.

## App (frontend)
| File | Job |
|---|---|
| `src/lib/exportData.js` (new, pure) | `exportRows(items, origin)`, `exportFileName(filters, date, ext)`, `describeFilters(filters)`, `groupByArea(items)` |
| `src/lib/excelFile.js` (new) | rows -> `.xlsx` Blob with `exceljs` |
| `src/lib/pdfFile.js` (new) | `layoutPages(groups, measure)` (pure) and `pdfBlob(...)`: draws each page on a canvas, assembles with `jspdf` |
| `src/lib/saveFile.js` (new) | `downloadBlob(blob, name)`, `canShareFile(file)`, `shareFile(file)` |
| `src/components/ExportSheet.jsx` (new) | button plus sheet, using the existing `Sheet` |
| `src/screens/ExportHistory.jsx`, `app/admin/exports/page.js` (new) | admin list; `AppShell` already blocks `/admin/*` for staff |
| `src/screens/MyLeads.jsx`, `AllLeads.jsx` | add `<ExportSheet scope filters total />` to header `actions` |
| `src/components/nav.js`, `screens/Account.jsx` | admin link |

Reused: `api()` (`lib/api.js`), `mapsHref` (`lib/location.js`), `leadHref` (`lib/router.jsx`), `formatDate`, `Sheet`, `PageHeader`, `Pagination`, `EmptyState`, `Icon` (`download`, `share`).

Details that matter:
- **Share and Download are a second tap.** Phones only open the share sheet straight from a tap, so the file is built first.
- **Staff-typed text is always written as a plain value,** never a formula, so a name starting with `=` can't run.
- **New packages:** `exceljs` (MIT; real clickable links) and `jspdf` (MIT). Both are loaded only on Export and left out of the offline cache (`scripts/build-sw.mjs`), so ordinary use isn't heavier. Export needs a connection anyway. Before adding them, check install scripts and run `npm audit`. `exceljs` hasn't been updated since 2024; if the audit shows a real problem, I stop and ask you.
- Read the Next.js guide in `node_modules/next/dist/docs/` before adding the page (`frontend/AGENTS.md`).

## Build order (each step: failing test, code, pass)
Copy this plan to `docs/superpowers/plans/2026-12-14-export-leads.md` first.
1. **Shared filters.** Refactor only; existing list tests stay green. Add a test that export and list return the same leads for each filter and for filters combined.
2. **ExportLog + export route.** Tests in `leads.test.js`: auth, `mine` vs `all`, Bin excluded, 400/404/413/429, object values in the body, one record per successful export and none on failure.
3. **History route.** `exports.test.js`: staff 403, admin sees newest first, paging.
4. **`exportData.js`.** Tests: column order, phone as string, pin vs address link, filter description and file name (with `/\:*?"<>|` removed), area grouping.
5. **Excel file.** Test by reading the Blob back: frozen rows, phone text, real date, both links, a `=` name stays text.
6. **PDF file.** Tests for `layoutPages`: wrapping, no split lead, page count, 0/1/1000 leads. Drawing is checked in the browser.
7. **`saveFile.js`, export sheet, the two buttons.**
8. **History page and links.**
9. **Docs:** README section and `docs/decisions/ADR-003-lead-export.md`.

## Why existing features stay safe
- No change to the Lead model or to any existing route's response.
- The one refactor (shared filters) is covered by existing tests plus the new same-result test.
- List screens only gain a header button. Print CSS applies only while the call sheet is open.
- The new collection is additive, so nothing to migrate.
- Releasing touches `backend/`, so merging to `production` deploys both the API and the website. For the first minute or two, Export may show "Not found" until the API is up.
- The serial-number change is still uncommitted; this builds on top of it. Nothing is committed, pushed or deployed until you say so.

## Skills used while building
`superpowers:test-driven-development`, `ponytail:ponytail`, `agent-skills-addy:api-and-interface-design`, `agent-skills-addy:security-and-hardening`, `mattpocock-skills:domain-modeling` (ExportLog), `emilkowalski-skills:apple-design`, `agent-skills-addy:frontend-ui-engineering`, `emilkowalski-skills:mobile-native`; then `ponytail:ponytail-review` and `superpowers:verification-before-completion`.

## Verification
1. `npm test` and `npm run lint` pass; `npm run build`.
2. Run the API with `USE_MEMORY_DB=1 DEMO_LEADS=25` and a made-up admin, on spare ports if 5000 or 4173 are busy. Add a Kannada name, a very long address and a name starting with `=`.
3. In the browser at 320, 375, 768, 1024 and 1440 px, light and dark:
   - On both pages, export Excel **and** PDF with no filter, each filter alone and several combined; the lead count and names match the screen.
   - Open the `.xlsx` and check rows, frozen header and links. Open the PDF and look at every page.
   - A 1000-lead export finishes; over 1000 shows "Narrow the filters"; no matches disables Export; offline shows a clear message.
   - Admin sees the records; staff can't open Export history.
   - Delete and undo, filters and paging still work.
4. **On real phones. I can't do this from here, so the feature isn't "done" until you have.**
   - Android: connect by USB with port forwarding, so the phone treats the local app as secure and Share works.
   - iPhone: needs an `https` address. Either test on the live site right after release, or tell me to set up a temporary tunnel.
   - On each: download and share both files, open them, tap the phone and map links.
