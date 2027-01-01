import prisma from "../config/database";
import { isWithinBookingWindow, isModificationAllowed } from "../utils/datetime";
import { notificationService } from "./notification.service";
import type {
  BookAppointmentInput,
  RescheduleAppointmentInput,
} from "../validators/schemas";

// ─── Helper: build error with status code ────────────────────────────────────
function makeError(message: string, status: number): Error & { status: number } {
  const err = new Error(message) as Error & { status: number };
  err.status = status;
  return err;
}

class AppointmentService {
  // ─── REQ02.2 — Book appointment (atomic, concurrency-safe) ────────────────

  async bookAppointment(patientId: number, input: BookAppointmentInput) {
    return await prisma.$transaction(async (tx) => {
      // 1. Lock and fetch the slot
      // Using findUnique inside a transaction causes Prisma to use a
      // SELECT ... FOR UPDATE equivalent when combined with isolation level.
      const slot = await tx.slot.findUnique({
        where: { id: input.slotId },
        include: { doctor: true },
      });

      if (!slot) {
        throw makeError("Slot not found", 404);
      }

      // 2. Check availability
      if (slot.is_booked) {
        throw makeError("This slot is no longer available. Please choose another time.", 409);
      }

      // 3. Validate 30-day booking window
      if (!isWithinBookingWindow(slot.start_time)) {
        throw makeError(
          "Booking is only available for slots within the next 30 days.",
          400
        );
      }

      // 4. Mark slot as booked (this will fail on unique constraint if race occurs)
      await tx.slot.update({
        where: { id: input.slotId },
        data: { is_booked: true },
      });

      // 5. Create appointment record
      const appointment = await tx.appointment.create({
        data: {
          patient_id: patientId,
          doctor_id: slot.doctor_id,
          slot_id: input.slotId,
          appointment_time: slot.start_time,
          status: "CONFIRMED",
        },
        include: {
          patient: true,
          doctor: true,
        },
      });

      return appointment;
    }).then(async (appointment) => {
      // Send confirmation notification (async, outside transaction — don't block response)
      setImmediate(async () => {
        try {
          await notificationService.sendBookingConfirmation(
            {
              name: appointment.patient.name,
              email: appointment.patient.email,
              phone: appointment.patient.phone,
              notificationPref: appointment.patient.notification_pref,
            },
            {
              id: appointment.id,
              appointmentTime: appointment.appointment_time,
              doctorName: appointment.doctor.name,
              doctorSpecialty: appointment.doctor.specialty,
            }
          );
        } catch (err) {
          console.error("[Notification] Confirmation failed:", err);
        }
      });

      return {
        id: appointment.id,
        doctorId: appointment.doctor_id,
        doctorName: appointment.doctor.name,
        doctorSpecialty: appointment.doctor.specialty,
        appointmentTime: appointment.appointment_time,
        status: appointment.status,
        slotId: appointment.slot_id,
      };
    });
  }

  // ─── REQ03.1 — List patient appointments ──────────────────────────────────

  async getAppointments(patientId: number, status?: string) {
    const where: Record<string, unknown> = { patient_id: patientId };
    if (status) {
      where.status = status.toUpperCase();
    }

    const appointments = await prisma.appointment.findMany({
      where,
      orderBy: { appointment_time: "asc" },
      include: {
        doctor: {
          select: { id: true, name: true, specialty: true, department: true },
        },
        slot: {
          select: { id: true, start_time: true, end_time: true },
        },
      },
    });

    return appointments.map((a) => ({
      id: a.id,
      appointmentTime: a.appointment_time,
      status: a.status,
      doctor: {
        id: a.doctor.id,
        name: a.doctor.name,
        specialty: a.doctor.specialty,
        department: a.doctor.department,
      },
      slot: {
        id: a.slot.id,
        startTime: a.slot.start_time,
        endTime: a.slot.end_time,
      },
      createdAt: a.created_at,
    }));
  }

  // ─── REQ03.2 — Cancel appointment ─────────────────────────────────────────

