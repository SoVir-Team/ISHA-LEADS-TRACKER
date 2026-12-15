import { Router } from 'express';
import AddressLookup, { LOOKUPS_PER_WINDOW } from '../models/AddressLookup.js';
import { addressFromGeoapify } from '../lib/geoapifyAddress.js';
import { canonicalArea } from '../lib/canonicalArea.js';
import { normalizeArea } from '../lib/leadRules.js';
import { isPlusCode, isShort, plusCodePoint } from '../lib/plusCode.js';
import { MapsLinkError, resolveMapsLink } from '../lib/mapsLink.js';

const router = Router();
const TIMEOUT_MS = 8000;

// A coordinate from the query string, or null if it isn't a number in range.
function coord(value, limit) {
  const s = String(value ?? '').trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && Math.abs(n) <= limit ? n : null;
}

// Counts this Geoapify lookup against the person's limit.
// Record first, then count the lookups up to this one, so requests sent all at once can't slip past together.
async function overLimit(user) {
  const mine = await AddressLookup.create({ user: user._id });
  return (await AddressLookup.countDocuments({ user: user._id, _id: { $lte: mine._id } })) > LOOKUPS_PER_WINDOW;
}
const TOO_MANY = 'Too many location lookups. Please wait a few minutes or type the address.';

// The results list from one Geoapify call. Throws if it fails or times out.
async function geoapify(path, params) {
  const url = new URL(`https://api.geoapify.com/v1/geocode/${path}`);
  url.search = new URLSearchParams({ ...params, format: 'json', lang: 'en', apiKey: process.env.GEOAPIFY_API_KEY });
  const reply = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!reply.ok) throw new Error(`Geoapify replied ${reply.status}`);
  const { results } = await reply.json();
  return Array.isArray(results) ? results : [];
}
const logFailure = (err) => console.error('Address lookup failed:', err.name, err.message.replace(process.env.GEOAPIFY_API_KEY, '***'));

const NOT_SET_UP = { message: 'Location lookup is not set up' };

// Where a short Plus Code is, using the town written beside it. Only the town goes to Geoapify.
async function pointOfShortCode(code, town) {
  let results;
  try {
    results = await geoapify('search', { text: town, limit: '1', filter: 'countrycode:in' });
  } catch (err) {
    logFailure(err);
    throw new MapsLinkError(502, "Couldn't place the Plus Code. Please try again.");
  }
  const { lat, lon } = results[0] ?? {};
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new MapsLinkError(404, `Couldn't find "${town}". Paste coordinates instead.`);
  return plusCodePoint(code, { lat, lng: lon });
}

const sendError = (res, err) => {
  if (err instanceof MapsLinkError) return res.status(err.status).json({ message: err.message });
  throw err;
};

// GET /api/address/plus-code?code=8PJQ+MMQ&near=Udupi, Karnataka -> { lat, lng }
router.get('/plus-code', async (req, res) => {
  // A "+" that a proxy passed on unencoded arrives as a space.
  const code = String(req.query.code ?? '').trim().replace(/ /g, '+');
  if (!isPlusCode(code)) return res.status(400).json({ message: "That doesn't look like a Plus Code" });
  if (!isShort(code)) return res.json(plusCodePoint(code));

  const town = String(req.query.near ?? '').trim().slice(0, 100);
  if (!town) return res.status(400).json({ message: 'Copy the code with the town name, like 8PJQ+MMQ Udupi' });
  if (!process.env.GEOAPIFY_API_KEY) return res.status(503).json(NOT_SET_UP);
  if (await overLimit(req.user)) return res.status(429).json({ message: TOO_MANY });
  try {
    res.json(await pointOfShortCode(code, town));
  } catch (err) {
    sendError(res, err);
  }
});

// GET /api/address/maps-link?url=<a Google Maps link> -> { lat, lng, kind: 'pin' | 'place', name }
// A "pin" is a spot someone chose; a "place" is a named place, which can be a whole village, so the
// app asks before using it. Only Google Maps addresses are ever opened (lib/mapsLink.js).
router.get('/maps-link', async (req, res) => {
  if (await overLimit(req.user)) return res.status(429).json({ message: TOO_MANY });
  try {
    const found = await resolveMapsLink(String(req.query.url ?? '').slice(0, 500));
    if (!found.plusCode) return res.json(found);

    // Only a Plus Code and an address: the town written in it places the code.
    if (!found.near) throw new MapsLinkError(404, "Couldn't find a spot in that link. Press and hold the exact spot in Google Maps, then tap Share and Copy link.");
    if (!process.env.GEOAPIFY_API_KEY) return res.status(503).json(NOT_SET_UP);
    res.json({ ...(await pointOfShortCode(found.plusCode, found.near)), kind: 'place', name: found.name });
  } catch (err) {
    sendError(res, err);
  }
});

// GET /api/address?lat=..&lng=.. -> { address, area }
// Only the two numbers are sent to Geoapify. They are not logged or stored here.
router.get('/', async (req, res) => {
  const lat = coord(req.query.lat, 90);
  const lng = coord(req.query.lng, 180);
  if (lat === null || lng === null) return res.status(400).json({ message: 'Invalid location' });

  if (!process.env.GEOAPIFY_API_KEY) return res.status(503).json(NOT_SET_UP);
  if (await overLimit(req.user)) return res.status(429).json({ message: TOO_MANY });

  let results;
  try {
    results = await geoapify('reverse', { lat: String(lat), lon: String(lng) });
  } catch (err) {
    logFailure(err);
    return res.status(502).json({ message: "Couldn't look up the address. Please type it in." });
  }

  const { address, area } = addressFromGeoapify(results[0] ?? null);
  if (!address) return res.status(404).json({ message: 'No address found for this spot. Please type it in.' });
  res.json({ address, area: await canonicalArea(normalizeArea(area)) });
});

export default router;
