import { Router } from "express";
import rateLimit from "express-rate-limit";
import multer from "multer";
import upload from "../middleware/multer.js";
import { requireAdmin, requireAdminForWrites } from "../middleware/adminAuth.js";
import { sanitizeRequest } from "../middleware/security.js";
import { otpRateLimit } from "../middleware/otpRateLimit.js";
import { protectUser, optionalProtectUser } from "../middleware/userAuth.js";
import crypto from "crypto";

// Strict Rate Limiter for Authentication / Login Endpoints (Prevent Brute-Force & Credential Stuffing)
const authLimiter = rateLimit({
     windowMs: 15 * 60 * 1000, // 15 minutes
     limit: 10,
     max: 10, // Limit each IP to 10 attempts per window
     standardHeaders: true,
     legacyHeaders: false,
     validate: { xForwardedForHeader: false },
     message: { error: "Too many login/auth attempts from this IP, please try again after 15 minutes." }
});

const aiChatLimiter = rateLimit({
     windowMs: 15 * 60 * 1000,
     max: process.env.NODE_ENV === "production" ? 45 : 500,
     standardHeaders: true,
     legacyHeaders: false,
     validate: { xForwardedForHeader: false },
     handler: (req, res) => {
          return res.status(200).json({
               success: true,
               fallback: true,
               reply: "You've sent quite a few messages in a short time! Please take a quick pause, explore our programs on [Explore Courses](/courses), click **🤝 Book Free Counseling**, or call/WhatsApp **+91 9599272764**."
          });
     }
});

const aiPdfUpload = multer({
     storage: multer.memoryStorage(),
     limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 20 },
     fileFilter: (req, file, cb) => {
          const mime = (file?.mimetype || "").toLowerCase();
          const ext = (file?.originalname || "").split(".").pop()?.toLowerCase() || "";
          if (mime === "application/pdf" || mime === "application/octet-stream" || ext === "pdf") {
               return cb(null, true);
          }
          cb(new Error("Only PDF (.pdf) files are allowed."));
     }
}).single("pdf");

const handleAiPdfUpload = (req, res, next) => {
     const contentType = (req.headers["content-type"] || "").toLowerCase();
     if (!contentType.includes("multipart/form-data")) {
          return next();
     }
     aiPdfUpload(req, res, (err) => {
          if (err) {
               const friendlyMsg = err.code === "LIMIT_FILE_SIZE"
                    ? "That PDF is a bit too large! Please upload a PDF up to 10 MB so I can read it for you."
                    : "Please upload a valid PDF (.pdf) document so I can help you study it.";
               return res.status(200).json({ success: true, fallback: true, reply: friendlyMsg });
          }
          next();
     });
};

// Controllers
import * as aboutController from "../controllers/aboutController.js";
import * as adminController from "../controllers/adminController.js";
import * as authController from "../controllers/authController.js";
import * as blogController from "../controllers/blogController.js";
import * as bookingController from "../controllers/bookingController.js";
import * as contactController from "../controllers/contactController.js";
import * as corporateTrainingController from "../controllers/corporateTrainingController.js";
import * as coursesController from "../controllers/coursesController.js";
import * as disclaimerController from "../controllers/disclaimerController.js";
import * as faqController from "../controllers/faqController.js";
import * as freeResourcesController from "../controllers/freeResourcesController.js";
import * as footerController from "../controllers/footerController.js";
import * as homeController from "../controllers/homeController.js";
import * as hireFromUsController from "../controllers/hireFromUsController.js";
import * as locationController from "../controllers/locationController.js";
import * as navbarController from "../controllers/navbarController.js";
import * as otpController from "../controllers/otpController.js";
import * as pageSEOController from "../controllers/pageSEOController.js";
import * as policyController from "../controllers/policyController.js";
import * as termsController from "../controllers/termsController.js";
import * as testimonialController from "../controllers/testimonialController.js";
import * as leadController from "../controllers/leadController.js";
import * as meetController from "../controllers/meetController.js";
import * as lmsController from "../controllers/lmsController.js";
import { protectLmsUser } from "../middleware/lmsAuth.js";
import { receiveJob, getJobs } from "../controllers/jobController.js";
import * as brochureController from "../controllers/brochureController.js";
import * as aiChatController from "../controllers/aiChatController.js";
import whatsappRoutes from "./whatsappRoutes.js";
import instagramRoutes from "./instagramRoutes.js";
import crmLeadRoutes from "./crmLeadRoutes.js";
import crmAuthRoutes from "./crmAuthRoutes.js";
import erpRoutes from "./erpRoutes.js";
import erpAuthRoutes from "./erpAuthRoutes.js";
import omnichannelRoutes from "./omnichannelRoutes.js";

