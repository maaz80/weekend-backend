import mongoose from "mongoose";

const footerSchema = new mongoose.Schema({
     title: {
          type: String,
          required: false
     },
     links: [{
          label: {
               type: String,
          },
          path: {
               type: String,
          }
     }],
     order: {
          type: Number,
          default: 0
     },
     navigation: [{
          itemname: {
               type: String
          },
          itempath: {
               type: String
          }
     }],
     navigationTitle: { type: String, default: "Explore" },
     floatingWidgets: {
          whatsapp: {
               enabled: { type: Boolean, default: true },
               phoneNumber: { type: String, default: "919311500424" },
               defaultMessage: { type: String, default: "Hi, I came from the website and want to enquire about Weekend UX courses." },
               iconImage: { type: String, default: "" }
          },
          backToTop: {
               enabled: { type: Boolean, default: true },
               iconName: { type: String, default: "BsChevronUp" }
          }
     },
     quickAccessBar: {
          enabled: { type: Boolean, default: true },
          showCall: { type: Boolean, default: true },
          showLiveChat: { type: Boolean, default: true },
          phoneNumber: { type: String, default: "919599272764" },
          callDesktopLabel: { type: String, default: "Call us at +91 95992 72764" },
          callMobileLabel: { type: String, default: "Call Now" },
          liveChatLabel: { type: String, default: "Live Chat" }
     },
     card:{
          title:String,
          buttonName:String
     },
     locationContact: {
          title: String,
          address: String,
          addresses: [String],
          phone: String,
          email: String
     },
     socials: [{
          icon: {
               type: String
          },
          path: {
               type: String
          }
     }],
     buttonname: {
          type: String
     },
     buttontitle: {
          type: String
     },
     copyright: {
          type: String
     },
     isGlobal: {
          type: Boolean,
          default: false
     }
}, { timestamps: true });

const Footer = mongoose.models.Footer || mongoose.model("Footer", footerSchema);

export default Footer;
