import mongoose from "mongoose";

const corporateTrainingSchema = new mongoose.Schema({
     hero: {
          badge: { type: String, default: "✓" },
          subheading: { type: String, default: "CORPORATE TRAINING" },
          eyebrow: { type: String, default: "CORPORATE TRAINING" },
          startheading: { type: String, default: "UPSKILL YOUR" },
          midheading: { type: String, default: "WORKFORCE FOR AI" },
          endheading: { type: String, default: "" },
          heading: { type: String, default: "UPSKILL YOUR WORKFORCE FOR AI" },
          description: { type: String, default: "Hands-on AI and digital design training for teams, delivered on-site or online and shaped around your tools." },
          buttonText: { type: String, default: "START YOUR JOURNEY" },
          buttonLink: { type: String, default: "/contact-us" },
          image: { type: String, default: "/images/corporate-training-hero-graphic.png" },
          backgroundImage: { type: String, default: "/images/corporate-training-hero-graphic.png" }
     },
     trustedBy: {
          startheading: String,
          midheading: String,
          endheading: String,
          description: String,
          backgroundImage: String,
          partners: [{
               name: String,
               image: String,
               alt: String
          }]
     },
     whyUs: {
          eyebrow: String,
          headingStart: String,
          headingHighlight: String,
          headingEnd: String,
          description: String,
          backgroundImage: String,
          cardImageOne: String,
          cardImageTwo: String,
          points: [String]
     },
     trainingOptions: {
          eyebrow: String,
          headingStart: String,
          headingHighlight: String,
          headingEnd: String,
          backgroundImage: String,
          showcaseBackgroundImage: String,
          options: [{
               id: String,
               title: String,
               image: String,
               topics: [String]
          }]
     },
     outcomes: {
          headingStart: String,
          headingHighlight: String,
          headingEnd: String,
          cards: [{
               icon: String,
               value: String,
               label: String
          }]
     },
     talkToExpert: {
          title: String,
          startheading: String,
          midheading: String,
          endheading: String,
          formTitle: String,
          buttonLabel: String
     }
}, { timestamps: true });

const CorporateTraining = mongoose.models.CorporateTraining ||
     mongoose.model("CorporateTraining", corporateTrainingSchema);

export default CorporateTraining;
