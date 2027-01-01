'use strict';

const db = require('../config/database');
const config = require('../config');
const { v4: uuidv4 } = require('uuid');

const SlotModel        = require('../models/slotModel');
const AppointmentModel = require('../models/appointmentModel');
const DoctorModel      = require('../models/doctorModel');
const PatientModel     = require('../models/patientModel');
const notifService     = require('./notificationService');

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────

/**
 * Determine whether we are still within the allowed modification window.
 * Returns true if the appointment can be cancelled/rescheduled (>= 2h away).
 * @param {string} scheduledTime - ISO string
 * @returns {boolean}
 */
const isWithinCutoff = (scheduledTime) => {
  const now = Date.now();
  const apptTime = new Date(scheduledTime).getTime();
  const cutoffMs = config.rules.cancelCutoffHours * 60 * 60 * 1000;
  return (apptTime - now) < cutoffMs; // true → within cutoff → block action
};

/**
 * Check if a slot's start_time is within the allowed 30-day booking window.
 * @param {string} startTime - ISO string
 * @returns {boolean}
 */
const isWithinBookingWindow = (startTime) => {
  const now = Date.now();
  const slotTime = new Date(startTime).getTime();
  const maxMs = config.rules.slotWindowDays * 24 * 60 * 60 * 1000;
  return slotTime > now && slotTime <= now + maxMs;
};

// ─────────────────────────────────────────────
// Service functions
// ─────────────────────────────────────────────

/**
 * Book a slot for the given patient.
 * Atomic: uses conditional UPDATE to prevent double-booking.
 * @param {string} patientId
 * @param {string} slotId
 * @returns {object} Created appointment
 */
const bookSlot = (patientId, slotId) => {
  const slot = SlotModel.findById(slotId);

  if (!slot) {
    const err = new Error('Slot not found.');
    err.statusCode = 404;
    throw err;
  }

  if (!isWithinBookingWindow(slot.start_time)) {
    const err = new Error('Slot is outside the allowed 30-day booking window.');
    err.statusCode = 400;
    throw err;
  }

  // Atomic booking operation inside a transaction
  const appointment = db.transaction(() => {
    const changes = SlotModel.bookIfAvailable(slotId);
    if (changes === 0) {
      const err = new Error('This slot is no longer available.');
      err.statusCode = 409;
      err.code = 'SLOT_TAKEN';
      throw err;
    }

    const apptId = uuidv4();
    return AppointmentModel.create({
      id: apptId,
      patient_id: patientId,
      doctor_id: slot.doctor_id,
      slot_id: slotId,
      scheduled_time: slot.start_time,
    });
  })();

  // Non-blocking confirmation notification (errors logged, not thrown)
  const patient = PatientModel.findById(patientId);
  const doctor  = DoctorModel.findById(slot.doctor_id);
  notifService.sendConfirmation({
    appointmentId: appointment.id,
    patient,
    doctorName: doctor.name,
    scheduledTime: slot.start_time,
  }).catch(() => {}); // already logged in notifService

  return appointment;
};

/**
 * Cancel an appointment. Releases the slot.
 * Enforces the 2-hour cutoff rule.
 * @param {string} patientId
 * @param {string} appointmentId
 * @returns {object} Updated appointment
 */
const cancelAppointment = (patientId, appointmentId) => {
  const appt = AppointmentModel.findById(appointmentId);

  if (!appt) {
    const err = new Error('Appointment not found.');
    err.statusCode = 404;
    throw err;
  }

  if (appt.patient_id !== patientId) {
    const err = new Error('Not authorised to cancel this appointment.');
    err.statusCode = 403;
    throw err;
  }

  if (appt.status === 'cancelled') {
    const err = new Error('Appointment is already cancelled.');
    err.statusCode = 400;
    throw err;
  }

  if (isWithinCutoff(appt.scheduled_time)) {
    const err = new Error(
      `Cancellations are only allowed up to ${config.rules.cancelCutoffHours} hours before the appointment.`
    );
    err.statusCode = 403;
    err.code = 'CUTOFF_VIOLATION';
    throw err;
  }

  db.transaction(() => {
    AppointmentModel.updateStatus(appointmentId, 'cancelled');
    SlotModel.release(appt.slot_id);
  })();

  return AppointmentModel.findById(appointmentId);
};

/**
 * Reschedule an appointment to a new slot.
 * Enforces the 2-hour cutoff rule on the ORIGINAL appointment.
 * Atomically books new slot and releases old one.
 * @param {string} patientId
 * @param {string} appointmentId
 * @param {string} newSlotId
 * @returns {object} Updated appointment
 */
const rescheduleAppointment = (patientId, appointmentId, newSlotId) => {
  const appt = AppointmentModel.findById(appointmentId);

  if (!appt) {
    const err = new Error('Appointment not found.');
    err.statusCode = 404;
    throw err;
  }

  if (appt.patient_id !== patientId) {
    const err = new Error('Not authorised to reschedule this appointment.');
    err.statusCode = 403;
    throw err;
  }

  if (appt.status === 'cancelled') {
    const err = new Error('Cannot reschedule a cancelled appointment.');
    err.statusCode = 400;
    throw err;
  }

  if (isWithinCutoff(appt.scheduled_time)) {
    const err = new Error(
      `Rescheduling is only allowed up to ${config.rules.cancelCutoffHours} hours before the appointment.`
    );
    err.statusCode = 403;
    err.code = 'CUTOFF_VIOLATION';
    throw err;
  }

  const newSlot = SlotModel.findById(newSlotId);

  if (!newSlot) {
    const err = new Error('New slot not found.');
    err.statusCode = 404;
    throw err;
  }

  if (!isWithinBookingWindow(newSlot.start_time)) {
    const err = new Error('New slot is outside the allowed 30-day booking window.');
    err.statusCode = 400;
    throw err;
  }

  if (newSlotId === appt.slot_id) {
    const err = new Error('New slot is the same as the current slot.');
    err.statusCode = 400;
    throw err;
  }

  const updatedAppt = db.transaction(() => {
    const changes = SlotModel.bookIfAvailable(newSlotId);
    if (changes === 0) {
      const err = new Error('The new slot is no longer available.');
      err.statusCode = 409;
      err.code = 'SLOT_TAKEN';
      throw err;
    }

    SlotModel.release(appt.slot_id);
    AppointmentModel.updateSlot(appointmentId, newSlotId, newSlot.start_time);
    return AppointmentModel.findById(appointmentId);
  })();

  // Confirmation for the new booking time
  const patient = PatientModel.findById(patientId);
  const doctor  = DoctorModel.findById(updatedAppt.doctor_id);
  notifService.sendConfirmation({
    appointmentId: appointmentId,
    patient,
    doctorName: doctor.name,
    scheduledTime: newSlot.start_time,
  }).catch(() => {});

  return updatedAppt;
};

module.exports = { bookSlot, cancelAppointment, rescheduleAppointment };
