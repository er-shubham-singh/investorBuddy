const app = require("../app");
const env = require("../config/environment");
const connectDB = require("../config/db");
const User = require("../models/User");
const { seed } = require("../seeds/seed");

let seededChecked = false;

module.exports = async (req, res) => {
  await env.loadEnvironment();
  await connectDB(env.mongoUri);
  if (!seededChecked) {
    seededChecked = true;
    const hasDemoInvestor = await User.exists({ email: "nisha@investorsbuddy.com" });
    if (!hasDemoInvestor) {
      await seed();
    }
  }
  return app(req, res);
};
