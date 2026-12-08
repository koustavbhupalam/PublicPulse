// Domain vocabulary shared by models, routing engine, seed and API responses.
export const ROLES = ['citizen', 'authority', 'admin'];

export const CATEGORIES = [
  { key: 'SCHOOLS', label: 'Schools', subTypes: ['School toilet', 'Mid-day meal', 'Facilities', 'Cleanliness'] },
  { key: 'HOSPITALS', label: 'Hospitals', subTypes: ['Medicines', 'Cleanliness', 'Waiting time', 'Facilities'] },
  { key: 'ROADS', label: 'Roads', subTypes: ['Pothole', 'Road condition', 'Drainage', 'Maintenance'] },
  { key: 'STREETLIGHTS', label: 'Streetlights', subTypes: ['Non-functional light', 'Dark spot', 'Repair'] },
  { key: 'GARBAGE', label: 'Garbage Disposal', subTypes: ['Missed collection', 'Overflowing bin', 'Cleanliness', 'Frequency'] },
  { key: 'WATER', label: 'Water Supply', subTypes: ['No water', 'Leak', 'Quality', 'Low pressure'] },
  { key: 'TOILETS', label: 'Public Toilets', subTypes: ['Cleanliness', 'Maintenance', 'No water'] },
  { key: 'PARKS', label: 'Parks & Public Spaces', subTypes: ['Maintenance', 'Cleanliness', 'Lighting', 'Facilities'] },
  { key: 'TRANSPORT', label: 'Public Transport', subTypes: ['Bus stop', 'Facilities', 'Service issue'] },
  { key: 'OTHER', label: 'Other Civic Services', subTypes: ['General'] },
];
export const CATEGORY_KEYS = CATEGORIES.map((c) => c.key);

export const STATUSES = ['SUBMITTED', 'IN_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'];
export const OPEN_STATUSES = ['SUBMITTED', 'IN_REVIEW', 'ASSIGNED', 'IN_PROGRESS'];
export const CLOSED_STATUSES = ['RESOLVED', 'REJECTED'];

export const SEVERITIES = ['low', 'medium', 'high', 'critical'];
export const DEFAULT_SLA_HOURS = { low: 168, medium: 72, high: 48, critical: 24 };

// Status moves an authority may make. Admin may additionally assign.
export const AUTHORITY_TRANSITIONS = {
  ASSIGNED: ['IN_PROGRESS', 'REJECTED'],
  IN_PROGRESS: ['RESOLVED', 'REJECTED'],
  IN_REVIEW: ['REJECTED'],
};
