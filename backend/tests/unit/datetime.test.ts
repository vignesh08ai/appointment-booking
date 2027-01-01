/**
 * Unit tests for datetime utility helpers (REQ02 + REQ03 business rules)
 */

import {
  isWithinBookingWindow,
  isModificationAllowed,
  hoursUntilAppointment,
  getMaxBookingDate,
} from "../../src/utils/datetime";

describe("datetime utilities", () => {
  describe("getMaxBookingDate", () => {
    it("should return a date 30 days from now", () => {
      const now = new Date();
      const max = getMaxBookingDate();
      const diffDays = (max.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
      expect(diffDays).toBeCloseTo(30, 0);
    });
  });

  describe("isWithinBookingWindow", () => {
    it("should return true for a date tomorrow", () => {
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
      expect(isWithinBookingWindow(tomorrow)).toBe(true);
    });

    it("should return true for a date in 15 days", () => {
      const inFifteenDays = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000);
      expect(isWithinBookingWindow(inFifteenDays)).toBe(true);
    });

    it("should return false for a date in 31 days (outside window)", () => {
      const inThirtyOneDays = new Date(Date.now() + 31 * 24 * 60 * 60 * 1000);
      expect(isWithinBookingWindow(inThirtyOneDays)).toBe(false);
    });

    it("should return false for a date in the past", () => {
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
      expect(isWithinBookingWindow(yesterday)).toBe(false);
    });

    it("should return false for exactly now (not strictly in the future)", () => {
      const now = new Date();
      expect(isWithinBookingWindow(now)).toBe(false);
    });
  });

  describe("isModificationAllowed (2-hour cutoff — REQ03.2, REQ03.3)", () => {
    it("should return true when appointment is 3 hours away", () => {
      const threeHoursLater = new Date(Date.now() + 3 * 60 * 60 * 1000);
      expect(isModificationAllowed(threeHoursLater)).toBe(true);
    });

    it("should return true when appointment is exactly 2 hours and 1 minute away", () => {
      const twoHoursOneSec = new Date(Date.now() + (2 * 60 + 1) * 60 * 1000);
      expect(isModificationAllowed(twoHoursOneSec)).toBe(true);
    });

    it("should return false when appointment is exactly 2 hours away", () => {
      // Strictly > 2 hours; exactly 2 hours should be blocked
      const exactlyTwoHours = new Date(Date.now() + 2 * 60 * 60 * 1000);
      expect(isModificationAllowed(exactlyTwoHours)).toBe(false);
    });

    it("should return false when appointment is 1 hour away", () => {
      const oneHourLater = new Date(Date.now() + 1 * 60 * 60 * 1000);
      expect(isModificationAllowed(oneHourLater)).toBe(false);
    });

    it("should return false when appointment is in the past", () => {
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
      expect(isModificationAllowed(yesterday)).toBe(false);
    });
  });

  describe("hoursUntilAppointment", () => {
    it("should return approximately 24 for a date 24h from now", () => {
      const twentyFourHoursLater = new Date(Date.now() + 24 * 60 * 60 * 1000);
      expect(hoursUntilAppointment(twentyFourHoursLater)).toBeCloseTo(24, 1);
    });

    it("should return a negative value for a past date", () => {
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
      expect(hoursUntilAppointment(yesterday)).toBeLessThan(0);
    });
  });
});
