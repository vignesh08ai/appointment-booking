'use strict';

module.exports = (sequelize, DataTypes) => {
  const Slot = sequelize.define(
    'Slot',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      doctor_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'doctors', key: 'id' },
      },
      start_time: {
        type: DataTypes.DATE,
        allowNull: false,
        validate: {
          isDate: { msg: 'start_time must be a valid date.' },
        },
      },
      end_time: {
        type: DataTypes.DATE,
        allowNull: false,
        validate: {
          isDate: { msg: 'end_time must be a valid date.' },
          isAfterStart(value) {
            if (value <= this.start_time) {
              throw new Error('end_time must be after start_time.');
            }
          },
        },
      },
      status: {
        type: DataTypes.ENUM('available', 'booked'),
        defaultValue: 'available',
        allowNull: false,
      },
    },
    {
      tableName: 'slots',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      indexes: [
        {
          // Prevents duplicate slots for same doctor+time
          unique: true,
          fields: ['doctor_id', 'start_time'],
          name: 'slots_doctor_start_unique',
        },
        {
          fields: ['doctor_id', 'start_time', 'status'],
          name: 'slots_doctor_time_status_idx',
        },
      ],
    }
  );

  return Slot;
};
