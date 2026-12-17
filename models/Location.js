import mongoose from "mongoose";

const locationItemSchema = new mongoose.Schema({
     title: String,
     slug: String,
     hero: [{
          title: String,
          seotitle: String,
          seodescription: String,
          slug: String,
          heading: String,
          buttonName: String,
          badge: { type: String, default: "✓" },
          subheading: String,
          startheading: String,
          midheading: String,
          endheading: String,
          buttonLink: String,
          image: String,
          heroImage: String
     }],
     content: String,
     image: {
          imageurl: String,
          alt: String,
     },
     heroImage: String,
     trainerTemplateId: { type: String, default: "" },
     curriculumTemplateId: { type: String, default: "" },
     keyDetailsTemplateId: { type: String, default: "" },
     editorialTemplateId: { type: String, default: "" },
     highlights: [{
          icon: String,
          label: String,
          value: String
     }],
     relatedBlogs: {
          title: String,
          startheading: String,
          midheading: String,
          endheading: String,
          description: String
     },
     faq: {
          title: String,
          startheading: String,
          midheading: String,
          endheading: String,
          description: String,
          items: [{
               ques: String,
               ans: String
          }]
     },
     schemas: [String]
});

const locationSchema = new mongoose.Schema({
     title: String,
     items: [locationItemSchema]
}, { timestamps: true });

export default mongoose.models.Location || mongoose.model("Location", locationSchema);
