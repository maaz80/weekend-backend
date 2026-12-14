import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import { transporter } from "../config/mailer.js";
import { uploadToCloudinary } from "../config/cloudinary.js";
import OTP from "../models/otpModel.js";
import User from "../models/Auth.js";
import Courses from "../models/Courses.js";
import ErpStudent from "../models/ErpStudent.js";
import LmsUser from "../models/LmsUser.js";
import LmsCourse from "../models/LmsCourse.js";
import LmsProgress from "../models/LmsProgress.js";
import LmsPost, { LMS_POST_CATEGORIES } from "../models/LmsPost.js";

const LMS_OTP_PREFIX = "lms:";

const generateLmsToken = (id) =>
     jwt.sign({ id, scope: "lms" }, process.env.JWT_SECRET || "your-secret-key", {
          expiresIn: "7d",
     });

const serializeLmsUser = (user) => ({
     id: user._id,
     _id: user._id,
     name: user.name,
     email: user.email,
     phone: user.phone || "",
     avatar: user.avatar || "",
     bio: user.bio || "",
     role: user.role || "member",
});

export const extractYouTubeVideoId = (rawUrl = "") => {
     const url = String(rawUrl || "").trim();
     if (!url) return "";

     const patterns = [
          /(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/|youtube\.com\/live\/)([A-Za-z0-9_-]{11})/,
          /^([A-Za-z0-9_-]{11})$/,
     ];

     for (const pattern of patterns) {
          const match = url.match(pattern);
          if (match?.[1]) return match[1];
     }
     return "";
};

const resolveYouTubeThumbnail = (youtubeUrl = "", customThumbnail = "") => {
     if (customThumbnail && String(customThumbnail).trim()) {
          return String(customThumbnail).trim();
     }
     const videoId = extractYouTubeVideoId(youtubeUrl);
     return videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : "";
};

const createUniqueCourseSlug = async (title, excludeId = null) => {
     const baseSlug =
          String(title || "course")
               .toLowerCase()
               .replace(/[^a-z0-9]+/g, "-")
               .replace(/^-+|-+$/g, "") || "course";

     let candidate = baseSlug;
     let suffix = 1;
     while (true) {
          const query = { slug: candidate };
          if (excludeId) {
               query._id = mongoose.trusted({ $ne: excludeId });
          }
          const existing = await LmsCourse.findOne(query).select("_id").lean();
          if (!existing) return candidate;
          suffix += 1;
          candidate = `${baseSlug}-${suffix}`;
     }
};

const buildCourseProgressSummary = (course, progressDoc) => {
     const lessons = Array.isArray(course.lessons)
          ? [...course.lessons].sort((a, b) => (a.order || 0) - (b.order || 0))
          : [];
     const validLessonIds = new Set(lessons.map((l) => l._id.toString()));
     const rawCompleted = Array.isArray(progressDoc?.completedLessonIds)
          ? progressDoc.completedLessonIds.map((id) => id.toString())
          : [];
     const completedLessonIds = [...new Set(rawCompleted.filter((id) => validLessonIds.has(id)))];
     const totalLessons = lessons.length;
     const completedCount = completedLessonIds.length;
     const progressPercent = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

     return {
          ...course,
          lessons,
          completedLessonIds,
          completedCount,
          totalLessons,
          progressPercent,
          lastLessonId: progressDoc?.lastLessonId ? progressDoc.lastLessonId.toString() : null,
     };
};

// ==================== LMS AUTH ====================

const hasActiveUnlockedEntry = (entries = [], catalogCourses = []) => {
     if (!Array.isArray(entries) || entries.length === 0) return false;
     if (!Array.isArray(catalogCourses) || catalogCourses.length === 0) return true;

     return entries.some((entry) => {
          if (!entry) return false;
          const entryId = entry.courseId?.toString() || "";
          const entrySlug = String(entry.courseSlug || "").toLowerCase();
          const matched = catalogCourses.find(
               (c) =>
                    (entryId && c._id?.toString() === entryId) ||
                    (entryId && c.slug && c.slug.toLowerCase() === entryId.toLowerCase()) ||
                    (entrySlug && c.slug && c.slug.toLowerCase() === entrySlug)
          );
          return !(matched && matched.enabled === false);
     });
};

