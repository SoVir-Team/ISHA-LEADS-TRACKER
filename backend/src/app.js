import express from 'express';
import { connectDB } from './db.js';
import { requireAuth, requireRole } from './middleware/auth.js';
import { requireNetlifySignature } from './middleware/netlifySignature.js';
import authRoutes from './routes/auth.js';
import leadRoutes from './routes/leads.js';
import userRoutes from './routes/users.js';
import uploadRoutes from './routes/uploads.js';
import addressRoutes from './routes/address.js';
import reminderRoutes from './routes/reminders.js';
import pushRoutes from './routes/push.js';
import templateRoutes from './routes/templates.js';
import exportRoutes from './routes/exports.js';

if (!process.env.JWT_SECRET) console.warn('WARNING: JWT_SECRET is not set');

const app = express();
app.disable('x-powered-by');
// On the VPS the API sits behind Caddy (one proxy hop).
app.set('trust proxy', 1);
// Checked before parsing the body, so unsigned requests cost almost nothing.
app.use(requireNetlifySignature);
app.use(express.json({ limit: '100kb' }));

const api = express.Router();
api.get('/health', (req, res) => res.json({ ok: true }));
api.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error('DB connection failed:', err.message);
    res.status(503).json({ message: 'Server is busy, please try again in a moment' });
  }
});
api.use('/auth', authRoutes);
api.use('/leads', requireAuth, leadRoutes);
api.use('/uploads', requireAuth, uploadRoutes);
api.use('/address', requireAuth, addressRoutes);
api.use('/reminders', requireAuth, reminderRoutes);
api.use('/push', requireAuth, pushRoutes);
api.use('/templates', requireAuth, templateRoutes);
api.use('/users', requireAuth, requireRole('admin'), userRoutes);
api.use('/exports', requireAuth, requireRole('admin'), exportRoutes);
api.use((req, res) => res.status(404).json({ message: 'Not found' }));

// Works both locally (/api/...) and on Netlify, whichever path the function receives.
app.use(['/api', '/.netlify/functions/api'], api);

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.name === 'ValidationError') {
    return res.status(400).json({ message: Object.values(err.errors)[0]?.message || 'Invalid data' });
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid request' });
  console.error(err);
  res.status(500).json({ message: 'Something went wrong, please try again' });
});

export default app;
