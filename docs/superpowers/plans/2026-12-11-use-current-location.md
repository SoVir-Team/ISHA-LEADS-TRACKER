# "Use my current location" on the lead form — plan

## Context
Staff fill in leads while standing at the site, and typing a full address on a phone is slow and error-prone. Under the **Site address** box on the New Lead and Edit Lead form, add a **Use my current location** button. When tapped, the phone asks for location permission (only then), reads the GPS position, turns it into a street address with **Geoapify** (free plan, key already in `.env`), and puts that address in the box. The box stays fully editable. Free only: Geoapify free tier for the lookup, and a plain Google Maps link (no key) for the Map button.

**Decisions already made (user):**
- If the box already has text: **replace it, and show "Address filled · Undo"**. Undo puts back the old address, area and pin.
- **Fill Area only if it's empty**, using the locality from the lookup, matched to the spelling the app already uses. A chosen Area is never overwritten.
- **Save the GPS pin** with the lead (optional field). The Map button opens the exact pin when there is one, and searches the address text otherwise, as today.

## Design

### API contract (new endpoint)
`GET /api/address?lat=<number>&lng=<number>`. Requires login, like every other route, and the Netlify signature on the VPS, through the existing middleware.
- **200** `{ address: string, area: string }`
  - `address` is one line ("12, MG Road, Manipal, Udupi, Karnataka 576104"), at most 500 characters, without ", India".
  - `area` is the locality (suburb, else city, town or village), normalised and matched to an existing area's spelling. It may be `''`.
- **400** `{ message: 'Invalid location' }` when lat or lng is missing, not a number, or out of range.
- **404** `{ message: 'No address found for this spot. Please type it in.' }`
- **429** when the per-person limit is hit (below).
- **502** `{ message: "Couldn't look up the address. Please type it in." }` on a Geoapify error or a timeout (8 s).
- **503** `{ message: 'Location lookup is not set up' }` when `GEOAPIFY_API_KEY` is missing (local runs without a key, Netlify previews).
- The error shape is the app's existing `{ message }`. The key, the raw Geoapify reply and the coordinates never appear in responses or logs.

### Data model
`Lead.location`: an optional `{ lat, lng }` (numbers; lat −90..90, lng −180..180, no `_id`), default `null`. **"Site location"** means the GPS point where staff stood when they tapped the button, not a guess made from the address.
- `readLeadInput` (`backend/src/routes/leads.js`) accepts `location` as `{lat, lng}` or `null`, and returns 400 "Invalid location" for anything else.
- It only sets `location` when the request includes it, so an edit without it keeps the saved pin.
- The lead detail page and lists return it as they return other fields. Permanent delete removes it with the lead.

### Security and privacy (threat model)
- **Phone → our API:** login required, numbers validated at the boundary.
- **Our API → Geoapify:** a fixed HTTPS host with the URL built on the server from numbers only (no SSRF), the key from the environment only, and an 8 s timeout.
- **Geoapify → us:** the reply is untrusted. Read only string fields, trim them, cap their length, and ignore anything else.
- **Protecting the free quota (3,000 a day):** a per-person limit of 20 lookups per 10 minutes, stored in Mongo with auto-expiry, so it holds across both PM2 copies and the Netlify Function. This copies the `LoginAttempt` pattern in `backend/src/models/LoginAttempt.js`.
- **Privacy:** a customer's site location is personal data.
  - It's collected only when staff tap the button.
  - Only the coordinates go to Geoapify (no names or phone numbers).
  - It's kept and deleted with the lead.
  - The README states this.
- **Attribution:** check Geoapify's free-plan attribution terms and show the required credit under the button (e.g. "Address by Geoapify").

### UI behaviour (apple-design / mobile-native)
- **Button:** below the Site address box, full-width, the secondary `btn-plain` style, with the `pin` icon (NavigationArrow) and the label **Use my current location**.
  - At least 44 px tall, with press feedback on `:active` and no hover-only styling.
