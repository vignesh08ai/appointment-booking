import prisma from "../config/database";
import { hashPassword, comparePassword } from "../utils/hash";
import { signToken } from "../utils/jwt";
import { generateRandomToken } from "../utils/datetime";
import type {
  RegisterInput,
  LoginInput,
  UpdateProfileInput,
  ForgotPasswordInput,
  ResetPasswordInput,
} from "../validators/schemas";

// ─── Types ────────────────────────────────────────────────────────────────────
export interface AuthResult {
  token: string;
  patient: {
    id: number;
    name: string;
    email: string;
    phone: string;
    age: number;
    notificationPref: string;
  };
}

class PatientService {
  // ─── REQ01.1 — Register ────────────────────────────────────────────────────

  async register(input: RegisterInput): Promise<AuthResult> {
    // Check for duplicate email
    const existingEmail = await prisma.patient.findUnique({
      where: { email: input.email },
    });
    if (existingEmail) {
      const err = new Error("Email address is already in use") as Error & { status: number };
      err.status = 409;
      throw err;
    }

    // Check for duplicate phone
    const existingPhone = await prisma.patient.findUnique({
      where: { phone: input.phone },
    });
    if (existingPhone) {
      const err = new Error("Phone number is already in use") as Error & { status: number };
      err.status = 409;
      throw err;
    }

    const password_hash = await hashPassword(input.password);

    const patient = await prisma.patient.create({
      data: {
        name: input.name,
        age: input.age,
        email: input.email,
        phone: input.phone,
        password_hash,
        notification_pref: input.notificationPref,
      },
    });

    const token = signToken({ patientId: patient.id, email: patient.email });

    return {
      token,
      patient: {
        id: patient.id,
        name: patient.name,
        email: patient.email,
        phone: patient.phone,
        age: patient.age,
        notificationPref: patient.notification_pref,
      },
    };
  }

  // ─── REQ01.2 — Login ───────────────────────────────────────────────────────

  async login(input: LoginInput): Promise<AuthResult> {
    const patient = await prisma.patient.findUnique({
      where: { email: input.email },
    });

    if (!patient) {
      const err = new Error("Invalid email or password") as Error & { status: number };
      err.status = 401;
      throw err;
    }

    const isValid = await comparePassword(input.password, patient.password_hash);
    if (!isValid) {
      const err = new Error("Invalid email or password") as Error & { status: number };
      err.status = 401;
      throw err;
    }

    const token = signToken({ patientId: patient.id, email: patient.email });

    return {
      token,
      patient: {
        id: patient.id,
        name: patient.name,
        email: patient.email,
        phone: patient.phone,
        age: patient.age,
        notificationPref: patient.notification_pref,
      },
    };
  }

  // ─── REQ01.3 — Get Profile ─────────────────────────────────────────────────

  async getProfile(patientId: number) {
    const patient = await prisma.patient.findUnique({
      where: { id: patientId },
      select: {
        id: true,
        name: true,
        age: true,
        email: true,
        phone: true,
        notification_pref: true,
        created_at: true,
      },
    });

    if (!patient) {
      const err = new Error("Patient not found") as Error & { status: number };
      err.status = 404;
      throw err;
    }

    return {
      id: patient.id,
      name: patient.name,
      age: patient.age,
      email: patient.email,
      phone: patient.phone,
      notificationPref: patient.notification_pref,
      createdAt: patient.created_at,
    };
  }

  // ─── REQ01.3 — Update Profile ──────────────────────────────────────────────

  async updateProfile(patientId: number, input: UpdateProfileInput) {
    // Check new email uniqueness (if being changed)
    if (input.email) {
      const existingEmail = await prisma.patient.findFirst({
        where: { email: input.email, NOT: { id: patientId } },
      });
      if (existingEmail) {
        const err = new Error("Email address is already in use") as Error & { status: number };
        err.status = 409;
        throw err;
      }
    }

    // Check new phone uniqueness (if being changed)
    if (input.phone) {
      const existingPhone = await prisma.patient.findFirst({
        where: { phone: input.phone, NOT: { id: patientId } },
      });
      if (existingPhone) {
        const err = new Error("Phone number is already in use") as Error & { status: number };
        err.status = 409;
        throw err;
      }
    }

    const updated = await prisma.patient.update({
      where: { id: patientId },
      data: {
        ...(input.name && { name: input.name }),
        ...(input.age && { age: input.age }),
        ...(input.email && { email: input.email }),
        ...(input.phone && { phone: input.phone }),
        ...(input.notificationPref && { notification_pref: input.notificationPref }),
      },
      select: {
        id: true,
        name: true,
        age: true,
        email: true,
        phone: true,
        notification_pref: true,
      },
    });

    return {
      id: updated.id,
      name: updated.name,
      age: updated.age,
      email: updated.email,
      phone: updated.phone,
      notificationPref: updated.notification_pref,
    };
  }

  // ─── REQ01.4 (optional) — Forgot Password ─────────────────────────────────

  async forgotPassword(
    input: ForgotPasswordInput
  ): Promise<{ token: string; email: string; name: string } | null> {
    const patient = await prisma.patient.findUnique({
      where: { email: input.email },
    });

    // Do not reveal whether email exists; silently succeed
    if (!patient) return null;

    // Invalidate old tokens
    await prisma.passwordResetToken.updateMany({
      where: { patient_id: patient.id, used: false },
      data: { used: true },
    });

    const token = generateRandomToken();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await prisma.passwordResetToken.create({
      data: {
        patient_id: patient.id,
        token,
        expires_at: expiresAt,
      },
    });

    return { token, email: patient.email, name: patient.name };
  }

  // ─── REQ01.4 (optional) — Reset Password ──────────────────────────────────

  async resetPassword(input: ResetPasswordInput): Promise<void> {
    const resetToken = await prisma.passwordResetToken.findUnique({
      where: { token: input.token },
      include: { patient: true },
    });

    if (!resetToken || resetToken.used || resetToken.expires_at < new Date()) {
      const err = new Error("Invalid or expired reset token") as Error & { status: number };
      err.status = 400;
      throw err;
    }

    const password_hash = await hashPassword(input.password);

    await prisma.$transaction([
      prisma.patient.update({
        where: { id: resetToken.patient_id },
        data: { password_hash },
      }),
      prisma.passwordResetToken.update({
        where: { id: resetToken.id },
        data: { used: true },
      }),
    ]);
  }
}

export const patientService = new PatientService();
