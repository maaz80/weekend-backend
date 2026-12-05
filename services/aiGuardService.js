const BURST_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const BURST_MAX_REPLIES = 15;
const DAILY_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours
const DAILY_MAX_REPLIES = 40;
const DUPLICATE_COOLDOWN_MS = 45 * 1000; // 45 seconds for identical repeated text
const RAPID_FIRE_MS = 2_000; // 2 seconds minimum gap between bursts

const DEFAULT_MAX_DAILY_AI_CALLS = 1500;
const MAX_TRACKED_SCOPES = 5000;

const userUsageStore = new Map();
let globalDailyCounter = {
     dateKey: getTodayKey(),
     count: 0,
};

function getTodayKey() {
     return new Date().toISOString().slice(0, 10);
}

function getGlobalDailyCap() {
     const parsed = Number(process.env.MAX_DAILY_AI_CALLS);
     return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_MAX_DAILY_AI_CALLS;
}

function pruneUsageStore() {
     const now = Date.now();
     for (const [key, entry] of userUsageStore.entries()) {
          entry.timestamps24h = entry.timestamps24h.filter((t) => now - t < DAILY_WINDOW_MS);
          if (entry.timestamps24h.length === 0 && now - (entry.lastMessageAt || 0) > DAILY_WINDOW_MS) {
               userUsageStore.delete(key);
          }
     }
     while (userUsageStore.size > MAX_TRACKED_SCOPES) {
          const oldest = userUsageStore.keys().next().value;
          if (!oldest) break;
          userUsageStore.delete(oldest);
     }
}

function getOrCreateEntry(scopeKey) {
     pruneUsageStore();
     let entry = userUsageStore.get(scopeKey);
     if (!entry) {
          entry = {
               timestamps24h: [],
               lastText: "",
               lastMessageAt: 0,
               limitNotifiedAt: 0,
          };
          userUsageStore.set(scopeKey, entry);
     }
     return entry;
}

/** Detects automated Out-of-Office / Vacation / Bounce email loops to prevent bot ping-pong. */
export function isAutoResponderEmail(subject = "", text = "") {
     const combined = `${subject}\n${text}`.toLowerCase();
     const patterns = [
          /\bout of office\b/,
          /\bautomatic reply\b/,
          /\bauto[- ]?reply\b/,
          /\bvacation responder\b/,
          /\baway from (?:my )?(?:desk|office|email)\b/,
          /\bcurrently unavailable\b/,
          /\bi am on (?:leave|vacation|holiday)\b/,
          /\bdo not reply to this (?:automated|email)\b/,
          /\bdelivery (?:status notification|incomplete|has failed)\b/,
          /\bmailer-daemon\b/,
     ];
     return patterns.some((rx) => rx.test(combined));
}

/**
 * Checks per-user burst (15/10m), daily cap (40/24h), duplicate/rapid-fire spam,
 * and global daily AI budget circuit breaker BEFORE calling Gemini.
 */
export function checkAiGuard({ scopeKey, text = "" }) {
     const now = Date.now();
     const today = getTodayKey();
     if (globalDailyCounter.dateKey !== today) {
          globalDailyCounter = { dateKey: today, count: 0 };
     }

     if (globalDailyCounter.count >= getGlobalDailyCap()) {
          return { allowed: false, reason: "global_cap", shouldNotifyOnce: false };
     }

     const entry = getOrCreateEntry(scopeKey);
     entry.timestamps24h = entry.timestamps24h.filter((t) => now - t < DAILY_WINDOW_MS);

     const normalizedText = String(text || "").trim().toLowerCase().replace(/\s+/g, " ");
     const isRapidFire = entry.lastMessageAt > 0 && now - entry.lastMessageAt < RAPID_FIRE_MS;
     const isDuplicateSpam =
          normalizedText.length > 0 &&
          normalizedText === entry.lastText &&
          now - entry.lastMessageAt < DUPLICATE_COOLDOWN_MS;

     if (isRapidFire || isDuplicateSpam) {
          entry.lastMessageAt = now;
          return { allowed: false, reason: isDuplicateSpam ? "duplicate_spam" : "rapid_fire", shouldNotifyOnce: false };
     }

     const recent10m = entry.timestamps24h.filter((t) => now - t < BURST_WINDOW_MS);
     if (recent10m.length >= BURST_MAX_REPLIES) {
          const shouldNotifyOnce = now - entry.limitNotifiedAt > BURST_WINDOW_MS;
          if (shouldNotifyOnce) entry.limitNotifiedAt = now;
          return { allowed: false, reason: "user_burst_limit", shouldNotifyOnce };
     }

     if (entry.timestamps24h.length >= DAILY_MAX_REPLIES) {
          const shouldNotifyOnce = now - entry.limitNotifiedAt > DAILY_WINDOW_MS;
          if (shouldNotifyOnce) entry.limitNotifiedAt = now;
          return { allowed: false, reason: "user_daily_limit", shouldNotifyOnce };
     }

     return { allowed: true, reason: "ok" };
}