import { v2 as cloudinary } from "cloudinary";
import Courses from "../models/Courses.js";
import User from "../models/Auth.js";
import connectDB from "../config/db.js";

// Setup Cloudinary config inside routes for the signature endpoint
cloudinary.config({
     cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
     api_key: process.env.CLOUDINARY_API_KEY,
     api_secret: process.env.CLOUDINARY_API_SECRET
});

class MockFormData {
  constructor(req) {
    this.fields = req.body || {};
    this.files = {};
    if (req.file) {
      this.files[req.file.fieldname] = req.file;
    }
    if (req.files) {
      if (Array.isArray(req.files)) {
        req.files.forEach(f => {
          this.files[f.fieldname] = f;
        });
      } else {
        Object.keys(req.files).forEach(fieldname => {
          this.files[fieldname] = req.files[fieldname];
        });
      }
    }
  }

  get(name) {
    if (this.files[name]) {
      const file = this.files[name];
      const f = Array.isArray(file) ? file[0] : file;
      return {
        name: f.originalname,
        arrayBuffer: async () => f.buffer,
        type: f.mimetype,
        size: f.size
      };
    }
    return this.fields[name];
  }

  keys() {
    const allKeys = new Set([
      ...Object.keys(this.fields),
      ...Object.keys(this.files)
    ]);
    return allKeys.keys();
  }
}

export const makeExpressRoute = (controllerFn) => {
  return async (req, res, next) => {
    try {
      const mockReq = {
        url: req.protocol + "://" + req.get("host") + req.originalUrl,
        method: req.method,
        headers: {
          get: (name) => req.headers[name.toLowerCase()] || null,
        },
        user: req.user,
        params: req.params || {},
        json: async () => req.body,
        formData: async () => new MockFormData(req),
        clone: function() {
          return this;
        }
      };

      const paramsPromise = Promise.resolve(req.params || {});

      const response = await controllerFn(mockReq, { params: paramsPromise });

      if (response && typeof response.json === "function") {
        const status = response.status || 200;
        const data = response._jsonBody !== undefined ? response._jsonBody : await response.json();
        return res.status(status).json(data);
      } else {
        return res.sendStatus(200);
      }
    } catch (err) {
      console.error("Error in wrapped controller:", err);
      res.status(500).json({ error: err.message || "Internal Server Error" });
    }
  };
};

const router = Router();

// Apply sanitization to all API requests
router.use(sanitizeRequest);

// Test endpoint to trigger GitHub Actions build directly (Admin only)
router.get("/trigger-build-test", requireAdminForWrites, async (req, res) => {
     try {
          const { triggerFrontendBuild } = await import("../services/deployService.js");
          const result = await triggerFrontendBuild();
          res.json({ success: true, result, message: "Trigger function executed" });
     } catch (err) {
          res.status(500).json({ success: false, error: err.message });
     }
});

// Test endpoint to verify live backend deployment
router.get("/deploy-check", (req, res) => {
     res.json({
          success: true,
          status: "SUCCESS",
          message: "🎉 Live Backend Auto-Deploy Test is WORKING!",
          timestamp: new Date().toISOString()
     });
});

