import { Response, NextFunction } from "express";
import { appointmentService } from "../services/appointment.service";
import type { AuthRequest } from "../middleware/auth.middleware";

// POST /api/appointments
export async function bookAppointment(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const patientId = req.patient!.patientId;
    const appointment = await appointmentService.bookAppointment(patientId, req.body);
    res.status(201).json({
      message: "Appointment booked successfully! A confirmation has been sent.",
      appointment,
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/appointments?status=CONFIRMED
export async function getAppointments(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const patientId = req.patient!.patientId;
    const status = req.query.status as string | undefined;
    const appointments = await appointmentService.getAppointments(patientId, status);
    res.status(200).json(appointments);
  } catch (err) {
    next(err);
  }
}

// PUT /api/appointments/:id/cancel
export async function cancelAppointment(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const patientId = req.patient!.patientId;
    const appointmentId = parseInt(req.params.id, 10);

    if (isNaN(appointmentId)) {
      res.status(400).json({ error: "Invalid appointment ID" });
      return;
    }

    const result = await appointmentService.cancelAppointment(appointmentId, patientId);
    res.status(200).json({ message: "Appointment cancelled successfully.", appointment: result });
  } catch (err) {
    next(err);
  }
}

// PUT /api/appointments/:id/reschedule
export async function rescheduleAppointment(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const patientId = req.patient!.patientId;
    const appointmentId = parseInt(req.params.id, 10);

    if (isNaN(appointmentId)) {
      res.status(400).json({ error: "Invalid appointment ID" });
      return;
    }

    const result = await appointmentService.rescheduleAppointment(
      appointmentId,
      patientId,
      req.body
    );
    res.status(200).json({
      message: "Appointment rescheduled successfully! An updated confirmation has been sent.",
      appointment: result,
    });
  } catch (err) {
    next(err);
  }
}
