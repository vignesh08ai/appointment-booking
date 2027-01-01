'use strict';

const CANCELLATION_CUTOFF_HOURS = 2;
const BOOKING_WINDOW_DAYS = 30;

/**
 * Checks whether a cancellation or reschedule is allowed.
 * Policy: the appointment start time must be MORE THAN 2 hours from now.
 *
 * @param {Date|string} appointmentStartTime
 * @returns {{ allowed: boolean, reason?: string }}
 */
function canCancelOrReschedule(appointmentStartTime) {
  const now = new Date();
  const startTime = new Date(appointmentStartTime);
  const diffMs = startTime.getTime() - now.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);

  if (diffHours <= CANCELLATION_CUTOFF_HOURS) {
    return {
      allowed: false,
      reason: `Cancellations and reschedules are only allowed more than ${CANCELLATION_CUTOFF_HOURS} hours before the appointment.`,
    };
  }

  return { allowed: true };
}

/**
 * Checks whether a slot's start time falls within the next 30 days.
 *
 * @param {Date|string} slotStartTime
 * @returns {{ valid: boolean, reason?: string }}
 */
function isWithinBookingWindow(slotStartTime) {
  const now = new Date();
  const startTime = new Date(slotStartTime);
  const maxTime = new Date(now.getTime() + BOOKING_WINDOW_DAYS * 24 * 60 * 60 * 1000);

  if (startTime <= now) {
    return { valid: false, reason: 'Cannot book a slot in the past.' };
  }

  if (startTime > maxTime) {
    return {
      valid: false,
      reason: `Booking is only available within the next ${BOOKING_WINDOW_DAYS} days.`,
    };
  }

  return { valid: true };
}

module.exports = { canCancelOrReschedule, isWithinBookingWindow, BOOKING_WINDOW_DAYS };