- **Ask at the right moment:** the permission prompt appears only when the button is tapped, never on page load.
- **Status inside the button** (no modal): "Finding your location…" → "Looking up the address…", with the existing `Spinner`. The button is disabled while it runs. The rest of the form stays usable.
- **Success:**
  - fill the address
  - fill Area if it's empty
  - store the pin
  - a light `haptic()`
  - a toast "Address filled · Undo" (same pattern as `frontend/src/lib/deleteLead.jsx`). Undo restores the previous address, area and pin.
- **Low accuracy:** if the reading is worse than about 200 m, the toast adds "Location is approximate — please check the address".
- **Errors** (as a toast; nothing typed is lost):
  - **Permission denied:** "Location is blocked. Allow it in your browser settings, or type the address."
  - **Timeout / unavailable:** "Couldn't get your location. Move to an open spot and try again, or type the address."
  - **Lookup failed or not found:** the server's message. The pin is still saved when the GPS reading worked.
- **Browsers without location support:** don't show the button.

## Files

**Backend**
- `backend/src/lib/geoapifyAddress.js` (new): `addressFromGeoapify(result) → { address, area }`, a pure function.
- `backend/src/lib/canonicalArea.js` (new): moves `canonicalArea()` out of `backend/src/routes/leads.js` so the new route and leads share it.
- `backend/src/routes/address.js` (new): the endpoint and the per-person limit.
- `backend/src/models/AddressLookup.js` (new): the auto-expiring limit records, copied from `LoginAttempt`.
- `backend/src/app.js`: mount the route with `api.use('/address', requireAuth, addressRoutes)`.
- `backend/src/models/Lead.js`: add `location`.
- `backend/src/routes/leads.js`: accept `location` and import the shared `canonicalArea`.

**Frontend**
- `frontend/src/lib/currentLocation.js` (new):
  - `getCurrentPosition()`, a promise wrapper with `enableHighAccuracy: true`, a 15 s timeout and `maximumAge: 30000`
  - `locationErrorMessage(code)`, mapping each error code to the messages above
- `frontend/src/lib/maps.js` (new): `mapsHref(lead)`, the pin link if the lead has one, the address search otherwise. It replaces the inline link at `frontend/src/screens/LeadDetail.jsx:176`.
- `frontend/src/components/UseLocationButton.jsx` (new): the button and its states. It calls `onFound({ address, area, location, approximate })` or shows the error.
- `frontend/src/components/LeadForm.jsx`:
  - add `location: null` to `empty`
  - render the button under the address box
  - fill-with-Undo logic, with Area filled only when empty
- `frontend/src/screens/EditLead.jsx`: pass `lead.location` in `initial`.
- `frontend/src/screens/LeadDetail.jsx`: use `mapsHref`.

**Config and docs**
- `.env.example`: placeholder `GEOAPIFY_API_KEY=` (blank), and tidy the stray blank lines.
- `.github/workflows/deploy-api.yml`: pass `GEOAPIFY_API_KEY` from secrets into the `app.env` block, alongside the Cloudinary keys.
- `README.md`:
  - add the feature
  - add the privacy note
  - add the new secret to the setup list
  - add the credit
- `docs/decisions/ADR-002-site-location-geoapify.md`: why Geoapify and why the pin is stored. It's a third-party dependency plus stored personal data.

## Steps (test-first, smallest change each)
1. **Address formatter.** Tests first:
   - a full result gives the expected line and area
   - missing house number or street still works
   - empty or junk input gives `''`
   - ", India" is stripped
   - the result is capped at 500 characters
   - non-string fields are ignored

   Then the code.
2. **Move `canonicalArea`.** Move it to the lib. The existing leads tests must stay green.
3. **Endpoint.** Tests first, in `backend/src/routes/address.test.js`, faking `fetch` only for `api.geoapify.com`:
   - 401 without login
   - 400 for missing, NaN or out-of-range coordinates
   - 503 with no key
   - 200 with the area matched to an existing spelling (e.g. "MIT Campus")
   - 404 when nothing is found
   - 502 on a Geoapify error or timeout
   - 429 after 20 lookups
   - the key never appears in a response

   Then the route, the limit model and the mount.
