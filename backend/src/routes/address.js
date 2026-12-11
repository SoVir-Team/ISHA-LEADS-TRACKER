import { Router } from 'express';
import AddressLookup, { LOOKUPS_PER_WINDOW } from '../models/AddressLookup.js';
import { addressFromGeoapify } from '../lib/geoapifyAddress.js';
import { canonicalArea } from '../lib/canonicalArea.js';
import { normalizeArea } from '../lib/leadRules.js';

const router = Router();
const TIMEOUT_MS = 8000;

// A coordinate from the query string, or null if it isn't a number in range.
function coord(value, limit) {
  const s = String(value ?? '').trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && Math.abs(n) <= limit ? n : null;
}

// GET /api/address?lat=..&lng=.. -> { address, area }
// Only the two numbers are sent to Geoapify. They are not logged or stored here.
router.get('/', async (req, res) => {
  const lat = coord(req.query.lat, 90);
  const lng = coord(req.query.lng, 180);
  if (lat === null || lng === null) return res.status(400).json({ message: 'Invalid location' });

  const key = process.env.GEOAPIFY_API_KEY;
  if (!key) return res.status(503).json({ message: 'Location lookup is not set up' });

  // Record first, then count the lookups up to this one, so requests sent all at once can't slip past together.
  const mine = await AddressLookup.create({ user: req.user._id });
  if ((await AddressLookup.countDocuments({ user: req.user._id, _id: { $lte: mine._id } })) > LOOKUPS_PER_WINDOW) {
    return res.status(429).json({ message: 'Too many location lookups. Please wait a few minutes or type the address.' });
  }

  const url = new URL('https://api.geoapify.com/v1/geocode/reverse');
  url.search = new URLSearchParams({ lat: String(lat), lon: String(lng), format: 'json', lang: 'en', apiKey: key });

  let results;
  try {
    const reply = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!reply.ok) throw new Error(`Geoapify replied ${reply.status}`);
    ({ results } = await reply.json());
  } catch (err) {
    console.error('Address lookup failed:', err.name, err.message.replace(key, '***'));
    return res.status(502).json({ message: "Couldn't look up the address. Please type it in." });
  }

  const { address, area } = addressFromGeoapify(Array.isArray(results) ? results[0] : null);
  if (!address) return res.status(404).json({ message: 'No address found for this spot. Please type it in.' });
  res.json({ address, area: await canonicalArea(normalizeArea(area)) });
});

export default router;
