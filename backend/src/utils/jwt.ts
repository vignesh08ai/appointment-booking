import jwt from "jsonwebtoken";
import { config } from "../config";

export interface JwtPayload {
  patientId: number;
  email: string;
}

/**
 * Sign a JWT token for a patient.
 */
export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn as jwt.SignOptions["expiresIn"],
  });
}

/**
 * Verify and decode a JWT token.
 * Returns the decoded payload or throws if invalid/expired.
 */
export function verifyToken(token: string): JwtPayload {
  const decoded = jwt.verify(token, config.jwt.secret);
  return decoded as JwtPayload;
}
