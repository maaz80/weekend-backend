import mongoose from "mongoose";

const lmsLessonSchema = new mongoose.Schema(
     {
          title: {
               type: String,
               required: [true, "Lesson title is required"],
               trim: true,
          },
          youtubeUrl: {
               type: String,
               required: [true, "YouTube link is required"],
               trim: true,
          },
          thumbnail: {
               type: String,
               default: "",
               trim: true,
          },
          duration: {
               type: String,
               default: "",
               trim: true,
          },
          description: {
               type: String,
               default: "",
               trim: true,
          },
          order: {
               type: Number,
               default: 0,
          },
     },
     { timestamps: true }
);

const lmsCourseSchema = new mongoose.Schema(
     {
          title: {
               type: String,
               required: [true, "Course title is required"],
               trim: true,
          },
          slug: {
               type: String,
               required: true,
               unique: true,
               lowercase: true,
               trim: true,
          },
          description: {
               type: String,
               default: "",
               trim: true,
          },
          thumbnail: {
               type: String,
               default: "",
               trim: true,
          },
          isPrivate: {
               type: Boolean,
               default: false,
          },
          published: {
               type: Boolean,
               default: true,
          },
          order: {
               type: Number,
               default: 0,
          },
          lessons: {
               type: [lmsLessonSchema],
               default: [],
          },
     },
     { timestamps: true }
);

export default mongoose.models.LmsCourse || mongoose.model("LmsCourse", lmsCourseSchema);
