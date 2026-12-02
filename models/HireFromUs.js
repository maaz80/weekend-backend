import mongoose from "mongoose";

const hireFromUsSchema = new mongoose.Schema({
     hero: {
          badge: { type: String, default: "✓" },
          subheading: { type: String, default: "HIRE FROM US" },
          eyebrow: { type: String, default: "HIRE FROM US" },
          startheading: { type: String, default: "HIRE JOB-READY" },
          midheading: { type: String, default: "DESIGNERS AT ZERO COST" },
          endheading: { type: String, default: "" },
          heading: { type: String, default: "HIRE JOB-READY DESIGNERS AT ZERO COST" },
          description: { type: String, default: "Curated, portfolio-ready candidates trained on real projects. Tell us the role and we'll shortlist for you." },
          buttonText: { type: String, default: "START YOUR JOURNEY" },
          buttonLink: { type: String, default: "/contact-us" },
          image: { type: String, default: "/images/hire-from-us-hero-graphic.png" },
          backgroundImage: { type: String, default: "/images/hire-from-us-hero-graphic.png" },
          intro: String,
          benefits: [String]
     },
     candidateSearch: {
          eyebrow: String,
          headingStart: String,
          headingHighlight: String,
          headingEnd: String,
          roles: [String],
          resultMessage: String
     },
     recruiterBenefits: {
          headingStart: String,
          headingHighlight: String,
          description: String,
          benefits: [{
               title: String,
               description: String
          }]
     },
     hiringStats: {
          eyebrow: String,
          headingStart: String,
          headingHighlight: String,
          headingEnd: String,
          chartTitle: String,
          experience: [{
               label: String,
               value: Number
          }]
     },
     candidatePools: {
          eyebrow: String,
          headingStart: String,
          headingHighlight: String,
          headingEnd: String,
          actionLabel: String,
          actionHref: String,
          pools: [{
               value: String,
               valueName: String,
               description: String
          }]
     }
}, { timestamps: true });

const HireFromUs = mongoose.models.HireFromUs ||
     mongoose.model("HireFromUs", hireFromUsSchema);

export default HireFromUs;
