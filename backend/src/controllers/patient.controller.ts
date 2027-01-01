import { Response, NextFunction } from "express";
import { patientService } from "../services/patient.service";
import type { AuthRequest } from "../middleware/auth.middleware";

// GET /api/patient/profile
export async function getProfile(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const patientId = req.patient!.patientId;
    const profile = await patientService.getProfile(patientId);
    res.status(200).json(profile);
  } catch (err) {
    next(err);
  }
}

// PUT /api/patient/profile
export async function updateProfile(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const patientId = req.patient!.patientId;
    const updated = await patientService.updateProfile(patientId, req.body);
    res.status(200).json({ message: "Profile updated successfully", patient: updated });
  } catch (err) {
    next(err);
  }
}
