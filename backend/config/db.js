const mongoose = require("mongoose");

let connectionPromise = null;

async function connectDB(uri) {
  if (!uri) throw new Error("MONGO_URI is required");
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (!connectionPromise) {
    connectionPromise = mongoose.connect(uri).then(async (conn) => {
      console.log("MongoDB connected");
      // Ensure default 100% OFF listing coupon (FREE100) exists
      try {
        await require("../controllers/coupon.controller").ensureDefaultCoupon();
        await require("../config/cmsDefaults").ensureCmsDefaults();
      } catch {
        // Safe to ignore
      }
      // Ensure legacy non-sparse unique `email_1` index allows phone-only users
      try {
        const usersCollection = mongoose.connection.db.collection("users");
        const indexes = await usersCollection.indexes();
        const emailIdx = indexes.find((idx) => idx.name === "email_1");
        if (emailIdx && emailIdx.unique && !emailIdx.sparse) {
          await usersCollection.dropIndex("email_1");
          await usersCollection.createIndex({ email: 1 }, { unique: true, sparse: true, name: "email_1" });
          console.log("Migrated users.email_1 index to sparse unique");
        }
      } catch {
        // Safe to ignore if collection does not exist yet
      }
      return conn;
    }).catch((err) => {
      connectionPromise = null;
      throw err;
    });
  }
  return connectionPromise;
}

module.exports = connectDB;
