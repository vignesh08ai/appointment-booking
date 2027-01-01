require('dotenv').config();
const app = require('./src/app');
const { sequelize } = require('./src/models');
const logger = require('./src/utils/logger');
const reminderJob = require('./src/jobs/reminderJob');

const PORT = process.env.PORT || 3000;

async function start() {
  try {
    await sequelize.authenticate();
    logger.info('Database connection established.');

    // Sync models in development only (use migrations in production)
    if (process.env.NODE_ENV === 'development') {
      await sequelize.sync({ alter: false });
    }

    app.listen(PORT, () => {
      logger.info(`Server running on port ${PORT} [${process.env.NODE_ENV}]`);
    });

    // Start reminder cron job
    reminderJob.start();
    logger.info('Reminder cron job started.');
  } catch (err) {
    logger.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();
