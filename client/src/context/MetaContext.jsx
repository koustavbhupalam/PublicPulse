import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/client';

// Categories, statuses, wards etc. come from the API so they are defined in one place.
const FALLBACK = { categories: [], severities: ['low', 'medium', 'high', 'critical'], statuses: [], wards: [], mapCenter: { lat: 26.8467, lng: 80.9462 } };
const MetaContext = createContext(FALLBACK);

export function MetaProvider({ children }) {
  const [meta, setMeta] = useState(FALLBACK);
  useEffect(() => {
    api
      .get('/meta')
      .then((r) => setMeta(r.data))
      .catch(() => {
        /* pages show their own API errors; keep fallback vocabulary */
      });
  }, []);
  return <MetaContext.Provider value={meta}>{children}</MetaContext.Provider>;
}

export const useMeta = () => useContext(MetaContext);
