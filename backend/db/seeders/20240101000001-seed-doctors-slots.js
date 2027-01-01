'use strict';

const { v4: uuidv4 } = require('uuid');

// ─── Doctor definitions ───────────────────────────────────────────────────────
const doctors = [
  {
    id: uuidv4(),
    name: 'Dr. Sarah Mitchell',
    specialty: 'Cardiology',
    department: 'Cardiology',
    bio: 'Board-certified cardiologist with 15 years of experience in preventive and interventional cardiology.',
    phone: '+15550001001',
    email: 'sarah.mitchell@clinic.com',
  },
  {
    id: uuidv4(),
    name: 'Dr. James Patel',
    specialty: 'Cardiology',
    department: 'Cardiology',
    bio: 'Specialist in echocardiography and heart failure management.',
    phone: '+15550001002',
    email: 'james.patel@clinic.com',
  },
  {
    id: uuidv4(),
    name: 'Dr. Emily Chen',
    specialty: 'Dermatology',
    department: 'Dermatology',
    bio: 'Expert in medical and cosmetic dermatology, skin cancer screening, and acne management.',
    phone: '+15550001003',
    email: 'emily.chen@clinic.com',
  },
  {
    id: uuidv4(),
    name: 'Dr. Robert Nguyen',
    specialty: 'Dermatology',
    department: 'Dermatology',
    bio: 'Focused on eczema, psoriasis, and allergic skin conditions.',
    phone: '+15550001004',
    email: 'robert.nguyen@clinic.com',
  },
  {
    id: uuidv4(),
    name: 'Dr. Angela Brooks',
    specialty: 'General Practice',
    department: 'General Practice',
    bio: 'Family medicine physician providing comprehensive primary care for all ages.',
    phone: '+15550001005',
    email: 'angela.brooks@clinic.com',
  },
  {
    id: uuidv4(),
    name: 'Dr. Kevin Torres',
    specialty: 'General Practice',
    department: 'General Practice',
    bio: 'Preventive care, chronic disease management, and wellness consultations.',
    phone: '+15550001006',
    email: 'kevin.torres@clinic.com',
  },
  {
    id: uuidv4(),
    name: 'Dr. Priya Sharma',
    specialty: 'Orthopedics',
    department: 'Orthopedics',
    bio: 'Orthopedic surgeon specializing in joint replacement and sports injuries.',
    phone: '+15550001007',
    email: 'priya.sharma@clinic.com',
  },
];

/**
 * Generate 30-minute slots for a doctor for the next 30 days.
 * Working hours: Monday–Friday, 09:00–17:00 UTC
 */
function generateSlots(doctorId) {
  const slots = [];
  const now = new Date();
  const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const current = new Date(now);
  current.setUTCHours(0, 0, 0, 0);
  current.setUTCDate(current.getUTCDate() + 1); // start tomorrow

  while (current <= thirtyDaysFromNow) {
    const dayOfWeek = current.getUTCDay(); // 0=Sun, 6=Sat
    if (dayOfWeek >= 1 && dayOfWeek <= 5) {
      // Monday to Friday
      for (let hour = 9; hour < 17; hour++) {
        for (let minute of [0, 30]) {
          const startTime = new Date(current);
          startTime.setUTCHours(hour, minute, 0, 0);
          const endTime = new Date(startTime.getTime() + 30 * 60 * 1000);
          slots.push({
            id: uuidv4(),
            doctor_id: doctorId,
            start_time: startTime,
            end_time: endTime,
            status: 'available',
            created_at: new Date(),
            updated_at: new Date(),
          });
        }
      }
    }
    current.setUTCDate(current.getUTCDate() + 1);
  }

  return slots;
}

module.exports = {
  async up(queryInterface) {
    // Add timestamps to doctors
    const doctorsWithTimestamps = doctors.map((d) => ({
      ...d,
      created_at: new Date(),
      updated_at: new Date(),
    }));

    await queryInterface.bulkInsert('doctors', doctorsWithTimestamps, {});

    // Generate slots for all doctors
    const allSlots = doctors.flatMap((doc) => generateSlots(doc.id));
    await queryInterface.bulkInsert('slots', allSlots, {});

    console.log(`Seeded ${doctors.length} doctors and ${allSlots.length} slots.`);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('slots', null, {});
    await queryInterface.bulkDelete('doctors', null, {});
  },
};
