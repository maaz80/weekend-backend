import HireFromUs from "../models/HireFromUs.js";
import connectDB from "../config/db.js";
import { NextResponse } from "next/server";
import { triggerFrontendBuild } from "../services/deployService.js";
import { uploadToCloudinary } from "../config/cloudinary.js";

const defaultContent = {
     hero: {
          badge: "✓",
          subheading: "HIRE FROM US",
          eyebrow: "HIRE FROM US",
          startheading: "HIRE JOB-READY",
          midheading: "DESIGNERS AT ZERO COST",
          endheading: "",
          heading: "HIRE JOB-READY DESIGNERS AT ZERO COST",
          description: "Curated, portfolio-ready candidates trained on real projects. Tell us the role and we'll shortlist for you.",
          buttonText: "START YOUR JOURNEY",
          buttonLink: "/contact-us",
          image: "/images/hire-from-us-hero-graphic.png",
          backgroundImage: "/images/hire-from-us-hero-graphic.png",
          intro: "Curated, portfolio-ready candidates trained on real projects. Tell us the role and we'll shortlist for you.",
          benefits: [
               "Experience World Class Candidates",
               "Reduce your hiring time by 80%"
          ]
     },
     candidateSearch: {
          eyebrow: "Search the Candidates",
          headingStart: "Find The",
          headingHighlight: "Designer",
          headingEnd: "You Have Been Looking For.",
          roles: ["UI Designer", "UX Designer", "Industrial Designer", "Graphic Designer", "UI UX Designer", "Web Designer"],
          resultMessage: "Candidate search for \"{query}\" is coming soon."
     },
     recruiterBenefits: {
          headingStart: "Why Our Students Are Favored By",
          headingHighlight: "Recruiters",
          description: "Our students have gone on to build successful careers with leading organizations across diverse industries, showcasing the skills, knowledge, and confidence they gained through our programs.",
          benefits: [
               { title: "Lateral hiring at Zero Cost", description: "Build your ideal tech team with skilled professionals at no cost." },
               { title: "Lateral hiring at Zero Cost", description: "Build your ideal tech team with skilled professionals at no cost." },
               { title: "Lateral hiring at Zero Cost", description: "Build your ideal tech team with skilled professionals at no cost." }
          ]
     },
     hiringStats: {
          eyebrow: "Hiring Stats",
          headingStart: "Guaranteed Candidates For Multiple",
          headingHighlight: "Hiring",
          headingEnd: "Needs.",
          chartTitle: "Work Experience",
          experience: [
               { label: "Freshers", value: 18 },
               { label: "0-2 years", value: 22 },
               { label: "2-5 Years", value: 28 },
               { label: "5+ years", value: 32 }
          ]
     },
     candidatePools: {
          eyebrow: "Explore Candidate Pools",
          headingStart: "Explore",
          headingHighlight: "Candidates",
          headingEnd: "Across Skill Pools",
          actionLabel: "Explore Candidates",
          actionHref: "#candidate-search",
          pools: [
               { value: "340+", valueName: "Beginner Designers", description: "Across beginner, intermediate & advanced courses since 2019" },
               { value: "100+", valueName: "Intermediate Designers", description: "Across beginner, intermediate & advanced courses since 2019" },
               { value: "10+", valueName: "Senior Designers", description: "We've been offered bigger. We've always said no. Small is big." },
               { value: "5+", valueName: "Expert Designers", description: "Rated by students post-batch. No anonymous reviews, no inflation." }
          ]
     }
};

