import connectDB from "../config/db.js";
import Courses from "../models/Courses.js";
import Faq from "../models/Faq.js";
import Blog from "../models/Blog.js";
import Job from "../models/Job.js";
import Location from "../models/Location.js";
import FreeResources from "../models/FreeResources.js";
import About from "../models/About.js";
import CorporateTraining from "../models/CorporateTraining.js";
import HireFromUs from "../models/HireFromUs.js";
import { ingestUnifiedLead } from "./leadService.js";
import { queryPdfContent } from "./aiPdfService.js";

function stripHtml(value, maxLen = 600) {
     if (typeof value !== "string") return "";
     const clean = value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
     return clean.length > maxLen ? `${clean.slice(0, maxLen).trim()}...` : clean;
}

function getEffectivePrice(course) {
     const p = Number(course?.price);
     const f = Number(course?.fee);
     if (Number.isFinite(p) && p > 0) return p;
     if (Number.isFinite(f) && f > 0) return f;
     return 0;
}

function toPublicCourseSummary(course) {
     const slug = (course?.slug || "").trim();
     const effectivePrice = getEffectivePrice(course);
     return {
          title: (course?.title || "").trim(),
          slug,
          url: slug ? `/courses/${slug}` : "/courses",
          category: (course?.category || "Design & Tech").trim(),
          price: effectivePrice,
          priceDisplay: effectivePrice > 0 ? `₹${effectivePrice.toLocaleString("en-IN")}` : "Contact for fee details",
          duration: (course?.duration || "").trim(),
          mode: (course?.mode || "").trim(),
          batchSize: (course?.batchSize || "").trim(),
          startDate: (course?.startdate || "").trim(),
          overview: stripHtml(course?.overview || course?.seodescription, 380),
          skills: Array.isArray(course?.skillsYouWillLearn?.skills) ? course.skillsYouWillLearn.skills.slice(0, 12) : [],
          jobRoles: Array.isArray(course?.jobRoles?.items)
               ? course.jobRoles.items.map((r) => r?.title).filter(Boolean).slice(0, 8)
               : [],
          trainers: Array.isArray(course?.trainers?.items)
               ? course.trainers.items.map((t) => t?.name).filter(Boolean)
               : [],
     };
}

function toPublicCourseDetail(course) {
     const summary = toPublicCourseSummary(course);
     return {
          ...summary,
          overview: stripHtml(course?.overview || course?.seodescription, 1200),
          syllabus: Array.isArray(course?.chapter)
               ? course.chapter.map((ch) => ({
                    module: ch?.chaptername || "",
                    lessons: Array.isArray(ch?.lessons) ? ch.lessons.map((l) => l?.lessonname).filter(Boolean) : [],
               }))
               : [],
          trainers: Array.isArray(course?.trainers?.items)
               ? course.trainers.items.map((t) => ({
                    name: t?.name || "",
                    role: t?.role || "",
                    bio: stripHtml(t?.bio, 260),
                    rating: t?.rating || "",
                    students: t?.students || "",
               }))
               : [],
          upcomingBatches: Array.isArray(course?.chooseLearning?.batches?.items)
               ? course.chooseLearning.batches.items.map((b) => ({
                    title: b?.title || "",
                    date: [b?.dayDate, b?.month].filter(Boolean).join(" "),
                    time: b?.time || "",
                    status: b?.status || "",
               }))
               : [],
          emiPoints: Array.isArray(course?.chooseLearning?.emi?.points) ? course.chooseLearning.emi.points : [],
          scholarshipInfo: course?.chooseLearning?.scholarship?.discountText || course?.chooseLearning?.scholarship?.discountLabel || "",
          hasBrochure: Boolean(course?.brochureLink?.trim()),
     };
}

function tokenizeQuery(query) {
     return (query || "")
          .toLowerCase()
          .split(/[^a-z0-9]+/)
          .filter((w) => w.length >= 2);
}

function scoreTextMatch(text, tokens) {
     if (!text || tokens.length === 0) return 0;
     const lower = text.toLowerCase();
     let score = 0;
     for (const token of tokens) {
          if (lower.includes(token)) score += 1;
     }
     return score;
}

