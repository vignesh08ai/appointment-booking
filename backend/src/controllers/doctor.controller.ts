import { Request, Response, NextFunction } from "express";
import { doctorService } from "../services/doctor.service";

// GET /api/doctors?specialty=Cardiology
export async function getDoctors(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const specialty = req.query.specialty as string | undefined;
    const doctors = await doctorService.getDoctors(specialty);
    res.status(200).json(doctors);
  } catch (err) {
    next(err);
  }
}

// GET /api/doctors/specialties
export async function getSpecialties(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const specialties = await doctorService.getSpecialties();
    res.status(200).json(specialties);
  } catch (err) {
    next(err);
  }
}

// GET /api/doctors/:id/slots
export async function getDoctorSlots(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const doctorId = parseInt(req.params.id, 10);
    if (isNaN(doctorId)) {
      res.status(400).json({ error: "Invalid doctor ID" });
      return;
    }
    const data = await doctorService.getDoctorSlots(doctorId);
    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
}
