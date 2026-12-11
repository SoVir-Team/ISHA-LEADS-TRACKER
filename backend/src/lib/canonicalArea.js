import Lead from '../models/Lead.js';
import { areaFilter } from './leadRules.js';

// Reuse the spelling of an area that already exists ("udupi" -> "Udupi"), so filters stay clean.
export async function canonicalArea(area) {
  if (!area) return area;
  const match = await Lead.findOne({ ...areaFilter(area), deletedAt: null }).select('area').lean();
  return match?.area || area;
}
