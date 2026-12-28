import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  apiFetch,
  readApiError,
  refreshAccessToken,
  registerAuthChangeHandler,
  setApiAccessToken,
} from '@/lib/api';
import { AuthUser, UserRole } from '@/lib/types';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (input: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
  }) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    registerAuthChangeHandler((_token, nextUser) => {
      setUser(nextUser);
    });

    // Restore session using the httpOnly refresh_token cookie (no token in localStorage)
    void (async () => {
      await refreshAccessToken();
      setLoading(false);
    })();

    return () => {
      registerAuthChangeHandler(null);
    };
  }, []);

  const login = async (email: string, password: string): Promise<AuthUser> => {
    const res = await apiFetch(
      '/auth/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      },
      false,
    );

    if (!res.ok) {
      throw new Error(await readApiError(res, 'Login failed'));
    }

    const data = (await res.json()) as {
      access_token: string;
      user: AuthUser;
    };
    setApiAccessToken(data.access_token);
    setUser(data.user);
    return data.user;
  };

  const register = async (input: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
  }): Promise<AuthUser> => {
    const res = await apiFetch(
      '/auth/register',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      },
      false,
    );

    if (!res.ok) {
      throw new Error(await readApiError(res, 'Registration failed'));
    }

    const data = (await res.json()) as {
      access_token: string;
      user: AuthUser;
    };
    setApiAccessToken(data.access_token);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' }, false);
    } finally {
      setApiAccessToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
