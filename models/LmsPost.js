import mongoose from "mongoose";

export const LMS_POST_CATEGORIES = [
     "Announcements",
     "Queries",
     "Wins!",
     "LIVE Calls",
     "Updates",
     "Resources",
];

const lmsCommentSchema = new mongoose.Schema(
     {
          authorId: {
               type: mongoose.Schema.Types.ObjectId,
               ref: "LmsUser",
               default: null,
          },
          authorName: {
               type: String,
               required: true,
               trim: true,
          },
          authorAvatar: {
               type: String,
               default: "",
          },
          isAdminAuthor: {
               type: Boolean,
               default: false,
          },
          text: {
               type: String,
               required: [true, "Comment text is required"],
               trim: true,
               maxlength: [2000, "Comment cannot exceed 2000 characters"],
          },
     },
     { timestamps: true }
);

const lmsPostSchema = new mongoose.Schema(
     {
          authorId: {
               type: mongoose.Schema.Types.ObjectId,
               ref: "LmsUser",
               default: null,
          },
          authorName: {
               type: String,
               required: true,
               trim: true,
          },
          authorAvatar: {
               type: String,
               default: "",
          },
          isAdminAuthor: {
               type: Boolean,
               default: false,
          },
          title: {
               type: String,
               required: [true, "Post title is required"],
               trim: true,
               maxlength: [200, "Title cannot exceed 200 characters"],
          },
          content: {
               type: String,
               required: [true, "Post content is required"],
               trim: true,
               maxlength: [8000, "Content cannot exceed 8000 characters"],
          },
          category: {
               type: String,
               enum: LMS_POST_CATEGORIES,
               default: "Queries",
          },
          isPinned: {
               type: Boolean,
               default: false,
          },
          likes: {
               type: [mongoose.Schema.Types.ObjectId],
               default: [],
          },
          comments: {
               type: [lmsCommentSchema],
               default: [],
          },
     },
     { timestamps: true }
);

lmsPostSchema.index({ isPinned: -1, createdAt: -1 });

export default mongoose.models.LmsPost || mongoose.model("LmsPost", lmsPostSchema);
