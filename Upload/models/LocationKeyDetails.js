import mongoose from "mongoose";

const locationKeyDetailsSchema = new mongoose.Schema({
     templateName: { type: String, required: true, trim: true },
     heading: { type: String, default: "", trim: true },
     description: { type: String, default: "", trim: true },
     topItems: {
          type: [{
               icon: { type: String, default: "" },
               label: { type: String, default: "" },
               value: { type: String, default: "" },
               subtext: { type: String, default: "" },
          }],
          default: [],
     },
     metaItems: {
          type: [{
               icon: { type: String, default: "" },
               label: { type: String, default: "" },
               value: { type: String, default: "" },
          }],
          default: [],
     },
     ctaTitle: { type: String, default: "Not sure if it's right for you?", trim: true },
     ctaSubtitle: { type: String, default: "Attend a free demo class first.", trim: true },
     ctaButtonText: { type: String, default: "Book a free demo", trim: true },
     ctaButtonLink: { type: String, default: "", trim: true },
     phoneButtonText: { type: String, default: "Call +91 95992 72764", trim: true },
     phoneNumber: { type: String, default: "+919599272764", trim: true },
}, { timestamps: true });

export default mongoose.models.LocationKeyDetails || mongoose.model("LocationKeyDetails", locationKeyDetailsSchema);
