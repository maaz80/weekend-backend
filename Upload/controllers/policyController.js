import Policy from "../models/Policy.js";
import connectDB from "../config/db.js";
import { uploadToCloudinary } from "../config/cloudinary.js";
import { NextResponse } from "next/server";
import { triggerFrontendBuild } from "../services/deployService.js";

// GET PRIVACY POLICY CONFIGURATION
export const getPolicy = async (req) => {
     try {
          await connectDB();
          let policy = await Policy.findOne().lean();
          if (!policy) {
               const newPolicy = new Policy({
                    title: "Privacy Policy",
                    hero: {
                         image: "/images/policy-hero-graphic.svg",
                         heroImage: "/images/policy-hero-graphic.svg",
                         alt: "Privacy Policy Graphic"
                    },
                    content: "Your privacy policy text goes here...",
                    relatedBlogs: {
                         title: "Related Blogs",
                         startheading: "Our",
                         midheading: "Latest",
                         endheading: "Articles",
                         description: "Stay updated with the latest trends and stories from our design blog."
                    }
               });
               await newPolicy.save();
               policy = newPolicy.toObject();
          }
          const response = NextResponse.json(policy);
          return response;
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// UPDATE PRIVACY POLICY CONFIGURATION
export const updatePolicy = async (req) => {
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
                    console.log("Uploading Privacy Policy hero graphic...");
                    const url = await uploadToCloudinary(heroImageFile, "policy/hero");
                    if (!updateData.hero) updateData.hero = {};
                    updateData.hero.image = url;
                    updateData.hero.heroImage = url;
                    console.log(`Privacy Policy hero graphic uploaded: ${url}`);
               }
          } else {
               updateData = await req.json();
          }

          let policy = await Policy.findOne();
          if (!policy) {
               policy = new Policy();
          }

          if (updateData.title !== undefined) policy.title = updateData.title;
          if (updateData.content !== undefined) policy.content = updateData.content;
          if (updateData.relatedBlogs !== undefined) policy.relatedBlogs = updateData.relatedBlogs;

          // Preserve existing hero image if none uploaded and not explicitly cleared
          if (updateData.hero) {
               if (!updateData.hero.image && policy.hero?.image) {
                    updateData.hero.image = policy.hero.image;
               }
               if (!updateData.hero.heroImage && policy.hero?.heroImage) {
                    updateData.hero.heroImage = policy.hero.heroImage;
               }
               if (!updateData.hero.alt && policy.hero?.alt) {
                    updateData.hero.alt = policy.hero.alt;
               }
               policy.hero = updateData.hero;
          }

          await policy.save();
          await triggerFrontendBuild();
          return NextResponse.json(policy);
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};
