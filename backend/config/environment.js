const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const SSM_MONGO_PARAM = process.env.SSM_MONGO_URI_PARAM || "/amplify/d2qgnjl41tyxja/main/MONGO_URI";

const config = {
  port: Number(process.env.PORT || (process.env.NODE_ENV === "production" ? 3000 : 5000)),
  nodeEnv: process.env.NODE_ENV || "development",
  clientUrl: process.env.CLIENT_URL || "http://localhost:3000",
  mongoUri: process.env.MONGO_URI || process.env.MONGODB_URI || "",
  jwtSecret: process.env.JWT_SECRET || "development-only-change-me",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  firebaseProjectId: process.env.FIREBASE_PROJECT_ID || "",
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || "",
    apiKey: process.env.CLOUDINARY_API_KEY || "",
    apiSecret: process.env.CLOUDINARY_API_SECRET || "",
  },
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || "",
    keySecret: process.env.RAZORPAY_KEY_SECRET || "",
  },
};

let loadPromise = null;

async function fetchMongoUriFromSsm() {
  const { SSMClient, GetParameterCommand } = require("@aws-sdk/client-ssm");
  const ssm = new SSMClient({
    region: process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || "ap-south-1",
  });
  const response = await ssm.send(
    new GetParameterCommand({
      Name: SSM_MONGO_PARAM,
      WithDecryption: true,
    }),
  );
  return String(response.Parameter?.Value || "").trim();
}

async function loadEnvironment() {
  if (config.mongoUri) return config;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    let mongoUri = String(process.env.MONGO_URI || process.env.MONGODB_URI || "").trim();

    // AWS production: retrieve MongoDB URI securely from SSM Parameter Store when not in env
    if (!mongoUri && process.env.NODE_ENV === "production") {
      try {
        mongoUri = await fetchMongoUriFromSsm();
      } catch (error) {
        console.error(
          `Failed to retrieve MongoDB URI from Parameter Store (${SSM_MONGO_PARAM}):`,
          error.message,
        );
        throw error;
      }
    }

    if (!mongoUri) {
      throw new Error(
        `MONGO_URI is required (set MONGO_URI / MONGODB_URI env var or store it at SSM parameter ${SSM_MONGO_PARAM})`,
      );
    }

    config.mongoUri = mongoUri;
    process.env.MONGO_URI = mongoUri;
    return config;
  })().finally(() => {
    loadPromise = null;
  });

  return loadPromise;
}

// Keep all synchronous properties (`env.port`, `env.jwtSecret`, `env.mongoUri`, etc.)
// AND expose `env.loadEnvironment()` for async AWS SSM Parameter Store loading.
config.loadEnvironment = loadEnvironment;

module.exports = config;
