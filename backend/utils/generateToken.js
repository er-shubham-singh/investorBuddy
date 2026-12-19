const jwt = require("jsonwebtoken");
const env = require("../config/environment");

function generateToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

module.exports = generateToken;
