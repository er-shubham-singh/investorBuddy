const http = require("http");
const mongoose = require("mongoose");
const app = require("./app");
const env = require("./config/environment");
const connectDB = require("./config/db");
const User = require("./models/User");
const { seed } = require("./seeds/seed");
const { initSocketServer } = require("./utils/realtime");
const { startMeetingCron, stopMeetingCron } = require("./utils/meetingScheduler");
const { startBlogCron, stopBlogCron } = require("./utils/blogScheduler");

const server = http.createServer(app);
initSocketServer(server);

async function start() {
  try {
    await env.loadEnvironment();
    await connectDB(env.mongoUri);
    if (env.nodeEnv !== "test") {
      const hasDemoInvestor = await User.exists({ email: "nisha@investorsbuddy.com" });
      if (!hasDemoInvestor) {
        await seed();
      }
      startMeetingCron(15 * 1000);
      startBlogCron(60 * 1000);
    }
    server.listen(env.port, "0.0.0.0", () => console.log(`Investor Ally API listening on port ${env.port}`));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

async function shutdown(signal) {
  console.log(`${signal} received`);
  stopMeetingCron();
  stopBlogCron();
  await mongoose.disconnect();
  server.close(() => process.exit(0));
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
if (require.main === module) start();

module.exports = { app, server };
