import mongoose from "mongoose";

const aboutSchema = new mongoose.Schema({
     hero: [{
          badge: { type: String, default: "✓" },
          subheading: { type: String, default: "ABOUT WEEKEND UX" },
          title: { type: String, default: "ABOUT WEEKEND UX" },
          startheading: { type: String, default: "WHERE CREATIVE" },
          midheading: { type: String, default: "MINDS GET PRACTICAL" },
          endheading: { type: String, default: "" },
          heading: { type: String, default: "WHERE CREATIVE MINDS GET PRACTICAL" },
          description: {
               type: String,
               default: "A hands-on UI/UX design school built for people who learn by doing, not watching. Study on campus or online."
          },
          buttonName: { type: String, default: "EXPLORE OUR COURSES" },
          buttonLink: { type: String, default: "/courses" },
          image: { type: String, default: "/images/about-hero-graphic.png" },
          bgImage: { type: String, default: "/images/about-hero-graphic.png" }
     }],
     features: {
          description: String,
          points: [{
               icon: String,
               text: String
          }]
     },
     quote: String,
     why: {
          title: String,
          startheading: String,
          midheading: String,
          endheading: String,
          card: [{
               value: String,
               valueName: String,
               description: String
          }]
     },
     team: {
          title: String,
          startheading: String,
          midheading: String,
          endheading: String,
          description: String,
          imageCard: [{
               image: String,
               name: String,
               role: String
          }]
     },
     relatedBlogs: {
          title: String,
          startheading: String,
          midheading: String,
          endheading: String,
          description: String
     }

}, { timestamps: true });

const About = mongoose.models.About || mongoose.model("About", aboutSchema);

export default About;
