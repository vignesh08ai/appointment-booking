import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/client';
import { Alert, Button } from '../components';

/**
 * RegisterPage – REQ01
 * Collects name, age, email, phone, password.
 * On success: navigates to /login.
 * On duplicate email/phone: shows specific error.
 */
export default function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '', age: '', email: '', phone: '', password: '',
    preferredNotificationChannel: 'EMAIL',
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  const onChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: '' });
    setServerError('');
  };

  const validate = () => {
    const errs = {};
    if (!form.name.trim())               errs.name    = 'Name is required.';
    const age = parseInt(form.age);
    if (!form.age || age < 1 || age > 129) errs.age   = 'Age must be between 1 and 129.';
    if (!form.email || !/\S+@\S+\.\S+/.test(form.email)) errs.email = 'Valid email is required.';
    if (!form.phone || !/^\+?[1-9]\d{6,14}$/.test(form.phone)) errs.phone = 'Valid phone number required (e.g. +15551234567).';
    if (!form.password || form.password.length < 8) errs.password = 'Password must be at least 8 characters.';
    if (!/[A-Z]/.test(form.password)) errs.password = 'Password must include an uppercase letter.';
    if (!/[0-9]/.test(form.password)) errs.password = (errs.password ? errs.password + ' ' : '') + 'Password must include a digit.';
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }
    setLoading(true);
    try {
      await api.post('/patients/register', {
        name: form.name.trim(),
        age: parseInt(form.age),
        email: form.email,
        phone: form.phone,
        password: form.password,
        preferredNotificationChannel: form.preferredNotificationChannel,
      });
      navigate('/login', { state: { registered: true } });
    } catch (err) {
      const code = err.response?.data?.code;
      if (code === 'EMAIL_ALREADY_IN_USE') {
        setErrors({ email: 'This email is already registered.' });
      } else if (code === 'PHONE_ALREADY_IN_USE') {
        setErrors({ phone: 'This phone number is already registered.' });
      } else {
        setServerError(err.response?.data?.message || 'Registration failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="bg-white rounded-xl shadow-md p-8 w-full max-w-md">
        <h1 className="text-2xl font-bold text-gray-800 mb-6">Create Account</h1>
        <Alert type="error" message={serverError} />

        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          {/* Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
            <input
              name="name" value={form.name} onChange={onChange}
              className={`w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 ${errors.name ? 'border-red-400' : 'border-gray-300'}`}
              placeholder="Jane Doe"
            />
            {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name}</p>}
          </div>

          {/* Age */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Age</label>
            <input
              name="age" type="number" value={form.age} onChange={onChange} min={1} max={129}
              className={`w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 ${errors.age ? 'border-red-400' : 'border-gray-300'}`}
              placeholder="30"
            />
            {errors.age && <p className="text-red-500 text-xs mt-1">{errors.age}</p>}
          </div>

          {/* Email */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input
              name="email" type="email" value={form.email} onChange={onChange}
              className={`w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 ${errors.email ? 'border-red-400' : 'border-gray-300'}`}
              placeholder="jane@example.com"
            />
            {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email}</p>}
          </div>

          {/* Phone */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
            <input
              name="phone" type="tel" value={form.phone} onChange={onChange}
              className={`w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 ${errors.phone ? 'border-red-400' : 'border-gray-300'}`}
              placeholder="+15551234567"
            />
            {errors.phone && <p className="text-red-500 text-xs mt-1">{errors.phone}</p>}
          </div>

          {/* Password */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
            <input
              name="password" type="password" value={form.password} onChange={onChange}
              className={`w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 ${errors.password ? 'border-red-400' : 'border-gray-300'}`}
              placeholder="Min 8 chars, 1 uppercase, 1 digit"
            />
            {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password}</p>}
          </div>

          {/* Preferred Channel */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Preferred Notifications</label>
            <select
              name="preferredNotificationChannel" value={form.preferredNotificationChannel} onChange={onChange}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="EMAIL">Email</option>
              <option value="SMS">SMS</option>
            </select>
          </div>

          <Button type="submit" loading={loading} className="w-full">
            Create Account
          </Button>
        </form>

        <p className="text-center text-sm text-gray-600 mt-4">
          Already have an account?{' '}
          <Link to="/login" className="text-primary-600 hover:underline font-medium">Login</Link>
        </p>
      </div>
    </div>
  );
}
