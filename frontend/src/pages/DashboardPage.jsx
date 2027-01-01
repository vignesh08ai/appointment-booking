import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Navbar } from '../components';

/**
 * DashboardPage – Landing page after login.
 * Shows quick-action cards for key workflows.
 */
export default function DashboardPage() {
  const { patient } = useAuth();

  const cards = [
    { to: '/book',         emoji: '🔍', label: 'Book Appointment',    desc: 'Search doctors and reserve a slot.' },
    { to: '/appointments', emoji: '📋', label: 'My Appointments',     desc: 'View, cancel, or reschedule upcoming appointments.' },
    { to: '/profile',      emoji: '👤', label: 'My Profile',          desc: 'Update your contact details and preferences.' },
  ];

  return (
    <>
      <Navbar />
      <main className="max-w-5xl mx-auto px-4 py-10">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">
          Welcome back, {patient?.name} 👋
        </h1>
        <p className="text-gray-500 mb-8">What would you like to do today?</p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {cards.map((card) => (
            <Link
              key={card.to}
              to={card.to}
              className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md hover:border-primary-400 transition-all"
            >
              <div className="text-4xl mb-3">{card.emoji}</div>
              <h2 className="text-lg font-semibold text-gray-800 mb-1">{card.label}</h2>
              <p className="text-sm text-gray-500">{card.desc}</p>
            </Link>
          ))}
        </div>
      </main>
    </>
  );
}
