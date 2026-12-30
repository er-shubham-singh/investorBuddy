const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");
const env = require("./config/environment");
const { notFound, errorHandler } = require("./middleware/error.middleware");

const app = express();
app.set("trust proxy", 1);

const allowedOrigins = String(env.clientUrl || "")
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const clean = origin.replace(/\/+$/, "");
      if (
        allowedOrigins.includes(clean) ||
        /^https?:\/\/(www\.)?investorally\.cv$/i.test(clean) ||
        /^https?:\/\/localhost(:\d+)?$/i.test(clean)
      ) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization"],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  }),
);
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(cookieParser());
if (env.nodeEnv !== "test") app.use(morgan("dev"));

const healthCheckHandler = (req, res) =>
  res.status(200).json({
    success: true,
    status: "ok",
    message: "Investor Ally API is running",
    health: "/api/v1/health",
    timestamp: new Date().toISOString(),
  });

app.get("/", healthCheckHandler);
app.get("/health", healthCheckHandler);
app.get("/api/v1/health", healthCheckHandler);
app.use("/api/v1/auth", require("./routes/auth.routes"));
app.use("/api/v1/projects", require("./routes/project.routes"));
app.use("/api/v1/investors", require("./routes/investor.routes"));
app.use("/api/v1/founders", require("./routes/founder.routes"));
app.use("/api/v1/interests", require("./routes/interest.routes"));
app.use("/api/v1/cofounders", require("./routes/cofounder.routes"));
app.use("/api/v1/contact", require("./routes/contact.routes"));
app.use("/api/v1/notifications", require("./routes/notification.routes"));
app.use("/api/v1/upload", require("./routes/upload.routes"));
app.use("/api/v1/payments", require("./routes/payment.routes"));
app.use("/api/v1/credits", require("./routes/credit.routes"));
app.use("/api/v1/cms", require("./routes/cms.routes"));
app.use("/api/v1/consultancy", require("./routes/consultancy.routes"));
app.use("/api/v1/courses", require("./routes/course.routes"));
app.use("/api/v1/events", require("./routes/event.routes"));
app.use("/api/v1/jobs", require("./routes/job.routes"));
app.use("/api/v1/monitoring", require("./routes/monitoring.routes"));
app.use("/api/v1/email-preferences", require("./routes/emailPreference.routes"));
app.use("/api/v1/admin", require("./routes/admin.routes"));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