export const checkLmsCourseAccess = async (rawEmail) => {
     const email = String(rawEmail || "").trim().toLowerCase();
     if (!email) {
          return {
               email: "",
               existingLmsUser: null,
               mainUser: null,
               erpStudent: null,
               isLmsAdmin: false,
               hasUnlockedCourse: false,
               hasAccess: false,
          };
     }

     const [existingLmsUser, mainUser, erpStudent] = await Promise.all([
          LmsUser.findOne({ email }).lean(),
          User.findOne({ email }).select("name email phone enrolledCourses").lean(),
          ErpStudent.findOne({ email }).select("name email phone unlockedCourses").lean(),
     ]);

     const isLmsAdmin = existingLmsUser?.role === "admin";
     const hasRawEnrolled = Array.isArray(mainUser?.enrolledCourses) && mainUser.enrolledCourses.length > 0;
     const hasRawErpUnlocked = Array.isArray(erpStudent?.unlockedCourses) && erpStudent.unlockedCourses.length > 0;

     let hasUnlockedCourse = false;
     if (!isLmsAdmin && (hasRawEnrolled || hasRawErpUnlocked)) {
          const coursesDoc = await Courses.findOne().select("course._id course.slug course.enabled").lean();
          const catalogCourses = coursesDoc?.course || [];
          hasUnlockedCourse =
               hasActiveUnlockedEntry(mainUser?.enrolledCourses, catalogCourses) ||
               hasActiveUnlockedEntry(erpStudent?.unlockedCourses, catalogCourses);
     }

     return {
          email,
          existingLmsUser,
          mainUser,
          erpStudent,
          isLmsAdmin,
          hasUnlockedCourse,
          hasAccess: isLmsAdmin || hasUnlockedCourse,
     };
};

export const sendLmsOtp = async (req, res) => {
     try {
          await connectDB();
          const email = String(req.body?.email || "").trim().toLowerCase();

          if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
               return res.status(400).json({ error: "Valid email address is required" });
          }

          const { hasAccess } = await checkLmsCourseAccess(email);
          if (!hasAccess) {
               return res.status(403).json({
                    error: "No paid course is unlocked for this account. Please contact the Weekend UX team to enroll and unlock LMS access.",
                    requiresCoursePurchase: true,
               });
          }

          const otp = Math.floor(100000 + Math.random() * 900000).toString();
          await OTP.findOneAndUpdate(
               { email: `${LMS_OTP_PREFIX}${email}` },
               { otp, email: `${LMS_OTP_PREFIX}${email}`, attempts: 0, isVerified: false, createdAt: new Date() },
               { upsert: true, new: true }
          );

          await transporter.sendMail({
               from: process.env.EMAIL_FROM,
               to: email,
               subject: "Your LMS Portal OTP Code - Weekend UX",
               html: `
                    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px;">
                         <h2 style="color: #F7C600; text-align: center;">Weekend UX LMS Portal</h2>
                         <p style="font-size: 16px; color: #333;">Hello,</p>
                         <p style="font-size: 16px; color: #333;">Your verification OTP code for Weekend UX LMS login is:</p>
                         <div style="background-color: #f7f7f7; padding: 15px; text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 5px; border-radius: 8px; margin: 20px 0;">
                              ${otp}
                         </div>
                         <p style="font-size: 14px; color: #666;">This OTP is valid for 10 minutes.</p>
                         <p style="font-size: 14px; color: #666;">If you didn't request this, please ignore this email.</p>
                         <hr style="margin: 20px 0;" />
                         <p style="font-size: 12px; color: #999; text-align: center;">© Weekend UX Learning Portal</p>
                    </div>
               `,
          });

          return res.json({ success: true, message: "OTP sent to your email" });
     } catch (error) {
          console.error("Send LMS OTP error:", error);
          return res.status(500).json({ error: error.message || "Failed to send OTP" });
     }
};