  async cancelAppointment(appointmentId: number, patientId: number) {
    return await prisma.$transaction(async (tx) => {
      const appointment = await tx.appointment.findUnique({
        where: { id: appointmentId },
      });

      if (!appointment) {
        throw makeError("Appointment not found", 404);
      }

      // Ensure patient owns this appointment
      if (appointment.patient_id !== patientId) {
        throw makeError("You are not authorized to cancel this appointment", 403);
      }

      // Already cancelled
      if (appointment.status === "CANCELLED") {
        throw makeError("Appointment is already cancelled", 400);
      }

      // 2-hour cutoff rule
      if (!isModificationAllowed(appointment.appointment_time)) {
        throw makeError(
          "Cancellations are not allowed within 2 hours of the appointment time.",
          400
        );
      }

      // Release slot
      await tx.slot.update({
        where: { id: appointment.slot_id },
        data: { is_booked: false },
      });

      // Update appointment status
      const updated = await tx.appointment.update({
        where: { id: appointmentId },
        data: { status: "CANCELLED" },
      });

      return {
        id: updated.id,
        status: updated.status,
        appointmentTime: updated.appointment_time,
      };
    });
  }

  // ─── REQ03.3 — Reschedule appointment ─────────────────────────────────────

  async rescheduleAppointment(
    appointmentId: number,
    patientId: number,
    input: RescheduleAppointmentInput
  ) {
    return await prisma.$transaction(async (tx) => {
      // Fetch current appointment
      const appointment = await tx.appointment.findUnique({
        where: { id: appointmentId },
        include: { doctor: true, patient: true },
      });

      if (!appointment) {
        throw makeError("Appointment not found", 404);
      }

      if (appointment.patient_id !== patientId) {
        throw makeError("You are not authorized to reschedule this appointment", 403);
      }

      if (appointment.status === "CANCELLED") {
        throw makeError("Cannot reschedule a cancelled appointment", 400);
      }

      // 2-hour cutoff on the CURRENT appointment
      if (!isModificationAllowed(appointment.appointment_time)) {
        throw makeError(
          "Rescheduling is not allowed within 2 hours of the appointment time.",
          400
        );
      }

      // Fetch new slot
      const newSlot = await tx.slot.findUnique({
        where: { id: input.newSlotId },
        include: { doctor: true },
      });

      if (!newSlot) {
        throw makeError("New slot not found", 404);
      }

      if (newSlot.is_booked) {
        throw makeError("The selected new slot is no longer available. Please choose another.", 409);
      }

      if (!isWithinBookingWindow(newSlot.start_time)) {
        throw makeError("New slot is outside the 30-day booking window.", 400);
      }

      // Release old slot
      await tx.slot.update({
        where: { id: appointment.slot_id },
        data: { is_booked: false },
      });

      // Book new slot
      await tx.slot.update({
        where: { id: input.newSlotId },
        data: { is_booked: true },
      });

      // Update appointment
      const updated = await tx.appointment.update({
        where: { id: appointmentId },
        data: {
          slot_id: input.newSlotId,
          doctor_id: newSlot.doctor_id,
          appointment_time: newSlot.start_time,
          reminder_sent: false, // reset reminder so it fires again for new time
          status: "CONFIRMED",
        },
        include: { doctor: true },
      });

      return {
        id: updated.id,
        oldSlotId: appointment.slot_id,
        newSlotId: input.newSlotId,
        doctorName: updated.doctor.name,
        appointmentTime: updated.appointment_time,
        status: updated.status,
      };
    }).then(async (result) => {
      // Send updated confirmation notification (async, outside transaction)
      setImmediate(async () => {
        try {
          const fullAppt = await prisma.appointment.findUnique({
            where: { id: result.id },
            include: { patient: true, doctor: true },
          });
          if (fullAppt) {
            await notificationService.sendBookingConfirmation(
              {
                name: fullAppt.patient.name,
                email: fullAppt.patient.email,
                phone: fullAppt.patient.phone,
                notificationPref: fullAppt.patient.notification_pref,
              },
              {
                id: fullAppt.id,
                appointmentTime: fullAppt.appointment_time,
                doctorName: fullAppt.doctor.name,
                doctorSpecialty: fullAppt.doctor.specialty,
              }
            );
          }
        } catch (err) {
          console.error("[Notification] Reschedule confirmation failed:", err);
        }
      });

      return result;
    });
  }
}

export const appointmentService = new AppointmentService();
