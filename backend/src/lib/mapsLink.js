// Reads a spot out of a Google Maps link, and follows a short share link (maps.app.goo.gl) to where it leads.
// Staff paste these links, so the only addresses ever opened are Google Maps ones, over https.
import { isPlusCode } from './plusCode.js';

export class MapsLinkError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const SHORT_HOST = 'maps.app.goo.gl';
const NO_SPOT = 'Press and hold the exact spot in Google Maps, then tap Share and Copy link.';
const HOP_HEADERS = { 'user-agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Mobile Safari/537.36' };

const round = (n) => Math.round(n * 1e6) / 1e6;
const NUM = '-?\\d{1,3}(?:\\.\\d+)?';
const PAIR = new RegExp(`^(${NUM})\\s*[,+\\s]\\s*(${NUM})$`);
const AT = /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/;
const PLACE_SPOT = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/;
// "XHPR+4MV+Fountain+Park,+Bengaluru": the code's own "+" and the spaces both arrive as "+".
const PLUS_AT_START = /^((?:[2-9CFGHJMPQRVWX]{4}){1,2})\+([2-9CFGHJMPQRVWX]{2,3})(?:\+|%20|,|$)(.*)$/i;

const decode = (s) => {
  try { return decodeURIComponent(s.replace(/\+/g, ' ')) } catch { return s }
};

function point(lat, lng, kind, name = '') {
  lat = Number(lat);
  lng = Number(lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) return null;
  return { lat: round(lat), lng: round(lng), kind, name };
}

// { lat, lng, kind: 'pin' | 'place', name } for a link that holds a spot,
// { kind: 'place', plusCode, near, name } for one that holds only a Plus Code and an address, else null.
// A "pin" is a spot someone chose; a "place" is a named place, which may be a whole village.
export function pointFromMapsUrl(href) {
  let u;
  try { u = new URL(href) } catch { return null }

  const label = decode(u.pathname.match(/\/maps\/(?:place|search)\/([^/]+)/)?.[1] ?? '');
  const labelPair = label.match(PAIR);
  const spot = u.pathname.match(PLACE_SPOT) ?? u.pathname.match(AT); // the place's own spot, else where the map was centred

  const typed = ['q', 'query', 'll'].map((k) => u.searchParams.get(k)).find(Boolean)?.trim().match(PAIR);
  if (typed) return point(typed[1], typed[2], 'pin');

  // On a computer a dropped pin is named by its numbers or its degrees.
  if (labelPair || /\d\s*°/.test(label)) {
    const c = labelPair ?? spot;
    return c ? point(c[1], c[2], 'pin') : null;
  }
  if (spot) return point(spot[1], spot[2], 'place', label);

  const code = u.search.match(/[?&]q=([^&]*)/)?.[1]?.match(PLUS_AT_START);
  if (code && isPlusCode(`${code[1]}+${code[2]}`)) {
    const parts = decode(code[3]).split(',').map((p) => p.trim()).filter(Boolean);
    return { kind: 'place', plusCode: `${code[1]}+${code[2]}`.toUpperCase(), near: parts.slice(-2).join(', '), name: parts[0] ?? '' };
  }
  return null;
}

// Only https Google Maps addresses, with no login part, odd port or look-alike host.
function allowed(u) {
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return false;
  if (u.hostname === SHORT_HOST || u.hostname === 'maps.google.com') return true;
  return /^(?:www\.)?google\.(?:com|co\.in)$/.test(u.hostname) && /^\/maps(?:[/?]|$)/.test(u.pathname);
}

function checked(href) {
  try {
    const u = new URL(href);
    return allowed(u) ? u : null;
  } catch {
    return null;
  }
}

// What a pasted Google Maps link points to (see pointFromMapsUrl). Short links are followed by hand, one
// redirect at a time, so none can lead us anywhere but Google Maps; we stop as soon as the spot shows up.
export async function resolveMapsLink(href, { fetchFn = fetch, maxHops = 5, timeoutMs = 4000 } = {}) {
  let url = checked(String(href ?? '').trim());
  if (!url) throw new MapsLinkError(400, "That isn't a Google Maps link");

  for (let hop = 0; hop < maxHops; hop++) {
    const found = pointFromMapsUrl(url.href);
    if (found) return found;

    let reply;
    try {
      reply = await fetchFn(url, { redirect: 'manual', headers: HOP_HEADERS, signal: AbortSignal.timeout(timeoutMs) });
      await reply.body?.cancel(); // only the headers matter
    } catch {
      throw new MapsLinkError(502, "Couldn't open the link. Please try again.");
    }
    const next = reply.status >= 300 && reply.status < 400 && reply.headers.get('location');
    if (!next) break;
    url = checked(new URL(next, url).href);
    if (!url) break;
  }
  throw new MapsLinkError(404, `Couldn't find a spot in that link. ${NO_SPOT}`);
}