/** Returns public course catalog with counts, pricing sort, and filters. */
export async function getCoursesCatalog({ category, sortBy, maxPrice, search } = {}) {
     await connectDB();
     const coursesDoc = await Courses.findOne().lean();
     const rawCourses = (Array.isArray(coursesDoc?.course) ? coursesDoc.course : []).filter((c) => c?.enabled !== false);

     let list = rawCourses.map(toPublicCourseSummary).filter((c) => c.title);

     if (category && category.trim()) {
          const catLower = category.trim().toLowerCase();
          list = list.filter((c) => c.category.toLowerCase().includes(catLower) || c.title.toLowerCase().includes(catLower));
     }

     if (Number.isFinite(Number(maxPrice)) && Number(maxPrice) > 0) {
          const cap = Number(maxPrice);
          list = list.filter((c) => c.price > 0 && c.price <= cap);
     }

     if (search && search.trim()) {
          const tokens = tokenizeQuery(search);
          if (tokens.length > 0) {
               list = list
                    .map((c) => {
                         const blob = `${c.title} ${c.category} ${c.overview} ${c.skills.join(" ")} ${c.jobRoles.join(" ")}`;
                         return { course: c, score: scoreTextMatch(blob, tokens) };
                    })
                    .filter((item) => item.score > 0)
                    .sort((a, b) => b.score - a.score)
                    .map((item) => item.course);
          }
     }

     if (sortBy === "price_asc") {
          list.sort((a, b) => {
               if (a.price === 0 && b.price === 0) return 0;
               if (a.price === 0) return 1;
               if (b.price === 0) return -1;
               return a.price - b.price;
          });
     } else if (sortBy === "price_desc") {
          list.sort((a, b) => b.price - a.price);
     }

     return {
          totalCatalogCourses: rawCourses.length,
          matchedCount: list.length,
          courses: list,
     };
}

/** Returns public syllabus, trainers, batches, and fee info for a specific course. */
export async function getCourseDetailsAndTrainers({ slugOrTitle } = {}) {
     await connectDB();
     const coursesDoc = await Courses.findOne().lean();
     const rawCourses = (Array.isArray(coursesDoc?.course) ? coursesDoc.course : []).filter((c) => c?.enabled !== false);

     const needle = (slugOrTitle || "").trim().toLowerCase();
     if (!needle) {
          return { found: false, message: "Please specify a course name or slug." };
     }

     let matched = rawCourses.find(
          (c) => (c?.slug || "").toLowerCase() === needle || (c?.title || "").toLowerCase() === needle
     );

     if (!matched) {
          const tokens = tokenizeQuery(needle);
          let bestScore = 0;
          for (const course of rawCourses) {
               const blob = `${course?.title || ""} ${course?.slug || ""} ${course?.category || ""}`;
               const score = scoreTextMatch(blob, tokens);
               if (score > bestScore) {
                    bestScore = score;
                    matched = course;
               }
          }
     }

     if (!matched) {
          return {
               found: false,
               message: `No exact course found matching "${slugOrTitle}".`,
               availableTitles: rawCourses.map((c) => c?.title).filter(Boolean),
          };
     }

     return {
          found: true,
          course: toPublicCourseDetail(matched),
     };
}

