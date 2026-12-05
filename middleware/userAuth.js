import jwt from "jsonwebtoken";
import User from "../models/Auth.js";
import connectDB from "../config/db.js";

const resolveAuthenticatedUser = async (req, selectFields = null) => {
     await connectDB();
     const authHeader = req.get("authorization");
     if (!authHeader || !authHeader.startsWith("Bearer ")) {
          return { errorStatus: 401, error: "Not authorized, no token" };
     }

     const token = authHeader.split(" ")[1];
     const secret = process.env.JWT_SECRET;
     if (!secret) {
          console.error("CRITICAL: JWT_SECRET environment variable is missing.");
          return { errorStatus: 500, error: "Server authentication misconfigured" };
     }

     const decoded = jwt.verify(token, secret);
     const query = User.findById(decoded.id);
     if (selectFields) {
          query.select(selectFields);
     }
     const user = await query;
     if (!user) {
          return { errorStatus: 404, error: "User not found" };
     }

     return { user };
};

export const protectUser = async (req, res, next) => {
     try {
          const result = await resolveAuthenticatedUser(req);
          if (result.error) {
               return res.status(result.errorStatus).json({ error: result.error });
          }

          req.user = result.user;
          next();
     } catch (error) {
          console.error("User auth error:", error);
          return res.status(401).json({ error: "Not authorized, token failed" });
     }
};

/**
 * Attaches req.user when a valid Bearer JWT is present, or sets req.user = null for guests.
 */
export const optionalProtectUser = async (req, res, next) => {
     try {
          const result = await resolveAuthenticatedUser(req, "_id name enrolledCourses profileCompleted");
          req.user = result.user || null;
     } catch {
          req.user = null;
     }
     next();
};
