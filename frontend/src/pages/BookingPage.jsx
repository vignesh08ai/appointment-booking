import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Navbar, Alert, Button, Spinner } from '../components';
import api from '../api/client';

/**
 * BookingPage – REQ02 + REQ03
 * Step 1: Select specialty → browse doctors
 * Step 2: Select doctor → browse available slots
 * Step 3: Confirm booking
 */
export default function BookingPage() {
  const navigate = useNavigate();

  const [specialties, setSpecialties]         = useState([]);
  const [selectedSpecialty, setSelectedSpecialty] = useState('');
  const [doctors, setDoctors]                 = useState([]);
  const [selectedDoctor, setSelectedDoctor]   = useState(null);
  const [slots, setSlots]                     = useState([]);
  const [selectedSlot, setSelectedSlot]       = useState(null);

  const [loadingSpecialties, setLoadingSpecialties] = useState(true);
  const [loadingDoctors, setLoadingDoctors]         = useState(false);
  const [loadingSlots, setLoadingSlots]             = useState(false);
  const [booking, setBooking]                       = useState(false);
  const [error, setError]                           = useState('');

  // Load specialties on mount
  useEffect(() => {
    api.get('/specialties')
      .then(({ data }) => setSpecialties(data.specialties || []))
      .catch(() => setError('Failed to load specialties.'))
      .finally(() => setLoadingSpecialties(false));
  }, []);

  // Load doctors when specialty changes
  const handleSpecialtyChange = async (e) => {
    const specialty = e.target.value;
    setSelectedSpecialty(specialty);
    setSelectedDoctor(null);
    setSlots([]);
    setSelectedSlot(null);
    setError('');

    if (!specialty) return;
    setLoadingDoctors(true);
    try {
      const { data } = await api.get('/doctors', { params: { specialty } });
      setDoctors(data.doctors || []);
    } catch {
      setError('Failed to load doctors.');
    } finally {
      setLoadingDoctors(false);
    }
  };

  // Load slots when doctor is selected
  const handleSelectDoctor = async (doctor) => {
    setSelectedDoctor(doctor);
    setSlots([]);
    setSelectedSlot(null);
    setError('');
    setLoadingSlots(true);
    try {
      const { data } = await api.get(`/doctors/${doctor.id}/slots`);
      setSlots(data.slots || []);
    } catch {
      setError('Failed to load available slots.');
    } finally {
      setLoadingSlots(false);
    }
  };

  // Confirm booking
  const handleBook = async () => {
    if (!selectedSlot) return;
    setBooking(true);
    setError('');
    try {
      await api.post('/appointments', {
        doctorId: selectedDoctor.id,
        slotId: selectedSlot.id,
      });
      navigate('/appointments', { state: { booked: true } });
    } catch (err) {
      const code = err.response?.data?.code;
      if (code === 'SLOT_ALREADY_BOOKED') {
        setError('This slot was just taken by another patient. Please choose a different slot.');
        setSelectedSlot(null);
        // Re-fetch slots to show updated availability
        handleSelectDoctor(selectedDoctor);
      } else {
        setError(err.response?.data?.message || 'Booking failed. Please try again.');
      }
    } finally {
      setBooking(false);
    }
  };

  const formatDateTime = (iso) =>
    new Date(iso).toLocaleString('en-US', {
      weekday: 'short', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });

  return (
    <>
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 py-10">
        <h1 className="text-2xl font-bold text-gray-800 mb-6">Book an Appointment</h1>
        <Alert type="error" message={error} />

        {/* Step 1: Specialty */}
        <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
          <h2 className="text-lg font-semibold text-gray-700 mb-3">Step 1 – Select Specialty</h2>
          {loadingSpecialties ? <Spinner /> : (
            <select
              value={selectedSpecialty}
              onChange={handleSpecialtyChange}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="">-- Choose a specialty --</option>
              {specialties.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          )}
        </section>

        {/* Step 2: Doctor List */}
        {selectedSpecialty && (
          <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
            <h2 className="text-lg font-semibold text-gray-700 mb-3">
              Step 2 – Choose a Doctor
            </h2>
            {loadingDoctors ? <Spinner /> : doctors.length === 0 ? (
              <p className="text-gray-500 text-sm">No doctors available for this specialty.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {doctors.map((doc) => (
                  <button
                    key={doc.id}
                    onClick={() => handleSelectDoctor(doc)}
                    className={`text-left p-4 rounded-lg border transition-all ${
                      selectedDoctor?.id === doc.id
                        ? 'border-primary-500 bg-primary-50'
                        : 'border-gray-200 hover:border-primary-300 hover:bg-gray-50'
                    }`}
                  >
                    <p className="font-medium text-gray-800">{doc.display_name}</p>
                    <p className="text-sm text-gray-500">{doc.specialty}</p>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Step 3: Slot Selection */}
        {selectedDoctor && (
          <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
            <h2 className="text-lg font-semibold text-gray-700 mb-1">
              Step 3 – Pick a Time Slot
            </h2>
            <p className="text-sm text-gray-500 mb-4">
              Showing available slots for {selectedDoctor.display_name} in the next 30 days.
            </p>
            {loadingSlots ? <Spinner /> : slots.length === 0 ? (
              <p className="text-gray-500 text-sm">No available slots in the next 30 days.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-60 overflow-y-auto">
                {slots.map((slot) => (
                  <button
                    key={slot.id}
                    onClick={() => setSelectedSlot(slot)}
                    className={`text-xs p-2 rounded border transition-all ${
                      selectedSlot?.id === slot.id
                        ? 'border-primary-500 bg-primary-50 font-semibold'
                        : 'border-gray-200 hover:border-primary-300 hover:bg-gray-50'
                    }`}
                  >
                    {formatDateTime(slot.start_time)}
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Confirm Booking */}
        {selectedSlot && (
          <section className="bg-primary-50 border border-primary-200 rounded-xl p-6">
            <h2 className="text-lg font-semibold text-gray-700 mb-2">Confirm Your Booking</h2>
            <ul className="text-sm text-gray-700 space-y-1 mb-4">
              <li><strong>Doctor:</strong> {selectedDoctor.display_name}</li>
              <li><strong>Specialty:</strong> {selectedDoctor.specialty}</li>
              <li><strong>Date & Time:</strong> {formatDateTime(selectedSlot.start_time)}</li>
            </ul>
            <Button onClick={handleBook} loading={booking}>
              Confirm Booking
            </Button>
          </section>
        )}
      </main>
    </>
  );
}
