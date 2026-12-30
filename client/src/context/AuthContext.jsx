import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { authAPI } from '../services/api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('acadflow_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(true);

  // Dark Mode Theme State
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('acadflow_theme') || 'light';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-bs-theme', theme);
    localStorage.setItem('acadflow_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const initialTokenRef = useRef(user?.token);

  const logout = useCallback(() => {
    setUser(null);
    localStorage.removeItem('acadflow_user');
  }, []);

  useEffect(() => {
    const checkAuth = async () => {
      if (initialTokenRef.current) {
        try {
          const res = await authAPI.getMe();
          setUser((prev) => ({ ...prev, ...res.data }));
        } catch (err) {
          console.error('Session verification failed', err);
          logout();
        }
      }
      setLoading(false);
    };
    checkAuth();
  }, [logout]);

  const login = async (credentials) => {
    const res = await authAPI.login(credentials);
    const userData = res.data;
    setUser(userData);
    localStorage.setItem('acadflow_user', JSON.stringify(userData));
    return userData;
  };

  const register = async (data) => {
    const res = await authAPI.register(data);
    const userData = res.data;
    setUser(userData);
    localStorage.setItem('acadflow_user', JSON.stringify(userData));
    return userData;
  };

  const updateUser = (updatedFields) => {
    setUser((prev) => {
      const newUser = { ...prev, ...updatedFields };
      localStorage.setItem('acadflow_user', JSON.stringify(newUser));
      return newUser;
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        theme,
        toggleTheme,
        login,
        register,
        logout,
        updateUser,
        isAuthenticated: !!user?.token,
        isAdmin: user?.role === 'admin',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
