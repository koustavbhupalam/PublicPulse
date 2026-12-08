// Demo jurisdiction used by the seed data and the report form's ward picker.
// Ward centres are approximate map points for Lucknow localities (for map display only).
export const DEFAULT_STATE = 'Uttar Pradesh';
export const DEFAULT_DISTRICT = 'Lucknow';
export const MAP_CENTER = { lat: 26.8467, lng: 80.9462 };

export const WARDS = [
  { name: 'Hazratganj', lat: 26.8505, lng: 80.9462 },
  { name: 'Gomti Nagar', lat: 26.8559, lng: 81.0035 },
  { name: 'Aliganj', lat: 26.8915, lng: 80.9421 },
  { name: 'Indira Nagar', lat: 26.8793, lng: 80.9973 },
  { name: 'Alambagh', lat: 26.8139, lng: 80.9037 },
  { name: 'Chowk', lat: 26.8687, lng: 80.9107 },
  { name: 'Aminabad', lat: 26.8455, lng: 80.9247 },
  { name: 'Mahanagar', lat: 26.8774, lng: 80.9616 },
  { name: 'Rajajipuram', lat: 26.8467, lng: 80.8808 },
  { name: 'Jankipuram', lat: 26.9271, lng: 80.9453 },
];

/** Nearest ward to a map point (simple squared-distance; fine at city scale). */
export function nearestWard(lat, lng) {
  if (lat == null || lng == null) return null;
  let best = null;
  let bestD = Infinity;
  for (const w of WARDS) {
    const d = (w.lat - lat) ** 2 + (w.lng - lng) ** 2;
    if (d < bestD) {
      best = w;
      bestD = d;
    }
  }
  return best;
}