export const getHireFromUs = async () => {
     try {
          await connectDB();
          const data = await HireFromUs.findOne().lean();
          if (!data) return NextResponse.json(defaultContent);
          return NextResponse.json({
               ...defaultContent,
               ...data,
               hero: { ...defaultContent.hero, ...data.hero },
               candidateSearch: {
                    ...defaultContent.candidateSearch,
                    ...data.candidateSearch,
                    roles: Array.isArray(data.candidateSearch?.roles) ? data.candidateSearch.roles : defaultContent.candidateSearch.roles
               },
               recruiterBenefits: {
                    ...defaultContent.recruiterBenefits,
                    ...data.recruiterBenefits,
                    benefits: Array.isArray(data.recruiterBenefits?.benefits) ? data.recruiterBenefits.benefits : defaultContent.recruiterBenefits.benefits
               },
               hiringStats: {
                    ...defaultContent.hiringStats,
                    ...data.hiringStats,
                    experience: Array.isArray(data.hiringStats?.experience) ? data.hiringStats.experience : defaultContent.hiringStats.experience
               },
               candidatePools: {
                    ...defaultContent.candidatePools,
                    ...data.candidatePools,
                    pools: Array.isArray(data.candidatePools?.pools) ? data.candidatePools.pools : defaultContent.candidatePools.pools
               }
          });
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

export const updateHireFromUs = async (req) => {
     try {
          await connectDB();
          const contentType = req.headers.get("content-type") || "";
          let updateData;
          let formData = null;

          if (contentType.includes("multipart/form-data")) {
               formData = await req.formData();
               const data = formData.get("data");
               updateData = typeof data === "string" ? JSON.parse(data) : {};
          } else {
               updateData = await req.json();
          }

          let { hero, candidateSearch, recruiterBenefits, hiringStats, candidatePools } = updateData;

          // Safe fallbacks if any section was not provided
          hero = hero || defaultContent.hero;
          candidateSearch = candidateSearch || defaultContent.candidateSearch;
          recruiterBenefits = recruiterBenefits || defaultContent.recruiterBenefits;
          hiringStats = hiringStats || defaultContent.hiringStats;
          candidatePools = candidatePools || defaultContent.candidatePools;

          if (!hero ||
               !candidateSearch || !Array.isArray(candidateSearch.roles) ||
               !recruiterBenefits || !Array.isArray(recruiterBenefits.benefits) ||
               !hiringStats || !Array.isArray(hiringStats.experience) ||
               hiringStats.experience.some((item) => isNaN(Number(item.value)) || Number(item.value) < 0 || Number(item.value) > 100) ||
               hiringStats.experience.reduce((total, item) => total + Number(item.value || 0), 0) > 100 ||
               !candidatePools || !Array.isArray(candidatePools.pools)) {
               return NextResponse.json({ error: "Valid Hire From Us content, including candidate pool cards, is required. Hiring Stats percentages must be between 0 and 100 and total no more than 100%." }, { status: 400 });
          }

          if (hiringStats && Array.isArray(hiringStats.experience)) {
               hiringStats.experience = hiringStats.experience.map(item => ({
                    ...item,
                    value: Number(item.value) || 0
               }));
          }

          if (formData) {
               const heroFile = formData.get("heroImage") || formData.get("hero_image") || formData.get("image");
               if (heroFile) {
                    const uploadedHeroUrl = await uploadToCloudinary(heroFile, "hire-from-us/hero");
                    hero.image = uploadedHeroUrl;
                    hero.backgroundImage = uploadedHeroUrl;
               }
          }

          if (hero) {
               if (hero.image && !hero.backgroundImage) hero.backgroundImage = hero.image;
               if (hero.backgroundImage && !hero.image) hero.image = hero.backgroundImage;
               if (hero.startheading && hero.midheading && !hero.heading) {
                    hero.heading = `${hero.startheading} ${hero.midheading} ${hero.endheading || ""}`.trim();
               }
               if (!Array.isArray(hero.benefits)) {
                    hero.benefits = [];
               }
          }

          const data = await HireFromUs.findOneAndUpdate(
               {},
               { $set: { hero, candidateSearch, recruiterBenefits, hiringStats, candidatePools } },
               { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
          );

          await triggerFrontendBuild();
          return NextResponse.json(data);
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};