export const lmsLogin = async (req, res) => {
     try {
          await connectDB();
          const email = String(req.body?.email || "").trim().toLowerCase();
          const otp = String(req.body?.otp || "").trim();

          if (!email || !otp) {
               return res.status(400).json({ error: "Please provide email and OTP" });
          }

          const { hasAccess, mainUser, erpStudent } = await checkLmsCourseAccess(email);
          if (!hasAccess) {
               return res.status(403).json({
                    error: "No paid course is unlocked for this account. Please contact the Weekend UX team to enroll and unlock LMS access.",
                    requiresCoursePurchase: true,
               });
          }

          const otpKey = `${LMS_OTP_PREFIX}${email}`;
          const otpRecord = await OTP.findOne({ email: otpKey });
          if (!otpRecord) {
               return res.status(400).json({ error: "No OTP found. Please request a new one." });
          }
          if (otpRecord.otp !== otp) {
               return res.status(400).json({ error: "Invalid OTP" });
          }

          let user = await LmsUser.findOne({ email });
          if (!user) {
               const sourceProfile = mainUser || erpStudent;
               if (!sourceProfile) {
                    return res.status(403).json({
                         error: "No paid course is unlocked for this account. Please contact the Weekend UX team to enroll and unlock LMS access.",
                         requiresCoursePurchase: true,
                    });
               }

               // Auto-provision LMS profile from the user's Weekend UX / ERP account
               user = await LmsUser.create({
                    name: sourceProfile.name || "Student",
                    email: sourceProfile.email || email,
                    phone: sourceProfile.phone || "",
                    lastActiveAt: new Date(),
               });
          } else {
               user.lastActiveAt = new Date();
               await user.save();
          }

          await OTP.deleteOne({ email: otpKey });

          const token = generateLmsToken(user._id);
          return res.json({
               success: true,
               token,
               user: serializeLmsUser(user),
          });
     } catch (error) {
          console.error("LMS login error:", error);
          return res.status(500).json({ error: error.message || "LMS login failed" });
     }
};

export const getLmsMe = async (req, res) => {
     return res.json({
          success: true,
          user: serializeLmsUser(req.lmsUser),
     });
};

export const lmsLogout = async (req, res) => {
     return res.json({ success: true, message: "Logged out of LMS successfully" });
};

// ==================== LMS COMMUNITY (USER) ====================

export const getCommunityPosts = async (req, res) => {
     try {
          await connectDB();
          const category = String(req.query?.category || "All").trim();
          const search = String(req.query?.search || "").trim();
          const sort = String(req.query?.sort || "latest").trim();

          const query = {};
          if (category && category !== "All" && LMS_POST_CATEGORIES.includes(category)) {
               query.category = category;
          }
          if (search) {
               const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
               query.$or = [{ title: regex }, { content: regex }, { authorName: regex }];
          }

          const fiveMinsAgo = new Date(Date.now() - 5 * 60 * 1000);
          const [posts, totalMembers, onlineCount, totalCourses, totalPosts] = await Promise.all([
               LmsPost.find(query).sort({ isPinned: -1, createdAt: -1 }).lean(),
               LmsUser.countDocuments(),
               LmsUser.countDocuments({ lastActiveAt: mongoose.trusted({ $gte: fiveMinsAgo }) }),
               LmsCourse.countDocuments({ published: true }),
               LmsPost.countDocuments(),
          ]);

          const sortedPosts =
               sort === "top"
                    ? [...posts].sort((a, b) => {
                           if (Boolean(a.isPinned) !== Boolean(b.isPinned)) {
                                return a.isPinned ? -1 : 1;
                           }
                           const diff = (b.likes?.length || 0) - (a.likes?.length || 0);
                           return diff !== 0 ? diff : new Date(b.createdAt) - new Date(a.createdAt);
                      })
                    : posts;

          return res.json({
               success: true,
               posts: sortedPosts,
               categories: LMS_POST_CATEGORIES,
               stats: {
                    totalMembers,
                    onlineCount: Math.max(onlineCount, 1),
                    totalCourses,
                    totalPosts,
               },
          });
     } catch (error) {
          console.error("Get LMS community posts error:", error);
          return res.status(500).json({ error: error.message || "Failed to load community posts" });
     }
};

export const createCommunityPost = async (req, res) => {
     try {
          await connectDB();
          const title = String(req.body?.title || "").trim();
          const content = String(req.body?.content || "").trim();
          const rawCategory = String(req.body?.category || "Queries").trim();
          const category = LMS_POST_CATEGORIES.includes(rawCategory) ? rawCategory : "Queries";

          if (!title || !content) {
               return res.status(400).json({ error: "Post title and description are required" });
          }

          const post = await LmsPost.create({
               authorId: req.lmsUser._id,
               authorName: req.lmsUser.name,
               authorAvatar: req.lmsUser.avatar || "",
               isAdminAuthor: req.lmsUser.role === "admin",
               title,
               content,
               category,
               isPinned: false,
          });

          return res.status(201).json({ success: true, post });
     } catch (error) {
          console.error("Create LMS post error:", error);
          return res.status(500).json({ error: error.message || "Failed to create post" });
     }
};

