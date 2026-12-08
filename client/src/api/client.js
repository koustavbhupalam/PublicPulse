import axios from 'axios';

const TOKEN_KEY = 'pp_token';

export const getToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};
export const setToken = (t) => {
  try {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable (private mode): session lasts until reload */
  }
};

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' });

api.interceptors.request.use((config) => {
  const t = getToken();
  if (t) config.headers.Authorization = `Bearer ${t}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && getToken()) {
      setToken(null);
      window.dispatchEvent(new Event('pp:logout'));
    }
    return Promise.reject(err);
  },
);

/** Human-readable message from an axios error. */
export const errMsg = (err) =>
  err?.response?.data?.message || (err?.request && !err?.response ? 'Cannot reach the server. Is the API running?' : err?.message) || 'Something went wrong.';

export default api;
