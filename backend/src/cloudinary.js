import { v2 as cloudinary } from 'cloudinary';

export const UPLOAD_FOLDER = 'isha-leads';

export function cloudinaryConfigured() {
  const { CLOUDINARY_CLOUD_NAME: n, CLOUDINARY_API_KEY: k, CLOUDINARY_API_SECRET: s } = process.env;
  return Boolean(n && k && s && !n.startsWith('your-'));
}

// A Cloudinary API key is digits only. A value with letters is usually the API secret pasted into the key
// setting. Returns a message for the owner, or null when the key looks right. Never includes the value.
export function cloudinaryKeyProblem(key) {
  if (!key) return 'The Cloudinary API key is missing on the server';
  if (!/^\d+$/.test(key)) return 'The Cloudinary API key on the server must be the API key, not the API secret. Ask the admin to fix it.';
  return null;
}

let configured = false;
export function getCloudinary() {
  if (!configured) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
    configured = true;
  }
  return cloudinary;
}

// Only accept photos that were uploaded to OUR Cloudinary account, in our folder.
export function isOurPhoto(p) {
  return (
    p && typeof p.url === 'string' && typeof p.publicId === 'string' &&
    p.url.startsWith(`https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload/`) &&
    p.publicId.startsWith(`${UPLOAD_FOLDER}/`)
  );
}

// Best effort: a failed delete should never block deleting/editing the lead itself.
export async function deletePhotos(publicIds) {
  if (!publicIds.length || !cloudinaryConfigured()) return;
  try {
    await getCloudinary().api.delete_resources(publicIds);
  } catch (err) {
    console.error('Cloudinary delete failed:', err?.message || err);
  }
}
