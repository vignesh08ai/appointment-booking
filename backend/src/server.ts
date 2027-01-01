import "dotenv/config";
import app from "./app";
import { config } from "./config";
import prisma from "./config/database";
import { startReminderJob } from "./jobs/reminderJob";

async function startServer(): Promise<void> {
  // Verify DB connection
  try {
    await prisma.$connect();
    console.log("✅ Database connected");
  } catch (err) {
    console.error("❌ Failed to connect to database:", err);
    process.exit(1);
  }

  // Start HTTP server
  const server = app.listen(config.port, () => {
    console.log(
      `🚀 Server running on http://localhost:${config.port} [${config.nodeEnv}]`
    );
  });

  // Start background reminder job (REQ03.5)
  startReminderJob();

  // Graceful shutdown
  const shutdown = async (signal: string): Promise<void> => {
    console.log(`\n${signal} received — shutting down gracefully...`);
    server.close(async () => {
      await prisma.$disconnect();
      console.log("✅ Server and DB connection closed");
      process.exit(0);
    });
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

startServer().catch((err) => {
  console.error("❌ Server startup failed:", err);
  process.exit(1);
});
