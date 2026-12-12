// The API server calls these addresses, so only real browser push services are accepted.
const HOSTS = ['fcm.googleapis.com', 'android.googleapis.com'];
const SUFFIXES = ['.push.apple.com', '.push.services.mozilla.com', '.notify.windows.com'];

export function isPushEndpoint(value) {
  if (typeof value !== 'string' || value.length > 1000) return false;
  let url;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.port || url.username || url.password) return false;
  return HOSTS.includes(url.hostname) || SUFFIXES.some((s) => url.hostname.endsWith(s));
}
