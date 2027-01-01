import React, { createContext, useContext, useState, useCallback } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

/**
 * AuthProvider – wraps the app and exposes:
 *   patient, token, login(), logout(), updatePatient()
 */
export function AuthProvider({ children }) {
  const [patient, setPatient] = useState(() => {
    try {
      const stored = localStorage.getItem('patient');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  /**
   * Calls POST /auth/login, stores token + patient in localStorage.
   * @param {string} email
   * @param {string} password
   */
  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    const { token, patientId, name } = data;
    const patientObj = { id: patientId, name };
    localStorage.setItem('token', token);
    localStorage.setItem('patient', JSON.stringify(patientObj));
    setPatient(patientObj);
    return patientObj;
  }, []);

  /**
   * Calls POST /auth/logout (revokes token server-side), then clears local state.
   */
  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network errors on logout – always clear locally
    } finally {
      localStorage.removeItem('token');
      localStorage.removeItem('patient');
      setPatient(null);
    }
  }, []);

  /**
   * Updates the in-memory + localStorage patient object after a profile edit.
   */
  const updatePatient = useCallback((updates) => {
    setPatient((prev) => {
      const updated = { ...prev, ...updates };
      localStorage.setItem('patient', JSON.stringify(updated));
      return updated;
    });
  }, []);

  const value = { patient, login, logout, updatePatient };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