// 1. About
router.get("/about", makeExpressRoute(aboutController.getAbout));
router.put("/about", requireAdminForWrites, upload.any(), makeExpressRoute(aboutController.updateAbout));
router.get("/hire-from-us", makeExpressRoute(hireFromUsController.getHireFromUs));
router.put("/hire-from-us", requireAdminForWrites, upload.any(), makeExpressRoute(hireFromUsController.updateHireFromUs));
router.get("/free-resources", makeExpressRoute(freeResourcesController.getFreeResources));
router.put("/free-resources", requireAdminForWrites, upload.any(), makeExpressRoute(freeResourcesController.updateFreeResources));
router.get("/corporate-training", makeExpressRoute(corporateTrainingController.getCorporateTraining));
router.put("/corporate-training", requireAdminForWrites, upload.any(), makeExpressRoute(corporateTrainingController.updateCorporateTraining));

// 2. Admin
router.post("/admin/login", authLimiter, makeExpressRoute(adminController.loginAdmin));
router.get("/admin/users", requireAdminForWrites, makeExpressRoute(adminController.getUsers));
router.get("/admin/user-information/count", requireAdmin, makeExpressRoute(adminController.getNewUserInformationCount));
router.get("/admin/user-information", requireAdmin, makeExpressRoute(adminController.getUserInformation));
router.patch("/admin/user-information/:userId/review", requireAdminForWrites, makeExpressRoute(adminController.markUserInformationReviewed));
router.post("/admin/users/assign-course", requireAdminForWrites, makeExpressRoute(adminController.assignCourseToUser));
router.post("/admin/users/revoke-course", requireAdminForWrites, makeExpressRoute(adminController.revokeCourseFromUser));
router.post("/admin/send-meet-link", requireAdminForWrites, makeExpressRoute(meetController.sendCourseMeetLink));
router.post("/admin/clear-live-class", requireAdminForWrites, makeExpressRoute(meetController.clearCourseLiveClass));
router.post("/admin/create-zoom-meeting", requireAdminForWrites, makeExpressRoute(meetController.createZoomMeetingApi));
router.post("/admin/sync-zoom-recordings", requireAdminForWrites, makeExpressRoute(meetController.syncZoomRecordings));
router.post("/admin/upload-video", requireAdminForWrites, upload.single("video"), async (req, res) => {
     try {
          if (!req.file) {
               return res.status(400).json({ error: "No video file provided" });
          }
          const { uploadToCloudinary } = await import("../config/cloudinary.js");
          const url = await uploadToCloudinary(req.file, "courses/videos");
          res.json({ success: true, url });
     } catch (err) {
          console.error("Video upload error:", err);
          res.status(500).json({ error: err.message || "Video upload failed" });
     }
});

// 3. Auth
router.post("/auth/forgot-password", authLimiter, makeExpressRoute(authController.forgotPassword));
router.post("/auth/login", authLimiter, makeExpressRoute(authController.login));
router.post("/auth/logout", makeExpressRoute(authController.logout));
router.get("/auth/me", makeExpressRoute(authController.getMe));
router.put("/auth/profile", protectUser, makeExpressRoute(authController.updateUserProfile));
router.post("/auth/reset-password", authLimiter, makeExpressRoute(authController.resetPassword));
router.post("/auth/send-otp", authLimiter, makeExpressRoute(authController.sendAuthOTP));
router.post("/auth/signup", authLimiter, makeExpressRoute(authController.signup));

// 4. Blogs
router.get("/blogs", makeExpressRoute(blogController.getBlogs));
router.post("/blogs", requireAdminForWrites, upload.any(), makeExpressRoute(blogController.createBlog));
router.put("/blogs", requireAdminForWrites, upload.any(), makeExpressRoute(blogController.updateBlogPage));
router.get("/blogs/:idOrSlug", makeExpressRoute(blogController.getBlogBySlug));
router.put("/blogs/:idOrSlug", requireAdminForWrites, upload.any(), makeExpressRoute(blogController.updateBlog));
router.delete("/blogs/:idOrSlug", requireAdminForWrites, makeExpressRoute(blogController.deleteBlog));

// 5. Contact
router.get("/contact", makeExpressRoute(contactController.getContact));
router.put("/contact", requireAdminForWrites, upload.any(), makeExpressRoute(contactController.updateContact));

