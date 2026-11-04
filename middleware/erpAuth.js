import jwt from "jsonwebtoken";

const getErpSecret = () =>
  process.env.JWT_SECRET || process.env.ADMIN_API_KEY || "weekend_ux_erp_secret_key_2026";

export const createErpToken = (payload) => {
  const secret = getErpSecret();
  return jwt.sign(
    {
      ...payload,
      portal: "erp",
      iat: Math.floor(Date.now() / 1000)
    },
    secret,
    { expiresIn: "30d" }
  );
};

export const verifyErpToken = (token) => {
  if (!token) return null;
  try {
    const secret = getErpSecret();
    const decoded = jwt.verify(token, secret);
    if (decoded && decoded.portal === "erp") {
      return decoded;
    }
    return null;
  } catch {
    return null;
  }
};

export const requireErpAuth = (req, res, next) => {
  const authorization = req.get("authorization") || "";
  const token = authorization.startsWith("Bearer ")
    ? authorization.slice(7).trim()
    : "";

  if (!token) {
    return res.status(401).json({
      success: false,
      error: "Access denied. ERP authentication token required."
    });
  }

  const payload = verifyErpToken(token);
  if (!payload) {
    return res.status(401).json({
      success: false,
      error: "Invalid or expired ERP session. Please log in again."
    });
  }

  req.erpUser = payload;
  return next();
};
