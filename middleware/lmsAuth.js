import jwt from "jsonwebtoken";
import connectDB from "../config/db.js";
import LmsUser from "../models/LmsUser.js";
import { checkLmsCourseAccess } from "../controllers/lmsController.js";

export const protectLmsUser = async (req, res, next) => {
     try {
          await connectDB();
          const authHeader = req.get("authorization");
          if (!authHeader || !authHeader.startsWith("Bearer ")) {
               return res.status(401).json({ error: "Not authorized, no LMS token" });
          }

          const token = authHeader.slice("Bearer ".length).trim();
          const secret = process.env.JWT_SECRET || "your-secret-key";
          const decoded = jwt.verify(token, secret);

          if (!decoded?.id || decoded?.scope !== "lms") {
               return res.status(401).json({ error: "Invalid LMS token" });
          }

          const user = await LmsUser.findById(decoded.id);
          if (!user) {
               return res.status(404).json({ error: "LMS user not found" });
          }

          if (user.role !== "admin") {
               const { hasAccess } = await checkLmsCourseAccess(user.email);
               if (!hasAccess) {
                    return res.status(401).json({
                         error: "LMS access requires an unlocked paid course. Please contact the Weekend UX team.",
                         requiresCoursePurchase: true,
                    });
               }
          }

          // Update activity timestamp at most once per minute for online stats
          if (!user.lastActiveAt || Date.now() - user.lastActiveAt.getTime() > 60 * 1000) {
               user.lastActiveAt = new Date();
               await LmsUser.updateOne({ _id: user._id }, { $set: { lastActiveAt: user.lastActiveAt } });
          }

          req.lmsUser = user;
          next();
     } catch (error) {
          console.error("LMS auth error:", error);
          return res.status(401).json({ error: "Not authorized, LMS session expired" });
     }
};
