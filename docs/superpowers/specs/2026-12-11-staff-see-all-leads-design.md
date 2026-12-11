# Staff see and edit all leads: design (short)

## Why
Staff often find a lead a colleague started but left incomplete (no area, missing remarks or photos). They should be able to find any lead and fill in the gaps, instead of asking the creator or the admin.

## Goals
- Staff see every lead that isn't in the Bin: the team list, team numbers, areas and the lead's page.
- Anyone signed in (staff or admin) can edit and save any lead that isn't in the Bin. Admins can't edit other people's leads today, so this fixes that too.
- The lead's page shows who added it (it already does) and who edited it last.

## Non-goals
- No change to delete, Undo or the Bin: staff delete only their own leads, admins delete any; whoever deleted a lead can Undo it for 10 minutes; the Bin stays admin-only.
- No full edit history, only the last editor.
- The Team screen, adding staff and staff emails stay admin-only.

## Approaches
1. **Open All Leads to staff (chosen):** staff get the existing All Leads screen with the team numbers and the staff filter. My Leads and "Your numbers" stay. Smallest change, because the screen already exists.
2. **My Leads shows everyone:** one list for staff. Rejected because staff lose the quick view of their own leads.

## Design
**Backend (`backend/src/routes/leads.js`, `lib/leadRules.js`, `models/Lead.js`)**
- `GET /leads` (team list) and `GET /leads/stats`: open to all signed-in users (drop `requireRole('admin')`).
- `GET /leads/areas`: everyone's areas for everyone.
- `GET /leads/:id`: anyone can open a lead that isn't in the Bin; only the admin can open one that is (unchanged). `canEdit` = not in the Bin.
- `PUT /leads/:id`: anyone can edit a lead that isn't in the Bin; it saves `updatedBy = current user`.
- New `updatedBy` field on Lead (ref User, default null). The detail route fills in its name.
- New `GET /leads/staff`: `[{ id, name }]` of all users, for the staff filter. `/users` stays admin-only because it returns emails. *(My call.)*

**Frontend**
- The All Leads screen moves from `/admin/leads` to `/leads/all` (`/admin/*` is admin-only in `AppShell`). Nav: "All Leads" for everyone. The Bin icon on it shows for admins only. Links in Home, Account, PageHeader and Bin are updated. *(My call: no redirect left at `/admin/leads`; it was only ever an admin bookmark.)*
- All Leads loads the staff filter from `/leads/staff`.
- Home: "Whole team" numbers and the All Leads shortcut for everyone. Top areas, Team and Bin shortcuts stay admin-only. *(My call.)*
- Lead page: "Last edited … by Y" under "Added … by X" when `updatedBy` is set. The Edit button shows for any lead that isn't in the Bin.
- EditLead: the error "You can only edit your own leads" becomes a generic "This lead can't be edited".

## Left to the builder
Exact wording and placement of the "Last edited" line; test layout.
