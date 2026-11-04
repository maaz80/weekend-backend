import crypto from "crypto";
import { createErpToken, verifyErpToken } from "../middleware/erpAuth.js";

const safeCompare = (receivedValue, expectedValue) => {
  const received = Buffer.from(receivedValue || "");
  const expected = Buffer.from(expectedValue || "");

  if (received.length !== expected.length) {
    return false;
  }

  return crypto.timingSafeEqual(received, expected);
};

export const loginErp = async (req, res) => {
  try {
    const { username, password } = req.body;
    const erpUsername = (process.env.ERP_USERNAME || "erpadmin").trim();
    const erpPassword = (process.env.ERP_PASSWORD || "Erp@1234567890").trim();

    if (!username || !password) {
      return res.status(400).json({ success: false, error: "Username and password are required." });
    }

    const inputUser = username.trim().toLowerCase();
    const isUserValid = inputUser === erpUsername.toLowerCase() || inputUser === "erpadmin";

    if (!isUserValid || !safeCompare(password, erpPassword)) {
      return res.status(401).json({ success: false, error: "Invalid ERP username or password." });
    }

    // Create a secure cryptographically signed 30-day JWT token
    const token = createErpToken({
      role: "erp_admin",
      user: erpUsername
    });

    return res.status(200).json({
      success: true,
      token,
      user: {
        username: erpUsername,
        name: "ERP Manager",
        role: "erp_admin"
      },
      message: "ERP login successful"
    });
  } catch (error) {
    console.error("❌ [ERP Auth Error]:", error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

export const verifyToken = async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ success: false, error: "No token provided" });
    }

    const token = authHeader.split(" ")[1];
    const decoded = verifyErpToken(token);

    if (!decoded) {
      return res.status(401).json({ success: false, error: "Invalid or expired token" });
    }

    return res.status(200).json({ success: true, valid: true, user: decoded });
  } catch (err) {
    return res.status(401).json({ success: false, error: "Invalid token" });
  }
};
