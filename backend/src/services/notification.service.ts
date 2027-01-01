import sgMail from "@sendgrid/mail";
import twilio from "twilio";
import { config } from "../config";
import { formatAppointmentDateTime } from "../utils/datetime";

// ─── Types ────────────────────────────────────────────────────────────────────
interface AppointmentDetails {
  id: number;
  appointmentTime: Date;
  doctorName: string;
  doctorSpecialty: string;
}

interface PatientDetails {
  name: string;
  email: string;
  phone: string;
  notificationPref: string;
}

// ─── Initialize providers (only if keys are set) ─────────────────────────────
if (config.sendgrid.apiKey) {
  sgMail.setApiKey(config.sendgrid.apiKey);
}

const twilioClient =
  config.twilio.accountSid && config.twilio.authToken
    ? twilio(config.twilio.accountSid, config.twilio.authToken)
    : null;

class NotificationService {
  // ─── Internal: Send Email ─────────────────────────────────────────────────

  private async sendEmail(
    to: string,
    subject: string,
    body: string
  ): Promise<void> {
    if (config.notificationMock || !config.sendgrid.apiKey) {
      console.log(`[NOTIFICATION MOCK - EMAIL]`);
      console.log(`  To: ${to}`);
      console.log(`  Subject: ${subject}`);
      console.log(`  Body: ${body}`);
      return;
    }

    try {
      await sgMail.send({
        to,
        from: config.sendgrid.fromEmail,
        subject,
        text: body,
        html: `<p>${body.replace(/\n/g, "<br>")}</p>`,
      });
      console.log(`[Notification] Email sent to ${to}`);
    } catch (err) {
      console.error(`[Notification] Failed to send email to ${to}:`, err);
    }
  }

  // ─── Internal: Send SMS ───────────────────────────────────────────────────

  private async sendSMS(to: string, body: string): Promise<void> {
    if (config.notificationMock || !twilioClient || !config.twilio.phoneNumber) {
      console.log(`[NOTIFICATION MOCK - SMS]`);
      console.log(`  To: ${to}`);
      console.log(`  Body: ${body}`);
      return;
    }

    try {
      await twilioClient.messages.create({
        body,
        from: config.twilio.phoneNumber,
        to,
      });
      console.log(`[Notification] SMS sent to ${to}`);
    } catch (err) {
      console.error(`[Notification] Failed to send SMS to ${to}:`, err);
    }
  }

  // ─── Internal: Route notification based on patient preference ────────────

  private async sendToPatient(
    patient: PatientDetails,
    subject: string,
    body: string
  ): Promise<void> {
    const pref = patient.notificationPref;

    if (pref === "EMAIL" || pref === "BOTH") {
      await this.sendEmail(patient.email, subject, body);
    }

    if (pref === "SMS" || pref === "BOTH") {
      await this.sendSMS(patient.phone, body);
    }

    // Fallback: if preference is EMAIL but email is missing, try SMS
    if (pref === "EMAIL" && !patient.email && patient.phone) {
      await this.sendSMS(patient.phone, body);
    }
  }

  // ─── REQ03.4 — Booking Confirmation ──────────────────────────────────────

  async sendBookingConfirmation(
    patient: PatientDetails,
    appointment: AppointmentDetails
  ): Promise<void> {
    const formattedTime = formatAppointmentDateTime(appointment.appointmentTime);

    const subject = `✅ Appointment Confirmed – ${appointment.doctorName}`;
    const body = [
      `Dear ${patient.name},`,
      ``,
      `Your appointment has been successfully booked!`,
      ``,
      `Details:`,
      `  Doctor    : ${appointment.doctorName}`,
      `  Specialty : ${appointment.doctorSpecialty}`,
      `  Date/Time : ${formattedTime}`,
      `  Booking ID: #${appointment.id}`,
      ``,
      `To cancel or reschedule, please do so at least 2 hours before your appointment.`,
      ``,
      `Thank you for choosing our service.`,
    ].join("\n");

    await this.sendToPatient(patient, subject, body);
  }

  // ─── REQ03.5 — 24-Hour Reminder ───────────────────────────────────────────

  async sendAppointmentReminder(
    patient: PatientDetails,
    appointment: AppointmentDetails
  ): Promise<void> {
    const formattedTime = formatAppointmentDateTime(appointment.appointmentTime);

    const subject = `⏰ Reminder: Appointment Tomorrow – ${appointment.doctorName}`;
    const body = [
      `Dear ${patient.name},`,
      ``,
      `This is a friendly reminder that you have an upcoming appointment.`,
      ``,
      `Details:`,
      `  Doctor    : ${appointment.doctorName}`,
      `  Specialty : ${appointment.doctorSpecialty}`,
      `  Date/Time : ${formattedTime}`,
      `  Booking ID: #${appointment.id}`,
      ``,
      `If you need to cancel or reschedule, please act now — changes are not allowed within 2 hours of the appointment.`,
      ``,
      `We look forward to seeing you!`,
    ].join("\n");

    await this.sendToPatient(patient, subject, body);
  }

  // ─── Password Reset Email ─────────────────────────────────────────────────

  async sendPasswordReset(
    patient: { name: string; email: string },
    resetToken: string,
    frontendUrl: string
  ): Promise<void> {
    const resetUrl = `${frontendUrl}/reset-password?token=${resetToken}`;

    const subject = "🔑 Password Reset Request";
    const body = [
      `Dear ${patient.name},`,
      ``,
      `We received a request to reset your password.`,
      ``,
      `Click the link below to reset your password (valid for 1 hour):`,
      `${resetUrl}`,
      ``,
      `If you did not request a password reset, please ignore this email.`,
    ].join("\n");

    await this.sendEmail(patient.email, subject, body);
  }
}

export const notificationService = new NotificationService();
