# Staff See and Edit All Leads: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Staff see every lead that isn't in the Bin and can edit any of them; each lead records who edited it last.

**Architecture:** The admin-only gates come off the team list, stats, areas and detail routes. The edit rule becomes "not in the Bin", and edits save `updatedBy`. The existing All Leads screen moves to `/leads/all` and is opened to everyone.

**Tech Stack:** Express + Mongoose (node:test against an in-memory MongoDB); Next.js static export with React and the app's own router.

**Spec:** `docs/superpowers/specs/2026-12-11-staff-see-all-leads-design.md`

## Global Constraints
- Delete, Undo and the Bin stay as they are: staff delete only their own leads, admins delete any; the deleter can undo for 10 minutes; the Bin is admin-only.
- `/users` stays admin-only (it returns emails).
- Don't commit unless the user asks. Local tests use `USE_MEMORY_DB=1` with made-up accounts only.

## Review Focus
1. Staff open a lead that is in the Bin by its URL → still 404 (covered by the existing "a deleted lead is hidden" test).
2. Staff try to edit a lead that is in the Bin → 404 (existing test "a deleted lead cannot be edited").
3. Staff try to delete a colleague's lead after this change → still 403 (existing delete test, keep the assertion).
4. A lead edited by someone whose account was later removed → the page shows "Unknown", not a crash (the frontend uses `?.name || 'Unknown'`).
5. Staff open `/admin/bin` or `/admin/staff` directly → still sent to Home (`AppShell` guard unchanged).

---

### Task 1: Backend: everyone can read and edit any lead; record `updatedBy`

**Files:**
- Modify: `backend/src/models/Lead.js` (add `updatedBy`)
- Modify: `backend/src/routes/leads.js` (`/stats`, `/areas`, `GET /`, `GET /:id`, `PUT /:id`, new `GET /staff`)
- Test: `backend/src/routes/leads.test.js`

**Interfaces:**
- Produces:
  - `GET /api/leads/staff` → `{ staff: [{ id, name }] }` (all users, sorted by name)
  - `GET /api/leads/:id` → `{ lead (createdBy and updatedBy filled in with { name }), canEdit, canDelete }`
  - `GET /api/leads`, `GET /api/leads/stats`, `GET /api/leads/areas`: same shapes as today, open to staff

- [ ] **Step 1: Update and add tests**
  - Rename "areas list: staff see their own counts…" to `areas list: everyone sees the whole team's counts`; assert `mitMine.count === 2`.
  - In "staff can delete their own lead…", change the final `detail.status` to `200` and assert `detail.body.canDelete === false` and `detail.body.canEdit === true`.
  - New `staff see the whole team's list and stats`: priya creates a lead with `ownerName: 'Team Visible'`; `GET /leads?search=Team Visible` as ravi → 200 with 1 item and `createdBy.name === 'Priya'`; `GET /leads/stats` as ravi → 200 and `total` equals the admin's `total`.
  - New `staff can edit a colleague's lead and it records who edited it`: priya creates a lead; ravi `PUT`s it with `remarks: 'Filled in by Ravi'` → 200; ravi `GET`s it → `lead.remarks` is that value, `lead.updatedBy.name === 'Ravi'` and `lead.createdBy.name === 'Priya'`.
  - New `admin can edit any lead`: ravi creates a lead; admin `PUT`s it → 200.
  - New `staff names list has names only`: `GET /leads/staff` as ravi → 200; it includes `{ name: 'Priya' }` and no item has an `email` key.
- [ ] **Step 2: Run `npm test -w backend`.** Expected: the new and changed tests FAIL (403s, no `updatedBy`).
- [ ] **Step 3: Implement**
  - Lead model: `updatedBy: { type: ObjectId, ref: 'User', default: null }`.
  - Drop `requireRole('admin')` from `/stats` and `GET /`; `/areas` matches `live({})` for everyone.
  - `GET /staff` is declared before `/:id`: `User.find().sort({ name: 1 }).select('name').lean()` → map to `{ id, name }`.
  - `GET /:id`: remove the owner check; populate `updatedBy` with `name`; `canEdit: !deleted`.
  - `PUT /:id`: remove the owner check; set `lead.updatedBy = req.user._id` before saving.
  - Update the route comments to match.
- [ ] **Step 4: Run `npm test -w backend`.** Expected: all PASS.

### Task 2: Frontend: All Leads for everyone, and "Last edited"

**Files:**
- Create: `frontend/app/leads/all/page.js` (moved from `frontend/app/admin/leads/page.js`, which is deleted)
- Modify: `frontend/src/components/nav.js`, `frontend/src/components/PageHeader.jsx`, `frontend/src/screens/AllLeads.jsx`, `frontend/src/screens/Home.jsx`, `frontend/src/screens/Account.jsx`, `frontend/src/screens/Bin.jsx`, `frontend/src/screens/LeadDetail.jsx`, `frontend/src/screens/EditLead.jsx`

**Interfaces:**
- Consumes: `GET /leads/staff` → `{ staff: [{ id, name }] }`; `lead.updatedBy?.name`; `lead.updatedAt`.

- [ ] **Step 1:** Move the page to `/leads/all`. Every `/admin/leads` link becomes `/leads/all`, including the `isSection` list in PageHeader and the Bin's `back`.
- [ ] **Step 2:** nav.js: the "All Leads" item goes in for every role, after "New Lead"; Team and Bin stay admin-only.
- [ ] **Step 3:** AllLeads: the staff filter loads from `/leads/staff` (`d.staff`), and its options drop the `(admin)` and `(inactive)` suffixes. The Bin icon shows only when `user.role === 'admin'` (use `useAuth`).
- [ ] **Step 4:** Home: fetch `/leads/stats` for everyone and show "Whole team" for everyone. The phone shortcut grid shows All leads for everyone and Team only for admins. Top areas stays admin-only.
- [ ] **Step 5:** Account: move the "All leads" item out of the admin-only block.
- [ ] **Step 6:** LeadDetail: under the "Added … by X" line, when `lead.updatedBy` is set, show `Last edited {formatDate(lead.updatedAt, true)} by {lead.updatedBy?.name || 'Unknown'}` in the same style.
- [ ] **Step 7:** EditLead: change the `canEdit` false message to `This lead can't be edited`.
- [ ] **Step 8:** Run `npm run lint` and `npm test`. Expected: both pass.

### Task 3: Verify in the browser preview
- [ ] Run `npm run build` (with `TMP`/`TEMP` on D:), start the API on port 5000 with `USE_MEMORY_DB=1` and seeded made-up accounts, then open `isha-pwa-preview` on port 4173. Clear service workers and caches.
- [ ] As a seeded staff member: All Leads is in the nav and lists other staff's leads; the staff filter works; there is no Bin icon. Open a colleague's lead: Edit shows and Delete doesn't. Edit it and save; "Last edited … by <you>" appears.
- [ ] As the seeded admin: All Leads, the Bin icon and the Team shortcut still work.
