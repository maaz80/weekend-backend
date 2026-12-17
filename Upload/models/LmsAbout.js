import mongoose from "mongoose";

const DEFAULT_ABOUT_DESCRIPTION = `Welcome to the Weekend UX Learning Hub — a focused, mentor-led community built to help aspiring and working designers master real-world UI/UX design without fluff.

Whether you're starting from scratch or leveling up your product design portfolio, everything here is structured around hands-on practice and honest feedback:
→ Live mentor-led sessions and curated Classroom video lessons.
→ Real portfolio projects, critiques, and case-study breakdowns.
→ Direct 1-to-1 chat with peers, alumni, and Weekend UX mentors.
→ Career guidance, interview prep, and placement support.

Connect in Community, watch lessons in Classroom, message peers in Members, and grow step by step with Weekend UX.`;

const lmsAboutSchema = new mongoose.Schema(
     {
          singletonKey: {
               type: String,
               default: "lms-about",
               unique: true,
          },
          title: {
               type: String,
               default: "Weekend UX Hub",
               trim: true,
               maxlength: [120, "Title cannot exceed 120 characters"],
          },
          tagline: {
               type: String,
               default: "Making UI/UX Learning Simple",
               trim: true,
               maxlength: [160, "Tagline cannot exceed 160 characters"],
          },
          accessLabel: {
               type: String,
               default: "Private",
               trim: true,
               maxlength: [40, "Access label cannot exceed 40 characters"],
          },
          priceLabel: {
               type: String,
               default: "Included with Course",
               trim: true,
               maxlength: [60, "Price label cannot exceed 60 characters"],
          },
          ownerName: {
               type: String,
               default: "Weekend UX Team",
               trim: true,
               maxlength: [80, "Owner name cannot exceed 80 characters"],
          },
          galleryImages: {
               type: [String],
               default: [],
          },
          description: {
               type: String,
               default: DEFAULT_ABOUT_DESCRIPTION,
               trim: true,
               maxlength: [12000, "Description cannot exceed 12000 characters"],
          },
     },
     { timestamps: true }
);

export const LMS_ABOUT_DEFAULTS = {
     title: "Weekend UX Hub",
     tagline: "Making UI/UX Learning Simple",
     accessLabel: "Private",
     priceLabel: "Included with Course",
     ownerName: "Weekend UX Team",
     galleryImages: [],
     description: DEFAULT_ABOUT_DESCRIPTION,
};

export default mongoose.models.LmsAbout || mongoose.model("LmsAbout", lmsAboutSchema);
