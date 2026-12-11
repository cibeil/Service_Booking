import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import apiClient from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('ssb_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('ssb_token') || null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('ssb_token')));

  const saveSession = useCallback((nextToken, nextUser) => {
    setToken(nextToken);
    setUser(nextUser);
    localStorage.setItem('ssb_token', nextToken);
    localStorage.setItem('ssb_user', JSON.stringify(nextUser));
  }, []);

  const clearSession = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('ssb_token');
    localStorage.removeItem('ssb_user');
  }, []);

  useEffect(() => {
    let active = true;
    async function verifySession() {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const { data } = await apiClient.get('/auth/me');
        if (active && data.user) {
          setUser(data.user);
          localStorage.setItem('ssb_user', JSON.stringify(data.user));
        }
      } catch {
        if (active) clearSession();
      } finally {
        if (active) setLoading(false);
      }
    }
    verifySession();
    return () => {
      active = false;
    };
  }, [token, clearSession]);

  const login = async (email, password) => {
    const { data } = await apiClient.post('/auth/login', { email, password });
    saveSession(data.token, data.user);
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await apiClient.post('/auth/register', payload);
    saveSession(data.token, data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      if (token) {
        await apiClient.post('/auth/logout');
      }
    } catch {
      // Clear local session regardless of server logout response
    } finally {
      clearSession();
    }
  };

  const refreshUser = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('ssb_user', JSON.stringify(updatedUser));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
