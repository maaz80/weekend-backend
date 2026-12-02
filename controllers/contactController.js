import Contact from "../models/Contact.js";
import connectDB from "../config/db.js";
import { uploadToCloudinary } from "../config/cloudinary.js";
import { NextResponse } from "next/server";

// GET CONTACT PAGE CONFIGURATION
export const getContact = async (req) => {
     try {
          await connectDB();
          let contact = await Contact.findOne();
          if (!contact) {
               contact = new Contact({
                    title: "Contact Us",
                    hero: {
                         image: "/images/contact-hero-graphic.svg",
                         heroImage: "/images/contact-hero-graphic.svg",
                         alt: "Contact Us Graphic"
                    },
                    leftsection: {
                         image: "",
                         inquiries: {
                              title: "Inquiries",
                              email: "info@weekendux.in",
                              phone: "+91 99999 99999"
                         },
                         location: {
                              title: "Our Office",
                              address: "123, Design Street, Creative City"
                         },
                         social: {
                              title: "Follow Us",
                              platform: [
                                   { label: "Facebook", url: "#" },
                                   { label: "Instagram", url: "#" },
                                   { label: "LinkedIn", url: "#" }
                              ]
                         }
                    },
                    mapimage: "",
                    relatedBlogs: {
                         title: "Related Blogs",
                         startheading: "Our",
                         midheading: "Latest",
                         endheading: "Articles",
                         description: "Stay updated with the latest trends and stories from our design blog."
                    }
               });
               await contact.save();
          }
          return NextResponse.json(contact);
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// UPDATE CONTACT PAGE CONFIGURATION
export const updateContact = async (req) => {
     try {
          await connectDB();
          const contentType = req.headers.get("content-type") || "";
          
          let updateData = {};
          let leftSectionImageFile = null;
          let mapImageFile = null;
          let heroImageFile = null;

          if (contentType.includes("multipart/form-data")) {
               const formData = await req.formData();
               const dataStr = formData.get("data");
               updateData = dataStr ? JSON.parse(dataStr) : {};
               
               leftSectionImageFile = formData.get("leftSectionImage");
               mapImageFile = formData.get("mapImage");
               heroImageFile = formData.get("pageHeroImage") || formData.get("heroImage") || formData.get("hero_image");

               if (leftSectionImageFile && typeof leftSectionImageFile === "object" && typeof leftSectionImageFile.arrayBuffer === "function") {
                    const url = await uploadToCloudinary(leftSectionImageFile, "contact");
                    updateData.leftsection = updateData.leftsection || {};
                    updateData.leftsection.image = url;
               }

               if (mapImageFile && typeof mapImageFile === "object" && typeof mapImageFile.arrayBuffer === "function") {
                    const url = await uploadToCloudinary(mapImageFile, "contact");
                    updateData.mapimage = url;
               }

               if (heroImageFile && typeof heroImageFile === "object" && typeof heroImageFile.arrayBuffer === "function") {
                    console.log("Uploading Contact page hero graphic...");
                    const url = await uploadToCloudinary(heroImageFile, "contact/hero");
                    if (!updateData.hero) updateData.hero = {};
                    updateData.hero.image = url;
                    updateData.hero.heroImage = url;
                    console.log(`Contact page hero graphic uploaded: ${url}`);
               }
          } else {
               updateData = await req.json();
          }

          let contact = await Contact.findOne();
          if (!contact) {
               contact = new Contact();
          }

          if (updateData.title !== undefined) contact.title = updateData.title;
          if (updateData.leftsection !== undefined) contact.leftsection = updateData.leftsection;
          if (updateData.mapimage !== undefined) contact.mapimage = updateData.mapimage;
          if (updateData.relatedBlogs !== undefined) contact.relatedBlogs = updateData.relatedBlogs;

          // Preserve existing hero image if none uploaded and not explicitly cleared
          if (updateData.hero) {
               if (!updateData.hero.image && contact.hero?.image) {
                    updateData.hero.image = contact.hero.image;
               }
               if (!updateData.hero.heroImage && contact.hero?.heroImage) {
                    updateData.hero.heroImage = contact.hero.heroImage;
               }
               if (!updateData.hero.alt && contact.hero?.alt) {
                    updateData.hero.alt = contact.hero.alt;
               }
               contact.hero = updateData.hero;
          }

          await contact.save();
          return NextResponse.json(contact);
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};
