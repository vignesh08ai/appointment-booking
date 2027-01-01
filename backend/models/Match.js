'use strict';

/**
 * Match model — REQ-M01 (Match Discovery)
 *
 * Stores all matches that can be browsed by users.
 * Supports filtering by:
 *   - status   : upcoming | live | completed
 *   - format   : Test | ODI | T20
 *   - tournament: free-text tournament name
 *   - date     : matches whose start_date falls on the given calendar date
 */

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Match = sequelize.define(
    'Match',
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },

      /** Short, human-readable title, e.g. "India vs Australia – 1st Test" */
      title: {
        type: DataTypes.STRING(255),
        allowNull: false,
        validate: {
          notEmpty: { msg: 'title must not be blank' },
          len: { args: [2, 255], msg: 'title must be between 2 and 255 characters' },
        },
      },

      team1: {
        type: DataTypes.STRING(100),
        allowNull: false,
        validate: { notEmpty: { msg: 'team1 must not be blank' } },
      },

      team2: {
        type: DataTypes.STRING(100),
        allowNull: false,
        validate: { notEmpty: { msg: 'team2 must not be blank' } },
      },

      /** Cricket format – one of Test, ODI, T20 */
      format: {
        type: DataTypes.ENUM('Test', 'ODI', 'T20'),
        allowNull: false,
        validate: {
          isIn: {
            args: [['Test', 'ODI', 'T20']],
            msg: 'format must be one of: Test, ODI, T20',
          },
        },
      },

      /** Free-text name of the tournament, e.g. "ICC World Cup 2025" */
      tournament: {
        type: DataTypes.STRING(150),
        allowNull: false,
        validate: { notEmpty: { msg: 'tournament must not be blank' } },
      },

      /** Match lifecycle state */
      status: {
        type: DataTypes.ENUM('upcoming', 'live', 'completed'),
        allowNull: false,
        defaultValue: 'upcoming',
        validate: {
          isIn: {
            args: [['upcoming', 'live', 'completed']],
            msg: 'status must be one of: upcoming, live, completed',
          },
        },
      },

      /** Scheduled (or actual) start date-time stored in UTC */
      start_date: {
        type: DataTypes.DATE,
        allowNull: false,
        validate: { isDate: { msg: 'start_date must be a valid date' } },
      },

      /** Venue / stadium name */
      venue: {
        type: DataTypes.STRING(200),
        allowNull: true,
      },

      /** Short result summary for completed matches, e.g. "India won by 6 wickets" */
      result: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
    },
    {
      tableName: 'matches',
      underscored: true,
      timestamps: true,
      indexes: [
        { fields: ['status'] },
        { fields: ['format'] },
        { fields: ['tournament'] },
        { fields: ['start_date'] },
      ],
    }
  );

  return Match;
};