4. **Lead location.** Tests first, in `leads.test.js`:
   - create with a pin saves it
   - a bad pin gives 400
   - an edit without `location` keeps the pin
   - `null` clears it
   - the detail page returns it

   Then the model and `readLeadInput`.
5. **Frontend helpers.** Tests first (`frontend/src/lib/*.test.js`): `locationErrorMessage` for each code, and `mapsHref` with a pin, without a pin, and with special characters in the address. Then the helpers.
6. **UI.** Add `UseLocationButton`, wire it into `LeadForm` (fill, Undo, Area only if empty) and `EditLead`, and switch `LeadDetail` to `mapsHref`.
7. **Config and docs.** Update `.env.example`, `deploy-api.yml`, the README and ADR-002.
8. **Review, then a final check.** Fix anything found (see Verification).

## Verification
- `npm test` and `npm run lint` pass, and `npm run build` succeeds, with `TMP`/`TEMP` on D:.
- **Local preview:** build, run the API with `USE_MEMORY_DB=1`, made-up accounts and the real `GEOAPIFY_API_KEY` from `.env`, on a separate port if 4173 or 5000 are taken.
  - Sign in as a seeded staff member and open New Lead.
  - Tap the button. The browser pane may not allow real location access, so stub `navigator.geolocation` in the console (for testing only) with a Udupi coordinate. That makes one real Geoapify call.
  - Check that:
    - the address fills in and stays editable
    - Area fills only when it's empty
    - Undo restores the previous values
    - the error messages show for a denied permission and a timeout
    - a saved lead's Map button opens the pin
    - an old lead without a pin still searches the address
- **Worst cases (break-ui):**
  - a very long returned address
  - no area returned
  - tapping the button twice quickly
  - tapping with the address already typed
  - the Edit Lead screen for a lead without a pin
- **After release, on real phones over the live HTTPS site** (an emulator can't show the permission prompt properly): Android Chrome and an iPhone, both in the browser and as the installed app, standing at a real site.
- **Release** happens only when you say so:
  1. add the `GEOAPIFY_API_KEY` secret in GitHub → Settings → Environments → production
  2. commit on `main`
  3. merge to `production`
  4. watch Deploy API and check the health endpoint

## Noticed, not in scope
- `frontend/app/globals.css:204`: `.btn-plain:hover` / `.btn-soft:hover` aren't wrapped in `@media (hover: hover)`, so on phones the hover colour can stick after a tap. The new button uses `btn-plain`, so this will show there. It's a one-line separate fix, offered after this feature.

## Skills (from CLAUDE.md)
- **Used for this plan:**
  - `agent-skills-addy:api-and-interface-design`: the endpoint contract and error codes
  - `mattpocock-skills:domain-modeling`: "site location" as an optional pin, separate from the address
  - `agent-skills-addy:security-and-hardening`: threat model, quota limit, privacy, secrets
  - `emilkowalski-skills:apple-design`: ask permission on tap, status in the button, Undo instead of a confirm
  - `emilkowalski-skills:mobile-native`: touch feedback, real-device testing
  - the `superpowers:brainstorming` approach (questions and decisions above)
  - `superpowers:writing-plans` structure
- **To load while building:**
  - `superpowers:test-driven-development` and `ponytail:ponytail` for steps 1–6
  - `vercel-agent-skills:react-best-practices` for the button and form state
  - `emilkowalski-skills:break-ui` and `vercel-agent-skills:web-design-guidelines` for UI checks
  - `superpowers:systematic-debugging` if anything fails
  - `agent-skills-addy:documentation-and-adrs` for the README and ADR-002
  - `security-audit-skill:security-audit`, `ponytail:ponytail-review` and `superpowers:requesting-code-review` for review
  - `superpowers:verification-before-completion` before calling it done
  - `superpowers:finishing-a-development-branch` at commit time
- **Execution:** subagent-driven (as last time), one task per step group, each reviewed, plus a final whole-change review. Nothing is committed or pushed until you ask.
