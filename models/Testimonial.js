import mongoose from "mongoose";

const testimonialSchema = new mongoose.Schema({

     quote: {
          type: String,
          required: true
     },

     name: {
          type: String,
          required: true
     },

     avatar: {
          type: String,
          default: ""
     },

     rating: {
          type: Number,
          min: 1,
          max: 5,
          default: 5
     }

}, { timestamps: true });

const Testimonial = mongoose.models.Testimonial || mongoose.model("Testimonial", testimonialSchema);

export default Testimonial;