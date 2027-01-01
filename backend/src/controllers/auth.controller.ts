import { Request, Response, NextFunction } from "express";
import { patientService } from "../services/patient.service";
import { notificationService } from "../services/notification.service";
import { config } from "../config";

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: config.nodeEnv === "production",
  sameSite: "lax" as const,
  maxAge: 24 * 60 * 60 * 1000, // 24 hours
};

// POST /api/auth/register
export async function register(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await patientService.register(req.body);

    res.cookie("token", result.token, COOKIE_OPTIONS);

    res.status(201).json({
      message: "Registration successful",
      token: result.token,
      patient: result.patient,
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/auth/login
export async function login(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await patientService.login(req.body);

    res.cookie("token", result.token, COOKIE_OPTIONS);

    res.status(200).json({
      message: "Login successful",
      token: result.token,
      patient: result.patient,
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/auth/logout
export async function logout(
  req: Request,
  res: Response
): Promise<void> {
  res.clearCookie("token");
  res.status(200).json({ message: "Logged out successfully" });
}

// POST /api/auth/forgot-password
export async function forgotPassword(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await patientService.forgotPassword(req.body);

    // Send reset email if patient found (silently succeed if not found)
    if (result) {
      await notificationService.sendPasswordReset(
        { name: result.name, email: result.email },
        result.token,
        config.frontendUrl
      );
    }

    // Always return 200 — do not reveal if email exists
    res.status(200).json({
      message:
        "If an account with that email exists, you will receive a password reset link.",
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/auth/reset-password
export async function resetPassword(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await patientService.resetPassword(req.body);
    res.status(200).json({ message: "Password reset successfully. Please log in." });
  } catch (err) {
    next(err);
  }
}
