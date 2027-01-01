import { Router } from "express";
import * as doctorController from "../controllers/doctor.controller";
import { authenticate } from "../middleware/auth.middleware";

const router = Router();

// All doctor routes require authentication (booking context = logged in)
router.use(authenticate);

// GET /api/doctors?specialty=Cardiology
router.get("/", doctorController.getDoctors);

// GET /api/doctors/specialties  (must be before /:id to avoid conflict)
router.get("/specialties", doctorController.getSpecialties);

// GET /api/doctors/:id/slots
router.get("/:id/slots", doctorController.getDoctorSlots);

export default router;