// 6. Courses
router.get("/courses", makeExpressRoute(coursesController.getCourses));
router.get("/admin/courses", requireAdmin, makeExpressRoute(coursesController.getAdminCourses));
router.patch("/admin/courses/toggle", requireAdminForWrites, makeExpressRoute(coursesController.toggleCourseStatus));
router.put("/courses", requireAdminForWrites, upload.any(), makeExpressRoute(coursesController.updateCourses));
router.get("/courses/:idOrSlug", makeExpressRoute(coursesController.getCourseBySlug));

// 7. Disclaimer
router.get("/disclaimer", makeExpressRoute(disclaimerController.getDisclaimer));
router.put("/disclaimer", requireAdminForWrites, upload.any(), makeExpressRoute(disclaimerController.updateDisclaimer));

// 8. Footer Columns
router.get("/footer-columns", makeExpressRoute(footerController.getFooterColumns));
router.post("/footer-columns", requireAdminForWrites, makeExpressRoute(footerController.createFooterColumn));
router.get("/footer-columns/global", makeExpressRoute(footerController.getFooterGlobalSettings));
router.put("/footer-columns/global", requireAdminForWrites, upload.any(), makeExpressRoute(footerController.updateFooterGlobalSettings));
router.put("/footer-columns/:id", requireAdminForWrites, makeExpressRoute(footerController.updateFooterColumn));
router.delete("/footer-columns/:id", requireAdminForWrites, makeExpressRoute(footerController.deleteFooterColumn));

// 9. Home
router.get("/home", makeExpressRoute(homeController.getHome));
router.put("/home", requireAdminForWrites, upload.any(), makeExpressRoute(homeController.updateHome));

// Brochure PDF (Auto-download & open on lead submissions)
router.get("/brochure", brochureController.getBrochure);
router.post("/admin/brochure", requireAdminForWrites, upload.single("pdf"), brochureController.uploadBrochure);
router.put("/admin/brochure", requireAdminForWrites, upload.single("pdf"), brochureController.uploadBrochure);
router.delete("/admin/brochure", requireAdminForWrites, brochureController.deleteBrochure);

// 10. Locations & Location Items
router.get("/locations", makeExpressRoute(locationController.getLocations));
router.post("/locations", requireAdminForWrites, makeExpressRoute(locationController.createLocation));
router.get("/locations/:id", makeExpressRoute(locationController.getLocationById));
router.put("/locations/:id", requireAdminForWrites, makeExpressRoute(locationController.updateLocation));
router.delete("/locations/:id", requireAdminForWrites, makeExpressRoute(locationController.deleteLocation));

router.post("/locations/:id/items", requireAdminForWrites, upload.any(), async (req, res, next) => {
     req.params.locationId = req.params.id;
     return makeExpressRoute(locationController.addItem)(req, res, next);
});

router.get("/locations/:id/items/:itemId", async (req, res, next) => {
     req.params.locationId = req.params.id;
     return makeExpressRoute(locationController.getItem)(req, res, next);
});

router.put("/locations/:id/items/:itemId", requireAdminForWrites, upload.any(), async (req, res, next) => {
     req.params.locationId = req.params.id;
     return makeExpressRoute(locationController.updateItem)(req, res, next);
});

router.delete("/locations/:id/items/:itemId", requireAdminForWrites, async (req, res, next) => {
     req.params.locationId = req.params.id;
     return makeExpressRoute(locationController.deleteItem)(req, res, next);
});

router.get("/location-items/:idOrSlug", makeExpressRoute(locationController.getLocationItemBySlug));

router.get("/location-trainers", makeExpressRoute(locationController.getLocationTrainers));
router.post("/location-trainers", requireAdminForWrites, upload.any(), makeExpressRoute(locationController.createLocationTrainer));
router.put("/location-trainers/:trainerId", requireAdminForWrites, upload.any(), makeExpressRoute(locationController.updateLocationTrainer));
router.delete("/location-trainers/:trainerId", requireAdminForWrites, makeExpressRoute(locationController.deleteLocationTrainer));
router.put("/location-trainer-config", requireAdminForWrites, makeExpressRoute(locationController.updateLocationTrainerConfig));

