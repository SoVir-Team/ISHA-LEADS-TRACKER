// Plus Codes (Open Location Code), the short codes Google Maps shows for a spot, e.g. "8PJQ+MMQ".
// A code is coordinates written another way, so turning it back is only arithmetic.
const DIGITS = '23456789CFGHJMPQRVWX';
const SHAPE = /^(?:[2-9CFGHJMPQRVWX]{4}){1,2}\+[2-9CFGHJMPQRVWX]{2,3}$/;

export const isShort = (code) => code.indexOf('+') === 4;

export function isPlusCode(value) {
  const code = String(value).toUpperCase();
  // A full code's first two characters can't go past the poles or the date line.
  return SHAPE.test(code) && (isShort(code) || (DIGITS.indexOf(code[0]) < 9 && DIGITS.indexOf(code[1]) < 18));
}

const round = (n) => Math.round(n * 1e6) / 1e6; // the same 6 decimals as a GPS pin

// The middle of a full code's square.
function decode(code) {
  const d = [...code.toUpperCase().replace('+', '')].map((c) => DIGITS.indexOf(c));
  let lat = -90;
  let lng = -180;
  let size = 400;
  for (let i = 0; i < 10; i += 2) {
    size /= 20;
    lat += d[i] * size;
    lng += d[i + 1] * size;
  }
  let [latSize, lngSize] = [size, size];
  if (d.length > 10) {
    [latSize, lngSize] = [size / 5, size / 4];
    lat += Math.floor(d[10] / 4) * latSize;
    lng += (d[10] % 4) * lngSize;
  }
  return { lat: round(lat + latSize / 2), lng: round(lng + lngSize / 2) };
}

// The match nearest to `near`, for a value that repeats every degree.
function nearest(offset, near) {
  const value = Math.floor(near) + offset;
  if (value - near > 0.5) return value - 1;
  return near - value > 0.5 ? value + 1 : value;
}

// `near` ({ lat, lng }, within about 50 km) is needed for a short code.
export function plusCodePoint(code, near) {
  if (!isShort(code)) return decode(code);
  const inDegree = decode(`2222${code}`); // "2222" is zero, leaving the position inside one degree
  return { lat: round(nearest(inDegree.lat + 90, near.lat)), lng: round(nearest(inDegree.lng + 180, near.lng)) };
}
