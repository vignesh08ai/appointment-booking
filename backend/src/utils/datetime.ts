/**
 * Date/time utility helpers for the appointment booking system.
 * All dates are stored and compared in UTC.
 */

/**
 * Returns the maximum bookable date: now + 30 days.
 */
export function getMaxBookingDate(): Date {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d;
}

/**
 * Returns true if the given appointment time is within the next 30 days
 * AND is in the future.
 */
export function isWithinBookingWindow(appointmentTime: Date): boolean {
  const now = new Date();
  const maxDate = getMaxBookingDate();
  return appointmentTime > now && appointmentTime <= maxDate;
}

/**
 * Returns true if cancel/reschedule is allowed:
 * i.e., the appointment is strictly MORE than 2 hours away.
 */
export function isModificationAllowed(appointmentTime: Date): boolean {
  const now = new Date();
  const diffMs = appointmentTime.getTime() - now.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);
  return diffHours > 2;
}

/**
 * Returns hours until appointment time (can be negative if in the past).
 */
export function hoursUntilAppointment(appointmentTime: Date): number {
  const now = new Date();
  const diffMs = appointmentTime.getTime() - now.getTime();
  return diffMs / (1000 * 60 * 60);
}

/**
 * Format a date to a human-readable string (UTC).
 * e.g., "Monday, January 1, 2025 at 09:00 AM UTC"
 */
export function formatAppointmentDateTime(date: Date): string {
  return date.toLocaleString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  });
}

/**
 * Format a date to a short string for notifications.
 * e.g., "Jan 1, 2025 09:00 AM UTC"
 */
export function formatShortDateTime(date: Date): string {
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  });
}

/**
 * Generate a crypto-random token (for password reset).
 */
export function generateRandomToken(): string {
  const array = new Uint8Array(32);
  // Node.js: use crypto
  const crypto = require("crypto");
  const buf = crypto.randomBytes(32) as Buffer;
  return buf.toString("hex");
}