export const togglePostLike = async (req, res) => {
     try {
          await connectDB();
          const { postId } = req.params;
          if (!mongoose.Types.ObjectId.isValid(postId)) {
               return res.status(400).json({ error: "Invalid post ID" });
          }

          const post = await LmsPost.findById(postId);
          if (!post) {
               return res.status(404).json({ error: "Post not found" });
          }

          const userIdStr = req.lmsUser._id.toString();
          const existingIndex = post.likes.findIndex((id) => id.toString() === userIdStr);
          let liked = false;
          if (existingIndex !== -1) {
               post.likes.splice(existingIndex, 1);
          } else {
               post.likes.push(req.lmsUser._id);
               liked = true;
          }

          await post.save();
          return res.json({
               success: true,
               liked,
               likes: post.likes,
               likesCount: post.likes.length,
          });
     } catch (error) {
          console.error("Toggle LMS post like error:", error);
          return res.status(500).json({ error: error.message || "Failed to toggle like" });
     }
};

export const addPostComment = async (req, res) => {
     try {
          await connectDB();
          const { postId } = req.params;
          const text = String(req.body?.text || "").trim();

          if (!mongoose.Types.ObjectId.isValid(postId)) {
               return res.status(400).json({ error: "Invalid post ID" });
          }
          if (!text) {
               return res.status(400).json({ error: "Comment text is required" });
          }

          const post = await LmsPost.findById(postId);
          if (!post) {
               return res.status(404).json({ error: "Post not found" });
          }

          post.comments.push({
               authorId: req.lmsUser._id,
               authorName: req.lmsUser.name,
               authorAvatar: req.lmsUser.avatar || "",
               isAdminAuthor: req.lmsUser.role === "admin",
               text,
          });

          await post.save();
          return res.status(201).json({
               success: true,
               comments: post.comments,
               commentsCount: post.comments.length,
          });
     } catch (error) {
          console.error("Add LMS post comment error:", error);
          return res.status(500).json({ error: error.message || "Failed to add comment" });
     }
};

export const deleteOwnPost = async (req, res) => {
     try {
          await connectDB();
          const { postId } = req.params;
          if (!mongoose.Types.ObjectId.isValid(postId)) {
               return res.status(400).json({ error: "Invalid post ID" });
          }

          const post = await LmsPost.findById(postId);
          if (!post) {
               return res.status(404).json({ error: "Post not found" });
          }

          if (post.authorId?.toString() !== req.lmsUser._id.toString() && req.lmsUser.role !== "admin") {
               return res.status(403).json({ error: "You can only delete your own posts" });
          }

          await LmsPost.deleteOne({ _id: post._id });
          return res.json({ success: true });
     } catch (error) {
          console.error("Delete LMS post error:", error);
          return res.status(500).json({ error: error.message || "Failed to delete post" });
     }
};

// ==================== LMS CLASSROOM & PROGRESS (USER) ====================

export const getClassroomCourses = async (req, res) => {
     try {
          await connectDB();
          const courses = await LmsCourse.find({ published: true })
               .sort({ order: 1, createdAt: 1 })
               .lean();

          const progressList = await LmsProgress.find({ userId: req.lmsUser._id }).lean();
          const progressMap = new Map(progressList.map((p) => [p.courseId.toString(), p]));

          const enriched = courses.map((course) => {
               const summary = buildCourseProgressSummary(course, progressMap.get(course._id.toString()));
               return {
                    ...summary,
                    thumbnail:
                         summary.thumbnail ||
                         resolveYouTubeThumbnail(summary.lessons?.[0]?.youtubeUrl, summary.lessons?.[0]?.thumbnail),
               };
          });

          return res.json({ success: true, courses: enriched });
     } catch (error) {
          console.error("Get LMS classroom courses error:", error);
          return res.status(500).json({ error: error.message || "Failed to load classroom courses" });
     }
};

