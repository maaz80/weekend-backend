import mongoose from "mongoose";
import connectDB from "../config/db.js";
import User from "../models/Auth.js";
import ErpStudent from "../models/ErpStudent.js";
import LmsUser from "../models/LmsUser.js";
import LmsPost, { LMS_POST_CATEGORIES } from "../models/LmsPost.js";
import LmsDirectMessage from "../models/LmsDirectMessage.js";
import LmsProgress from "../models/LmsProgress.js";
import LmsCourse from "../models/LmsCourse.js";

const FIVE_MINUTES_MS = 5 * 60 * 1000;

export const getErpLmsUsers = async (req, res) => {
     try {
          await connectDB();
          const search = String(req.query?.search || "").trim().toLowerCase();
          const roleFilter = String(req.query?.role || "all").trim().toLowerCase();
          const fiveMinsAgo = new Date(Date.now() - FIVE_MINUTES_MS);

          const [allUsers, postCountsAgg, msgSentAgg, msgRecvAgg, totalPosts, totalMessages] = await Promise.all([
               LmsUser.find().sort({ lastActiveAt: -1, createdAt: -1 }).lean(),
               LmsPost.aggregate([
                    { $match: { authorId: mongoose.trusted({ $ne: null }) } },
                    { $group: { _id: "$authorId", count: { $sum: 1 } } },
               ]),
               LmsDirectMessage.aggregate([
                    { $group: { _id: "$senderId", count: { $sum: 1 }, peers: { $addToSet: "$recipientId" } } },
               ]),
               LmsDirectMessage.aggregate([
                    { $group: { _id: "$recipientId", count: { $sum: 1 }, peers: { $addToSet: "$senderId" } } },
               ]),
               LmsPost.countDocuments(),
               LmsDirectMessage.countDocuments(),
          ]);

          const emails = allUsers.map((u) => u.email).filter(Boolean);
          const [mainUsers, erpStudents] = await Promise.all([
               emails.length
                    ? User.find({ email: mongoose.trusted({ $in: emails }) })
                           .select("email enrolledCourses")
                           .lean()
                    : [],
               emails.length
                    ? ErpStudent.find({ email: mongoose.trusted({ $in: emails }) })
                           .select("email rollNumber status unlockedCourses")
                           .lean()
                    : [],
          ]);

          const postCountMap = new Map(postCountsAgg.map((r) => [String(r._id), r.count]));
          const sentMap = new Map(msgSentAgg.map((r) => [String(r._id), r]));
          const recvMap = new Map(msgRecvAgg.map((r) => [String(r._id), r]));
          const mainUserMap = new Map(mainUsers.map((u) => [String(u.email).toLowerCase(), u]));
          const erpStudentMap = new Map(erpStudents.map((s) => [String(s.email).toLowerCase(), s]));

          const enrichedAll = allUsers.map((user) => {
               const uid = String(user._id);
               const emailKey = String(user.email || "").toLowerCase();
               const sent = sentMap.get(uid);
               const recv = recvMap.get(uid);
               const peerSet = new Set([
                    ...(sent?.peers || []).map((id) => String(id)),
                    ...(recv?.peers || []).map((id) => String(id)),
               ]);

               const mainAcc = mainUserMap.get(emailKey);
               const erpAcc = erpStudentMap.get(emailKey);
               const enrolledCount = Array.isArray(mainAcc?.enrolledCourses) ? mainAcc.enrolledCourses.length : 0;
               const unlockedCount = Array.isArray(erpAcc?.unlockedCourses) ? erpAcc.unlockedCourses.length : 0;
               const lastActiveMs = user.lastActiveAt ? new Date(user.lastActiveAt).getTime() : 0;

               return {
                    _id: user._id,
                    name: user.name || "",
                    email: user.email || "",
                    phone: user.phone || "",
                    avatar: user.avatar || "",
                    bio: user.bio || "",
                    role: user.role || "member",
                    isOnline: lastActiveMs > 0 && lastActiveMs >= fiveMinsAgo.getTime(),
                    lastActiveAt: user.lastActiveAt || user.createdAt,
                    createdAt: user.createdAt,
                    postsCount: postCountMap.get(uid) || 0,
                    chatsCount: peerSet.size,
                    messagesCount: (sent?.count || 0) + (recv?.count || 0),
                    unlockedCoursesCount: Math.max(enrolledCount, unlockedCount),
                    erpRollNumber: erpAcc?.rollNumber || "",
               };
          });

          const stats = {
               totalLogins: enrichedAll.length,
               adminsCount: enrichedAll.filter((u) => u.role === "admin").length,
               onlineCount: enrichedAll.filter((u) => u.isOnline).length,
               totalPosts,
               totalMessages,
          };

          let filtered = enrichedAll;
          if (roleFilter === "admin" || roleFilter === "member") {
               filtered = filtered.filter((u) => u.role === roleFilter);
          }
          if (search) {
               filtered = filtered.filter(
                    (u) =>
                         u.name.toLowerCase().includes(search) ||
                         u.email.toLowerCase().includes(search) ||
                         u.phone.toLowerCase().includes(search)
               );
          }

          return res.json({
               success: true,
               users: filtered,
               stats,
          });
     } catch (error) {
          console.error("ERP get LMS users error:", error);
          return res.status(500).json({ error: error.message || "Failed to load LMS logins" });
     }
};

