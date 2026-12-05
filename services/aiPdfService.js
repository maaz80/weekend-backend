import crypto from "crypto";
import { PDFParse } from "pdf-parse";

const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB upload cap
const MAX_INLINE_PDF_BYTES = 4 * 1024 * 1024; // 4 MB cap for scanned PDFs without selectable text
const MAX_TEXT_CHARS = 300_000;
const CHUNK_SIZE = 1_200;
const CHUNK_OVERLAP = 150;
const SMALL_PDF_THRESHOLD = 24_000;
const PDF_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const MAX_PDFS_PER_SCOPE = 3;
const MAX_GLOBAL_PDFS = 200;

const pdfStore = new Map();

/** Removes expired PDFs and enforces global LRU capacity. */
function prunePdfStore() {
     const now = Date.now();
     for (const [key, entry] of pdfStore.entries()) {
          if (now - entry.lastAccessedAt > PDF_TTL_MS) {
               pdfStore.delete(key);
          }
     }
     while (pdfStore.size > MAX_GLOBAL_PDFS) {
          const oldestKey = pdfStore.keys().next().value;
          if (!oldestKey) break;
          pdfStore.delete(oldestKey);
     }
}

/** Builds a safe, isolated ownership key per verified user or guest session. */
export function resolveScopeKey(authenticatedUser, sessionId) {
     if (authenticatedUser?._id) {
          return `user:${authenticatedUser._id.toString()}`;
     }
     const cleanSession = typeof sessionId === "string"
          ? sessionId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80)
          : "";
     return cleanSession.length >= 8 ? `guest:${cleanSession}` : `guest:anon_${crypto.randomBytes(12).toString("hex")}`;
}

