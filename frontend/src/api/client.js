import axios from 'axios';

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'
).replace(/\/+$/, '');

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
});

/**
 * Extracts a clean, user-friendly error message from standard JSON errors
 * as well as Blob error responses returned during binary file downloads.
 */
export async function extractApiError(error, fallbackMessage = 'Request failed.') {
  if (!error) return fallbackMessage;

  if (error.response) {
    const data = error.response.data;
    if (data instanceof Blob) {
      try {
        const text = await data.text();
        const parsed = JSON.parse(text);
        if (parsed?.error?.message) return parsed.error.message;
        if (parsed?.message) return parsed.message;
      } catch {
        return `Server responded with status ${error.response.status}`;
      }
    }

    if (data?.error?.message) return data.error.message;
    if (data?.message) return data.message;
    return `Server error (${error.response.status})`;
  }

  if (error.request) {
    return `Cannot reach CipherCloud backend at ${API_BASE_URL}. Verify the backend server is running.`;
  }

  return error.message || fallbackMessage;
}
