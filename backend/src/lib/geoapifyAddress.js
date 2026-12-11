// Turns one Geoapify reverse-geocoding result into a single address line and an area.
// The reply comes from outside, so only plain strings are used and everything is capped.

const text = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');

export function addressFromGeoapify(result) {
  const r = result && typeof result === 'object' ? result : {};
  const locality = text(r.city) || text(r.town) || text(r.village);
  const county = text(r.county);
  const parts = [
    text(r.name),
    [text(r.housenumber), text(r.street)].filter(Boolean).join(' '),
    text(r.suburb),
    locality,
    // "Udupi taluku" adds nothing after "Udupi"; "Udupi" after "Manipal" does.
    county && !(locality && county.toLowerCase().includes(locality.toLowerCase())) ? county : '',
    [text(r.state), text(r.postcode)].filter(Boolean).join(' '),
  ];
  const seen = new Set();
  const address = parts
    .filter((p) => p && !seen.has(p.toLowerCase()) && seen.add(p.toLowerCase()))
    .join(', ')
    .slice(0, 500);
  return { address, area: (text(r.suburb) || locality).slice(0, 60) };
}