export const getClassroomCourseById = async (req, res) => {
     try {
          await connectDB();
          const { courseIdOrSlug } = req.params;
          const query = mongoose.Types.ObjectId.isValid(courseIdOrSlug)
               ? { _id: courseIdOrSlug, published: true }
               : { slug: courseIdOrSlug.toLowerCase(), published: true };

          const course = await LmsCourse.findOne(query).lean();
          if (!course) {
               return res.status(404).json({ error: "Course not found" });
          }

          const progressDoc = await LmsProgress.findOne({
               userId: req.lmsUser._id,
               courseId: course._id,
          }).lean();

          return res.json({
               success: true,
               course: buildCourseProgressSummary(course, progressDoc),
          });
     } catch (error) {
          console.error("Get LMS course detail error:", error);
          return res.status(500).json({ error: error.message || "Failed to load course" });
     }
};

export const toggleLessonProgress = async (req, res) => {
     try {
          await connectDB();
          const { courseId, lessonId } = req.params;
          const mode = String(req.body?.mode || "toggle").trim(); // "toggle" | "complete"

          if (!mongoose.Types.ObjectId.isValid(courseId) || !mongoose.Types.ObjectId.isValid(lessonId)) {
               return res.status(400).json({ error: "Invalid course or lesson ID" });
          }

          const course = await LmsCourse.findById(courseId).lean();
          if (!course) {
               return res.status(404).json({ error: "Course not found" });
          }
          if (course.isPrivate) {
               return res.status(403).json({ error: "This course is private" });
          }

          const lessonExists = (course.lessons || []).some((l) => l._id.toString() === lessonId);
          if (!lessonExists) {
               return res.status(404).json({ error: "Lesson not found in this course" });
          }

          let progress = await LmsProgress.findOne({ userId: req.lmsUser._id, courseId: course._id });
          if (!progress) {
               progress = new LmsProgress({
                    userId: req.lmsUser._id,
                    courseId: course._id,
                    completedLessonIds: [],
               });
          }

          const idx = progress.completedLessonIds.findIndex((id) => id.toString() === lessonId);
          let completed = false;
          if (idx === -1) {
               progress.completedLessonIds.push(lessonId);
               completed = true;
          } else if (mode !== "complete") {
               progress.completedLessonIds.splice(idx, 1);
               completed = false;
          } else {
               completed = true;
          }

          progress.lastLessonId = lessonId;
          await progress.save();

          const summary = buildCourseProgressSummary(course, progress.toObject());
          return res.json({
               success: true,
               completed,
               completedLessonIds: summary.completedLessonIds,
               completedCount: summary.completedCount,
               totalLessons: summary.totalLessons,
               progressPercent: summary.progressPercent,
          });
     } catch (error) {
          console.error("Toggle LMS lesson progress error:", error);
          return res.status(500).json({ error: error.message || "Failed to update lesson progress" });
     }
};

// ==================== ADMIN LMS MANAGEMENT ====================

export const getAdminLmsCourses = async (req, res) => {
     try {
          await connectDB();
          const courses = await LmsCourse.find().sort({ order: 1, createdAt: 1 }).lean();
          const [totalUsers, totalPosts] = await Promise.all([
               LmsUser.countDocuments(),
               LmsPost.countDocuments(),
          ]);
          return res.json({
               success: true,
               courses: courses.map((course) => ({
                    ...course,
                    lessons: [...(course.lessons || [])].sort((a, b) => (a.order || 0) - (b.order || 0)),
               })),
               stats: {
                    totalUsers,
                    totalCourses: courses.length,
                    totalLessons: courses.reduce((sum, c) => sum + (c.lessons?.length || 0), 0),
                    totalPosts,
               },
          });
     } catch (error) {
          console.error("Admin get LMS courses error:", error);
          return res.status(500).json({ error: error.message || "Failed to load LMS courses" });
     }
};

export const createAdminLmsCourse = async (req, res) => {
     try {
          await connectDB();
          const title = String(req.body?.title || "").trim();
          if (!title) {
               return res.status(400).json({ error: "Course title is required" });
          }

          let thumbnail = String(req.body?.thumbnailUrl || req.body?.thumbnail || "").trim();
          if (req.file) {
               thumbnail = await uploadToCloudinary(req.file, "lms/courses");
          }

          const slug = await createUniqueCourseSlug(title);
          const count = await LmsCourse.countDocuments();
          const course = await LmsCourse.create({
               title,
               slug,
               description: String(req.body?.description || "").trim(),
               thumbnail,
               isPrivate: req.body?.isPrivate === "true" || req.body?.isPrivate === true,
               published: req.body?.published !== "false" && req.body?.published !== false,
               order: req.body?.order !== undefined && req.body?.order !== "" ? Number(req.body.order) : count,
               lessons: [],
          });

          return res.status(201).json({ success: true, course });
     } catch (error) {
          console.error("Admin create LMS course error:", error);
          return res.status(500).json({ error: error.message || "Failed to create LMS course" });
     }
};

