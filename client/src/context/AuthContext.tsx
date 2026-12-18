import { createContext, useEffect, useState, type PropsWithChildren } from 'react';
import * as authApi from '../api/authApi';
import { SESSION_EXPIRED_EVENT, TOKEN_KEY } from '../api/axiosClient';

interface AuthContextValue {
  user: authApi.User | null;
  token: string | null;
  isInitializing: boolean;
  login: (input: authApi.Credentials) => Promise<void>;
  register: (input: authApi.Registration) => Promise<void>;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<authApi.AuthSession | null>(null);
  const [isInitializing, setIsInitializing] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)));

  useEffect(() => {
    let active = true;
    const token = localStorage.getItem(TOKEN_KEY);
    const clearSession = () => {
      setSession(null);
      setIsInitializing(false);
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, clearSession);

    async function restoreSession() {
      try {
        if (token) {
          const user = await authApi.getMe();
          if (active && localStorage.getItem(TOKEN_KEY) === token) {
            setSession({ token, user });
          }
        }
      } catch {
        // Keep the token on connection failures so a later reload can retry.
      } finally {
        if (active) {
          setIsInitializing(false);
        }
      }
    }
    void restoreSession();

    return () => {
      active = false;
      window.removeEventListener(SESSION_EXPIRED_EVENT, clearSession);
    };
  }, []);

  function saveSession(nextSession: authApi.AuthSession) {
    localStorage.setItem(TOKEN_KEY, nextSession.token);
    setSession(nextSession);
  }

  async function login(input: authApi.Credentials) {
    saveSession(await authApi.login(input));
  }

  async function register(input: authApi.Registration) {
    saveSession(await authApi.register(input));
  }

  function logout() {
    localStorage.removeItem(TOKEN_KEY);
    setSession(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user: session?.user ?? null,
        token: session?.token ?? null,
        isInitializing,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
