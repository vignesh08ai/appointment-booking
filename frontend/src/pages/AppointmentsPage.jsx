import React, { useState, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { Navbar, Alert, Button, Spinner } from '../components';
import api from '../api/client';

/**
 * AppointmentsPage – REQ04
 * Lists all upcoming confirmed appointments.
 * Allows cancel (>=2h before) and reschedule (>=2h before).
 */
export default function AppointmentsPage() {
  const location = useLocation();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState('');
  const [success, setSuccess]           = useState(
    location.state?.booked ? 'Appointment booked successfully! A confirmation has been sent to you.' : ''
  );

  // Reschedule modal state
  const [rescheduling, setRescheduling]       = useState(null); // appointment being rescheduled
  const [slots, setSlots]                     = useState([]);
  const [loadingSlots, setLoadingSlots]       = useState(false);
  const [selectedNewSlot, setSelectedNewSlot] = useState(null);
  const [savingReschedule, setSavingReschedule] = useState(false);

  const fetchAppointments = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/appointments');
      setAppointments(data.appointments || []);
    } catch {
      setError('Failed to load appointments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAppointments(); }, [fetchAppointments]);

  const handleCancel = async (appointmentId) => {
    if (!window.confirm('Cancel this appointment?')) return;
    setError('');
    setSuccess('');
    try {
      await api.post(`/appointments/${appointmentId}/cancel`);
      setSuccess('Appointment cancelled successfully. The slot has been released.');
      fetchAppointments();
    } catch (err) {
      const code = err.response?.data?.code;
      if (code === 'CANCELLATION_NOT_ALLOWED') {
        setError('This appointment cannot be cancelled within 2 hours of its scheduled time.');
      } else {
        setError(err.response?.data?.message || 'Failed to cancel appointment.');
      }
    }
  };

  const openReschedule = async (appt) => {
    setRescheduling(appt);
    setSelectedNewSlot(null);
    setLoadingSlots(true);
    setError('');
    try {
      const { data } = await api.get(`/doctors/${appt.doctor_id}/slots`);
      setSlots(data.slots || []);
    } catch {
      setError('Failed to load available slots.');
    } finally {
      setLoadingSlots(false);
    }
  };

  const handleReschedule = async () => {
    if (!selectedNewSlot) return;
    setSavingReschedule(true);
    setError('');
    try {
      await api.post(`/appointments/${rescheduling.id}/reschedule`, { newSlotId: selectedNewSlot.id });
      setSuccess('Appointment rescheduled successfully.');
      setRescheduling(null);
      setSlots([]);
      fetchAppointments();
    } catch (err) {
      const code = err.response?.data?.code;
      if (code === 'RESCHEDULE_NOT_ALLOWED') {
        setError('Rescheduling is not allowed within 2 hours of the appointment.');
      } else if (code === 'SLOT_ALREADY_BOOKED') {
        setError('The selected slot is no longer available. Please choose another.');
        setSelectedNewSlot(null);
      } else {
        setError(err.response?.data?.message || 'Failed to reschedule.');
      }
    } finally {
      setSavingReschedule(false);
    }
  };

  const formatDT = (iso) =>
    new Date(iso).toLocaleString('en-US', {
      weekday: 'short', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });

  /** True if appointment is within 2 hours (cancel/reschedule should be disabled) */
  const isWithinCutoff = (startTime) =>
    new Date(startTime) - Date.now() < 2 * 60 * 60 * 1000;

  if (loading) return <><Navbar /><Spinner /></>;

  return (
    <>
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 py-10">
        <h1 className="text-2xl font-bold text-gray-800 mb-6">My Appointments</h1>
        <Alert type="success" message={success} />
        <Alert type="error"   message={error}   />

        {appointments.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-10 text-center">
            <p className="text-gray-500">You have no upcoming appointments.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {appointments.map((appt) => {
              const locked = isWithinCutoff(appt.start_time);
              return (
                <div key={appt.id} className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <p className="font-semibold text-gray-800">{appt.doctor_name}</p>
                      <p className="text-sm text-gray-500">{appt.specialty}</p>
                      <p className="text-sm text-gray-700 mt-1">
                        📅 {formatDT(appt.start_time)} – {formatDT(appt.end_time)}
                      </p>
                      {locked && (
                        <p className="text-xs text-amber-600 mt-1">
                          ⚠️ Within 2-hour cutoff – cancel/reschedule not available
                        </p>
                      )}
                    </div>
                    <div className="flex gap-2 flex-shrink-0">
                      <Button
                        variant="outline"
                        disabled={locked}
                        onClick={() => openReschedule(appt)}
                        className="text-xs"
                      >
                        Reschedule
                      </Button>
                      <Button
                        variant="danger"
                        disabled={locked}
                        onClick={() => handleCancel(appt.id)}
                        className="text-xs"
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Reschedule Modal */}
        {rescheduling && (
          <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-lg w-full max-w-lg p-6">
              <h2 className="text-lg font-bold text-gray-800 mb-1">Reschedule Appointment</h2>
              <p className="text-sm text-gray-500 mb-4">
                Current: {formatDT(rescheduling.start_time)} with {rescheduling.doctor_name}
              </p>
              {loadingSlots ? <Spinner /> : slots.length === 0 ? (
                <p className="text-gray-500 text-sm">No available slots in the next 30 days.</p>
              ) : (
                <div className="grid grid-cols-2 gap-2 max-h-60 overflow-y-auto mb-4">
                  {slots.map((slot) => (
                    <button
                      key={slot.id}
                      onClick={() => setSelectedNewSlot(slot)}
                      className={`text-xs p-2 rounded border transition-all ${
                        selectedNewSlot?.id === slot.id
                          ? 'border-primary-500 bg-primary-50 font-semibold'
                          : 'border-gray-200 hover:border-primary-300'
                      }`}
                    >
                      {formatDT(slot.start_time)}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => { setRescheduling(null); setSlots([]); }}>
                  Cancel
                </Button>
                <Button
                  loading={savingReschedule}
                  disabled={!selectedNewSlot}
                  onClick={handleReschedule}
                >
                  Confirm Reschedule
                </Button>
              </div>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
