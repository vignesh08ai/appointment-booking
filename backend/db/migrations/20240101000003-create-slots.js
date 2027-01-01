'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('slots', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.literal('gen_random_uuid()'),
        primaryKey: true,
        allowNull: false,
      },
      doctor_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'doctors', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      start_time: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      end_time: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      status: {
        type: Sequelize.ENUM('available', 'booked'),
        defaultValue: 'available',
        allowNull: false,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('NOW()'),
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('NOW()'),
      },
    });

    // Prevent duplicate slots for same doctor+time
    await queryInterface.addIndex('slots', ['doctor_id', 'start_time'], {
      unique: true,
      name: 'slots_doctor_start_unique',
    });

    await queryInterface.addIndex('slots', ['doctor_id', 'start_time', 'status'], {
      name: 'slots_doctor_time_status_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('slots');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_slots_status"');
  },
};
