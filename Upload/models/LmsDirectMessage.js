import mongoose from "mongoose";

const lmsDirectMessageSchema = new mongoose.Schema(
     {
          conversationKey: {
               type: String,
               required: true,
               index: true,
          },
          senderId: {
               type: mongoose.Schema.Types.ObjectId,
               ref: "LmsUser",
               required: true,
               index: true,
          },
          recipientId: {
               type: mongoose.Schema.Types.ObjectId,
               ref: "LmsUser",
               required: true,
               index: true,
          },
          text: {
               type: String,
               required: [true, "Message text is required"],
               trim: true,
               maxlength: [2000, "Message cannot exceed 2000 characters"],
          },
          readAt: {
               type: Date,
               default: null,
          },
     },
     { timestamps: true }
);

lmsDirectMessageSchema.index({ conversationKey: 1, createdAt: 1 });
lmsDirectMessageSchema.index({ recipientId: 1, readAt: 1 });

export default mongoose.models.LmsDirectMessage || mongoose.model("LmsDirectMessage", lmsDirectMessageSchema);
