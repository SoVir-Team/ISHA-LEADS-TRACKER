// Areas already used, shared by every lead form opened in this session.
let cache = null
export const getCachedAreas = () => cache
export const setCachedAreas = (areas) => { cache = areas }
// After saving a lead, forget the list so a new area shows up next time.
export const refreshAreas = () => { cache = null }

// Real areas first (busiest first), "No area" last.
export const namedFirst = (areas) => [...areas.filter((a) => a.area), ...areas.filter((a) => !a.area)]
