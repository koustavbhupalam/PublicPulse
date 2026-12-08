import {
  School,
  Hospital,
  Construction,
  Lightbulb,
  Trash2,
  Droplets,
  Bath,
  Trees,
  Bus,
  Landmark,
} from 'lucide-react';

export const CATEGORY_META = {
  SCHOOLS: { label: 'Schools', icon: School, color: 'bg-indigo-100 text-indigo-700', hint: 'Facilities, cleanliness, toilets, mid-day meals' },
  HOSPITALS: { label: 'Hospitals', icon: Hospital, color: 'bg-rose-100 text-rose-700', hint: 'Facilities, medicines, cleanliness, waiting time' },
  ROADS: { label: 'Roads', icon: Construction, color: 'bg-amber-100 text-amber-700', hint: 'Potholes, road condition, drainage, maintenance' },
  STREETLIGHTS: { label: 'Streetlights', icon: Lightbulb, color: 'bg-yellow-100 text-yellow-700', hint: 'Non-functional lights, dark spots, repairs' },
  GARBAGE: { label: 'Garbage Disposal', icon: Trash2, color: 'bg-lime-100 text-lime-700', hint: 'Collection, overflowing bins, cleanliness' },
  WATER: { label: 'Water Supply', icon: Droplets, color: 'bg-sky-100 text-sky-700', hint: 'Availability, leaks, quality, supply' },
  TOILETS: { label: 'Public Toilets', icon: Bath, color: 'bg-cyan-100 text-cyan-700', hint: 'Cleanliness, maintenance, water availability' },
  PARKS: { label: 'Parks & Public Spaces', icon: Trees, color: 'bg-emerald-100 text-emerald-700', hint: 'Maintenance, cleanliness, lighting, facilities' },
  TRANSPORT: { label: 'Public Transport', icon: Bus, color: 'bg-violet-100 text-violet-700', hint: 'Bus stops, facilities, service issues' },
  OTHER: { label: 'Other Civic Services', icon: Landmark, color: 'bg-slate-200 text-slate-700', hint: 'Additional local services' },
};
export const categoryLabel = (k) => CATEGORY_META[k]?.label || k;

export const LIFECYCLE = ['SUBMITTED', 'IN_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED'];

export const STATUS_META = {
  SUBMITTED: { label: 'Submitted', cls: 'bg-slate-100 text-slate-700' },
  IN_REVIEW: { label: 'In review', cls: 'bg-blue-100 text-blue-700' },
  ASSIGNED: { label: 'Assigned', cls: 'bg-indigo-100 text-indigo-700' },
  IN_PROGRESS: { label: 'In progress', cls: 'bg-amber-100 text-amber-800' },
  RESOLVED: { label: 'Resolved', cls: 'bg-emerald-100 text-emerald-700' },
  REJECTED: { label: 'Rejected', cls: 'bg-rose-100 text-rose-700' },
};
export const statusLabel = (s) => STATUS_META[s]?.label || s;

export const SEVERITY_META = {
  low: { label: 'Low', cls: 'bg-slate-100 text-slate-600' },
  medium: { label: 'Medium', cls: 'bg-sky-100 text-sky-700' },
  high: { label: 'High', cls: 'bg-orange-100 text-orange-700' },
  critical: { label: 'Critical', cls: 'bg-rose-600 text-white' },
};

export const isOpen = (s) => !['RESOLVED', 'REJECTED'].includes(s);

export function timeAgo(date) {
  if (!date) return '';
  const s = Math.round((Date.now() - new Date(date).getTime()) / 1000);
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(date).toLocaleDateString();
}

export const fmtDate = (d) =>
  d ? new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

export function fmtHours(h) {
  if (h == null) return '—';
  if (h < 48) return `${Math.round(h)}h`;
  return `${(h / 24).toFixed(1)}d`;
}

/** SLA chip text + style for an open complaint. */
export function slaInfo(c) {
  if (!c?.slaDueAt || !isOpen(c.status)) return null;
  const ms = new Date(c.slaDueAt).getTime() - Date.now();
  const h = Math.abs(ms) / 3600000;
  if (ms < 0) return { text: `Overdue ${fmtHours(h)}`, cls: 'bg-rose-100 text-rose-700' };
  if (h < 12) return { text: `${fmtHours(h)} left`, cls: 'bg-amber-100 text-amber-800' };
  return { text: `${fmtHours(h)} left`, cls: 'bg-emerald-50 text-emerald-700' };
}
