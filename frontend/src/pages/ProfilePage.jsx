import React, { useState, useEffect } from 'react';
import { Navbar, Alert, Button, Spinner } from '../components';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

/**
 * ProfilePage – REQ01
 * Displays patient profile and allows editing name, age, email, phone, notification preference.
 */
export default function ProfilePage() {
  const { updatePatient } = useAuth();
  const [profile, setProfile] = useState(null);
  const [form, setForm]       = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError]     = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    api.get('/patients/me')
      .then(({ data }) => {
        setProfile(data);
        setForm({
          name:  data.name,
          age:   data.age,
          email: data.email,
          phone: data.phone,
          preferredNotificationChannel: data.preferred_notification_channel || 'EMAIL',
        });
      })
      .catch(() => setError('Failed to load profile.'))
      .finally(() => setLoading(false));
  }, []);

  const onChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setFieldErrors({ ...fieldErrors, [e.target.name]: '' });
    setError('');
    setSuccess('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    setFieldErrors({});
    try {
      const { data } = await api.put('/patients/me', form);
      setProfile(data);
      updatePatient({ name: data.name });
      setSuccess('Profile updated successfully.');
    } catch (err) {
      const code = err.response?.data?.code;
      if (code === 'EMAIL_ALREADY_IN_USE') {
        setFieldErrors({ email: 'This email is already in use by another account.' });
      } else if (code === 'PHONE_ALREADY_IN_USE') {
        setFieldErrors({ phone: 'This phone number is already in use by another account.' });
      } else if (code === 'VALIDATION_ERROR') {
        const errs = {};
        err.response.data.errors?.forEach((e) => { errs[e.field] = e.message; });
        setFieldErrors(errs);
      } else {
        setError(err.response?.data?.message || 'Failed to update profile.');
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <><Navbar /><Spinner /></>;

  const Field = ({ label, name, type = 'text', placeholder }) => (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input
        name={name} type={type} value={form[name] || ''} onChange={onChange}
        placeholder={placeholder}
        className={`w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 ${fieldErrors[name] ? 'border-red-400' : 'border-gray-300'}`}
      />
      {fieldErrors[name] && <p className="text-red-500 text-xs mt-1">{fieldErrors[name]}</p>}
    </div>
  );

  return (
    <>
      <Navbar />
      <main className="max-w-lg mx-auto px-4 py-10">
        <h1 className="text-2xl font-bold text-gray-800 mb-6">My Profile</h1>
        <Alert type="success" message={success} />
        <Alert type="error"   message={error}   />

        <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4 mt-4">
          <Field label="Full Name"  name="name"  placeholder="Jane Doe" />
          <Field label="Age"        name="age"   type="number" placeholder="30" />
          <Field label="Email"      name="email" type="email"  placeholder="jane@example.com" />
          <Field label="Phone"      name="phone" type="tel"    placeholder="+15551234567" />

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Preferred Notifications</label>
            <select
              name="preferredNotificationChannel"
              value={form.preferredNotificationChannel || 'EMAIL'}
              onChange={onChange}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="EMAIL">Email</option>
              <option value="SMS">SMS</option>
            </select>
          </div>

          <Button type="submit" loading={saving} className="w-full">Save Changes</Button>
        </form>
      </main>
    </>
  );
}
