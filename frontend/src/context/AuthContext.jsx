import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const cached = localStorage.getItem('rr_user');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [usage, setUsage] = useState({ contracts: 0 });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('rr_token')));

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('rr_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      setUsage(data.usage || { contracts: 0 });
      localStorage.setItem('rr_user', JSON.stringify(data.user));
    } catch {
      localStorage.removeItem('rr_token');
      localStorage.removeItem('rr_user');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('rr_token', data.token);
    localStorage.setItem('rr_user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const register = async (name, email, password) => {
    const { data } = await api.post('/auth/register', { name, email, password });
    localStorage.setItem('rr_token', data.token);
    localStorage.setItem('rr_user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore network errors on logout
    }
    localStorage.removeItem('rr_token');
    localStorage.removeItem('rr_user');
    setUser(null);
  };

  const updateUser = (nextUser) => {
    setUser(nextUser);
    localStorage.setItem('rr_user', JSON.stringify(nextUser));
  };

  return (
    <AuthContext.Provider value={{ user, usage, loading, login, register, logout, refreshUser, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
