import prisma from "../config/database";
import { getMaxBookingDate } from "../utils/datetime";

class DoctorService {
  // ─── REQ02.1 — Search doctors by specialty ────────────────────────────────

  async getDoctors(specialty?: string) {
    const where = specialty ? { specialty } : {};

    const doctors = await prisma.doctor.findMany({
      where,
      orderBy: [{ specialty: "asc" }, { name: "asc" }],
      include: {
        _count: {
          select: {
            slots: {
              where: {
                is_booked: false,
                start_time: {
                  gte: new Date(),
                  lte: getMaxBookingDate(),
                },
              },
            },
          },
        },
      },
    });

    return doctors.map((d) => ({
      id: d.id,
      name: d.name,
      specialty: d.specialty,
      department: d.department,
      availableSlots: d._count.slots,
    }));
  }

  // ─── List all unique specialties ──────────────────────────────────────────

  async getSpecialties(): Promise<string[]> {
    const result = await prisma.doctor.findMany({
      distinct: ["specialty"],
      select: { specialty: true },
      orderBy: { specialty: "asc" },
    });
    return result.map((r) => r.specialty);
  }

  // ─── REQ02.1 — Get available slots for a doctor within 30-day window ──────

  async getDoctorSlots(doctorId: number) {
    // Verify doctor exists
    const doctor = await prisma.doctor.findUnique({ where: { id: doctorId } });
    if (!doctor) {
      const err = new Error("Doctor not found") as Error & { status: number };
      err.status = 404;
      throw err;
    }

    const now = new Date();
    const maxDate = getMaxBookingDate();

    const slots = await prisma.slot.findMany({
      where: {
        doctor_id: doctorId,
        is_booked: false,
        start_time: {
          gte: now,
          lte: maxDate,
        },
      },
      orderBy: { start_time: "asc" },
    });

    return {
      doctor: {
        id: doctor.id,
        name: doctor.name,
        specialty: doctor.specialty,
        department: doctor.department,
      },
      slots: slots.map((s) => ({
        id: s.id,
        startTime: s.start_time,
        endTime: s.end_time,
        isBooked: s.is_booked,
      })),
    };
  }
}

export const doctorService = new DoctorService();
