import mongoose from "mongoose";

const lmsProgressSchema = new mongoose.Schema(
     {
          userId: {
               type: mongoose.Schema.Types.ObjectId,
               ref: "LmsUser",
               required: true,
          },
          courseId: {
               type: mongoose.Schema.Types.ObjectId,
               ref: "LmsCourse",
               required: true,
          },
          completedLessonIds: {
               type: [mongoose.Schema.Types.ObjectId],
               default: [],
          },
          lastLessonId: {
               type: mongoose.Schema.Types.ObjectId,
               default: null,
          },
     },
     { timestamps: true }
);

lmsProgressSchema.index({ userId: 1, courseId: 1 }, { unique: true });

export default mongoose.models.LmsProgress || mongoose.model("LmsProgress", lmsProgressSchema);
