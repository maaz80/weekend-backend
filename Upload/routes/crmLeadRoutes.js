import express from "express";
import {
  getLeads,
  getLeadById,
  createLead,
  updateLead,
  updateLeadStatus,
  addLeadNote,
  scheduleFollowUp,
  getAnalytics,
  syncExistingLeads,
  deleteLead
} from "../controllers/crmLeadController.js";
import { getCrmPermissions, updateCrmPermissions } from "../controllers/crmAuthController.js";
import {
  getNewUserInformationCount,
  getUserInformation,
  markUserInformationReviewed
} from "../controllers/crmUserInformationController.js";
import { requireCrmAdmin, requireCrmAuth } from "../middleware/crmAuth.js";

const router = express.Router();

// CRM Permissions routes
router.get("/permissions", requireCrmAuth, getCrmPermissions);
router.put("/permissions", requireCrmAdmin, updateCrmPermissions);

// Applicant profiles are accessible to authenticated CRM users (controlled by userInformation permission toggle)
router.get("/user-information/count", requireCrmAuth, getNewUserInformationCount);
router.get("/user-information", requireCrmAuth, getUserInformation);
router.patch("/user-information/:userId/review", requireCrmAuth, markUserInformationReviewed);

// Lead Analytics & Sync routes
router.get("/analytics", requireCrmAuth, getAnalytics);
router.post("/sync", requireCrmAdmin, syncExistingLeads);

// Main CRUD routes (Protected for CRM Users)
router.get("/", requireCrmAuth, getLeads);
router.post("/", requireCrmAuth, createLead);
router.get("/:id", requireCrmAuth, getLeadById);
router.put("/:id", requireCrmAuth, updateLead);
router.delete("/:id", requireCrmAdmin, deleteLead);

// Specialized Lead actions
router.patch("/:id/status", requireCrmAuth, updateLeadStatus);
router.post("/:id/notes", requireCrmAuth, addLeadNote);
router.post("/:id/followup", requireCrmAuth, scheduleFollowUp);

export default router;
