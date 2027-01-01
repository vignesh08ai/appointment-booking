import { z } from "zod";

// ─── Patient Registration ─────────────────────────────────────────────────────
export const registerSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be at most 100 characters")
    .trim(),
  age: z
    .number()
    .int("Age must be a whole number")
    .min(1, "Age must be at least 1")
    .max(120, "Age must be at most 120"),
  email: z.string().email("Invalid email address").toLowerCase().trim(),
  phone: z
    .string()
    .regex(
      /^\+?[1-9]\d{7,14}$/,
      "Phone must be a valid international number (e.g., +1234567890)"
    )
    .trim(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[0-9]/, "Password must contain at least one number")
    .regex(
      /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/,
      "Password must contain at least one special character"
    ),
  notificationPref: z.enum(["EMAIL", "SMS", "BOTH"]).default("EMAIL"),
});

// ─── Login ────────────────────────────────────────────────────────────────────
export const loginSchema = z.object({
  email: z.string().email("Invalid email address").toLowerCase().trim(),
  password: z.string().min(1, "Password is required"),
});

// ─── Update Profile ───────────────────────────────────────────────────────────
export const updateProfileSchema = z
  .object({
    phone: z
      .string()
      .regex(
        /^\+?[1-9]\d{7,14}$/,
        "Phone must be a valid international number"
      )
      .trim()
      .optional(),
    email: z
      .string()
      .email("Invalid email address")
      .toLowerCase()
      .trim()
      .optional(),
    notificationPref: z.enum(["EMAIL", "SMS", "BOTH"]).optional(),
    name: z
      .string()
      .min(2)
      .max(100)
      .trim()
      .optional(),
    age: z.number().int().min(1).max(120).optional(),
  })
  .refine(
    (data) => Object.values(data).some((v) => v !== undefined),
    "At least one field must be provided for update"
  );

// ─── Forgot Password ──────────────────────────────────────────────────────────
export const forgotPasswordSchema = z.object({
  email: z.string().email("Invalid email address").toLowerCase().trim(),
});

// ─── Reset Password ───────────────────────────────────────────────────────────
export const resetPasswordSchema = z.object({
  token: z.string().min(1, "Token is required"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[0-9]/, "Password must contain at least one number")
    .regex(
      /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/,
      "Password must contain at least one special character"
    ),
});

// ─── Book Appointment ─────────────────────────────────────────────────────────
export const bookAppointmentSchema = z.object({
  slotId: z.number().int().positive("slotId must be a positive integer"),
});

// ─── Reschedule Appointment ───────────────────────────────────────────────────
export const rescheduleAppointmentSchema = z.object({
  newSlotId: z
    .number()
    .int()
    .positive("newSlotId must be a positive integer"),
});

// ─── Types ────────────────────────────────────────────────────────────────────
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type BookAppointmentInput = z.infer<typeof bookAppointmentSchema>;
export type RescheduleAppointmentInput = z.infer<typeof rescheduleAppointmentSchema>;
