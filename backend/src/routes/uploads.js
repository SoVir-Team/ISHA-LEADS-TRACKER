import { Router } from 'express';
import { cloudinaryConfigured, getCloudinary, UPLOAD_FOLDER } from '../cloudinary.js';

const router = Router();

// Returns a short-lived signature so the phone can upload straight to Cloudinary.
router.post('/sign', (req, res) => {
  if (!cloudinaryConfigured()) {
    return res.status(503).json({ message: 'Photo uploads are not set up yet (Cloudinary keys missing)' });
  }
  const timestamp = Math.round(Date.now() / 1000);
  const params = { timestamp, folder: UPLOAD_FOLDER };
  const signature = getCloudinary().utils.api_sign_request(params, process.env.CLOUDINARY_API_SECRET);
  res.json({ ...params, signature, apiKey: process.env.CLOUDINARY_API_KEY, cloudName: process.env.CLOUDINARY_CLOUD_NAME });
});

export default router;
