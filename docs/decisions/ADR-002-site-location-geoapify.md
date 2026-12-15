# ADR-002: Fill the site address from GPS with Geoapify, and keep the GPS point

## Status
Accepted

## Date
2026-12-11

## Context
- Staff add leads standing at the site, and typing a full address on a phone is slow and often wrong.
- The phone can give its GPS position (only after the person allows it), but a GPS position is just two numbers. Turning it into a street address ("reverse geocoding") needs an outside service.
- Constraints: no new running cost, keys never in the app, and an address staff can still correct.

## Decision
- A **📍 Use my current location** button under Site address reads the GPS position when tapped.
- Our API (`GET /api/address?lat=&lng=`, login required) asks **Geoapify** for the address. The key lives only on the server (`GEOAPIFY_API_KEY`).
- The address goes into the normal, editable address box. Area is filled only if empty.
- The GPS point is saved on the lead as optional `location { lat, lng }`. The Map button opens that exact point; leads without it search by address.
- Each person is limited to 20 lookups per 10 minutes (stored in MongoDB, because several copies of the API run).

## Alternatives Considered
- **Google Maps Geocoding:** best data, but needs a billing account. Rejected: paid.
- **OpenStreetMap Nominatim (public server):** free, but its usage policy discourages app use and allows 1 request a second. Rejected: policy risk.
- **LocationIQ:** 5,000 a day free, but the free plan requires a visible link-back and has stricter terms for business use.
- **BigDataCloud (in-browser):** free and keyless, but only gives the city, not the street. Rejected: not useful for a site address.
- **Only fill the GPS numbers, no lookup:** free and simple, but staff can't read coordinates. Kept only as the fallback: the pin is saved even when the lookup fails.

## Consequences
- Free up to 3,000 lookups a day; the per-person limit stops one phone from using that up.
- Only coordinates are sent to Geoapify. Site location is the customer's personal data: collected only on tap, stored with the lead, deleted with it.
- If Geoapify is down or the key is missing, staff see a clear message and type the address as before.
- Geoapify's free plan asks for credit; the form shows "Address lookup by Geoapify".

## Update (2026-12-14): pin from Google Maps, no Remove pin
- A **Maps** button opens Google Maps as a plain link. Staff copy a point there and paste it back, and it goes through the same lookup as GPS. This covers sites with no network: the pin can be set later from the office.
- **"Site location" now means the point staff chose**: either where they stood (GPS) or a point they picked in Google Maps.
- There is no Remove pin. Tapping Current location or Maps again replaces the pin, and the newest point is kept even if the address lookup fails.
- Rejected: an embedded Google map (needs a billing account) and an embedded Geoapify map (free, but less local detail than Google Maps for finding a place from memory).
- Only coordinates go to Geoapify, as before. Pasted text is parsed on the phone; nothing else is sent.

## Update (2026-12-15): Plus Codes
- Some Android phones show a place's address and Plus Code in Google Maps but no coordinates. The paste box now takes a Plus Code too.
- A Plus Code is turned into coordinates by arithmetic (`backend/src/lib/plusCode.js`), no library. A short code (`8PJQ+MMQ Udupi`) needs a nearby point, so the **town name** is sent to Geoapify; this is the one thing besides coordinates that goes to it.
- Rejected: geocoding a pasted address, which can land streets away.

## Update (2026-12-15): Share links
- Staff found the numbers and the Plus Code hard to copy, and Google often shows only a place's address. **Share, Copy link** is the same on Android, iPhone, Windows and Mac, so the paste box now takes the link.
- The server opens the link (`GET /api/address/maps-link`). This is a server-side fetch of a pasted URL, so only https `maps.app.goo.gl`, `maps.google.com` and `google.com/maps` addresses are allowed, redirects are followed by hand (max 5, 4 s each), nothing outside those hosts is contacted, and the same 20-per-10-minutes limit applies. Nothing about the lead is sent to Google.
- Link kinds: a dropped pin (numbers in the link) is used at once; a named place gives its centre and the app asks first; a link with only a Plus Code and town is placed like a pasted short Plus Code.
- Rejected: Android "share to app" (Android only), reading the clipboard when staff return (blocked or prompting on iPhone and Safari), and Apple Maps links.
