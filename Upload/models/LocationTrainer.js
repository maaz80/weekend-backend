import mongoose from "mongoose";

const locationTrainerSchema = new mongoose.Schema({
     name: { type: String, required: true, trim: true },
     role: { type: String, default: "", trim: true },
     image: { type: String, default: "" },
     experience: { type: String, default: "", trim: true },
     studentsTrained: { type: String, default: "", trim: true },
     bio: { type: String, default: "", trim: true },
     expertise: { type: [String], default: [] },
     linkedinUrl: { type: String, default: "", trim: true },
     linkedinButtonText: { type: String, default: "View LinkedIn", trim: true },
     demoButtonText: { type: String, default: "Book a Demo Class", trim: true },
     demoButtonLink: { type: String, default: "", trim: true },
}, { timestamps: true });

export default mongoose.models.LocationTrainer || mongoose.model("LocationTrainer", locationTrainerSchema);
