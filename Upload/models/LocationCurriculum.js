import mongoose from "mongoose";

const locationCurriculumSchema = new mongoose.Schema({
     templateName: { type: String, required: true, trim: true },
     heading: { type: String, default: "", trim: true },
     description: { type: String, default: "", trim: true },
     stats: {
          type: [{
               value: { type: String, default: "" },
               label: { type: String, default: "" },
          }],
          default: [],
     },
     buttonText: { type: String, default: "Download full syllabus", trim: true },
     buttonLink: { type: String, default: "", trim: true },
     modules: {
          type: [{
               title: { type: String, default: "" },
               subtitle: { type: String, default: "" },
               topics: { type: [String], default: [] },
          }],
          default: [],
     },
}, { timestamps: true });

export default mongoose.models.LocationCurriculum || mongoose.model("LocationCurriculum", locationCurriculumSchema);
