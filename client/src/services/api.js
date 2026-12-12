import axios from 'axios';
import toast from 'react-hot-toast';
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 20000,
});
export const endpoint = import.meta.env.VITE_MCP_URL || 'http://localhost:5000/mcp';
export const tokenName = 'invoiceflow.session';
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(tokenName);
  if (token && !config.url.startsWith('/public/')) config.headers.Authorization = 'Bearer ' + token;
  return config;
});
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      error.response?.status === 401 &&
      error.config?.headers?.Authorization &&
      !error.config.url.startsWith('/auth/')
    ) {
      localStorage.removeItem(tokenName);
      window.dispatchEvent(new Event('session-ended'));
    }
    return Promise.reject(error);
  },
);
export const errorText = (e) =>
  e.response?.data?.error ||
  (e.code === 'ERR_NETWORK'
    ? 'Unable to reach InvoiceFlow. Check the API connection and retry.'
    : e.message || 'Request failed.');
export async function copy(value, label = 'Copied') {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(label);
  } catch {
    toast.error('Clipboard unavailable. Select and copy the text manually.');
  }
}