/** Records a completed/attempted AI call against per-user & global counters. */
export function recordAiUsage({ scopeKey, text = "" }) {
     const now = Date.now();
     const today = getTodayKey();
     if (globalDailyCounter.dateKey !== today) {
          globalDailyCounter = { dateKey: today, count: 0 };
     }
     globalDailyCounter.count += 1;

     const entry = getOrCreateEntry(scopeKey);
     entry.timestamps24h.push(now);
     entry.lastText = String(text || "").trim().toLowerCase().replace(/\s+/g, " ");
     entry.lastMessageAt = now;
}

/** Returns warm, polite user-facing fallback messages (never raw errors). */
export function getFriendlyFallbackReply({ reason = "busy", channel = "web", senderName = "" } = {}) {
     const cleanName = (senderName || "").trim();
     const isNamed = cleanName && !["Prospective Student", "Instagram User", "Facebook User"].includes(cleanName);

     if (channel === "email") {
          const greeting = isNamed ? `Dear ${cleanName},` : "Dear Prospective Student,";
          if (reason === "user_burst_limit" || reason === "user_daily_limit") {
               return `${greeting}\n\nThank you for your messages! We've forwarded your conversation to our senior admissions counselor so they can assist you personally.\n\nIf it's urgent, feel free to call or WhatsApp us directly at +91 9599272764, or explore our programs at https://www.weekendux.in/courses.\n\nBest regards,\nWeekend UX Admissions Team\nPhone / WhatsApp: +91 9599272764\nWebsite: https://www.weekendux.in`;
          }
          return `${greeting}\n\nThank you for reaching out to Weekend UX! Our admissions team has received your inquiry and will get back to you shortly.\n\nMeanwhile, you can explore all our courses and fees at https://www.weekendux.in/courses or call/WhatsApp us at +91 9599272764.\n\nBest regards,\nWeekend UX Admissions Team\nPhone / WhatsApp: +91 9599272764\nWebsite: https://www.weekendux.in`;
     }

     if (channel === "facebook" || channel === "instagram") {
          if (reason === "user_burst_limit" || reason === "user_daily_limit") {
               return "Thank you for reaching out! Our admissions counselor has your messages and will reply personally shortly. For quick help, call/WhatsApp +91 9599272764 or check https://www.weekendux.in/courses";
          }
          return "Thanks for messaging Weekend UX! Our team is reviewing your question and will reply shortly. You can also explore our courses at https://www.weekendux.in/courses or WhatsApp +91 9599272764.";
     }

     // Website Chatbot (Markdown supported)
     if (reason === "user_burst_limit") {
          return "You've sent quite a few messages in a short time! Let's take a quick pause — you can explore all our programs on [Explore Courses](/courses), click **🤝 Book Free Counseling**, or call/WhatsApp our team at **+91 9599272764**. I'll be ready again in a few minutes!";
     }
     if (reason === "user_daily_limit") {
          return "You've reached today's chat message limit. Our admissions team would love to help you personally from here — click **🤝 Book Free Counseling**, visit [Contact Us](/contact-us), or call/WhatsApp **+91 9599272764**.";
     }
     if (reason === "duplicate_spam" || reason === "rapid_fire") {
          return "Got your message! Please give me a second before sending the next one, or ask a new question anytime.";
     }

     return "I'm currently assisting several students at once, so please give me a moment and try again! Meanwhile, you can check out all programs on [Explore Courses](/courses), book a callback with **🤝 Book Free Counseling**, or reach us on **+91 9599272764**.";
}

/** Exposes current limits for diagnostics/testing. */
export const AI_GUARD_LIMITS = {
     BURST_WINDOW_MS,
     BURST_MAX_REPLIES,
     DAILY_WINDOW_MS,
     DAILY_MAX_REPLIES,
};
