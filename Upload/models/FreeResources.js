import mongoose from "mongoose";

const freeResourcesSchema = new mongoose.Schema({
     hero: {
          badge: { type: String, default: "✓" },
          subheading: { type: String, default: "FREE RESOURCES" },
          eyebrow: { type: String, default: "FREE RESOURCES" },
          startheading: { type: String, default: "FREE UI/UX" },
          midheading: { type: String, default: "DESIGN RESOURCES" },
          endheading: { type: String, default: "" },
          heading: { type: String, default: "FREE UI/UX DESIGN RESOURCES" },
          description: { type: String, default: "Templates, checklists and practice files from our mentors, built for people who learn by doing." },
          buttonText: { type: String, default: "EXPLORE RESOURCES" },
          buttonLink: { type: String, default: "#featured-resources" },
          image: { type: String, default: "/images/free-resources-hero-graphic.png" },
          backgroundImage: { type: String, default: "/images/free-resources-hero-graphic.png" }
     },
     featuredResources: {
          eyebrow: String,
          headingStart: String,
          headingHighlight: String,
          description: String,
          courseSlugs: [String],
          promoTitle: String,
          promoDescription: String,
          promoButtonText: String,
          promoButtonLink: String
     },
     popularTutorials: {
          headingStart: String,
          headingHighlight: String,
          tutorials: [{
               title: String,
               image: String,
               link: String
          }]
     }
}, { timestamps: true });

const FreeResources = mongoose.models.FreeResources ||
     mongoose.model("FreeResources", freeResourcesSchema);

export default FreeResources;