export const updateAdminLmsCourse = async (req, res) => {
     try {
          await connectDB();
          const { courseId } = req.params;
          const course = await LmsCourse.findById(courseId);
          if (!course) {
               return res.status(404).json({ error: "LMS course not found" });
          }

          if (req.body?.title && String(req.body.title).trim()) {
               const nextTitle = String(req.body.title).trim();
               if (nextTitle !== course.title) {
                    course.title = nextTitle;
                    course.slug = await createUniqueCourseSlug(nextTitle, course._id);
               }
          }
          if (req.body?.description !== undefined) {
               course.description = String(req.body.description || "").trim();
          }
          if (req.body?.isPrivate !== undefined) {
               course.isPrivate = req.body.isPrivate === "true" || req.body.isPrivate === true;
          }
          if (req.body?.published !== undefined) {
               course.published = req.body.published !== "false" && req.body.published !== false;
          }
          if (req.body?.order !== undefined && req.body.order !== "") {
               course.order = Number(req.body.order) || 0;
          }

          if (req.file) {
               course.thumbnail = await uploadToCloudinary(req.file, "lms/courses");
          } else if (req.body?.removeThumbnail === "true") {
               course.thumbnail = "";
          } else if (req.body?.thumbnailUrl !== undefined) {
               course.thumbnail = String(req.body.thumbnailUrl || "").trim();
          }

          await course.save();
          return res.json({ success: true, course });
     } catch (error) {
          console.error("Admin update LMS course error:", error);
          return res.status(500).json({ error: error.message || "Failed to update LMS course" });
     }
};

export const deleteAdminLmsCourse = async (req, res) => {
     try {
          await connectDB();
          const { courseId } = req.params;
          const deleted = await LmsCourse.findByIdAndDelete(courseId);
          if (!deleted) {
               return res.status(404).json({ error: "LMS course not found" });
          }
          await LmsProgress.deleteMany({ courseId });
          return res.json({ success: true });
     } catch (error) {
          console.error("Admin delete LMS course error:", error);
          return res.status(500).json({ error: error.message || "Failed to delete LMS course" });
     }
};

export const addAdminLmsLesson = async (req, res) => {
     try {
          await connectDB();
          const { courseId } = req.params;
          const course = await LmsCourse.findById(courseId);
          if (!course) {
               return res.status(404).json({ error: "LMS course not found" });
          }

          const title = String(req.body?.title || "").trim();
          const youtubeUrl = String(req.body?.youtubeUrl || "").trim();
          if (!title || !youtubeUrl) {
               return res.status(400).json({ error: "Lesson title and YouTube link are required" });
          }
          if (!extractYouTubeVideoId(youtubeUrl)) {
               return res.status(400).json({ error: "Please provide a valid YouTube link" });
          }

          let thumbnail = String(req.body?.thumbnailUrl || "").trim();
          if (req.file) {
               thumbnail = await uploadToCloudinary(req.file, "lms/lessons");
          } else {
               thumbnail = resolveYouTubeThumbnail(youtubeUrl, thumbnail);
          }

          const order =
               req.body?.order !== undefined && req.body.order !== ""
                    ? Number(req.body.order)
                    : course.lessons.length;

          course.lessons.push({
               title,
               youtubeUrl,
               thumbnail,
               duration: String(req.body?.duration || "").trim(),
               description: String(req.body?.description || "").trim(),
               order,
          });

          await course.save();
          return res.status(201).json({ success: true, course });
     } catch (error) {
          console.error("Admin add LMS lesson error:", error);
          return res.status(500).json({ error: error.message || "Failed to add lesson" });
     }
};

