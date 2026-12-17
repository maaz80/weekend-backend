import express from "express";
import {
  getStudents,
  getStudentById,
  createStudent,
  updateStudent,
  deleteStudent,
  addStudentNote,
  importEnrolledLeadsFromCrm,
  getErpStats,
  getAcademyCourses,
  unlockCourseForStudent,
  revokeCourseFromStudent
} from "../controllers/erpStudentController.js";
import {
  getBatches,
  getBatchById,
  createBatch,
  updateBatch,
  deleteBatch
} from "../controllers/erpBatchController.js";
import {
  getPayments,
  recordPayment
} from "../controllers/erpPaymentController.js";
import {
  saveAttendance,
  getBatchAttendanceByDate,
  getBatchAttendanceHistory,
  getStudentAttendanceSummary
} from "../controllers/erpAttendanceController.js";
import {
  getFaqRules,
  createFaqRule,
  updateFaqRule,
  deleteFaqRule,
  getConversations,
  getConversationMessages,
  sendReply,
  toggleBot,
  simulateInbound,
  deleteConversation,
  syncGmail,
  getGmailStatus
} from "../controllers/erpOmnichannelController.js";
import erpAuthRoutes from "./erpAuthRoutes.js";
import { requireErpAuth } from "../middleware/erpAuth.js";
import {
  getErpLmsUsers,
  getErpLmsUserDetail,
  makeErpLmsAdmin,
  updateErpLmsUserRole,
  updateErpLmsPost,
  deleteErpLmsPost
} from "../controllers/erpLmsController.js";

const router = express.Router();

// Authentication Routes (Public login & token verify)
router.use("/auth", erpAuthRoutes);

// Protect all ERP data endpoints with ERP Authentication Middleware
router.use(requireErpAuth);

// Stats & Dashboard
router.get("/stats", getErpStats);

// Academy Courses for LMS Unlock
router.get("/academy-courses", getAcademyCourses);

// CRM Integration: Sync Enrolled leads from CRM into ERP
router.post("/crm-import", importEnrolledLeadsFromCrm);

// Students CRUD
router.get("/students", getStudents);
router.post("/students", createStudent);
router.get("/students/:id", getStudentById);
router.put("/students/:id", updateStudent);
router.delete("/students/:id", deleteStudent);
router.post("/students/:id/notes", addStudentNote);

// Student LMS Course Access Unlock & Revoke
router.post("/students/:id/unlock-course", unlockCourseForStudent);
router.post("/students/:id/revoke-course", revokeCourseFromStudent);

// Batches CRUD
router.get("/batches", getBatches);
router.post("/batches", createBatch);
router.get("/batches/:id", getBatchById);
router.put("/batches/:id", updateBatch);
router.delete("/batches/:id", deleteBatch);

// Payments & Fees
router.get("/payments", getPayments);
router.post("/payments", recordPayment);

// Attendance
router.post("/attendance", saveAttendance);
router.get("/attendance/by-date", getBatchAttendanceByDate);
router.get("/attendance/history", getBatchAttendanceHistory);
router.get("/students/:studentId/attendance", getStudentAttendanceSummary);

// Omnichannel Q&A Auto-Responder Rules
router.get("/faq-rules", getFaqRules);
router.post("/faq-rules", createFaqRule);
router.put("/faq-rules/:id", updateFaqRule);
router.delete("/faq-rules/:id", deleteFaqRule);

// Omnichannel Live Chat Inbox & Manual Counselor Replies
router.get("/conversations", getConversations);
router.get("/conversations/:id/messages", getConversationMessages);
router.post("/conversations/:id/reply", sendReply);
router.put("/conversations/:id/toggle-bot", toggleBot);
router.delete("/conversations/:id", deleteConversation);
router.post("/conversations/simulate-inbound", simulateInbound);
router.post("/conversations/sync-gmail", syncGmail);
router.get("/conversations/gmail-status", getGmailStatus);

// LMS Logins Directory, Roles, Posts & Direct Chats Inspection
router.get("/lms-users", getErpLmsUsers);
router.post("/lms-users/make-admin", makeErpLmsAdmin);
router.get("/lms-users/:userId", getErpLmsUserDetail);
router.patch("/lms-users/:userId/role", updateErpLmsUserRole);
router.patch("/lms-posts/:postId", updateErpLmsPost);
router.delete("/lms-posts/:postId", deleteErpLmsPost);

export default router;