/** Returns the verified logged-in user's enrolled courses without leaking private PII or internal URLs. */
export async function getMyEnrolledCourses(authenticatedUser) {
     if (!authenticatedUser?._id) {
          return {
               authenticated: false,
               message: "User is not logged in. Ask them to click the Login button in the top navbar to view their enrolled courses.",
          };
     }

     await connectDB();
     const coursesDoc = await Courses.findOne().lean();
     const allCourses = Array.isArray(coursesDoc?.course) ? coursesDoc.course : [];

     const enrolled = Array.isArray(authenticatedUser.enrolledCourses) ? authenticatedUser.enrolledCourses : [];

     const resolved = enrolled.map((item) => {
          const cIdStr = item?.courseId?.toString() || "";
          const cSlugStr = item?.courseSlug || "";
          const found = allCourses.find(
               (c) =>
                    c?._id?.toString() === cIdStr ||
                    c?.slug === cIdStr ||
                    (cSlugStr && c?.slug === cSlugStr)
          );
          if (found && found.enabled === false) return null;

          const totalLessons = Array.isArray(found?.chapter)
               ? found.chapter.reduce((acc, ch) => acc + (Array.isArray(ch?.lessons) ? ch.lessons.length : 0), 0)
               : 0;

          const slug = found?.slug || cSlugStr || "";
          return {
               title: found?.title || cSlugStr || "Enrolled Course",
               slug,
               courseUrl: slug ? `/courses/${slug}` : "/courses",
               dashboardUrl: "/dashboard",
               progressPercent: Number(item?.progress || 0),
               completedLessonsCount: Array.isArray(item?.completedLessons) ? item.completedLessons.length : 0,
               totalLessons,
               enrolledAt: item?.enrolledAt ? new Date(item.enrolledAt).toISOString().split("T")[0] : null,
               recordingsCount: Array.isArray(found?.recordings) ? found.recordings.length : 0,
               hasActiveLiveClass: Boolean(found?.liveClass?.active),
               liveClassTitle: found?.liveClass?.active ? (found.liveClass.title || "") : "",
               liveClassScheduledAt: found?.liveClass?.active ? (found.liveClass.scheduledAt || "") : "",
          };
     }).filter(Boolean);

     return {
          authenticated: true,
          studentName: authenticatedUser.name || "Student",
          totalEnrolled: resolved.length,
          courses: resolved,
          dashboardUrl: "/dashboard",
     };
}

/** Searches public FAQs, blogs, locations, jobs, and free resources for site-wide questions. */
export async function searchSiteKnowledge({ query } = {}) {
     await connectDB();
     const tokens = tokenizeQuery(query);

     const [faqDocs, blogDoc, locationDoc, jobs, freeResDoc, aboutDoc, corpDoc, hireDoc] = await Promise.all([
          Faq.find().lean(),
          Blog.findOne().lean(),
          Location.findOne().lean(),
          Job.find().sort({ createdAt: -1 }).limit(20).lean(),
          FreeResources.findOne().lean(),
          About.findOne().lean(),
          CorporateTraining.findOne().lean(),
          HireFromUs.findOne().lean(),
     ]);

     const faqHits = [];
     for (const doc of faqDocs || []) {
          for (const item of doc?.faq || []) {
               const score = scoreTextMatch(`${item?.ques || ""} ${item?.ans || ""}`, tokens);
               if (score > 0 || tokens.length === 0) {
                    faqHits.push({
                         score,
                         page: doc.pageSlug || "home",
                         question: item?.ques || "",
                         answer: stripHtml(item?.ans, 350),
                    });
               }
          }
     }
     faqHits.sort((a, b) => b.score - a.score);

     const blogHits = (blogDoc?.blogs || [])
          .map((b) => {
               const text = `${b?.title || ""} ${b?.category || ""} ${b?.overview || ""} ${b?.seodescription || ""}`;
               return {
                    score: scoreTextMatch(text, tokens),
                    title: b?.title || "",
                    category: b?.category || "",
                    url: b?.slug ? `/blog/${b.slug}` : "/blog",
                    summary: stripHtml(b?.overview || b?.seodescription, 220),
               };
          })
          .filter((b) => b.title && (b.score > 0 || tokens.length === 0))
          .sort((a, b) => b.score - a.score);

     const locationHits = (locationDoc?.items || []).map((loc) => ({
          title: loc?.title || loc?.hero?.[0]?.title || "",
          slug: loc?.slug || loc?.hero?.[0]?.slug || "",
          url: (loc?.slug || loc?.hero?.[0]?.slug) ? `/location/${loc.slug || loc.hero[0].slug}` : "/location",
     })).filter((l) => l.title);

     const jobHits = (jobs || [])
          .map((j) => ({
               score: scoreTextMatch(`${j?.title || ""} ${j?.company || ""} ${j?.location || ""} ${j?.description || ""}`, tokens),
               title: j?.title || "",
               company: j?.company || "",
               location: j?.location || "",
               url: "/jobs",
          }))
          .filter((j) => j.title && (j.score > 0 || tokens.length === 0))
          .sort((a, b) => b.score - a.score);

     const tutorials = (freeResDoc?.popularTutorials?.tutorials || [])
          .map((t) => ({ title: t?.title || "", url: "/free-resources" }))
          .filter((t) => t.title);

     return {
          faqs: faqHits.slice(0, 6),
          blogs: blogHits.slice(0, 5),
          locations: locationHits.slice(0, 10),
          jobs: jobHits.slice(0, 5),
          freeResources: tutorials.slice(0, 6),
          sitePages: {
               about: { url: "/about-us", summary: stripHtml(aboutDoc?.hero?.[0]?.description, 220) || "Hands-on UI/UX & AI learning school." },
               corporateTraining: { url: "/corporate-training", summary: stripHtml(corpDoc?.hero?.description, 220) || "Corporate AI & UX upskilling for teams." },
               hireFromUs: { url: "/hire-from-us", summary: stripHtml(hireDoc?.hero?.description, 220) || "Hire job-ready designers trained on real projects." },
               contact: { url: "/contact-us", phone: "+91 9599272764", email: "info@weekendux.in" },
          },
     };
}

