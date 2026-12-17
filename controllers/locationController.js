import Location from "../models/Location.js";
import LocationTrainer from "../models/LocationTrainer.js";
import LocationTrainerConfig from "../models/LocationTrainerConfig.js";
import LocationKeyDetails from "../models/LocationKeyDetails.js";
import LocationCurriculum from "../models/LocationCurriculum.js";
import LocationEditorial from "../models/LocationEditorial.js";
import connectDB from "../config/db.js";
import { uploadToCloudinary } from "../config/cloudinary.js";
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { triggerFrontendBuild } from "../services/deployService.js";

const slugifyText = (value = "") =>
     value
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "")
     || "item";

// ================= GET ALL LOCATIONS =================
export const getLocations = async (req) => {
     try {
          await connectDB();
          const data = await Location.find().sort({ createdAt: -1 }).lean();
          const response = NextResponse.json(data);
          // response.headers.set("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
          return response;
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// ================= GET SINGLE LOCATION GROUP BY ID =================
export const getLocationById = async (req, { params }) => {
     try {
          await connectDB();
          const { id } = await params;
          const data = await Location.findById(id).lean();
          if (!data) {
               return NextResponse.json({ error: "Location group not found" }, { status: 404 });
          }
          const response = NextResponse.json(data);
          // response.headers.set("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
          return response;
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// ================= CREATE LOCATION GROUP =================
export const createLocation = async (req) => {
     try {
          await connectDB();
          let parsedData = {};

          try {
               const reqClone = req.clone();
               const contentType = req.headers.get("content-type") || "";
               if (contentType.includes("multipart/form-data")) {
                    const formData = await reqClone.formData();
                    const dataStr = formData.get("data");
                    parsedData = dataStr ? JSON.parse(dataStr) : {};
               } else {
                    parsedData = await reqClone.json();
               }
          } catch (e) {
               console.error("Error parsing body in createLocation:", e);
          }

          const title = parsedData.title || "Untitled Location Group";
          const location = new Location({ title, items: [] });
          await location.save();
          await triggerFrontendBuild();

          return NextResponse.json(location, { status: 201 });
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// ================= UPDATE LOCATION GROUP =================
export const updateLocation = async (req, { params }) => {
     try {
          await connectDB();
          const { id } = await params;
          let parsedData = {};

          try {
               const reqClone = req.clone();
               const contentType = req.headers.get("content-type") || "";
               if (contentType.includes("multipart/form-data")) {
                    const formData = await reqClone.formData();
                    const dataStr = formData.get("data");
                    parsedData = dataStr ? JSON.parse(dataStr) : {};
               } else {
                    parsedData = await reqClone.json();
               }
          } catch (e) {
               console.error("Error parsing body in updateLocation:", e);
          }

          const title = parsedData.title;
          if (!title) {
               return NextResponse.json({ error: "Title is required" }, { status: 400 });
          }

          const updated = await Location.findByIdAndUpdate(
               id,
               { title },
               { new: true }
          );

          if (!updated) {
               return NextResponse.json({ error: "Location group not found" }, { status: 404 });
          }

          return NextResponse.json(updated);
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// ================= DELETE LOCATION GROUP =================
export const deleteLocation = async (req, { params }) => {
     try {
          await connectDB();
          const { id } = await params;
          const deleted = await Location.findByIdAndDelete(id);
          if (!deleted) {
               return NextResponse.json({ error: "Location group not found" }, { status: 404 });
          }
          return NextResponse.json({ message: "Deleted" });
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// ================= ADD ITEM TO GROUP =================
export const addItem = async (req, { params }) => {
     try {
          await connectDB();
          const { id, locationId } = await params; // Express to Next mapping: directory is api/locations/[id]/items, so id is locationId
          const finalLocationId = locationId || id;
          const location = await Location.findById(finalLocationId);
          if (!location) {
               return NextResponse.json({ error: "Location group not found" }, { status: 404 });
          }

          let parsedData = {};
          let imageFile = null;
          let heroImageFile = null;

          try {
               const reqClone = req.clone();
               const contentType = req.headers.get("content-type") || "";
               if (contentType.includes("multipart/form-data")) {
                    const formData = await reqClone.formData();
                    const dataStr = formData.get("data");
                    parsedData = dataStr ? JSON.parse(dataStr) : {};
                    imageFile = formData.get("image");
                    heroImageFile = formData.get("heroImage");
               } else {
                    parsedData = await reqClone.json();
               }
          } catch (e) {
               console.error("Error parsing body in addItem:", e);
          }

          let imageUrl = parsedData.image?.imageurl || "";
          if (imageFile) {
               imageUrl = await uploadToCloudinary(imageFile, "location");
          }

          let heroImageUrl = parsedData.heroImage || parsedData.hero?.[0]?.heroImage || parsedData.hero?.[0]?.image || "";
          if (heroImageFile) {
               heroImageUrl = await uploadToCloudinary(heroImageFile, "locations/hero");
          }

          const slug = slugifyText(parsedData.slug || parsedData.hero?.[0]?.slug || parsedData.title || "item");

          // Check duplicate slug within this group's items
          const isDuplicate = location.items.some(
               (item) => item.hero && item.hero[0] && item.hero[0].slug === slug
          );
          if (isDuplicate) {
               return NextResponse.json({ error: "Item slug already exists in this location group" }, { status: 400 });
          }

          const itemTitle = parsedData.title || parsedData.hero?.[0]?.title || "";

          const newItem = {
               title: itemTitle,
               slug: slug,
               hero: [{
                    title: itemTitle,
                    seotitle: parsedData.seoTitle || parsedData.hero?.[0]?.seotitle || "",
                    seodescription: parsedData.seoDescription || parsedData.hero?.[0]?.seodescription || "",
                    slug: slug,
                    heading: parsedData.heroHeading || parsedData.heading || parsedData.hero?.[0]?.heading || "",
                    buttonName: parsedData.heroButton || parsedData.buttonName || parsedData.hero?.[0]?.buttonName || "EXPLORE PROGRAMS",
                    badge: parsedData.badge || parsedData.hero?.[0]?.badge || "✓",
                    subheading: parsedData.subheading || parsedData.hero?.[0]?.subheading || "",
                    startheading: parsedData.startheading || parsedData.hero?.[0]?.startheading || "",
                    midheading: parsedData.midheading || parsedData.hero?.[0]?.midheading || "",
                    endheading: parsedData.endheading || parsedData.hero?.[0]?.endheading || "",
                    buttonLink: parsedData.buttonLink || parsedData.hero?.[0]?.buttonLink || "",
                    image: heroImageUrl,
                    heroImage: heroImageUrl
               }],
               heroImage: heroImageUrl,
               content: parsedData.content || "",
               image: {
                    imageurl: imageUrl,
                    alt: parsedData.imageAlt || parsedData.image?.alt || ""
               },
               trainerTemplateId: parsedData.trainerTemplateId ? String(parsedData.trainerTemplateId).trim() : "",
               curriculumTemplateId: parsedData.curriculumTemplateId ? String(parsedData.curriculumTemplateId).trim() : "",
               keyDetailsTemplateId: parsedData.keyDetailsTemplateId ? String(parsedData.keyDetailsTemplateId).trim() : "",
               editorialTemplateId: parsedData.editorialTemplateId ? String(parsedData.editorialTemplateId).trim() : "",
               highlights: Array.isArray(parsedData.highlights) ? parsedData.highlights : [],
               relatedBlogs: {
                    title: parsedData.relatedBlogs?.title || parsedData.relatedTitle || "",
                    startheading: parsedData.relatedBlogs?.startheading || parsedData.relatedStart || "",
                    midheading: parsedData.relatedBlogs?.midheading || parsedData.relatedMid || "",
                    endheading: parsedData.relatedBlogs?.endheading || parsedData.relatedEnd || "",
                    description: parsedData.relatedBlogs?.description || parsedData.relatedDesc || ""
               },
               faq: parsedData.faq || { title: "", startheading: "", midheading: "", endheading: "", description: "", items: [] },
               schemas: parsedData.schemas || []
          };

          location.items.push(newItem);
          await location.save();
          await triggerFrontendBuild();

          return NextResponse.json(location);
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// ================= GET SINGLE ITEM =================
export const getItem = async (req, { params }) => {
     try {
          await connectDB();
          const { id, locationId, itemId } = await params;
          const finalLocationId = locationId || id;
          const location = await Location.findById(finalLocationId).lean();
          if (!location) {
               return NextResponse.json({ error: "Location group not found" }, { status: 404 });
          }

          const item = location.items.find(it => it._id && it._id.toString() === itemId);
          if (!item) {
               return NextResponse.json({ error: "Item not found" }, { status: 404 });
          }

          const response = NextResponse.json(item);
          // response.headers.set("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
          return response;
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// ================= UPDATE ITEM =================
export const updateItem = async (req, { params }) => {
     try {
          await connectDB();
          const { id, locationId, itemId } = await params;
          const finalLocationId = locationId || id;
          const location = await Location.findById(finalLocationId);
          if (!location) {
               return NextResponse.json({ error: "Location group not found" }, { status: 404 });
          }

          const itemIndex = location.items.findIndex(
               (it) => it._id.toString() === itemId
          );
          if (itemIndex === -1) {
               return NextResponse.json({ error: "Item not found" }, { status: 404 });
          }

          let parsedData = {};
          let imageFile = null;
          let heroImageFile = null;

          try {
               const reqClone = req.clone();
               const contentType = req.headers.get("content-type") || "";
               if (contentType.includes("multipart/form-data")) {
                    const formData = await reqClone.formData();
                    const dataStr = formData.get("data");
                    parsedData = dataStr ? JSON.parse(dataStr) : {};
                    imageFile = formData.get("image");
                    heroImageFile = formData.get("heroImage");
               } else {
                    parsedData = await reqClone.json();
               }
          } catch (e) {
               console.error("Error parsing body in updateItem:", e);
          }

          let imageUrl = parsedData.image?.imageurl || location.items[itemIndex].image?.imageurl || "";
          if (imageFile) {
               imageUrl = await uploadToCloudinary(imageFile, "location");
          }

          let heroImageUrl = parsedData.heroImage || parsedData.hero?.[0]?.heroImage || location.items[itemIndex].hero?.[0]?.heroImage || location.items[itemIndex].hero?.[0]?.image || location.items[itemIndex].heroImage || "";
          if (heroImageFile) {
               heroImageUrl = await uploadToCloudinary(heroImageFile, "locations/hero");
          }

          const slug = slugifyText(parsedData.slug || parsedData.hero?.[0]?.slug || parsedData.title || location.items[itemIndex].hero?.[0]?.slug || "item");

          // Check duplicate slug (excluding self)
          const isDuplicate = location.items.some(
               (item, index) => index !== itemIndex && item.hero && item.hero[0] && item.hero[0].slug === slug
          );
          if (isDuplicate) {
               return NextResponse.json({ error: "Item slug already exists in this location group" }, { status: 400 });
          }

          const prevHero = location.items[itemIndex].hero?.[0] || {};
          const itemTitle = parsedData.title || parsedData.hero?.[0]?.title || prevHero.title || location.items[itemIndex].title || "";
          const updatedItem = {
               _id: itemId,
               title: itemTitle,
               slug: slug,
               hero: [{
                    title: itemTitle,
                    seotitle: parsedData.seoTitle || parsedData.hero?.[0]?.seotitle || prevHero.seotitle || "",
                    seodescription: parsedData.seoDescription || parsedData.hero?.[0]?.seodescription || prevHero.seodescription || "",
                    slug: slug,
                    heading: parsedData.heroHeading || parsedData.heading || parsedData.hero?.[0]?.heading || prevHero.heading || "",
                    buttonName: parsedData.heroButton || parsedData.buttonName || parsedData.hero?.[0]?.buttonName || prevHero.buttonName || "EXPLORE PROGRAMS",
                    badge: parsedData.badge !== undefined ? parsedData.badge : (parsedData.hero?.[0]?.badge !== undefined ? parsedData.hero[0].badge : (prevHero.badge || "✓")),
                    subheading: parsedData.subheading !== undefined ? parsedData.subheading : (parsedData.hero?.[0]?.subheading !== undefined ? parsedData.hero[0].subheading : (prevHero.subheading || "")),
                    startheading: parsedData.startheading !== undefined ? parsedData.startheading : (parsedData.hero?.[0]?.startheading !== undefined ? parsedData.hero[0].startheading : (prevHero.startheading || "")),
                    midheading: parsedData.midheading !== undefined ? parsedData.midheading : (parsedData.hero?.[0]?.midheading !== undefined ? parsedData.hero[0].midheading : (prevHero.midheading || "")),
                    endheading: parsedData.endheading !== undefined ? parsedData.endheading : (parsedData.hero?.[0]?.endheading !== undefined ? parsedData.hero[0].endheading : (prevHero.endheading || "")),
                    buttonLink: parsedData.buttonLink !== undefined ? parsedData.buttonLink : (parsedData.hero?.[0]?.buttonLink !== undefined ? parsedData.hero[0].buttonLink : (prevHero.buttonLink || "")),
                    image: heroImageUrl,
                    heroImage: heroImageUrl
               }],
               heroImage: heroImageUrl,
               content: parsedData.content !== undefined ? parsedData.content : location.items[itemIndex].content,
               image: {
                    imageurl: imageUrl,
                    alt: parsedData.imageAlt || parsedData.image?.alt || location.items[itemIndex].image?.alt || ""
               },
               trainerTemplateId: parsedData.trainerTemplateId !== undefined
                    ? String(parsedData.trainerTemplateId || "").trim()
                    : (location.items[itemIndex].trainerTemplateId || ""),
               curriculumTemplateId: parsedData.curriculumTemplateId !== undefined
                    ? String(parsedData.curriculumTemplateId || "").trim()
                    : (location.items[itemIndex].curriculumTemplateId || ""),
               keyDetailsTemplateId: parsedData.keyDetailsTemplateId !== undefined
                    ? String(parsedData.keyDetailsTemplateId || "").trim()
                    : (location.items[itemIndex].keyDetailsTemplateId || ""),
               editorialTemplateId: parsedData.editorialTemplateId !== undefined
                    ? String(parsedData.editorialTemplateId || "").trim()
                    : (location.items[itemIndex].editorialTemplateId || ""),
               highlights: parsedData.highlights !== undefined ? parsedData.highlights : (location.items[itemIndex].highlights || []),
               relatedBlogs: {
                    title: parsedData.relatedBlogs?.title || parsedData.relatedTitle || location.items[itemIndex].relatedBlogs?.title || "",
                    startheading: parsedData.relatedBlogs?.startheading || parsedData.relatedStart || location.items[itemIndex].relatedBlogs?.startheading || "",
                    midheading: parsedData.relatedBlogs?.midheading || parsedData.relatedMid || location.items[itemIndex].relatedBlogs?.midheading || "",
                    endheading: parsedData.relatedBlogs?.endheading || parsedData.relatedEnd || location.items[itemIndex].relatedBlogs?.endheading || "",
                    description: parsedData.relatedBlogs?.description || parsedData.relatedDesc || location.items[itemIndex].relatedBlogs?.description || ""
               },
               faq: parsedData.faq !== undefined ? parsedData.faq : location.items[itemIndex].faq,
               schemas: parsedData.schemas !== undefined ? parsedData.schemas : location.items[itemIndex].schemas || []
          };

          location.items[itemIndex] = updatedItem;
          await location.save();
          await triggerFrontendBuild();

          return NextResponse.json(location);
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// ================= DELETE ITEM =================
export const deleteItem = async (req, { params }) => {
     try {
          await connectDB();
          const { id, locationId, itemId } = await params;
          const finalLocationId = locationId || id;
          const location = await Location.findById(finalLocationId);
          if (!location) {
               return NextResponse.json({ error: "Location group not found" }, { status: 404 });
          }

          const itemIndex = location.items.findIndex(
               (it) => it._id.toString() === itemId
          );
          if (itemIndex === -1) {
               return NextResponse.json({ error: "Item not found" }, { status: 404 });
          }

          location.items.splice(itemIndex, 1);
          await location.save();
          await triggerFrontendBuild();

          return NextResponse.json(location);
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// ================= GET SINGLE LOCATION ITEM BY SLUG / ID (FOR USER DISPATCHER) =================
export const getLocationItemBySlug = async (req, { params }) => {
     try {
          await connectDB();
          const { idOrSlug } = await params;

          const locationDoc = await Location.findOne({
               "items.hero.slug": idOrSlug
          }).select("items").lean();

          if (!locationDoc) {
               return NextResponse.json({ error: "Location item not found" }, { status: 404 });
          }

          const item = locationDoc.items.find(
               (it) => it.hero && it.hero[0] && it.hero[0].slug === idOrSlug
          );

          if (!item) {
               return NextResponse.json({ error: "Location item not found" }, { status: 404 });
          }

          const response = NextResponse.json(item);
          // response.headers.set("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
          return response;
     } catch (error) {
          return NextResponse.json({ error: error.message }, { status: 500 });
     }
};

// ================= LOCATION TRAINER TEMPLATES & COMMON CONFIG =================
async function parseTrainerRequestBody(req) {
     let parsedData = {};
     let imageFile = null;
     try {
          const reqClone = req.clone();
          const contentType = req.headers.get("content-type") || "";
          if (contentType.includes("multipart/form-data")) {
               const formData = await reqClone.formData();
               const dataStr = formData.get("data");
               parsedData = dataStr ? JSON.parse(dataStr) : {};
               imageFile = formData.get("image");
          } else {
               parsedData = await reqClone.json();
          }
     } catch (e) {
          console.error("Error parsing trainer template body:", e);
     }
     return { parsedData, imageFile };
}

function normalizeExpertise(value) {
     if (Array.isArray(value)) {
          return value.map((s) => String(s || "").trim()).filter(Boolean);
     }
     if (typeof value === "string") {
          return value.split(",").map((s) => s.trim()).filter(Boolean);
     }
     return [];
}

export const getLocationTrainers = async () => {
     try {
          await connectDB();
          const [trainers, config] = await Promise.all([
               LocationTrainer.find().sort({ createdAt: -1 }).lean(),
               LocationTrainerConfig.findOne().lean(),
          ]);
          return NextResponse.json({
               trainers: trainers || [],
               config: config || { heading: "Meet Your Trainer", subheading: "" },
          });
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

export const createLocationTrainer = async (req) => {
     try {
          await connectDB();
          const { parsedData, imageFile } = await parseTrainerRequestBody(req);
          if (!parsedData.name || !String(parsedData.name).trim()) {
               return NextResponse.json({ error: "Trainer name is required" }, { status: 400 });
          }

          let imageUrl = parsedData.image || "";
          if (imageFile) {
               imageUrl = await uploadToCloudinary(imageFile, "locations/trainers");
          }

          const trainer = await LocationTrainer.create({
               name: String(parsedData.name).trim(),
               role: String(parsedData.role || "").trim(),
               image: imageUrl,
               experience: String(parsedData.experience || "").trim(),
               studentsTrained: String(parsedData.studentsTrained || "").trim(),
               bio: String(parsedData.bio || "").trim(),
               expertise: normalizeExpertise(parsedData.expertise),
               linkedinUrl: String(parsedData.linkedinUrl || "").trim(),
               linkedinButtonText: String(parsedData.linkedinButtonText || "View LinkedIn").trim() || "View LinkedIn",
               demoButtonText: String(parsedData.demoButtonText || "Book a Demo Class").trim() || "Book a Demo Class",
               demoButtonLink: String(parsedData.demoButtonLink || "").trim(),
          });

          await triggerFrontendBuild("LocationTrainer", trainer._id);
          return NextResponse.json(trainer, { status: 201 });
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

export const updateLocationTrainer = async (req, { params }) => {
     try {
          await connectDB();
          const { trainerId } = await params;
          const existing = await LocationTrainer.findById(trainerId);
          if (!existing) {
               return NextResponse.json({ error: "Trainer template not found" }, { status: 404 });
          }

          const { parsedData, imageFile } = await parseTrainerRequestBody(req);
          if (!parsedData.name || !String(parsedData.name).trim()) {
               return NextResponse.json({ error: "Trainer name is required" }, { status: 400 });
          }

          let imageUrl = parsedData.image !== undefined ? parsedData.image : (existing.image || "");
          if (imageFile) {
               imageUrl = await uploadToCloudinary(imageFile, "locations/trainers");
          }

          existing.name = String(parsedData.name).trim();
          existing.role = String(parsedData.role || "").trim();
          existing.image = imageUrl;
          existing.experience = String(parsedData.experience || "").trim();
          existing.studentsTrained = String(parsedData.studentsTrained || "").trim();
          existing.bio = String(parsedData.bio || "").trim();
          existing.expertise = normalizeExpertise(parsedData.expertise);
          existing.linkedinUrl = String(parsedData.linkedinUrl || "").trim();
          existing.linkedinButtonText = String(parsedData.linkedinButtonText || "View LinkedIn").trim() || "View LinkedIn";
          existing.demoButtonText = String(parsedData.demoButtonText || "Book a Demo Class").trim() || "Book a Demo Class";
          existing.demoButtonLink = String(parsedData.demoButtonLink || "").trim();

          await existing.save();
          await triggerFrontendBuild("LocationTrainer", existing._id);
          return NextResponse.json(existing);
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

export const deleteLocationTrainer = async (req, { params }) => {
     try {
          await connectDB();
          const { trainerId } = await params;
          const deleted = await LocationTrainer.findByIdAndDelete(trainerId);
          if (!deleted) {
               return NextResponse.json({ error: "Trainer template not found" }, { status: 404 });
          }

          await Location.updateMany(
               { "items.trainerTemplateId": trainerId },
               { $set: { "items.$[elem].trainerTemplateId": "" } },
               { arrayFilters: [{ "elem.trainerTemplateId": trainerId }] }
          );

          await triggerFrontendBuild("LocationTrainer", trainerId);
          return NextResponse.json({ message: "Deleted" });
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

export const updateLocationTrainerConfig = async (req) => {
     try {
          await connectDB();
          const body = await req.json();
          const heading = typeof body?.heading === "string" ? body.heading.trim() : "";
          const subheading = typeof body?.subheading === "string" ? body.subheading.trim() : "";

          let config = await LocationTrainerConfig.findOne();
          if (!config) {
               config = new LocationTrainerConfig({ heading, subheading });
          } else {
               config.heading = heading;
               config.subheading = subheading;
          }
          await config.save();
          await triggerFrontendBuild("LocationTrainerConfig", config._id);
          return NextResponse.json(config);
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// ================= LOCATION KEY DETAILS TEMPLATES =================
function sanitizeKeyDetailsPayload(body) {
     const topItems = Array.isArray(body?.topItems)
          ? body.topItems
               .filter((it) => it && ((it.label && it.label.trim()) || (it.value && it.value.trim())))
               .map((it) => ({
                    icon: String(it.icon || "").trim(),
                    label: String(it.label || "").trim(),
                    value: String(it.value || "").trim(),
                    subtext: String(it.subtext || "").trim(),
               }))
          : [];
     const metaItems = Array.isArray(body?.metaItems)
          ? body.metaItems
               .filter((it) => it && ((it.label && it.label.trim()) || (it.value && it.value.trim())))
               .map((it) => ({
                    icon: String(it.icon || "").trim(),
                    label: String(it.label || "").trim(),
                    value: String(it.value || "").trim(),
               }))
          : [];

     return {
          templateName: String(body?.templateName || "").trim(),
          heading: String(body?.heading || "").trim(),
          description: String(body?.description || "").trim(),
          topItems,
          metaItems,
          ctaTitle: String(body?.ctaTitle ?? "Not sure if it's right for you?").trim(),
          ctaSubtitle: String(body?.ctaSubtitle ?? "Attend a free demo class first.").trim(),
          ctaButtonText: String(body?.ctaButtonText || "Book a free demo").trim() || "Book a free demo",
          ctaButtonLink: String(body?.ctaButtonLink || "").trim(),
          phoneButtonText: String(body?.phoneButtonText || "").trim(),
          phoneNumber: String(body?.phoneNumber || "").trim(),
     };
}

export const getLocationKeyDetailsTemplates = async () => {
     try {
          await connectDB();
          const templates = await LocationKeyDetails.find().sort({ createdAt: -1 }).lean();
          return NextResponse.json(templates || []);
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

export const createLocationKeyDetailsTemplate = async (req) => {
     try {
          await connectDB();
          const body = await req.json();
          const payload = sanitizeKeyDetailsPayload(body);
          if (!payload.templateName) {
               return NextResponse.json({ error: "Template name is required" }, { status: 400 });
          }

          const created = await LocationKeyDetails.create(payload);
          await triggerFrontendBuild("LocationKeyDetails", created._id);
          return NextResponse.json(created, { status: 201 });
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

export const updateLocationKeyDetailsTemplate = async (req, { params }) => {
     try {
          await connectDB();
          const { templateId } = await params;
          const body = await req.json();
          const payload = sanitizeKeyDetailsPayload(body);
          if (!payload.templateName) {
               return NextResponse.json({ error: "Template name is required" }, { status: 400 });
          }

          const updated = await LocationKeyDetails.findByIdAndUpdate(templateId, payload, { new: true });
          if (!updated) {
               return NextResponse.json({ error: "Key details template not found" }, { status: 404 });
          }

          await triggerFrontendBuild("LocationKeyDetails", updated._id);
          return NextResponse.json(updated);
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

export const deleteLocationKeyDetailsTemplate = async (req, { params }) => {
     try {
          await connectDB();
          const { templateId } = await params;
          const deleted = await LocationKeyDetails.findByIdAndDelete(templateId);
          if (!deleted) {
               return NextResponse.json({ error: "Key details template not found" }, { status: 404 });
          }

          await Location.updateMany(
               { "items.keyDetailsTemplateId": templateId },
               { $set: { "items.$[elem].keyDetailsTemplateId": "" } },
               { arrayFilters: [{ "elem.keyDetailsTemplateId": templateId }] }
          );

          await triggerFrontendBuild("LocationKeyDetails", templateId);
          return NextResponse.json({ message: "Deleted" });
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// ================= LOCATION CURRICULUM TEMPLATES =================
function sanitizeCurriculumPayload(body) {
     const stats = Array.isArray(body?.stats)
          ? body.stats
               .filter((s) => s && ((s.value && s.value.trim()) || (s.label && s.label.trim())))
               .map((s) => ({
                    value: String(s.value || "").trim(),
                    label: String(s.label || "").trim(),
               }))
          : [];

     const modules = Array.isArray(body?.modules)
          ? body.modules
               .filter((m) => m && ((m.title && m.title.trim()) || (m.subtitle && m.subtitle.trim())))
               .map((m) => ({
                    title: String(m.title || "").trim(),
                    subtitle: String(m.subtitle || "").trim(),
                    topics: Array.isArray(m.topics)
                         ? m.topics.map((t) => String(t || "").trim()).filter(Boolean)
                         : typeof m.topics === "string"
                              ? m.topics.split(/\r?\n|,/).map((t) => t.trim()).filter(Boolean)
                              : [],
               }))
          : [];

     return {
          templateName: String(body?.templateName || "").trim(),
          heading: String(body?.heading || "").trim(),
          description: String(body?.description || "").trim(),
          stats,
          buttonText: String(body?.buttonText || "Download full syllabus").trim() || "Download full syllabus",
          buttonLink: String(body?.buttonLink || "").trim(),
          modules,
     };
}

export const getLocationCurriculumTemplates = async () => {
     try {
          await connectDB();
          const templates = await LocationCurriculum.find().sort({ createdAt: -1 }).lean();
          return NextResponse.json(templates || []);
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

async function parseCurriculumRequestBody(req) {
     let parsedData = {};
     let pdfFile = null;
     try {
          const reqClone = req.clone();
          const contentType = req.headers.get("content-type") || "";
          if (contentType.includes("multipart/form-data")) {
               const formData = await reqClone.formData();
               const dataStr = formData.get("data");
               parsedData = dataStr ? JSON.parse(dataStr) : {};
               pdfFile = formData.get("syllabusPdf") || formData.get("pdf");
          } else {
               parsedData = await reqClone.json();
          }
     } catch (e) {
          console.error("Error parsing curriculum template body:", e);
     }
     return { parsedData, pdfFile };
}

export const createLocationCurriculumTemplate = async (req) => {
     try {
          await connectDB();
          const { parsedData, pdfFile } = await parseCurriculumRequestBody(req);
          const payload = sanitizeCurriculumPayload(parsedData);
          if (!payload.templateName) {
               return NextResponse.json({ error: "Template name is required" }, { status: 400 });
          }

          if (pdfFile) {
               payload.buttonLink = await uploadToCloudinary(pdfFile, "locations/curriculum");
          }

          const created = await LocationCurriculum.create(payload);
          await triggerFrontendBuild("LocationCurriculum", created._id);
          return NextResponse.json(created, { status: 201 });
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

export const updateLocationCurriculumTemplate = async (req, { params }) => {
     try {
          await connectDB();
          const { templateId } = await params;
          const existing = await LocationCurriculum.findById(templateId);
          if (!existing) {
               return NextResponse.json({ error: "Curriculum template not found" }, { status: 404 });
          }

          const { parsedData, pdfFile } = await parseCurriculumRequestBody(req);
          const payload = sanitizeCurriculumPayload(parsedData);
          if (!payload.templateName) {
               return NextResponse.json({ error: "Template name is required" }, { status: 400 });
          }

          if (pdfFile) {
               payload.buttonLink = await uploadToCloudinary(pdfFile, "locations/curriculum");
          }

          const updated = await LocationCurriculum.findByIdAndUpdate(templateId, payload, { new: true });
          await triggerFrontendBuild("LocationCurriculum", updated._id);
          return NextResponse.json(updated);
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

export const deleteLocationCurriculumTemplate = async (req, { params }) => {
     try {
          await connectDB();
          const { templateId } = await params;
          const deleted = await LocationCurriculum.findByIdAndDelete(templateId);
          if (!deleted) {
               return NextResponse.json({ error: "Curriculum template not found" }, { status: 404 });
          }

          await Location.updateMany(
               { "items.curriculumTemplateId": templateId },
               { $set: { "items.$[elem].curriculumTemplateId": "" } },
               { arrayFilters: [{ "elem.curriculumTemplateId": templateId }] }
          );

          await triggerFrontendBuild("LocationCurriculum", templateId);
          return NextResponse.json({ message: "Deleted" });
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// ================= LOCATION EDITORIAL (WRITTEN BY / REVIEWED BY) TEMPLATES =================
async function parseEditorialRequestBody(req) {
     let parsedData = {};
     let writtenByAvatarFile = null;
     let reviewedByAvatarFile = null;
     try {
          const reqClone = req.clone();
          const contentType = req.headers.get("content-type") || "";
          if (contentType.includes("multipart/form-data")) {
               const formData = await reqClone.formData();
               const dataStr = formData.get("data");
               parsedData = dataStr ? JSON.parse(dataStr) : {};
               writtenByAvatarFile = formData.get("writtenByAvatar");
               reviewedByAvatarFile = formData.get("reviewedByAvatar");
          } else {
               parsedData = await reqClone.json();
          }
     } catch (e) {
          console.error("Error parsing editorial template body:", e);
     }
     return { parsedData, writtenByAvatarFile, reviewedByAvatarFile };
}

function sanitizeEditorialPerson(person) {
     return {
          avatar: String(person?.avatar || "").trim(),
          name: String(person?.name || "").trim(),
          designation: String(person?.designation || "").trim(),
          linkedinUrl: String(person?.linkedinUrl || "").trim(),
          bio: String(person?.bio || "").trim(),
     };
}

export const getLocationEditorialTemplates = async () => {
     try {
          await connectDB();
          const templates = await LocationEditorial.find().sort({ createdAt: -1 }).lean();
          return NextResponse.json(templates || []);
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

export const createLocationEditorialTemplate = async (req) => {
     try {
          await connectDB();
          const { parsedData, writtenByAvatarFile, reviewedByAvatarFile } = await parseEditorialRequestBody(req);
          const templateName = String(parsedData?.templateName || "").trim();
          if (!templateName) {
               return NextResponse.json({ error: "Template name is required" }, { status: 400 });
          }

          const writtenBy = sanitizeEditorialPerson(parsedData.writtenBy);
          const reviewedBy = sanitizeEditorialPerson(parsedData.reviewedBy);

          if (writtenByAvatarFile) {
               writtenBy.avatar = await uploadToCloudinary(writtenByAvatarFile, "locations/editorial");
          }
          if (reviewedByAvatarFile) {
               reviewedBy.avatar = await uploadToCloudinary(reviewedByAvatarFile, "locations/editorial");
          }

          const created = await LocationEditorial.create({ templateName, writtenBy, reviewedBy });
          await triggerFrontendBuild("LocationEditorial", created._id);
          return NextResponse.json(created, { status: 201 });
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

export const updateLocationEditorialTemplate = async (req, { params }) => {
     try {
          await connectDB();
          const { templateId } = await params;
          const existing = await LocationEditorial.findById(templateId);
          if (!existing) {
               return NextResponse.json({ error: "Editorial template not found" }, { status: 404 });
          }

          const { parsedData, writtenByAvatarFile, reviewedByAvatarFile } = await parseEditorialRequestBody(req);
          const templateName = String(parsedData?.templateName || "").trim();
          if (!templateName) {
               return NextResponse.json({ error: "Template name is required" }, { status: 400 });
          }

          const writtenBy = sanitizeEditorialPerson(parsedData.writtenBy);
          const reviewedBy = sanitizeEditorialPerson(parsedData.reviewedBy);

          if (writtenByAvatarFile) {
               writtenBy.avatar = await uploadToCloudinary(writtenByAvatarFile, "locations/editorial");
          }
          if (reviewedByAvatarFile) {
               reviewedBy.avatar = await uploadToCloudinary(reviewedByAvatarFile, "locations/editorial");
          }

          existing.templateName = templateName;
          existing.writtenBy = writtenBy;
          existing.reviewedBy = reviewedBy;
          await existing.save();

          await triggerFrontendBuild("LocationEditorial", existing._id);
          return NextResponse.json(existing);
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

export const deleteLocationEditorialTemplate = async (req, { params }) => {
     try {
          await connectDB();
          const { templateId } = await params;
          const deleted = await LocationEditorial.findByIdAndDelete(templateId);
          if (!deleted) {
               return NextResponse.json({ error: "Editorial template not found" }, { status: 404 });
          }

          await Location.updateMany(
               { "items.editorialTemplateId": templateId },
               { $set: { "items.$[elem].editorialTemplateId": "" } },
               { arrayFilters: [{ "elem.editorialTemplateId": templateId }] }
          );

          await triggerFrontendBuild("LocationEditorial", templateId);
          return NextResponse.json({ message: "Deleted" });
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};
