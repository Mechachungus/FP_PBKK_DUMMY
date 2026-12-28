import { API_URL } from './format';
import { AuthUser } from './types';

let accessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;
let onAuthChange: ((token: string | null, user: AuthUser | null) => void) | null =
  null;

export function setApiAccessToken(token: string | null) {
  accessToken = token;
}

export function getApiAccessToken(): string | null {
  return accessToken;
}

export function registerAuthChangeHandler(
  handler: ((token: string | null, user: AuthUser | null) => void) | null,
) {
  onAuthChange = handler;
}

/**
 * Single-flight refresh token request.
 * Because refresh tokens rotate on every use, simultaneous 401 responses MUST
 * share one in-flight POST /auth/refresh call instead of racing each other.
 */
export async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      });

      if (!res.ok) {
        accessToken = null;
        onAuthChange?.(null, null);
        return null;
      }

      const data = (await res.json()) as {
        access_token: string;
        user: AuthUser;
      };
      accessToken = data.access_token;
      onAuthChange?.(data.access_token, data.user);
      return data.access_token;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function apiFetch(
  path: string,
  options: RequestInit = {},
  retryOn401 = true,
): Promise<Response> {
  const headers = new Headers(options.headers);
  if (accessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  const isAuthEndpoint =
    path === '/auth/login' ||
    path === '/auth/register' ||
    path === '/auth/refresh';

  if (res.status === 401 && retryOn401 && !isAuthEndpoint) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      const retryHeaders = new Headers(options.headers);
      retryHeaders.set('Authorization', `Bearer ${newToken}`);
      return fetch(`${API_URL}${path}`, {
        ...options,
        headers: retryHeaders,
        credentials: 'include',
      });
    }
  }

  return res;
}

export async function readApiError(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { message?: string | string[] };
    if (Array.isArray(data.message)) return data.message.join(', ');
    if (typeof data.message === 'string') return data.message;
  } catch {
    // ignore JSON parse errors
  }
  return fallback;
}