function splitIntoChunks(text) {
     const normalized = text.replace(/\r\n/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
     if (!normalized) return [];

     const chunks = [];
     let start = 0;
     while (start < normalized.length) {
          const end = Math.min(start + CHUNK_SIZE, normalized.length);
          chunks.push(normalized.slice(start, end).trim());
          if (end >= normalized.length) break;
          start = Math.max(0, end - CHUNK_OVERLAP);
     }
     return chunks;
}

function isPdfBuffer(buffer) {
     if (!Buffer.isBuffer(buffer) || buffer.length < 5) return false;
     // Allow leading whitespace/BOM before %PDF-
     return buffer.subarray(0, 64).toString("latin1").includes("%PDF-");
}

/** Validates, extracts text from, and stores a user-uploaded PDF in an isolated session scope. */
export async function ingestUploadedPdf({ file, scopeKey }) {
     if (!file || !file.buffer) {
          throw new Error("No PDF file provided.");
     }

     const fileName = (file.originalname || "document.pdf").replace(/[^\w.\- ()]/g, "_").slice(0, 120);
     const mime = (file.mimetype || "").toLowerCase();
     const ext = fileName.split(".").pop()?.toLowerCase() || "";

     if (file.size > MAX_PDF_BYTES || file.buffer.length > MAX_PDF_BYTES) {
          throw new Error("PDF file size must be 10 MB or smaller.");
     }
     if (mime && mime !== "application/pdf" && mime !== "application/octet-stream" && ext !== "pdf") {
          throw new Error("Only PDF (.pdf) files are supported.");
     }
     if (!isPdfBuffer(file.buffer)) {
          throw new Error("Invalid PDF file. Please upload a valid, uncorrupted PDF.");
     }

     prunePdfStore();

     let extractedText = "";
     let totalPages = 0;
     const parser = new PDFParse({ data: file.buffer });
     try {
          const parsed = await parser.getText();
          extractedText = (parsed?.text || "").trim().slice(0, MAX_TEXT_CHARS);
          totalPages = Number(parsed?.total || parsed?.pages?.length || 0);
     } finally {
          await parser.destroy().catch(() => {});
     }

     const hasSelectableText = extractedText.replace(/\s+/g, "").length >= 20;
     let inlineBase64 = null;
     if (!hasSelectableText) {
          if (file.buffer.length > MAX_INLINE_PDF_BYTES) {
               throw new Error("This scanned PDF has no selectable text and exceeds the 4 MB limit for image-based PDF reading.");
          }
          inlineBase64 = file.buffer.toString("base64");
     }

     // Enforce per-scope cap
     const scopeKeys = [];
     for (const [k, entry] of pdfStore.entries()) {
          if (entry.scopeKey === scopeKey) scopeKeys.push(k);
     }
     while (scopeKeys.length >= MAX_PDFS_PER_SCOPE) {
          const oldestScopeKey = scopeKeys.shift();
          if (oldestScopeKey) pdfStore.delete(oldestScopeKey);
     }

     const pdfId = `pdf_${crypto.randomBytes(8).toString("hex")}`;
     const storeKey = `${scopeKey}:${pdfId}`;
     const chunks = hasSelectableText ? splitIntoChunks(extractedText) : [];

     const entry = {
          pdfId,
          scopeKey,
          fileName,
          totalPages,
          charCount: extractedText.length,
          hasSelectableText,
          fullText: extractedText,
          chunks,
          inlineBase64,
          createdAt: Date.now(),
          lastAccessedAt: Date.now(),
     };

     pdfStore.set(storeKey, entry);

     return {
          pdfId,
          fileName,
          totalPages,
          charCount: entry.charCount,
          hasSelectableText,
          chunkCount: chunks.length,
     };
}

/** Removes all PDFs belonging to a given caller scopeKey (used on chat reset). */
export function clearScopedPdfs(scopeKey) {
     if (!scopeKey) return;
     for (const [k, entry] of pdfStore.entries()) {
          if (entry.scopeKey === scopeKey) {
               pdfStore.delete(k);
          }
     }
}

/** Retrieves a PDF record only if it belongs to the exact caller scopeKey. */
export function getScopedPdf({ scopeKey, pdfId }) {
     if (!scopeKey || !pdfId) return null;
     prunePdfStore();
     const entry = pdfStore.get(`${scopeKey}:${pdfId}`);
     if (!entry || entry.scopeKey !== scopeKey) return null;
     entry.lastAccessedAt = Date.now();
     return entry;
}

/** Returns relevant excerpts (or full text for compact PDFs) from a scoped PDF. */
export function queryPdfContent({ scopeKey, pdfId, query = "", topK = 5 }) {
     const entry = getScopedPdf({ scopeKey, pdfId });
     if (!entry) {
          return { found: false, message: "No active PDF found for this session. Ask the user to upload their PDF again." };
     }

     if (!entry.hasSelectableText) {
          return {
               found: true,
               fileName: entry.fileName,
               totalPages: entry.totalPages,
               scannedPdf: true,
               note: "This PDF appears to be scanned/image-based; use the attached PDF document directly to answer.",
          };
     }

     if (entry.fullText.length <= SMALL_PDF_THRESHOLD) {
          return {
               found: true,
               fileName: entry.fileName,
               totalPages: entry.totalPages,
               mode: "full_document",
               content: entry.fullText,
          };
     }

     const tokens = (query || "")
          .toLowerCase()
          .split(/[^a-z0-9]+/)
          .filter((t) => t.length >= 2);

     const isOverviewQuery = /\b(summary|summarize|overview|notes|mcq|quiz|topics|explain|all|whole|entire)\b/i.test(query || "");

     const scored = entry.chunks.map((chunk, index) => {
          const lower = chunk.toLowerCase();
          let score = 0;
          for (const token of tokens) {
               if (lower.includes(token)) {
                    score += 3;
                    const hits = lower.split(token).length - 1;
                    score += Math.min(hits, 4);
               }
          }
          if (isOverviewQuery && index < 3) {
               score += 5 - index;
          }
          return { index, chunk, score };
     });

     scored.sort((a, b) => b.score - a.score || a.index - b.index);
     const selected = scored.slice(0, topK).sort((a, b) => a.index - b.index);

     return {
          found: true,
          fileName: entry.fileName,
          totalPages: entry.totalPages,
          mode: "relevant_excerpts",
          totalChunks: entry.chunks.length,
          excerpts: selected.map((item) => `[Section ${item.index + 1}/${entry.chunks.length}]\n${item.chunk}`),
     };
}
