/**
 * Unit tests for password hashing and JWT utilities
 */

import { hashPassword, comparePassword } from "../../src/utils/hash";
import { signToken, verifyToken } from "../../src/utils/jwt";

// ─── Password hashing ─────────────────────────────────────────────────────────
describe("hash utilities", () => {
  const plainPassword = "SecurePass123!";

  it("should hash a password and return a different string", async () => {
    const hash = await hashPassword(plainPassword);
    expect(hash).not.toBe(plainPassword);
    expect(hash.length).toBeGreaterThan(20);
  });

  it("should verify a correct password against its hash", async () => {
    const hash = await hashPassword(plainPassword);
    const result = await comparePassword(plainPassword, hash);
    expect(result).toBe(true);
  });

  it("should reject an incorrect password", async () => {
    const hash = await hashPassword(plainPassword);
    const result = await comparePassword("WrongPassword1!", hash);
    expect(result).toBe(false);
  });

  it("should produce a different hash for the same password each time (salt)", async () => {
    const hash1 = await hashPassword(plainPassword);
    const hash2 = await hashPassword(plainPassword);
    expect(hash1).not.toBe(hash2);
  });
});

// ─── JWT ──────────────────────────────────────────────────────────────────────
describe("jwt utilities", () => {
  const payload = { patientId: 1, email: "test@example.com" };

  it("should sign and verify a token successfully", () => {
    const token = signToken(payload);
    expect(typeof token).toBe("string");

    const decoded = verifyToken(token);
    expect(decoded.patientId).toBe(payload.patientId);
    expect(decoded.email).toBe(payload.email);
  });

  it("should throw on an invalid token", () => {
    expect(() => verifyToken("invalid.token.here")).toThrow();
  });

  it("should throw on a tampered token", () => {
    const token = signToken(payload);
    const tampered = token.slice(0, -5) + "xxxxx";
    expect(() => verifyToken(tampered)).toThrow();
  });
});
