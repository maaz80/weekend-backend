import mongoose from "mongoose";

const personSchema = new mongoose.Schema({
     avatar: { type: String, default: "" },
     name: { type: String, default: "", trim: true },
     designation: { type: String, default: "", trim: true },
     linkedinUrl: { type: String, default: "", trim: true },
     bio: { type: String, default: "", trim: true },
}, { _id: false });

const locationEditorialSchema = new mongoose.Schema({
     templateName: { type: String, required: true, trim: true },
     writtenBy: { type: personSchema, default: () => ({}) },
     reviewedBy: { type: personSchema, default: () => ({}) },
}, { timestamps: true });

export default mongoose.models.LocationEditorial || mongoose.model("LocationEditorial", locationEditorialSchema);
