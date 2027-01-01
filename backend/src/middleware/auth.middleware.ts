import { Request, Response, NextFunction } from "express";
import { verifyToken } from "../utils/jwt";

/**
 * Extend Express Request to carry the authenticated patient's data.
 */
export interface AuthRequest extends Request {
  patient?: {
    patientId: number;
    email: string;
  };
}

/**
 * Middleware: verify JWT token from Authorization header or httpOnly cookie.
 * Attaches `req.patient` on success; returns 401 on failure.
 */
export function authenticate(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void {
  try {
    let token: string | undefined;

    // 1. Check Authorization header: "Bearer <token>"
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.substring(7);
    }

    // 2. Fall back to httpOnly cookie
    if (!token && req.cookies?.token) {
      token = req.cookies.token as string;
    }

    if (!token) {
      res.status(401).json({ error: "Authentication required. Please log in." });
      return;
    }

    const payload = verifyToken(token);
    req.patient = {
      patientId: payload.patientId,
      email: payload.email,
    };

    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token. Please log in again." });
  }
}