export const updateAdminLmsLesson = async (req, res) => {
     try {
          await connectDB();
          const { courseId, lessonId } = req.params;
          const course = await LmsCourse.findById(courseId);
          if (!course) {
               return res.status(404).json({ error: "LMS course not found" });
          }

          const lesson = course.lessons.id(lessonId);
          if (!lesson) {
               return res.status(404).json({ error: "Lesson not found" });
          }

          if (req.body?.title && String(req.body.title).trim()) {
               lesson.title = String(req.body.title).trim();
          }
          if (req.body?.youtubeUrl !== undefined) {
               const yt = String(req.body.youtubeUrl || "").trim();
               if (!extractYouTubeVideoId(yt)) {
                    return res.status(400).json({ error: "Please provide a valid YouTube link" });
               }
               lesson.youtubeUrl = yt;
          }
          if (req.body?.duration !== undefined) {
               lesson.duration = String(req.body.duration || "").trim();
          }
          if (req.body?.description !== undefined) {
               lesson.description = String(req.body.description || "").trim();
          }
          if (req.body?.order !== undefined && req.body.order !== "") {
               lesson.order = Number(req.body.order) || 0;
          }

          if (req.file) {
               lesson.thumbnail = await uploadToCloudinary(req.file, "lms/lessons");
          } else if (req.body?.removeThumbnail === "true") {
               lesson.thumbnail = resolveYouTubeThumbnail(lesson.youtubeUrl, "");
          } else if (req.body?.thumbnailUrl !== undefined && String(req.body.thumbnailUrl).trim()) {
               lesson.thumbnail = String(req.body.thumbnailUrl).trim();
          } else if (!lesson.thumbnail) {
               lesson.thumbnail = resolveYouTubeThumbnail(lesson.youtubeUrl, "");
          }

          await course.save();
          return res.json({ success: true, course });
     } catch (error) {
          console.error("Admin update LMS lesson error:", error);
          return res.status(500).json({ error: error.message || "Failed to update lesson" });
     }
};

export const deleteAdminLmsLesson = async (req, res) => {
     try {
          await connectDB();
          const { courseId, lessonId } = req.params;
          const course = await LmsCourse.findById(courseId);
          if (!course) {
               return res.status(404).json({ error: "LMS course not found" });
          }

          course.lessons = course.lessons.filter((l) => l._id.toString() !== lessonId);
          await course.save();
          await LmsProgress.updateMany({ courseId }, { $pull: { completedLessonIds: lessonId } });

          return res.json({ success: true, course });
     } catch (error) {
          console.error("Admin delete LMS lesson error:", error);
          return res.status(500).json({ error: error.message || "Failed to delete lesson" });
     }
};

export const getAdminLmsPosts = async (req, res) => {
     try {
          await connectDB();
          const posts = await LmsPost.find().sort({ isPinned: -1, createdAt: -1 }).lean();
          return res.json({ success: true, posts, categories: LMS_POST_CATEGORIES });
     } catch (error) {
          console.error("Admin get LMS posts error:", error);
          return res.status(500).json({ error: error.message || "Failed to load posts" });
     }
};

export const createAdminLmsPost = async (req, res) => {
     try {
          await connectDB();
          const title = String(req.body?.title || "").trim();
          const content = String(req.body?.content || "").trim();
          const rawCategory = String(req.body?.category || "Announcements").trim();
          const category = LMS_POST_CATEGORIES.includes(rawCategory) ? rawCategory : "Announcements";

          if (!title || !content) {
               return res.status(400).json({ error: "Post title and content are required" });
          }

          const post = await LmsPost.create({
               authorName: String(req.body?.authorName || "Weekend UX Team").trim(),
               isAdminAuthor: true,
               title,
               content,
               category,
               isPinned: req.body?.isPinned === true || req.body?.isPinned === "true",
          });

          return res.status(201).json({ success: true, post });
     } catch (error) {
          console.error("Admin create LMS post error:", error);
          return res.status(500).json({ error: error.message || "Failed to create post" });
     }
};

export const toggleAdminPinPost = async (req, res) => {
     try {
          await connectDB();
          const { postId } = req.params;
          const post = await LmsPost.findById(postId);
          if (!post) {
               return res.status(404).json({ error: "Post not found" });
          }
          post.isPinned = !post.isPinned;
          await post.save();
          return res.json({ success: true, post });
     } catch (error) {
          console.error("Admin toggle pin error:", error);
          return res.status(500).json({ error: error.message || "Failed to update pin status" });
     }
};

export const deleteAdminLmsPost = async (req, res) => {
     try {
          await connectDB();
          const { postId } = req.params;
          const deleted = await LmsPost.findByIdAndDelete(postId);
          if (!deleted) {
               return res.status(404).json({ error: "Post not found" });
          }
          return res.json({ success: true });
     } catch (error) {
          console.error("Admin delete LMS post error:", error);
          return res.status(500).json({ error: error.message || "Failed to delete post" });
     }
};