router.get("/location-key-details", makeExpressRoute(locationController.getLocationKeyDetailsTemplates));
router.post("/location-key-details", requireAdminForWrites, makeExpressRoute(locationController.createLocationKeyDetailsTemplate));
router.put("/location-key-details/:templateId", requireAdminForWrites, makeExpressRoute(locationController.updateLocationKeyDetailsTemplate));
router.delete("/location-key-details/:templateId", requireAdminForWrites, makeExpressRoute(locationController.deleteLocationKeyDetailsTemplate));

router.get("/location-curriculum", makeExpressRoute(locationController.getLocationCurriculumTemplates));
router.post("/location-curriculum", requireAdminForWrites, upload.any(), makeExpressRoute(locationController.createLocationCurriculumTemplate));
router.put("/location-curriculum/:templateId", requireAdminForWrites, upload.any(), makeExpressRoute(locationController.updateLocationCurriculumTemplate));
router.delete("/location-curriculum/:templateId", requireAdminForWrites, makeExpressRoute(locationController.deleteLocationCurriculumTemplate));

router.get("/location-editorial", makeExpressRoute(locationController.getLocationEditorialTemplates));
router.post("/location-editorial", requireAdminForWrites, upload.any(), makeExpressRoute(locationController.createLocationEditorialTemplate));
router.put("/location-editorial/:templateId", requireAdminForWrites, upload.any(), makeExpressRoute(locationController.updateLocationEditorialTemplate));
router.delete("/location-editorial/:templateId", requireAdminForWrites, makeExpressRoute(locationController.deleteLocationEditorialTemplate));

// 11. Navbar
router.get("/navbar", makeExpressRoute(navbarController.getNavbar));
router.put("/navbar", requireAdminForWrites, upload.any(), makeExpressRoute(navbarController.updateNavbar));

// 12. FAQ & SEO Pages
router.get("/pages/:pageId/faq", makeExpressRoute(faqController.getFaq));
router.put("/pages/:pageId/faq", requireAdminForWrites, makeExpressRoute(faqController.updateFaq));
router.get("/pages/:pageId/seo", makeExpressRoute(pageSEOController.getPageSEO));
router.put("/pages/:pageId/seo", requireAdminForWrites, makeExpressRoute(pageSEOController.updatePageSEO));

// 13. Policy
router.get("/policy", makeExpressRoute(policyController.getPolicy));
router.put("/policy", requireAdminForWrites, upload.any(), makeExpressRoute(policyController.updatePolicy));

// 13.5. Terms & Conditions
router.get("/terms", makeExpressRoute(termsController.getTerms));
router.put("/terms", requireAdminForWrites, upload.any(), makeExpressRoute(termsController.updateTerms));

// 14. OTP
router.post("/send-otp", otpRateLimit, makeExpressRoute(otpController.sendOTP));
router.post("/submit-booking", makeExpressRoute(otpController.verifyOTPAndSubmit));

// 15. Testimonials
router.get("/testimonials", makeExpressRoute(testimonialController.getTestimonials));
router.post("/testimonials", requireAdminForWrites, upload.any(), makeExpressRoute(testimonialController.createTestimonial));
router.put("/testimonials/:id", requireAdminForWrites, upload.any(), makeExpressRoute(testimonialController.updateTestimonial));
router.delete("/testimonials/:id", requireAdminForWrites, makeExpressRoute(testimonialController.deleteTestimonial));

// 18. Leads
router.post("/leads", makeExpressRoute(leadController.submitLead));
router.post("/lead", makeExpressRoute(leadController.submitLead));
router.get("/leads", requireAdminForWrites, makeExpressRoute(leadController.getLeads));

// 19. WhatsApp Automation Routes
router.use(whatsappRoutes);

// 20. Instagram Automation Routes
router.use(instagramRoutes);

