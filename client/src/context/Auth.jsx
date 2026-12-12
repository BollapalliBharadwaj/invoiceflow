import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, tokenName, errorText } from '../services/api';
const Context = createContext(null);
export const useAuth = () => useContext(Context);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState('');
  async function load() {
    setError('');
    setLoading(true);
    try {
      if (localStorage.getItem(tokenName)) setUser((await api.get('/me')).data);
    } catch (e) {
      if (e.response?.status !== 401) setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }
  function logout() {
    localStorage.removeItem(tokenName);
    setUser(null);
    setError('');
  }
  useEffect(() => {
    load();
    window.addEventListener('session-ended', logout);
    const sync = (e) => {
      if (e.key === tokenName) {
        if (e.newValue) load();
        else logout();
      }
    };
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('session-ended', logout);
    };
  }, []);
  function accept(session) {
    localStorage.setItem(tokenName, session.token);
    setUser(session.user);
    setError('');
  }
  return (
    <Context.Provider value={{ user, loading, error, retry: load, setUser, accept, logout }}>
      {children}
    </Context.Provider>
  );
}
