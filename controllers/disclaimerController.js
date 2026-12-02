import Disclaimer from "../models/Disclaimer.js";
import connectDB from "../config/db.js";
import { uploadToCloudinary } from "../config/cloudinary.js";
import { NextResponse } from "next/server";
import { triggerFrontendBuild } from "../services/deployService.js";

// GET DISCLAIMER CONFIGURATION
export const getDisclaimer = async (req) => {
     try {
          await connectDB();
          let disclaimer = await Disclaimer.findOne().lean();
          if (!disclaimer) {
               const newDisclaimer = new Disclaimer({
                    title: "Disclaimer",
                    hero: {
                         image: "/images/disclaimer-hero-graphic.svg",
                         heroImage: "/images/disclaimer-hero-graphic.svg",
                         alt: "Disclaimer Graphic"
                    },
                    content: "Your disclaimer text goes here...",
                    relatedBlogs: {
                         title: "Related Blogs",
                         startheading: "Our",
                         midheading: "Latest",
                         endheading: "Articles",
                         description: "Stay updated with the latest trends and stories from our design blog."
                    }
               });
               await newDisclaimer.save();
               disclaimer = newDisclaimer.toObject();
          }
          const response = NextResponse.json(disclaimer);
          return response;
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// UPDATE DISCLAIMER CONFIGURATION
export const updateDisclaimer = async (req) => {
     try {
          await connectDB();
          const contentType = req.headers.get("content-type") || "";
          let updateData = {};
          let heroImageFile = null;

          if (contentType.includes("multipart/form-data")) {
               const formData = await req.formData();
               const dataStr = formData.get("data");
               updateData = dataStr ? JSON.parse(dataStr) : {};
               heroImageFile = formData.get("pageHeroImage") || formData.get("heroImage") || formData.get("hero_image");

               if (heroImageFile && typeof heroImageFile === "object" && typeof heroImageFile.arrayBuffer === "function") {
                    console.log("Uploading Disclaimer hero graphic...");
                    const url = await uploadToCloudinary(heroImageFile, "disclaimer/hero");
                    if (!updateData.hero) updateData.hero = {};
                    updateData.hero.image = url;
                    updateData.hero.heroImage = url;
                    console.log(`Disclaimer hero graphic uploaded: ${url}`);
               }
          } else {
               updateData = await req.json();
          }

          let disclaimer = await Disclaimer.findOne();
          if (!disclaimer) {
               disclaimer = new Disclaimer();
          }

          if (updateData.title !== undefined) disclaimer.title = updateData.title;
          if (updateData.content !== undefined) disclaimer.content = updateData.content;
          if (updateData.relatedBlogs !== undefined) disclaimer.relatedBlogs = updateData.relatedBlogs;

          // Preserve existing hero image if none uploaded and not explicitly cleared
          if (updateData.hero) {
               if (!updateData.hero.image && disclaimer.hero?.image) {
                    updateData.hero.image = disclaimer.hero.image;
               }
               if (!updateData.hero.heroImage && disclaimer.hero?.heroImage) {
                    updateData.hero.heroImage = disclaimer.hero.heroImage;
               }
               if (!updateData.hero.alt && disclaimer.hero?.alt) {
                    updateData.hero.alt = disclaimer.hero.alt;
               }
               disclaimer.hero = updateData.hero;
          }

          await disclaimer.save();
          await triggerFrontendBuild();
          return NextResponse.json(disclaimer);
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};
