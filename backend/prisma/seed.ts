/**
 * Prisma Seed Script
 * Seeds the database with sample doctors and their available slots
 * for the next 30 days (9 AM – 5 PM, 30-minute intervals, weekdays only).
 *
 * Run: npx ts-node prisma/seed.ts
 *   or: npm run prisma:seed
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// ─── Doctor seed data ─────────────────────────────────────────────────────────
const doctors = [
  { name: "Dr. Sarah Johnson",   specialty: "Cardiology",     department: "Internal Medicine" },
  { name: "Dr. Michael Chen",    specialty: "Cardiology",     department: "Internal Medicine" },
  { name: "Dr. Emily Rodriguez", specialty: "Dermatology",    department: "Skin & Allergy" },
  { name: "Dr. James Williams",  specialty: "Dermatology",    department: "Skin & Allergy" },
  { name: "Dr. Priya Patel",     specialty: "Orthopedics",    department: "Bone & Joint" },
  { name: "Dr. David Kim",       specialty: "Orthopedics",    department: "Bone & Joint" },
  { name: "Dr. Lisa Thompson",   specialty: "Neurology",      department: "Brain & Nerve" },
  { name: "Dr. Robert Anderson", specialty: "General Medicine", department: "General Practice" },
  { name: "Dr. Maria Garcia",    specialty: "Pediatrics",     department: "Child Health" },
  { name: "Dr. Ahmed Hassan",    specialty: "Ophthalmology",  department: "Eye Care" },
];

/**
 * Generate 30-minute slots from 09:00 to 17:00
 * for all weekdays (Mon–Fri) in the next 30 days.
 */
function generateSlots(doctorId: number, baseDate: Date): { doctor_id: number; start_time: Date; end_time: Date }[] {
  const slots: { doctor_id: number; start_time: Date; end_time: Date }[] = [];
  const now = new Date();
  const maxDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const current = new Date(baseDate);
  current.setHours(0, 0, 0, 0);

  while (current <= maxDate) {
    const dayOfWeek = current.getDay();
    // Skip weekends (0 = Sunday, 6 = Saturday)
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      // 9 AM to 5 PM (last slot starts at 4:30 PM = end 5 PM)
      for (let hour = 9; hour < 17; hour++) {
        for (const minute of [0, 30]) {
          const startTime = new Date(current);
          startTime.setHours(hour, minute, 0, 0);

          const endTime = new Date(startTime);
          endTime.setMinutes(endTime.getMinutes() + 30);

          // Only add future slots
          if (startTime > now) {
            slots.push({
              doctor_id: doctorId,
              start_time: startTime,
              end_time: endTime,
            });
          }
        }
      }
    }
    current.setDate(current.getDate() + 1);
  }

  return slots;
}

async function main() {
  console.log("🌱 Starting database seed...");

  // Clear existing data (in reverse dependency order)
  await prisma.appointment.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.slot.deleteMany();
  await prisma.doctor.deleteMany();
  await prisma.patient.deleteMany();

  console.log("🗑️  Cleared existing data");

  // Seed doctors
  const createdDoctors = [];
  for (const doctorData of doctors) {
    const doctor = await prisma.doctor.create({ data: doctorData });
    createdDoctors.push(doctor);
    console.log(`  ✅ Created doctor: ${doctor.name} (${doctor.specialty})`);
  }

  // Seed slots for each doctor
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let totalSlots = 0;
  for (const doctor of createdDoctors) {
    const slots = generateSlots(doctor.id, today);
    if (slots.length > 0) {
      await prisma.slot.createMany({ data: slots, skipDuplicates: true });
      totalSlots += slots.length;
      console.log(`  📅 Created ${slots.length} slots for ${doctor.name}`);
    }
  }

  console.log(`\n✅ Seed complete!`);
  console.log(`   Doctors: ${createdDoctors.length}`);
  console.log(`   Slots:   ${totalSlots}`);
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
