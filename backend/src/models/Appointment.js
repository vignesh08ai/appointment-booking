'use strict';

module.exports = (sequelize, DataTypes) => {
  const Appointment = sequelize.define(
    'Appointment',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      patient_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'patients', key: 'id' },
      },
      doctor_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'doctors', key: 'id' },
      },
      slot_id: {
        type: DataTypes.UUID,
        allowNull: false,
        unique: true, // one appointment per slot
        references: { model: 'slots', key: 'id' },
      },
      start_time: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      end_time: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM('confirmed', 'cancelled', 'completed', 'rescheduled'),
        defaultValue: 'confirmed',
        allowNull: false,
      },
      booked_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
      cancelled_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      reminder_sent_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      confirmation_sent_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName: 'appointments',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      indexes: [
        {
          fields: ['patient_id', 'status'],
          name: 'appointments_patient_status_idx',
        },
        {
          // Used by the reminder cron job
          fields: ['start_time', 'status', 'reminder_sent_at'],
          name: 'appointments_reminder_idx',
        },
      ],
    }
  );

  return Appointment;
};
