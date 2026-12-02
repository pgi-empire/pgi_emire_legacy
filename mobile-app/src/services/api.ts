import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const TOKEN_KEY = 'grove_token';
const REFRESH_TOKEN_KEY = 'grove_refresh_token';

// Determine the default base URL based on platform if localhost is used
const PRODUCTION_API_URL = 'https://jobportal.plantgreeninertia.com';
let defaultBase = (process.env.EXPO_PUBLIC_API_URL || PRODUCTION_API_URL).trim();
if (Platform.OS === 'android' && defaultBase.includes('localhost')) {
  // Android emulator maps 10.0.2.2 to host machine localhost
  defaultBase = defaultBase.replace('localhost', '10.0.2.2');
}
defaultBase = defaultBase.replace(/\/+$/, '');

export const API_BASE = defaultBase;

export async function getStoredToken(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      return typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(TOKEN_KEY) : null;
    }
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch (err) {
    console.warn('Error reading token from secure store:', err);
    return null;
  }
}

export async function setStoredToken(token: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(TOKEN_KEY, token);
      return;
    }
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  } catch (err) {
    console.warn('Error saving token to secure store:', err);
  }
}

export async function getStoredRefreshToken(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      return typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(REFRESH_TOKEN_KEY) : null;
    }
    return await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
  } catch (err) {
    return null;
  }
}

export async function setStoredRefreshToken(refreshToken: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
      return;
    }
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken);
  } catch (err) {
    console.warn('Error saving refresh token to secure store:', err);
  }
}

export async function clearStoredTokens(): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem(TOKEN_KEY);
        sessionStorage.removeItem(REFRESH_TOKEN_KEY);
      }
      return;
    }
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
  } catch (err) {
    console.warn('Error clearing tokens:', err);
  }
}

type OnUnauthorizedListener = () => void;
let unauthorizedListener: OnUnauthorizedListener | null = null;

export function setOnUnauthorized(cb: OnUnauthorizedListener) {
  unauthorizedListener = cb;
}

interface RequestOptions extends RequestInit {
  timeout?: number;
  skipAuth?: boolean;
}

export class ApiError extends Error {
  status: number;
  data: any;

  constructor(message: string, status: number, data?: any) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

async function tryRefreshToken(): Promise<string | null> {
  const refresh = await getStoredRefreshToken();
  if (!refresh) return null;

  try {
    const res = await fetch(`${API_BASE}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refresh }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data.access_token) {
        await setStoredToken(data.access_token);
        if (data.refresh_token) {
          await setStoredRefreshToken(data.refresh_token);
        }
        return data.access_token;
      }
    }
  } catch (err) {
    console.warn('Token refresh failed:', err);
  }
  return null;
}

export async function request<T = any>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { timeout = 15000, skipAuth = false, headers = {}, ...rest } = options;

  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE}${endpoint}`;
  let token = skipAuth ? null : await getStoredToken();

  const reqHeaders: Record<string, string> = {
    Accept: 'application/json',
    ...(headers as Record<string, string>),
  };

  if (token && !reqHeaders.Authorization) {
    reqHeaders.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    let response = await fetch(url, {
      ...rest,
      headers: reqHeaders,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    // Handle 401 Token Expiry & Refresh
    if (response.status === 401 && !skipAuth) {
      const newToken = await tryRefreshToken();
      if (newToken) {
        reqHeaders.Authorization = `Bearer ${newToken}`;
        const retryController = new AbortController();
        const retryTimeout = setTimeout(() => retryController.abort(), timeout);
        response = await fetch(url, {
          ...rest,
          headers: reqHeaders,
          signal: retryController.signal,
        });
        clearTimeout(retryTimeout);
      } else {
        await clearStoredTokens();
        if (unauthorizedListener) {
          unauthorizedListener();
        }
      }
    }

    let responseData: any;
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      responseData = await response.json();
    } else {
      responseData = await response.text();
    }

    if (!response.ok) {
      const errorMsg =
        (responseData && (responseData.detail || responseData.error || responseData.message)) ||
        `Request failed with status ${response.status}`;
      throw new ApiError(errorMsg, response.status, responseData);
    }

    return responseData as T;
  } catch (err: any) {
    clearTimeout(timeoutId);
    console.warn(`[API] Error on ${options.method || 'GET'} ${url}:`, err.message || err);
    if (err.name === 'AbortError') {
      throw new ApiError('Request timed out. Please check your internet connection.', 408);
    }
    if (err instanceof ApiError) {
      throw err;
    }
    const msg = String(err.message || '');
    if (
      msg.includes('UnknownHostException') ||
      msg.includes('Network request failed') ||
      msg.includes('Failed to fetch') ||
      msg.includes('Unable to resolve host') ||
      msg.includes('NetworkError')
    ) {
      throw new ApiError('No internet connection. Please turn on your mobile data or Wi-Fi and try again.', 0);
    }
    throw new ApiError(msg || 'Network error occurred.', 0);
  }
}

export const api = {
  get: <T = any>(path: string, options?: RequestOptions) =>
    request<T>(path, { ...options, method: 'GET' }),

  post: <T = any>(path: string, body?: any, options?: RequestOptions) =>
    request<T>(path, {
      ...options,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(options?.headers as Record<string, string>),
      },
      body: body ? JSON.stringify(body) : undefined,
    }),

  put: <T = any>(path: string, body?: any, options?: RequestOptions) =>
    request<T>(path, {
      ...options,
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...(options?.headers as Record<string, string>),
      },
      body: body ? JSON.stringify(body) : undefined,
    }),

  delete: <T = any>(path: string, options?: RequestOptions) =>
    request<T>(path, { ...options, method: 'DELETE' }),

  upload: <T = any>(path: string, formData: FormData, options?: RequestOptions) =>
    request<T>(path, {
      ...options,
      method: 'POST',
      // Note: Do NOT set Content-Type header for multipart/form-data with FormData,
      // fetch sets the boundary automatically
      headers: {
        ...(options?.headers as Record<string, string>),
      },
      body: formData,
      timeout: options?.timeout || 30000,
    }),
};
