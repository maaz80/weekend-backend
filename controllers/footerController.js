import Footer from "../models/Footer.js";
import connectDB from "../config/db.js";
import { NextResponse } from "next/server";
import { triggerFrontendBuild } from "../services/deployService.js";
import { uploadToCloudinary } from "../config/cloudinary.js";
import mongoose from "mongoose";

// GET ALL FOOTER COLUMNS
export const getFooterColumns = async (req) => {
     try {
          await connectDB();
          const columns = await Footer.find({ isGlobal: mongoose.trusted({ $ne: true }) }).sort({ order: 1 }).lean();
          const response = NextResponse.json(columns);
          // response.headers.set("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
          return response;
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// GET FOOTER GLOBAL SETTINGS
export const getFooterGlobalSettings = async (req) => {
     try {
          await connectDB();
          let settings = await Footer.findOne({ isGlobal: true }).lean();
          if (!settings) {
               const newSettings = new Footer({
                    isGlobal: true,
                    navigation: [
                         { itemname: "Home", itempath: "/" },
                         { itemname: "Blogs", itempath: "/category/blogs" },
                         { itemname: "Courses", itempath: "/courses" },
                         { itemname: "About us", itempath: "/about-us" },
                         { itemname: "Disclaimer", itempath: "/disclaimer" },
                         { itemname: "Privacy Policy", itempath: "/privacy-policy" },
                         { itemname: "Contact us", itempath: "/contact-us" }
                    ],
                    navigationTitle: "Explore",
                    floatingWidgets: {
                         whatsapp: {
                              enabled: true,
                              phoneNumber: "919311500424",
                              defaultMessage: "Hi, I came from the website and want to enquire about Weekend UX courses.",
                              iconImage: ""
                         },
                         backToTop: { enabled: true, iconName: "BsChevronUp" }
                    },
                    quickAccessBar: {
                         enabled: true,
                         showCall: true,
                         showLiveChat: true,
                         phoneNumber: "919599272764",
                         callDesktopLabel: "Call us at +91 95992 72764",
                         callMobileLabel: "Call Now",
                         liveChatLabel: "Live Chat"
                    },
                    socials: [
                         { icon: "SiFacebook", path: "https://www.facebook.com/weekendux/" },
                         { icon: "FaInstagram", path: "https://www.instagram.com/weekendux1/" },
                         { icon: "FaLinkedinIn", path: "https://www.linkedin.com/in/weekend-ux-7b03212a8/" },
                         { icon: "SiYoutube", path: "https://www.youtube.com/" },
                         { icon: "FaXTwitter", path: "https://x.com/" }
                    ],
                    card: {
                         title: "Let's build something great together",
                         buttonName: "Get in touch"
                    },
                    locationContact: {
                         title: "",
                         address: "",
                         addresses: [],
                         phone: "",
                         email: ""
                    },
                    buttonname: "Refer & Earn",
                    buttontitle: "Follow us!",
                    copyright: "© 2026 - Weekend UX All Rights Reserved."
               });
               await newSettings.save();
               settings = newSettings.toObject();
          }
          const response = NextResponse.json(settings);
          // response.headers.set("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
          return response;
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// UPDATE FOOTER GLOBAL SETTINGS
export const updateFooterGlobalSettings = async (req) => {
     try {
          await connectDB();
          const isMultipart = req.headers.get("content-type")?.includes("multipart/form-data");
          let payload;
          let whatsappIconFile;
          if (isMultipart) {
               const formData = await req.formData();
               payload = JSON.parse(formData.get("settings") || "{}");
               whatsappIconFile = formData.get("whatsappIcon");
          } else {
               payload = await req.json();
          }
          const { navigation, navigationTitle, floatingWidgets, quickAccessBar, socials, buttonname, buttontitle, copyright, card, locationContact } = payload;
          const savedAddresses = Array.isArray(locationContact?.addresses)
               ? locationContact.addresses.filter((address) => typeof address === "string" && address.trim())
               : (locationContact?.address?.trim() ? [locationContact.address] : []);
          const savedFloatingWidgets = {
               whatsapp: {
                    enabled: floatingWidgets?.whatsapp?.enabled !== false,
                    phoneNumber: floatingWidgets?.whatsapp?.phoneNumber ?? "919311500424",
                    defaultMessage: floatingWidgets?.whatsapp?.defaultMessage ?? "Hi, I came from the website and want to enquire about Weekend UX courses.",
                    iconImage: floatingWidgets?.whatsapp?.iconImage || ""
               },
               backToTop: {
                    enabled: floatingWidgets?.backToTop?.enabled !== false,
                    iconName: floatingWidgets?.backToTop?.iconName || "BsChevronUp"
               }
          };
          if (whatsappIconFile) {
               savedFloatingWidgets.whatsapp.iconImage = await uploadToCloudinary(whatsappIconFile, "footer/whatsapp");
          }
          const savedQuickAccessBar = {
               enabled: quickAccessBar?.enabled !== false,
               showCall: quickAccessBar?.showCall !== false,
               showLiveChat: quickAccessBar?.showLiveChat !== false,
               phoneNumber: quickAccessBar?.phoneNumber ?? "919599272764",
               callDesktopLabel: quickAccessBar?.callDesktopLabel ?? "Call us at +91 95992 72764",
               callMobileLabel: quickAccessBar?.callMobileLabel ?? "Call Now",
               liveChatLabel: quickAccessBar?.liveChatLabel ?? "Live Chat"
          };
          const updated = await Footer.findOneAndUpdate(
               { isGlobal: true },
               {
                    navigation: navigation || [],
                    navigationTitle: navigationTitle || "Explore",
                    floatingWidgets: savedFloatingWidgets,
                    quickAccessBar: savedQuickAccessBar,
                    socials: socials || [],
                    buttonname: buttonname || "",
                    buttontitle: buttontitle || "",
                    copyright: copyright || "",
                    card: card || { title: "", buttonName: "" },
                    locationContact: locationContact
                         ? {
                              ...locationContact,
                              addresses: savedAddresses,
                              address: locationContact.address || savedAddresses[0] || ""
                         }
                         : { title: "", address: "", addresses: [], phone: "", email: "" }
               },
               { new: true, upsert: true }
          );
          await triggerFrontendBuild();
          return NextResponse.json(updated);
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// CREATE FOOTER COLUMN
export const createFooterColumn = async (req) => {
     try {
          await connectDB();
          const { title, links, order } = await req.json();
          if (!title) {
               return NextResponse.json({ error: "Title is required" }, { status: 400 });
          }

          const column = new Footer({
               title,
               links: links || [],
               order: order || 0
          });

          await column.save();
          await triggerFrontendBuild();
          return NextResponse.json(column, { status: 201 });
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// UPDATE FOOTER COLUMN
export const updateFooterColumn = async (req, { params }) => {
     try {
          await connectDB();
          const { id } = await params;
          const { title, links, order } = await req.json();

          const updated = await Footer.findByIdAndUpdate(
               id,
               { title, links, order },
               { new: true }
          );

          if (!updated) {
               return NextResponse.json({ error: "Footer column not found" }, { status: 404 });
          }

          await triggerFrontendBuild();
          return NextResponse.json(updated);
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// DELETE FOOTER COLUMN
export const deleteFooterColumn = async (req, { params }) => {
     try {
          await connectDB();
          const { id } = await params;
          const deleted = await Footer.findByIdAndDelete(id);

          if (!deleted) {
               return NextResponse.json({ error: "Footer column not found" }, { status: 404 });
          }

          await triggerFrontendBuild();
          return NextResponse.json({ success: true, message: "Column deleted successfully" });
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};
