# ADR-003: Export leads to Excel and PDF, made in the app, with a record of each export

## Status
Accepted

## Date
2026-12-14

## Context
- Staff need the leads they have filtered outside the app: an Excel file, and a PDF call sheet to print or send.
- It must work on Android, iPhone and desktop, with names and addresses in any script, at no running cost.
- An export takes customers' names and phone numbers out of the app.

## Decision
- **Export** on My Leads and All Leads, using the filters on screen.
- `POST /api/leads/export` returns the matching leads (up to 1000) and writes an `ExportLog`. The list screens and export share the same filter code.
- The **file is made in the app**: nothing is stored on a server, and the libraries (`exceljs`, `jspdf`) load only on Export.
- **PDF pages are drawn on a canvas** and placed in the PDF as pictures, so the phone's text engine handles every script.
- **Export history** (admin only) shows who exported, when, how many and with which filters. Kept for a year. It never holds the leads.
- Any signed-in person may export what they can see; 10 exports per 10 minutes each.

## Alternatives Considered
- **The browser's Print → Save as PDF:** no library, but not dependable in an installed iPhone app. Rejected.
- **A text PDF with an embedded font:** searchable, but the PDF libraries don't shape Indian scripts properly. Rejected.
- **SheetJS (`xlsx` on npm):** the npm version is old and has known flaws. Rejected.
- **write-excel-file:** small, but has no real clickable links.

## Consequences
- Text in the PDF can't be searched or copied; the Excel file has the text.
- `exceljs` asks for an old `unzipper` with a known flaw, which CI's `npm audit` refuses. The root `package.json` overrides it to 0.12.5; the app loads exceljs's browser bundle, which doesn't use it. Drop the override once exceljs updates.
- The record covers the Export button. It can't stop someone copying data from the screens.
- Android's Chrome may not offer to share spreadsheets; staff download the file and attach it.

## Update (2026-12-15): date range, confirmation, share fallback, PDF layout
- **Date range.** My Leads got the same From/To filter as All Leads (shared `DateRangeBar`), by the day the lead was added. The server reads it for lists and exports (`backend/src/lib/dateRange.js`).
- **Limit.** Staff must give both dates, at most 31 days apart, enforced on the server, so a bulk copy of all history is not one tap away. The admin may export any range; the export history records the range.
- **Confirmation.** Export first asks "Are you sure you want the data from ... to ...?" (leads, dates, filters), then the format.
- **Share.** Some browsers accept `canShare` and then refuse `share()` (for example for spreadsheets). Any refusal now falls back to downloading the file, with a note, instead of an error.
- **PDF.** The call sheet became a table report (header, repeated column headings, shaded rows, page numbers). It is still drawn on a canvas so Kannada works; the writing lines for notes were dropped to keep it compact.

## Update (2026-12-15, later): default range and dropdown filters
- **No forced date step.** Staff who have chosen no dates go straight to the confirmation with the **last 30 days** filled in (a "Change dates" link is there). The server rule is unchanged: the client always sends the range it shows, and the server still refuses a staff export without both dates or over 31 days. A range over the limit offers "Use the latest 31 days" instead of trimming silently. The lead count shown is for the exported range, fetched separately when it differs from the page's.
- **Filters as dropdowns.** The three stacked chip rows became one row of buttons (Status, Date, Area, plus Collected by on All Leads; `LeadFilters` / `FilterMenu`). Each shows its chosen value and turns dark while on, so a filter is never active out of sight. Phones get a bottom sheet, laptops a small popover. Filters stay in the address, so Back keeps them.
