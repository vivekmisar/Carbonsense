import React, { createContext, useContext, useState, useEffect } from 'react';
import { authApi } from '../api/auth.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('carbonsense_token'));
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('carbonsense_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  // Validate or restore user profile on mount
  useEffect(() => {
    async function initAuth() {
      if (token) {
        try {
          const profile = await authApi.getMe();
          if (profile?.user) {
            setUser(profile.user);
            localStorage.setItem('carbonsense_user', JSON.stringify(profile.user));
          }
        } catch {
          // If token verification fails, clear auth state
          logout();
        }
      }
      setLoading(false);
    }

    initAuth();

    function handleAutoLogout() {
      logout();
    }
    window.addEventListener('carbonsense:logout', handleAutoLogout);
    return () => window.removeEventListener('carbonsense:logout', handleAutoLogout);
  }, [token]);

  const login = async (email, password) => {
    const res = await authApi.login(email, password);
    if (res?.token && res?.user) {
      setToken(res.token);
      setUser(res.user);
      localStorage.setItem('carbonsense_token', res.token);
      localStorage.setItem('carbonsense_user', JSON.stringify(res.user));
      return res.user;
    }
    throw new Error('Invalid login response from server');
  };

  const register = async (name, email, password) => {
    const res = await authApi.register(name, email, password);
    if (res?.token && res?.user) {
      setToken(res.token);
      setUser(res.user);
      localStorage.setItem('carbonsense_token', res.token);
      localStorage.setItem('carbonsense_user', JSON.stringify(res.user));
      return res.user;
    }
    throw new Error('Invalid registration response from server');
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('carbonsense_token');
    localStorage.removeItem('carbonsense_user');
    localStorage.removeItem('carbonsense_project_id');
  };

  const value = {
    user,
    token,
    isAuthenticated: Boolean(token && user),
    isAdmin: user?.role === 'admin',
    loading,
    login,
    register,
    logout
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
