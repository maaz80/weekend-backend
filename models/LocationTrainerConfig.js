import mongoose from "mongoose";

const locationTrainerConfigSchema = new mongoose.Schema({
     heading: { type: String, default: "Meet Your Trainer", trim: true },
     subheading: { type: String, default: "", trim: true },
}, { timestamps: true });

export default mongoose.models.LocationTrainerConfig || mongoose.model("LocationTrainerConfig", locationTrainerConfigSchema);