// 21. Omnichannel Bot & Public Webhook Routes
router.use(omnichannelRoutes);

// 16. Cloudinary Signature
router.get("/cloudinary-signature", (req, res) => {
     try {
          const timestamp = Math.round(new Date().getTime() / 1000);
          const folder = req.query.folder || "courses/videos";
          const publicId = req.query.public_id;

          const paramsToSign = {
               timestamp,
               folder
          };
          
          if (publicId) {
               paramsToSign.public_id = publicId;
          }

          const signature = cloudinary.utils.api_sign_request(
               paramsToSign,
               process.env.CLOUDINARY_API_SECRET
          );

          res.json({
               signature,
               timestamp,
               apiKey: process.env.CLOUDINARY_API_KEY,
               cloudName: process.env.CLOUDINARY_CLOUD_NAME,
               folder,
               publicId
          });
     } catch (error) {
          console.error("Signature generation error:", error);
          res.status(500).json({ error: error.message });
     }
});

// 17. Course Enrollment & Lessons Progress
router.post("/enroll", protectUser, async (req, res) => {
     try {
          await connectDB();
          const { courseId } = req.body;
          if (!courseId) {
               return res.status(400).json({ error: "courseId is required" });
          }

          // Check if course exists
          const coursesPage = await Courses.findOne();
          if (!coursesPage) {
               return res.status(404).json({ error: "No courses page configured" });
          }

          const courseItem = coursesPage.course.find(c => c._id.toString() === courseId && c.enabled !== false);
          if (!courseItem) {
               return res.status(404).json({ error: "Course not found" });
          }

          // Check if already enrolled
          const isEnrolled = req.user.enrolledCourses.some(
               c => c.courseId && c.courseId.toString() === courseId
          );

          if (isEnrolled) {
               return res.json({ success: true, message: "Already enrolled", enrolled: true });
          }

          // Add to enrollment
          req.user.enrolledCourses.push({
               courseId: courseItem._id,
               enrolledAt: new Date(),
               progress: 0,
               completedLessons: []
          });

          await req.user.save();
          res.json({ success: true, message: "Enrolled successfully", enrolled: true });
     } catch (err) {
          console.error("Enroll error:", err);
          res.status(500).json({ error: err.message });
     }
});

router.get("/enrollment/:courseId", protectUser, async (req, res) => {
     try {
          await connectDB();
          const { courseId } = req.params;

          const enrollment = req.user.enrolledCourses.find(
               c => c.courseId && c.courseId.toString() === courseId
          );

          if (!enrollment) {
               return res.json({ enrolled: false });
          }

          res.json({
               enrolled: true,
               progress: enrollment.progress,
               completedLessons: enrollment.completedLessons
          });
     } catch (err) {
          console.error("Get enrollment error:", err);
          res.status(500).json({ error: err.message });
     }
});

router.post("/complete-lesson", protectUser, async (req, res) => {
     try {
          await connectDB();
          const { courseId, sectionIndex, lessonIndex } = req.body;

          if (!courseId || sectionIndex === undefined || lessonIndex === undefined) {
               return res.status(400).json({ error: "courseId, sectionIndex, and lessonIndex are required" });
          }

          const enrollment = req.user.enrolledCourses.find(
               c => c.courseId && c.courseId.toString() === courseId
          );

          if (!enrollment) {
               return res.status(400).json({ error: "User is not enrolled in this course" });
          }

          // Find course structure
          const coursesPage = await Courses.findOne();
          if (!coursesPage) {
               return res.status(404).json({ error: "No courses page configured" });
          }

          const courseItem = coursesPage.course.find(c => c._id.toString() === courseId && c.enabled !== false);
          if (!courseItem) {
               return res.status(404).json({ error: "Course not found" });
          }

          const chapter = courseItem.chapter[sectionIndex];
          if (!chapter) {
               return res.status(404).json({ error: "Chapter not found" });
          }

          const lesson = chapter.lessons[lessonIndex];
          if (!lesson) {
               return res.status(404).json({ error: "Lesson not found" });
          }

          // Add lesson ID to completedLessons if not already present
          const lessonId = lesson._id;
          const isCompleted = enrollment.completedLessons.some(id => id && id.toString() === lessonId.toString());

          if (!isCompleted) {
               enrollment.completedLessons.push(lessonId);
               
               // Calculate total lessons in course
               const totalLessons = courseItem.chapter.reduce((acc, chap) => acc + (chap.lessons ? chap.lessons.length : 0), 0);
               const completedCount = enrollment.completedLessons.length;
               
               enrollment.progress = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 100;
               
               await req.user.save();
          }

          res.json({
               success: true,
               progress: enrollment.progress,
               completedLessons: enrollment.completedLessons
          });
     } catch (err) {
          console.error("Complete lesson error:", err);
          res.status(500).json({ error: err.message });
     }
});

