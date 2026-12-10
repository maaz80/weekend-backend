import mongoose from "mongoose";

const contactSchema = new mongoose.Schema({
     title: String,
     hero: {
          image: String,
          heroImage: String,
          alt: String
     },
     leftsection: {
          image: String,
          inquiries: {
               title: String,
               email: String,
               phone: String
          },
          location: {
               title: String,
               address: String
          },
          social: {
               title: String,
               platform: [{
                    label: String,
                    url: String
               }]
          }
     },
     mapimage: String,
     mapCard: {
          enabled: { type: Boolean, default: true },
          title: String,
          address: String,
          mobile: String,
          nearestMetro: String,
          mapLink: String
     },
     relatedBlogs: {
          title: String,
          startheading: String,
          midheading: String,
          endheading: String,
          description: String
     }

}, { timestamps: true });

const Contact = mongoose.models.Contact || mongoose.model("Contact", contactSchema);

export default Contact;
