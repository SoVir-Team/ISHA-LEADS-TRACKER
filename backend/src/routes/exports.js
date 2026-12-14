import { Router } from 'express';
import ExportLog from '../models/ExportLog.js';

const router = Router();
const PAGE_SIZE = 20;

// GET /api/exports?page= (admin): who exported leads, newest first.
router.get('/', async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const [items, total] = await Promise.all([
    ExportLog.find().sort({ createdAt: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean(),
    ExportLog.countDocuments(),
  ]);
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) });
});

export default router;
