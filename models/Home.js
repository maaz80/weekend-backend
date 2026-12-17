import mongoose from "mongoose";

const homeSchema = new mongoose.Schema({
     hero: {
          type: [{
               badge: { type: String, default: "AI" },
               title: { type: String, default: "" },
               subheading: { type: String, default: "COURSE IN DELHI" },
               startheading: { type: String, default: "LEARN AI" },
               midheading: { type: String, default: "FROM BEGINNER" },
               endheading: { type: String, default: "TO ADVANCED" },
               description: {
                    type: String,
                    default: "Go from zero to job-ready with live, mentor-led AI training. Real projects, real tools, and 100% placement assistance."
               },
               buttonName: { type: String, default: "EXPLORE PROGRAMS" },
               buttonLink: { type: String, default: "/courses" },
               image: { type: String, default: "" },
               bgImage: { type: String, default: "" }
          }],
          default: []
     },
     features: {
          description: String,
          points: {
               type: [{
                    icon: String,
                    text: String
               }],
               default: []
          }
     },
     course: {
          title: String,
          startheading: String,
          midheading: String,
          endheading: String,
          description: String,
     },
     why: {
          title: String,
          startheading: String,
          midheading: String,
          endheading: String,
          card: {
               type: [{
                    value: String,
                    valueName: String,
                    description: String,
                    icon: { type: String, default: "" }
               }],
               default: []
          }
     },
     philosophy: {
          title: String,
          description: String
     },
     testimonials: {
          badgeText: String,
          startheading: String,
          midheading: String,
          endheading: String,
          description: String,
          ratingScore: String,
          ratingCountText: String,
          googleReviewUrl: String
     },
     relatedBlogs: {
          title: String,
          startheading: String,
          midheading: String,
          endheading: String,
          description: String
     }
}, { timestamps: true });

const Home = mongoose.models.Home || mongoose.model("Home", homeSchema);

export default Home;
