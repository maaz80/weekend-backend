import mongoose from "mongoose";

const lmsUserSchema = new mongoose.Schema(
     {
          name: {
               type: String,
               required: [true, "Name is required"],
               trim: true,
               maxlength: [100, "Name cannot exceed 100 characters"],
          },
          email: {
               type: String,
               required: [true, "Email is required"],
               unique: true,
               lowercase: true,
               trim: true,
          },
          phone: {
               type: String,
               trim: true,
               default: "",
          },
          avatar: {
               type: String,
               default: "",
          },
          bio: {
               type: String,
               default: "",
               maxlength: [240, "Bio cannot exceed 240 characters"],
          },
          role: {
               type: String,
               enum: ["member", "admin"],
               default: "member",
          },
          lastActiveAt: {
               type: Date,
               default: Date.now,
          },
     },
     { timestamps: true }
);

export default mongoose.models.LmsUser || mongoose.model("LmsUser", lmsUserSchema);