const LEAD_COOLDOWN_MS = 15 * 60 * 1000;
const MAX_LEADS_PER_WINDOW = 2;
const leadSubmitTracker = new Map();

function canSubmitLead(scopeKey) {
     const now = Date.now();
     for (const [key, timestamps] of leadSubmitTracker.entries()) {
          const fresh = timestamps.filter((t) => now - t < LEAD_COOLDOWN_MS);
          if (fresh.length === 0) leadSubmitTracker.delete(key);
          else leadSubmitTracker.set(key, fresh);
     }

     const list = leadSubmitTracker.get(scopeKey) || [];
     if (list.length >= MAX_LEADS_PER_WINDOW) {
          return false;
     }
     list.push(now);
     leadSubmitTracker.set(scopeKey, list);
     return true;
}

/** Saves a counseling / callback request into the lead pipeline after explicit user details. */
export async function saveCounselingLead({ name, email, phone, interestedCourse, notes } = {}, scopeKey = "anonymous") {
     const cleanName = (name || "").trim();
     const cleanEmail = (email || "").trim();
     const cleanPhone = (phone || "").replace(/\D/g, "");

     if (!cleanName || cleanName.length < 2) {
          return { success: false, message: "Please provide your full name." };
     }
     if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
          return { success: false, message: "Please provide a valid email address." };
     }
     if (cleanPhone.length < 10 || cleanPhone.length > 15) {
          return { success: false, message: "Please provide a valid 10-digit phone or WhatsApp number." };
     }
     if (!canSubmitLead(scopeKey)) {
          return {
               success: false,
               message: "You have already submitted counseling requests recently. Our advisor will reach out soon, or you can call +91 9599272764.",
          };
     }

     await connectDB();
     const cleanCourse = (interestedCourse || "Course Counseling").trim();
     const cleanNotes = stripHtml(notes || "", 500);
     await ingestUnifiedLead({
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone.slice(-10),
          source: "AI Chatbot Counseling",
          course: cleanCourse,
          answersSummary: cleanNotes,
          initialNote: cleanNotes ? `[AI Chatbot Counseling]: ${cleanNotes}` : "",
     });

     return {
          success: true,
          message: "Counseling request saved successfully. Our Weekend UX advisor will contact the user shortly.",
     };
}

/** Executes an allowlisted read-only/lead tool by name within the caller's security context. */
export async function executeAiTool(toolName, args = {}, context = {}) {
     switch (toolName) {
          case "get_courses_catalog":
               return await getCoursesCatalog(args);
          case "get_course_details_and_trainers":
               return await getCourseDetailsAndTrainers(args);
          case "get_my_enrolled_courses":
               return await getMyEnrolledCourses(context.authenticatedUser);
          case "search_site_knowledge":
               return await searchSiteKnowledge(args);
          case "query_uploaded_pdf":
               return queryPdfContent({
                    scopeKey: context.scopeKey,
                    pdfId: args?.pdfId || context.activePdfId,
                    query: args?.query || context.userMessage || "",
               });
          case "save_counseling_lead":
               return await saveCounselingLead(args, context.scopeKey || "anonymous");
          default:
               return { error: `Unknown tool: ${toolName}` };
     }
}
