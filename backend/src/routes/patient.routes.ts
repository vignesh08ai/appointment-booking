import { Router } from "express";
import * as patientController from "../controllers/patient.controller";
import { authenticate } from "../middleware/auth.middleware";
import { validate } from "../middleware/validation.middleware";
import { updateProfileSchema } from "../validators/schemas";

const router = Router();

// All patient routes require authentication
router.use(authenticate);

// GET /api/patient/profile
router.get("/profile", patientController.getProfile);

// PUT /api/patient/profile
router.put("/profile", validate(updateProfileSchema), patientController.updateProfile);

export default router;