export const getErpLmsUserDetail = async (req, res) => {
     try {
          await connectDB();
          const { userId } = req.params;
          if (!mongoose.Types.ObjectId.isValid(userId)) {
               return res.status(400).json({ error: "Invalid LMS user ID" });
          }

          const user = await LmsUser.findById(userId).lean();
          if (!user) {
               return res.status(404).json({ error: "LMS user not found" });
          }

          const emailLower = String(user.email || "").toLowerCase();
          const fiveMinsAgo = Date.now() - FIVE_MINUTES_MS;
          const lastActiveMs = user.lastActiveAt ? new Date(user.lastActiveAt).getTime() : 0;

          const [linkedAccount, erpStudent, posts, messages, progressDocs] = await Promise.all([
               User.findOne({ email: emailLower }).select("name email phone enrolledCourses createdAt").lean(),
               ErpStudent.findOne({ email: emailLower }).select("name email phone rollNumber status unlockedCourses feeDetails").lean(),
               LmsPost.find({ authorId: user._id }).sort({ isPinned: -1, createdAt: -1 }).lean(),
               LmsDirectMessage.find(
                    mongoose.trusted({
                         $or: [{ senderId: user._id }, { recipientId: user._id }],
                    })
               )
                    .sort({ createdAt: 1 })
                    .lean(),
               LmsProgress.find({ userId: user._id }).lean(),
          ]);

          // Build conversations grouped by peer user
          const convMap = new Map();
          const userIdStr = String(user._id);
          const peerIds = new Set();

          for (const msg of messages) {
               const senderStr = String(msg.senderId);
               const recipientStr = String(msg.recipientId);
               const peerId = senderStr === userIdStr ? recipientStr : senderStr;
               peerIds.add(peerId);

               if (!convMap.has(peerId)) {
                    convMap.set(peerId, []);
               }
               convMap.get(peerId).push({
                    _id: msg._id,
                    senderId: msg.senderId,
                    recipientId: msg.recipientId,
                    text: msg.text,
                    createdAt: msg.createdAt,
                    readAt: msg.readAt,
                    isFromSelectedUser: senderStr === userIdStr,
               });
          }

          const validPeerIds = [...peerIds].filter((id) => mongoose.Types.ObjectId.isValid(id));
          const peers = validPeerIds.length
               ? await LmsUser.find({ _id: mongoose.trusted({ $in: validPeerIds }) })
                      .select("name email role avatar lastActiveAt")
                      .lean()
               : [];
          const peerMap = new Map(peers.map((p) => [String(p._id), p]));

          const conversations = [...convMap.entries()]
               .map(([peerId, msgs]) => {
                    const peer = peerMap.get(peerId) || { _id: peerId, name: "Deleted User", email: "", role: "member" };
                    const lastMsg = msgs[msgs.length - 1];
                    return {
                         peer,
                         messagesCount: msgs.length,
                         lastMessageAt: lastMsg?.createdAt || null,
                         messages: msgs,
                    };
               })
               .sort((a, b) => new Date(b.lastMessageAt || 0) - new Date(a.lastMessageAt || 0));

          // Course progress summary
          const courseIds = progressDocs.map((p) => p.courseId).filter(Boolean);
          const courses = courseIds.length
               ? await LmsCourse.find({ _id: mongoose.trusted({ $in: courseIds }) })
                      .select("title slug lessons")
                      .lean()
               : [];
          const courseMap = new Map(courses.map((c) => [String(c._id), c]));

          const courseProgress = progressDocs.map((p) => {
               const course = courseMap.get(String(p.courseId));
               const totalLessons = Array.isArray(course?.lessons) ? course.lessons.length : 0;
               const completedCount = Array.isArray(p.completedLessonIds) ? p.completedLessonIds.length : 0;
               return {
                    courseId: p.courseId,
                    title: course?.title || "Course",
                    completedCount,
                    totalLessons,
                    progressPercent: totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0,
                    updatedAt: p.updatedAt,
               };
          });

          return res.json({
               success: true,
               user: {
                    ...user,
                    isOnline: lastActiveMs > 0 && lastActiveMs >= fiveMinsAgo,
               },
               linkedAccount: linkedAccount || null,
               erpStudent: erpStudent || null,
               posts,
               conversations,
               courseProgress,
          });
     } catch (error) {
          console.error("ERP get LMS user detail error:", error);
          return res.status(500).json({ error: error.message || "Failed to load LMS user details" });
     }
};

