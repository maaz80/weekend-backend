import Terms from "../models/Terms.js";
import connectDB from "../config/db.js";
import { uploadToCloudinary } from "../config/cloudinary.js";
import { NextResponse } from "next/server";
import { triggerFrontendBuild } from "../services/deployService.js";

// GET TERMS & CONDITIONS CONFIGURATION
export const getTerms = async (req) => {
     try {
          await connectDB();
          let terms = await Terms.findOne().lean();
          if (!terms) {
               const newTerms = new Terms({
                    title: "Terms & Conditions",
                    hero: {
                         image: "/images/terms-hero-graphic.svg",
                         heroImage: "/images/terms-hero-graphic.svg",
                         alt: "Terms & Conditions Graphic"
                    },
                    content: "Your terms and conditions text goes here...",
                    relatedBlogs: {
                         title: "Related Blogs",
                         startheading: "Our",
                         midheading: "Latest",
                         endheading: "Articles",
                         description: "Stay updated with the latest trends and stories from our design blog."
                    }
               });
               await newTerms.save();
               terms = newTerms.toObject();
          }
          const response = NextResponse.json(terms);
          return response;
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// UPDATE TERMS & CONDITIONS CONFIGURATION
export const updateTerms = async (req) => {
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
                    console.log("Uploading Terms & Conditions hero graphic...");
                    const url = await uploadToCloudinary(heroImageFile, "terms/hero");
                    if (!updateData.hero) updateData.hero = {};
                    updateData.hero.image = url;
                    updateData.hero.heroImage = url;
                    console.log(`Terms & Conditions hero graphic uploaded: ${url}`);
               }
          } else {
               updateData = await req.json();
          }

          let terms = await Terms.findOne();
          if (!terms) {
               terms = new Terms();
          }

          if (updateData.title !== undefined) terms.title = updateData.title;
          if (updateData.content !== undefined) terms.content = updateData.content;
          if (updateData.relatedBlogs !== undefined) terms.relatedBlogs = updateData.relatedBlogs;

          // Preserve existing hero image if none uploaded and not explicitly cleared
          if (updateData.hero) {
               if (!updateData.hero.image && terms.hero?.image) {
                    updateData.hero.image = terms.hero.image;
               }
               if (!updateData.hero.heroImage && terms.hero?.heroImage) {
                    updateData.hero.heroImage = terms.hero.heroImage;
               }
               if (!updateData.hero.alt && terms.hero?.alt) {
                    updateData.hero.alt = terms.hero.alt;
               }
               terms.hero = updateData.hero;
          }

          await terms.save();
          await triggerFrontendBuild();
          return NextResponse.json(terms);
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};
