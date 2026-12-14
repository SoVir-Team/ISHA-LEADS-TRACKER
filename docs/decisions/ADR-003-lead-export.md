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