export const makeErpLmsAdmin = async (req, res) => {
     try {
          await connectDB();
          const email = String(req.body?.email || "").trim().toLowerCase();
          const providedName = String(req.body?.name || "").trim();

          if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
               return res.status(400).json({ error: "Please enter a valid email address" });
          }

          let lmsUser = await LmsUser.findOne({ email });
          let created = false;

          if (lmsUser) {
               lmsUser.role = "admin";
               if (providedName && (!lmsUser.name || lmsUser.name === "Student")) {
                    lmsUser.name = providedName;
               }
               await lmsUser.save();
          } else {
               const [mainUser, erpStudent] = await Promise.all([
                    User.findOne({ email }).select("name phone").lean(),
                    ErpStudent.findOne({ email }).select("name phone").lean(),
               ]);

               const fallbackName = email.split("@")[0].replace(/[._-]+/g, " ").trim() || "LMS Admin";
               const resolvedName = providedName || mainUser?.name || erpStudent?.name || fallbackName;
               const resolvedPhone = mainUser?.phone || erpStudent?.phone || "";

               lmsUser = await LmsUser.create({
                    name: resolvedName,
                    email,
                    phone: resolvedPhone,
                    role: "admin",
                    lastActiveAt: new Date(),
               });
               created = true;
          }

          return res.status(created ? 201 : 200).json({
               success: true,
               created,
               user: lmsUser,
               message: `${lmsUser.email} is now an LMS Admin and can login without purchasing a course.`,
          });
     } catch (error) {
          console.error("ERP make LMS admin error:", error);
          return res.status(500).json({ error: error.message || "Failed to grant LMS admin access" });
     }
};

export const updateErpLmsUserRole = async (req, res) => {
     try {
          await connectDB();
          const { userId } = req.params;
          const role = String(req.body?.role || "").trim().toLowerCase();

          if (!mongoose.Types.ObjectId.isValid(userId)) {
               return res.status(400).json({ error: "Invalid LMS user ID" });
          }
          if (role !== "admin" && role !== "member") {
               return res.status(400).json({ error: "Role must be 'admin' or 'member'" });
          }

          const user = await LmsUser.findByIdAndUpdate(
               userId,
               { $set: { role } },
               { new: true }
          ).lean();

          if (!user) {
               return res.status(404).json({ error: "LMS user not found" });
          }

          return res.json({
               success: true,
               user,
               message: `Role updated to ${role} for ${user.email}`,
          });
     } catch (error) {
          console.error("ERP update LMS role error:", error);
          return res.status(500).json({ error: error.message || "Failed to update LMS role" });
     }
};

export const updateErpLmsPost = async (req, res) => {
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

          if (req.body?.title !== undefined) {
               const title = String(req.body.title).trim();
               if (!title) return res.status(400).json({ error: "Post title cannot be empty" });
               post.title = title;
          }
          if (req.body?.content !== undefined) {
               const content = String(req.body.content).trim();
               if (!content) return res.status(400).json({ error: "Post content cannot be empty" });
               post.content = content;
          }
          if (req.body?.category !== undefined) {
               const category = String(req.body.category).trim();
               if (LMS_POST_CATEGORIES.includes(category)) {
                    post.category = category;
               }
          }
          if (typeof req.body?.isPinned === "boolean") {
               post.isPinned = req.body.isPinned;
          }

          await post.save();
          return res.json({ success: true, post });
     } catch (error) {
          console.error("ERP update LMS post error:", error);
          return res.status(500).json({ error: error.message || "Failed to update post" });
     }
};

export const deleteErpLmsPost = async (req, res) => {
     try {
          await connectDB();
          const { postId } = req.params;
          if (!mongoose.Types.ObjectId.isValid(postId)) {
               return res.status(400).json({ error: "Invalid post ID" });
          }

          const deleted = await LmsPost.findByIdAndDelete(postId);
          if (!deleted) {
               return res.status(404).json({ error: "Post not found" });
          }
          return res.json({ success: true });
     } catch (error) {
          console.error("ERP delete LMS post error:", error);
          return res.status(500).json({ error: error.message || "Failed to delete post" });
     }
};