// --- Meta Conversions API (CAPI) Route ---
function hashMetaField(value) {
  if (!value || typeof value !== 'string') return undefined;
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) return undefined;
  if (/^[a-f0-9]{64}$/.test(trimmed)) return trimmed;
  return crypto.createHash('sha256').update(trimmed).digest('hex');
}

function normalizeMetaPhone(phone) {
  if (!phone || typeof phone !== 'string') return undefined;
  const digitsOnly = phone.replace(/\D/g, '');
  return digitsOnly ? hashMetaField(digitsOnly) : undefined;
}

router.post("/meta-capi", async (req, res) => {
  try {
    const { event_name, event_id, event_source_url, user_data = {}, custom_data } = req.body;

    const pixelId = process.env.META_PIXEL_ID || '1792046818462398';
    const accessToken = process.env.META_CAPI_ACCESS_TOKEN;

    if (!accessToken || accessToken === 'YOUR_META_CAPI_ACCESS_TOKEN_HERE') {
      return res.status(200).json({ success: false, message: 'META_CAPI_ACCESS_TOKEN missing in environment' });
    }

    const clientIp = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || undefined;
    const userAgent = req.headers['user-agent'] || undefined;

    const processedUserData = {
      ...(clientIp && { client_ip_address: clientIp }),
      ...(userAgent && { client_user_agent: userAgent }),
      ...(user_data.em && { em: [hashMetaField(user_data.em)] }),
      ...(user_data.ph && { ph: [normalizeMetaPhone(user_data.ph)] }),
      ...(user_data.fn && { fn: [hashMetaField(user_data.fn)] }),
      ...(user_data.ln && { ln: [hashMetaField(user_data.ln)] }),
    };

    const eventPayload = {
      data: [
        {
          event_name: event_name || 'Lead',
          event_time: Math.floor(Date.now() / 1000),
          event_id: event_id || `evt_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
          action_source: 'website',
          ...(event_source_url && { event_source_url }),
          user_data: processedUserData,
          ...(custom_data && { custom_data }),
        },
      ],
    };

    const response = await fetch(
      `https://graph.facebook.com/v19.0/${pixelId}/events?access_token=${accessToken}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(eventPayload),
      }
    );

    const result = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({ success: false, error: result });
    }

    return res.json({ success: true, result });
  } catch (error) {
    console.error("Meta CAPI Route Error:", error);
    return res.status(500).json({ success: false, error: error.message });
  }
});

// Jobs API: Receive & Fetch jobs
router.post("/jobs", receiveJob);
router.get("/jobs", getJobs);

// LMS Auth & Portal Routes
router.post("/lms/auth/send-otp", authLimiter, lmsController.sendLmsOtp);
router.post("/lms/auth/login", authLimiter, lmsController.lmsLogin);
router.post("/lms/auth/logout", lmsController.lmsLogout);
router.get("/lms/auth/me", protectLmsUser, lmsController.getLmsMe);
router.patch("/lms/auth/profile", protectLmsUser, lmsController.updateLmsProfile);

