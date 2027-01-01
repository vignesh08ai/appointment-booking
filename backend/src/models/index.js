'use strict';

const { Sequelize, DataTypes } = require('sequelize');

const sequelize = new Sequelize(process.env.DATABASE_URL, {
  dialect: 'postgres',
  logging: process.env.NODE_ENV === 'development' ? console.log : false,
  pool: {
    max: 10,
    min: 0,
    acquire: 30000,
    idle: 10000,
  },
});

// Import model definitions
const Patient = require('./Patient')(sequelize, DataTypes);
const Doctor = require('./Doctor')(sequelize, DataTypes);
const Slot = require('./Slot')(sequelize, DataTypes);
const Appointment = require('./Appointment')(sequelize, DataTypes);

// ─── Associations ─────────────────────────────────────────────────────────────

// Doctor has many Slots
Doctor.hasMany(Slot, { foreignKey: 'doctor_id', as: 'slots' });
Slot.belongsTo(Doctor, { foreignKey: 'doctor_id', as: 'doctor' });

// Patient has many Appointments
Patient.hasMany(Appointment, { foreignKey: 'patient_id', as: 'appointments' });
Appointment.belongsTo(Patient, { foreignKey: 'patient_id', as: 'patient' });

// Doctor has many Appointments
Doctor.hasMany(Appointment, { foreignKey: 'doctor_id', as: 'appointments' });
Appointment.belongsTo(Doctor, { foreignKey: 'doctor_id', as: 'doctor' });

// Slot has one Appointment
Slot.hasOne(Appointment, { foreignKey: 'slot_id', as: 'appointment' });
Appointment.belongsTo(Slot, { foreignKey: 'slot_id', as: 'slot' });

module.exports = {
  sequelize,
  Sequelize,
  Patient,
  Doctor,
  Slot,
  Appointment,
};
