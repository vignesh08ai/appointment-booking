import { Router } from "express";
import * as appointmentController from "../controllers/appointment.controller";
import { authenticate } from "../middleware/auth.middleware";
import { validate } from "../middleware/validation.middleware";
import {
  bookAppointmentSchema,
  rescheduleAppointmentSchema,
} from "../validators/schemas";

const router = Router();

// All appointment routes require authentication
router.use(authenticate);

// POST /api/appointments — Book an appointment
router.post("/", validate(bookAppointmentSchema), appointmentController.bookAppointment);

// GET /api/appointments — List patient's appointments
router.get("/", appointmentController.getAppointments);

// PUT /api/appointments/:id/cancel — Cancel an appointment
router.put("/:id/cancel", appointmentController.cancelAppointment);

// PUT /api/appointments/:id/reschedule — Reschedule an appointment
router.put(
  "/:id/reschedule",
  validate(rescheduleAppointmentSchema),
  appointmentController.rescheduleAppointment
);

export default router;
