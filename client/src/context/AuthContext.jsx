import { createContext, useContext, useEffect, useState } from 'react';
import {
  authApi,
  clearAuthSession,
  getStoredToken,
  getStoredUser,
  setAuthSession,
} from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(() => getStoredUser());
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    authApi
      .me()
      .then((res) => {
        if (!cancelled) {
          setUser(res.user);
          setAuthSession(token, res.user);
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearAuthSession();
          setToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  async function login(email, password) {
    const res = await authApi.login({ email, password });
    setAuthSession(res.token, res.user);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }

  async function register(name, email, password, role = 'patient') {
    const res = await authApi.register({ name, email, password, role });
    setAuthSession(res.token, res.user);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }

  function logout() {
    clearAuthSession();
    setToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
