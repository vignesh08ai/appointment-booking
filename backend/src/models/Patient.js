'use strict';

module.exports = (sequelize, DataTypes) => {
  const Patient = sequelize.define(
    'Patient',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      name: {
        type: DataTypes.STRING(255),
        allowNull: false,
        validate: {
          notEmpty: { msg: 'Name is required.' },
          len: { args: [2, 255], msg: 'Name must be between 2 and 255 characters.' },
        },
      },
      age: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: {
          isInt: { msg: 'Age must be an integer.' },
          min: { args: [0], msg: 'Age must be a positive number.' },
          max: { args: [150], msg: 'Age must be realistic.' },
        },
      },
      email: {
        type: DataTypes.STRING(255),
        allowNull: false,
        unique: { msg: 'Email address is already in use.' },
        validate: {
          isEmail: { msg: 'Please provide a valid email address.' },
        },
      },
      phone: {
        type: DataTypes.STRING(30),
        allowNull: false,
        unique: { msg: 'Phone number is already in use.' },
        validate: {
          notEmpty: { msg: 'Phone number is required.' },
        },
      },
      password_hash: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
    },
    {
      tableName: 'patients',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      defaultScope: {
        attributes: { exclude: ['password_hash'] },
      },
      scopes: {
        withPassword: {
          attributes: { include: ['password_hash'] },
        },
      },
    }
  );

  return Patient;
};