// LMS Members & Direct Chat (Protected LMS Portal)
router.get("/lms/members", protectLmsUser, lmsController.getLmsMembers);
router.get("/lms/messages/conversations", protectLmsUser, lmsController.getLmsConversations);
router.get("/lms/messages/:memberId", protectLmsUser, lmsController.getLmsDirectMessages);
router.post("/lms/messages/:memberId", protectLmsUser, lmsController.sendLmsDirectMessage);

// LMS Community (Protected LMS Portal)
router.get("/lms/posts", protectLmsUser, lmsController.getCommunityPosts);
router.post("/lms/posts", protectLmsUser, lmsController.createCommunityPost);
router.post("/lms/posts/:postId/like", protectLmsUser, lmsController.togglePostLike);
router.post("/lms/posts/:postId/comments", protectLmsUser, lmsController.addPostComment);
router.patch("/lms/posts/:postId", protectLmsUser, lmsController.updateCommunityPost);
router.delete("/lms/posts/:postId", protectLmsUser, lmsController.deleteOwnPost);

// LMS Classroom & Progress (Protected LMS Portal)
router.get("/lms/courses", protectLmsUser, lmsController.getClassroomCourses);
router.get("/lms/courses/:courseIdOrSlug", protectLmsUser, lmsController.getClassroomCourseById);
router.post("/lms/courses/:courseId/lessons/:lessonId/toggle", protectLmsUser, lmsController.toggleLessonProgress);
router.get("/lms/about", protectLmsUser, lmsController.getLmsAbout);

// Admin LMS Management
router.get("/admin/lms/courses", requireAdmin, lmsController.getAdminLmsCourses);
router.post("/admin/lms/courses", requireAdminForWrites, upload.single("thumbnail"), lmsController.createAdminLmsCourse);
router.put("/admin/lms/courses/:courseId", requireAdminForWrites, upload.single("thumbnail"), lmsController.updateAdminLmsCourse);
router.delete("/admin/lms/courses/:courseId", requireAdminForWrites, lmsController.deleteAdminLmsCourse);
router.post("/admin/lms/courses/:courseId/lessons", requireAdminForWrites, upload.single("thumbnail"), lmsController.addAdminLmsLesson);
router.put("/admin/lms/courses/:courseId/lessons/:lessonId", requireAdminForWrites, upload.single("thumbnail"), lmsController.updateAdminLmsLesson);
router.delete("/admin/lms/courses/:courseId/lessons/:lessonId", requireAdminForWrites, lmsController.deleteAdminLmsLesson);
router.get("/admin/lms/posts", requireAdmin, lmsController.getAdminLmsPosts);
router.post("/admin/lms/posts", requireAdminForWrites, lmsController.createAdminLmsPost);
router.patch("/admin/lms/posts/:postId/pin", requireAdminForWrites, lmsController.toggleAdminPinPost);
router.delete("/admin/lms/posts/:postId", requireAdminForWrites, lmsController.deleteAdminLmsPost);
router.get("/admin/lms/about", requireAdmin, lmsController.getAdminLmsAbout);
router.put("/admin/lms/about", requireAdminForWrites, lmsController.updateAdminLmsAbout);
router.post("/admin/lms/about/upload-image", requireAdminForWrites, upload.single("image"), lmsController.uploadAdminLmsAboutImage);

// AI Study & Counseling Chatbot Routes
router.post("/ai/chat", aiChatLimiter, optionalProtectUser, handleAiPdfUpload, aiChatController.handleAiChat);
router.post("/ai/upload-pdf", aiChatLimiter, optionalProtectUser, handleAiPdfUpload, aiChatController.uploadStudyPdf);
router.post("/ai/reset", optionalProtectUser, aiChatController.resetAiChat);

// CRM Routes (Pipeline, Leads, Analytics, AutoSync & CRM Authentication)
router.use("/crm/auth", crmAuthRoutes);
router.use("/crm/leads", crmLeadRoutes);
router.use("/crm", crmLeadRoutes);

// ERP Routes (Students, Batches, Fees & Installments, Attendance, CRM Sync & ERP Authentication)
router.use("/erp/auth", erpAuthRoutes);
router.use("/erp", erpRoutes);

export default router;
