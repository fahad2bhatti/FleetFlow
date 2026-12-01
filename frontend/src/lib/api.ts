import axios, { AxiosError } from 'axios';
import toast from 'react-hot-toast';

/**
 * One axios instance for the whole app.
 * - attaches the JWT to every request
 * - on 401 logs the user out
 * - shows one error toast for failed requests (pass { silent: true } in config to skip it)
 */
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api',
  timeout: 20000,
});

declare module 'axios' {
  interface AxiosRequestConfig {
    silent?: boolean;
  }
}

interface ApiErrorBody {
  success: false;
  error: { code: string; message: string; details?: Record<string, string[]> | unknown };
}

/** Readable message from any API error. */
export function errorMessage(err: unknown): string {
  const e = err as AxiosError<ApiErrorBody>;
  const body = e?.response?.data;
  if (body?.error) {
    const details = body.error.details;
    if (details && typeof details === 'object' && !Array.isArray(details)) {
      const first = Object.entries(details as Record<string, string[]>)[0];
      if (first && Array.isArray(first[1])) return `${first[0]}: ${first[1][0]}`;
    }
    return body.error.message;
  }
  if (e?.code === 'ECONNABORTED') return 'The server took too long to answer';
  if (e?.message === 'Network Error') return 'Cannot reach the server. Is the backend running?';
  return (err as Error)?.message ?? 'Something went wrong';
}

/** Called once from main.tsx so the interceptors can read the token and log out without a circular import. */
export function setupInterceptors(getToken: () => string | null, onUnauthorized: () => void) {
  api.interceptors.request.use((config) => {
    const token = getToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  });

  api.interceptors.response.use(
    (res) => res,
    (err: AxiosError<ApiErrorBody>) => {
      const status = err.response?.status;
      const isLogin = err.config?.url?.includes('/login');
      if (status === 401 && !isLogin) {
        onUnauthorized();
        toast.error('Your session ended. Please log in again.', { id: 'session' });
      } else if (!err.config?.silent) {
        toast.error(errorMessage(err), { id: errorMessage(err) });
      }
      return Promise.reject(err);
    },
  );
}

/** Downloads a CSV report through the API (so the token is sent). */
export async function downloadCsv(path: string, params: Record<string, unknown>, filename: string) {
  const res = await api.get(path, { params: { ...params, format: 'csv' }, responseType: 'blob' });
  const url = URL.createObjectURL(res.data as Blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
