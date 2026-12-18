import axios from 'axios';

export const TOKEN_KEY = 'uptime_monitor_token';
export const SESSION_EXPIRED_EVENT = 'uptime-monitor:session-expired';

export interface ApiSuccess<T> {
  success: true;
  data: T;
}

interface FieldError {
  field: string;
  message: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly errors: FieldError[] = [],
    public readonly status?: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

function isFieldError(value: unknown): value is FieldError {
  return (
    typeof value === 'object' &&
    value !== null &&
    'field' in value &&
    typeof value.field === 'string' &&
    'message' in value &&
    typeof value.message === 'string'
  );
}

export const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
});

axiosClient.interceptors.request.use((request) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token && request.url !== '/auth/login' && request.url !== '/auth/register') {
    request.headers.set('Authorization', `Bearer ${token}`);
  }
  return request;
});

axiosClient.interceptors.response.use(undefined, (error: unknown) => {
  if (!axios.isAxiosError<{ message?: unknown; errors?: unknown }>(error)) {
    throw new ApiError('Request failed');
  }

  const status = error.response?.status;
  const token = localStorage.getItem(TOKEN_KEY);
  if (status === 401 && token && error.config?.headers.get('Authorization') === `Bearer ${token}`) {
    localStorage.removeItem(TOKEN_KEY);
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  }

  const data = error.response?.data;
  const errors = Array.isArray(data?.errors) ? data.errors.filter(isFieldError) : [];
  const message =
    typeof data?.message === 'string'
      ? data.message
      : status
        ? 'Request failed'
        : 'Unable to reach the server';
  throw new ApiError(message, errors, status);
});
