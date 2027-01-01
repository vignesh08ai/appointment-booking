import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * Top navigation bar shown on all authenticated pages.
 */
export function Navbar() {
  const { patient, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <nav className="bg-primary-600 text-white shadow-md">
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
        <Link to="/dashboard" className="text-xl font-bold tracking-tight">
          🏥 ClinicBook
        </Link>
        {patient && (
          <div className="flex items-center gap-6">
            <Link to="/dashboard" className="hover:underline text-sm">Dashboard</Link>
            <Link to="/book"      className="hover:underline text-sm">Book</Link>
            <Link to="/appointments" className="hover:underline text-sm">My Appointments</Link>
            <Link to="/profile"   className="hover:underline text-sm">Profile</Link>
            <button
              onClick={handleLogout}
              className="bg-white text-primary-600 text-sm px-3 py-1 rounded hover:bg-primary-50 font-medium"
            >
              Logout
            </button>
          </div>
        )}
      </div>
    </nav>
  );
}

/**
 * Wraps a route that requires authentication.
 * Redirects to /login if no patient session exists.
 */
export function PrivateRoute({ children }) {
  const { patient } = useAuth();
  if (!patient) {
    window.location.href = '/login';
    return null;
  }
  return children;
}

/**
 * Inline alert banner.
 * @param {'error'|'success'|'info'} type
 */
export function Alert({ type = 'error', message }) {
  if (!message) return null;
  const styles = {
    error:   'bg-red-50 border-red-400 text-red-800',
    success: 'bg-green-50 border-green-400 text-green-800',
    info:    'bg-blue-50 border-blue-400 text-blue-800',
  };
  return (
    <div className={`border-l-4 p-3 rounded text-sm ${styles[type]}`} role="alert">
      {message}
    </div>
  );
}

/** Spinning loader */
export function Spinner() {
  return (
    <div className="flex justify-center py-8">
      <div className="w-8 h-8 border-4 border-primary-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

/** Consistent button */
export function Button({ children, loading, variant = 'primary', className = '', ...props }) {
  const base = 'px-4 py-2 rounded font-medium text-sm transition-colors disabled:opacity-60';
  const variants = {
    primary: 'bg-primary-600 text-white hover:bg-primary-700',
    outline: 'border border-primary-600 text-primary-600 hover:bg-primary-50',
    danger:  'bg-red-600 text-white hover:bg-red-700',
  };
  return (
    <button disabled={loading} className={`${base} ${variants[variant]} ${className}`} {...props}>
      {loading ? 'Loading…' : children}
    </button>
  );
}
