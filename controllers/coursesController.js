import Courses from "../models/Courses.js";
import connectDB from "../config/db.js";
import { uploadToCloudinary } from "../config/cloudinary.js";
import { NextResponse } from "next/server";
import { triggerFrontendBuild } from "../services/deployService.js";

const createSlug = (title) => {
     return title
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9\s-]/g, "") // Keep alphanumeric, spaces, and existing hyphens
          .replace(/\s+/g, "-");
};

// Shared helper to load or initialize the singleton Courses document
const ensureCoursesDocument = async () => {
     await connectDB();
     let courses = await Courses.findOne();
     if (!courses) {
               courses = new Courses({
                    hero: [{
                         startheading: "Explore Our",
                         endheading: "Courses",
                         image: "/images/courses-hero-graphic.png",
                         heroImage: "/images/courses-hero-graphic.png",
                         alt: "Explore Our Courses Graphic"
                    }],
                    course: [
                         {
                              image: "",
                              alt: "Figma UI/UX Masterclass",
                              title: "Figma UI/UX Masterclass",
                              seotitle: "Figma UI/UX Masterclass | Weekend UX",
                              seodescription: "Learn modern UI/UX design practices using Figma. This course covers everything from wireframing to high-fidelity prototyping and design systems.",
                              slug: "figma-ui-ux-masterclass",
                              author: "Jane Doe",
                              startdate: "July 1, 2026",
                              category: "Design",
                              duration: "6 Months",
                              mode: "Online / Offline",
                              batchSize: "10-12 Students",
                              socialProof: [
                                   { iconName: "FaStar", value: "4.9 / 5", name: "Google Rating" },
                                   { iconName: "FaGraduationCap", value: "10,000+", name: "Alumni Trained" },
                                   { iconName: "FaBriefcase", value: "99%", name: "Placement Rate" },
                                   { iconName: "FaTrophy", value: "500+", name: "Hiring Partners" }
                              ],
                              overview: "Learn modern UI/UX design practices using Figma. This course covers everything from wireframing to high-fidelity prototyping and design systems.",
                              promoTitle: "UI UX Design Courses in Delhi at Affordable Fees",
                              promoDescription: "The demand for skilled UI and UX designers has increased rapidly with the rise of digital experiences.\n\nAs a result, UI UX design courses are now more popular than ever. In Delhi, these programs are among the most in-demand career options in today’s time. Our UI/UX design institute has been providing industry-oriented training in these courses since its inception.",
                              promoBenefits: "Training Since 2006, Small Batches for UX Design, Highly Experienced UX Faculty, 99% Hiring Rate, UX/UI Portfolio Development",
                              brochureTitle: "Comprehensive Syllabus for UI UX Design Training",
                              brochureSubtext: "Chart your path to a thriving career as a UI/UX designer. Explore our course brochure for an in-depth look at the syllabus training from the best UI UX Design Institute in Delhi. Download now.",
                              brochurePhones: "+91 9911782350 or +91 9811818122",
                              brochureLink: "https://example.com/brochure.pdf",
                              chapter: [
                                   {
                                        chaptername: "Introduction to Figma",
                                        lessons: [
                                             {
                                                  lessonname: "Figma Interface Tour"
                                             }
                                        ]
                                   }
                              ],
                              shortTerm: {
                                   title: "Short-term UX Design Courses",
                                   description: "Check out the short duration courses for building a strong foundation in UI & UX design.",
                                   items: [
                                        {
                                             title: "Adobe XD Course",
                                             description: "Adobe XD is a superb tool for UI and UX designers. It enables us for excellent designing, prototyping, and team collaborations. Best UX tool for users using Adobe software.",
                                             duration: "DURATION: 01 MONTH",
                                             iconText: "Xd"
                                        },
                                        {
                                             title: "Figma Fundamentals",
                                             description: "Learn how to build responsive layouts, reusable components, dynamic design systems and interactive high fidelity prototypes in Figma.",
                                             duration: "DURATION: 02 WEEKS",
                                             iconText: "Fg"
                                        }
                                   ]
                              },
                              jobRoles: {
                                   tag: "JOB ROLES",
                                   title: "Job Roles After UI/UX Design Course",
                                   description: "Unlock exciting career opportunities with in-demand UI/UX design roles. Plan your path from fundamental skills to industry leadership.",
                                   items: [
                                        {
                                             step: "01",
                                             iconName: "briefcase",
                                             title: "UI/UX Designer",
                                             description: "Design intuitive, user-centered digital interfaces and interactive product experiences using modern design systems and prototyping software.",
                                             keyFocusTitle: "KEY FOCUS AREAS",
                                             keyFocus: "Wireframing, High-Fidelity Prototyping, Design Systems, Mobile & Web Layouts"
                                        },
                                        {
                                             step: "02",
                                             iconName: "chart",
                                             title: "Product Designer",
                                             description: "Lead end-to-end product design processes, bridging user needs, technical capabilities, and core business growth objectives.",
                                             keyFocusTitle: "KEY FOCUS AREAS",
                                             keyFocus: "User Research, Product Strategy, Interaction Design, Cross-Functional Collaboration"
                                        },
                                        {
                                             step: "03",
                                             iconName: "user",
                                             title: "UX Researcher & Strategist",
                                             description: "Conduct usability testing, user interviews, and data-driven analysis to transform insights into user-focused design decisions.",
                                             keyFocusTitle: "KEY FOCUS AREAS",
                                             keyFocus: "Usability Testing, User Interviews, Information Architecture, Persona Mapping"
                                        }
                                   ]
                              }
                         }
                    ],
                    card: {
                         title: "Join Our Learning Platform",
                         description: "Start learning from industry experts and build your career in design.",
                         buttonname: "Get Started"
                    },
                    relatedBlogs: {
                         title: "Related Blogs",
                         startheading: "Our",
                         midheading: "Latest",
                         endheading: "Articles",
                         description: "Read the latest blogs and articles from our industry leaders."
                    },
                    caseStudies: {
                         title: "UX Case Studies by Our Students",
                         description: "Click and explore our students UX projects done in the institute in their courses.",
                         buttonText: "View All Works",
                         items: [
                              {
                                   image: "https://res.cloudinary.com/demo/image/upload/v1312461204/sample.jpg",
                                   alt: "Case Study 1",
                                   link: "#"
                              },
                              {
                                   image: "https://res.cloudinary.com/demo/image/upload/v1312461204/sample.jpg",
                                   alt: "Case Study 2",
                                   link: "#"
                              },
                              {
                                   image: "https://res.cloudinary.com/demo/image/upload/v1312461204/sample.jpg",
                                   alt: "Case Study 3",
                                   link: "#"
                              }
                         ]
                    },
                    careerDomains: {
                         title: "Explore More Career Domains",
                         description: "Discover ADMEC's diverse courses to continuously enhance your skills through diploma programs in various fields.",
                         items: [
                              { name: "Graphic Design", link: "#", iconName: "graphic", color: "#10B981" },
                              { name: "Web Design", link: "#", iconName: "web", color: "#2563EB" },
                              { name: "Post Production", link: "#", iconName: "post", color: "#9333EA" },
                              { name: "Data Analytics", link: "#", iconName: "analytics", color: "#701A75" },
                              { name: "CAD & Architecture", link: "#", iconName: "cad", color: "#854D0E" },
                              { name: "3D Animation", link: "#", iconName: "animation", color: "#0D9488" },
                              { name: "Web Development", link: "#", iconName: "code", color: "#1E3A8A" },
                              { name: "CAD Textile Design", link: "#", iconName: "textile", color: "#D97706" },
                              { name: "Software Development", link: "#", iconName: "software", color: "#16A34A" },
                              { name: "Digital Marketing", link: "#", iconName: "marketing", color: "#0891B2" },
                              { name: "Machine Learning & AI", link: "#", iconName: "ai", color: "#C026D3" },
                              { name: "Video Editing", link: "#", iconName: "video", color: "#DC2626" }
                         ]
                    }
               });
               await courses.save();
          }

          const defaultCaseStudies = {
               title: "UX Case Studies by Our Students",
               description: "Click and explore our students UX projects done in the institute in their courses.",
               buttonText: "View All Works",
               items: [
                    { image: "/images/hero-bg.webp", alt: "Rezeeride Web Ads Creative", link: "#" },
                    { image: "/images/hero-bg.webp", alt: "Photoshop Creative Poster Design", link: "#" },
                    { image: "/images/hero-bg.webp", alt: "Responsive Frontend Layout Project", link: "#" }
               ]
          };

          const defaultCareerDomains = {
               title: "Explore More Career Domains",
               description: "Discover ADMEC's diverse courses to continuously enhance your skills through diploma programs in various fields.",
               items: [
                    { name: "Graphic Design", link: "#", iconName: "graphic", color: "#10B981" },
                    { name: "Web Design", link: "#", iconName: "web", color: "#2563EB" },
                    { name: "Post Production", link: "#", iconName: "post", color: "#9333EA" },
                    { name: "Data Analytics", link: "#", iconName: "analytics", color: "#701A75" },
                    { name: "CAD & Architecture", link: "#", iconName: "cad", color: "#854D0E" },
                    { name: "3D Animation", link: "#", iconName: "animation", color: "#0D9488" },
                    { name: "Web Development", link: "#", iconName: "code", color: "#1E3A8A" },
                    { name: "CAD Textile Design", link: "#", iconName: "textile", color: "#D97706" },
                    { name: "Software Development", link: "#", iconName: "software", color: "#16A34A" },
                    { name: "Digital Marketing", link: "#", iconName: "marketing", color: "#0891B2" },
                    { name: "Machine Learning & AI", link: "#", iconName: "ai", color: "#C026D3" },
                    { name: "Video Editing", link: "#", iconName: "video", color: "#DC2626" }
               ]
          };

          if (!courses.caseStudies || !courses.caseStudies.items || courses.caseStudies.items.length === 0) {
               courses.caseStudies = (courses.course?.[0]?.caseStudies && courses.course[0].caseStudies.items?.length > 0)
                    ? courses.course[0].caseStudies
                    : defaultCaseStudies;
               await courses.save();
          }
          if (!courses.careerDomains || !courses.careerDomains.items || courses.careerDomains.items.length === 0) {
               courses.careerDomains = (courses.course?.[0]?.careerDomains && courses.course[0].careerDomains.items?.length > 0)
                    ? courses.course[0].careerDomains
                    : defaultCareerDomains;
               await courses.save();
          }

          return courses;
};

// GET PUBLIC COURSES PAGE CONFIGURATION (only enabled courses)
export const getCourses = async (req) => {
     try {
          const courses = await ensureCoursesDocument();
          const result = courses.toObject ? courses.toObject() : JSON.parse(JSON.stringify(courses));
          result.course = (result.course || []).filter((c) => c?.enabled !== false);
          return NextResponse.json(result);
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// GET ADMIN COURSES PAGE CONFIGURATION (includes disabled courses)
export const getAdminCourses = async (req) => {
     try {
          const courses = await ensureCoursesDocument();
          return NextResponse.json(courses);
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// TOGGLE ENABLE/DISABLE STATUS FOR A SINGLE COURSE
export const toggleCourseStatus = async (req) => {
     try {
          await connectDB();
          const body = await req.json();
          const { courseId, slug, index, enabled } = body || {};

          const courses = await Courses.findOne();
          if (!courses || !Array.isArray(courses.course) || courses.course.length === 0) {
               return NextResponse.json({ error: "No courses configured" }, { status: 404 });
          }

          let target = null;
          if (courseId) {
               target = courses.course.find((c) => c?._id?.toString() === String(courseId));
          }
          if (!target && slug) {
               target = courses.course.find((c) => c?.slug === slug);
          }
          if (!target && Number.isInteger(index) && index >= 0 && index < courses.course.length) {
               target = courses.course[index];
          }

          if (!target) {
               return NextResponse.json({ error: "Course not found" }, { status: 404 });
          }

          target.enabled = typeof enabled === "boolean" ? enabled : target.enabled === false;
          await courses.save();
          await triggerFrontendBuild("Courses", courses?._id);

          return NextResponse.json({
               success: true,
               enabled: target.enabled,
               course: target,
               courses: courses.course
          });
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// UPDATE COURSES PAGE CONFIGURATION
export const updateCourses = async (req) => {
     try {
          await connectDB();
          const contentType = req.headers.get("content-type") || "";
          
          let updateData = {};

          if (contentType.includes("multipart/form-data")) {
               const formData = await req.formData();
               console.log("--- updateCourses MULTIPART UPLOAD ---");
               console.log("Incoming Content-Type:", contentType);
               console.log("FormData Keys:", Array.from(formData.keys()));
               
               const dataStr = formData.get("data");
               updateData = dataStr ? JSON.parse(dataStr) : {};
               console.log("Parsed updateData Courses Count:", updateData.course?.length);
               
               // Handle course images
               if (updateData.course && Array.isArray(updateData.course)) {
                    for (let i = 0; i < updateData.course.length; i++) {
                         // Course Image
                         const imageFile = formData.get(`courseImage_${i}`);
                         if (imageFile) {
                              console.log(`Uploading course image for index ${i}...`);
                              updateData.course[i].image = await uploadToCloudinary(imageFile, "courses/images");
                              console.log(`Course image uploaded successfully: ${updateData.course[i].image}`);
                         }

                         // Course Hero Graphic Image
                          const heroImageFile = formData.get(`courseHeroImage_${i}`) || formData.get(`course_${i}_heroImage`);
                          if (heroImageFile) {
                               console.log(`Uploading course hero image for index ${i}...`);
                               updateData.course[i].heroImage = await uploadToCloudinary(heroImageFile, "courses/hero");
                               console.log(`Course hero image uploaded successfully: ${updateData.course[i].heroImage}`);
                          }

                          const certificationImageFile = formData.get(`course_${i}_certificationImage`);
                         if (certificationImageFile && typeof certificationImageFile === "object" && typeof certificationImageFile.arrayBuffer === "function") {
                              updateData.course[i].certificationImage = await uploadToCloudinary(certificationImageFile, "courses/certifications");
                         }

                         // Case studies images
                         if (updateData.course[i].caseStudies && Array.isArray(updateData.course[i].caseStudies.items)) {
                              for (let j = 0; j < updateData.course[i].caseStudies.items.length; j++) {
                                   const caseStudyFile = formData.get(`course_${i}_caseStudy_${j}`);
                                   if (caseStudyFile) {
                                        console.log(`Uploading case study image for course ${i}, item ${j}...`);
                                        updateData.course[i].caseStudies.items[j].image = await uploadToCloudinary(caseStudyFile, "courses/casestudies");
                                        console.log(`Case study image uploaded successfully: ${updateData.course[i].caseStudies.items[j].image}`);
                                   }
                              }
                         }

                         // Short-term course card images
                         if (updateData.course[i].shortTerm && Array.isArray(updateData.course[i].shortTerm.items)) {
                              for (let j = 0; j < updateData.course[i].shortTerm.items.length; j++) {
                                   const shortTermFile = formData.get(`course_${i}_shortTerm_${j}`);
                                   if (shortTermFile) {
                                        console.log(`Uploading short term card image for course ${i}, item ${j}...`);
                                        updateData.course[i].shortTerm.items[j].image = await uploadToCloudinary(shortTermFile, "courses/shortterm");
                                        console.log(`Short term card image uploaded successfully: ${updateData.course[i].shortTerm.items[j].image}`);
                                   }
                              }
                         }

                         // Trainer profile images
                         if (updateData.course[i].trainers && Array.isArray(updateData.course[i].trainers.items)) {
                              for (let j = 0; j < updateData.course[i].trainers.items.length; j++) {
                                   const trainerFile = formData.get(`course_${i}_trainer_${j}`);
                                   if (trainerFile && typeof trainerFile === "object" && typeof trainerFile.arrayBuffer === "function") {
                                        console.log(`Uploading trainer image for course ${i}, item ${j}...`);
                                        updateData.course[i].trainers.items[j].image = await uploadToCloudinary(trainerFile, "courses/trainers");
                                        console.log(`Trainer image uploaded successfully: ${updateData.course[i].trainers.items[j].image}`);
                                   }
                              }
                         }

                         // Hiring partner logo images
                         if (updateData.course[i].hiringPartners && Array.isArray(updateData.course[i].hiringPartners.items)) {
                              for (let j = 0; j < updateData.course[i].hiringPartners.items.length; j++) {
                                   const partnerFile = formData.get(`course_${i}_hiringPartner_${j}`);
                                   if (partnerFile && typeof partnerFile === "object" && typeof partnerFile.arrayBuffer === "function") {
                                        console.log(`Uploading hiring partner image for course ${i}, item ${j}...`);
                                        updateData.course[i].hiringPartners.items[j].image = await uploadToCloudinary(partnerFile, "courses/hiringpartners");
                                        console.log(`Hiring partner image uploaded successfully: ${updateData.course[i].hiringPartners.items[j].image}`);
                                   }
                              }
                         }

                         // Course videos & thumbnails
                         if (updateData.course[i].videos && Array.isArray(updateData.course[i].videos)) {
                              for (let j = 0; j < updateData.course[i].videos.length; j++) {
                                   const videoFile = formData.get(`course_${i}_video_${j}`);
                                   if (videoFile && typeof videoFile === "object" && typeof videoFile.arrayBuffer === "function") {
                                        console.log(`Uploading video file for course ${i}, item ${j}...`);
                                        updateData.course[i].videos[j].video = await uploadToCloudinary(videoFile, "courses/videos");
                                   }
                                   const videoThumbFile = formData.get(`course_${i}_videoThumb_${j}`);
                                   if (videoThumbFile && typeof videoThumbFile === "object" && typeof videoThumbFile.arrayBuffer === "function") {
                                        console.log(`Uploading video thumbnail for course ${i}, item ${j}...`);
                                        updateData.course[i].videos[j].thumbnail = await uploadToCloudinary(videoThumbFile, "courses/videothumbnails");
                                   }
                              }
                         }
                    }
               }

               // Handle global case study image uploads if present
               // Handle Courses page hero graphic upload if present
               const pageHeroImageFile = formData.get("pageHeroImage") || formData.get("heroImage") || formData.get("hero_image");
               if (pageHeroImageFile && typeof pageHeroImageFile === "object" && typeof pageHeroImageFile.arrayBuffer === "function") {
                    console.log("Uploading Courses page hero graphic...");
                    const uploadedHeroUrl = await uploadToCloudinary(pageHeroImageFile, "courses/hero");
                    if (!updateData.hero || !Array.isArray(updateData.hero)) {
                         updateData.hero = [{}];
                    }
                    if (!updateData.hero[0]) {
                         updateData.hero[0] = {};
                    }
                    updateData.hero[0].image = uploadedHeroUrl;
                    updateData.hero[0].heroImage = uploadedHeroUrl;
                    console.log(`Courses page hero graphic uploaded: ${uploadedHeroUrl}`);
               }

               if (updateData.caseStudies && Array.isArray(updateData.caseStudies.items)) {
                    for (let j = 0; j < updateData.caseStudies.items.length; j++) {
                         const caseStudyFile = formData.get(`globalCaseStudy_${j}`) || formData.get(`caseStudy_${j}`);
                         if (caseStudyFile) {
                              console.log(`Uploading global case study image ${j}...`);
                              updateData.caseStudies.items[j].image = await uploadToCloudinary(caseStudyFile, "courses/casestudies");
                         }
                    }
               }
          } else {
               updateData = await req.json();
          }

          // Auto-generate missing slugs in updateData.course
          if (updateData.course && Array.isArray(updateData.course)) {
               updateData.course = updateData.course.map(c => {
                    if (c.title && !c.slug) {
                         c.slug = createSlug(c.title);
                    } else if (c.slug) {
                         c.slug = createSlug(c.slug);
                    }
                    return c;
               });
          }

          let courses = await Courses.findOne();
          if (!courses) {
               courses = new Courses();
          }

          // Preserve existing hero image if none uploaded and not explicitly cleared
          if (updateData.hero && Array.isArray(updateData.hero) && updateData.hero[0]) {
               if (!updateData.hero[0].image && courses.hero?.[0]?.image) {
                    updateData.hero[0].image = courses.hero[0].image;
               }
               if (!updateData.hero[0].heroImage && courses.hero?.[0]?.heroImage) {
                    updateData.hero[0].heroImage = courses.hero[0].heroImage;
               }
               if (!updateData.hero[0].alt && courses.hero?.[0]?.alt) {
                    updateData.hero[0].alt = courses.hero[0].alt;
               }
          }

          if (updateData.hero !== undefined) courses.hero = updateData.hero;
          if (updateData.course !== undefined) courses.course = updateData.course;
          if (updateData.card !== undefined) courses.card = updateData.card;
          if (updateData.relatedBlogs !== undefined) courses.relatedBlogs = updateData.relatedBlogs;
          if (updateData.caseStudies !== undefined) courses.caseStudies = updateData.caseStudies;
          if (updateData.careerDomains !== undefined) courses.careerDomains = updateData.careerDomains;

          await courses.save();
          await triggerFrontendBuild("Courses", courses?._id);
          return NextResponse.json(courses);
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// GET SINGLE COURSE BY SLUG / ID (from the list of courses)
export const getCourseBySlug = async (req, { params }) => {
     try {
          await connectDB();
          const { idOrSlug } = await params;
          const coursesPage = await Courses.findOne();
          
          const allCourses = coursesPage?.course || [];
          if (!coursesPage || allCourses.length === 0) {
               return NextResponse.json({ error: "No courses configured" }, { status: 404 });
          }

          // Do not expose explicitly disabled courses on the public endpoint
          const exactMatch = allCourses.find(c => c.slug === idOrSlug || (c._id && c._id.toString() === idOrSlug));
          if (exactMatch && exactMatch.enabled === false) {
               return NextResponse.json({ error: "Course not found" }, { status: 404 });
          }

          const enabledCourses = allCourses.filter(c => c?.enabled !== false);
          if (enabledCourses.length === 0) {
               return NextResponse.json({ error: "No courses configured" }, { status: 404 });
          }

          // Search in enabled courses array by slug or _id
          let courseItem = enabledCourses.find(c => c.slug === idOrSlug || (c._id && c._id.toString() === idOrSlug));

          if (!courseItem && idOrSlug) {
               const cleanSlug = idOrSlug.toLowerCase().replace(/[^a-z0-9]/g, "");
               courseItem = enabledCourses.find(c => {
                    const cSlug = (c.slug || "").toLowerCase().replace(/[^a-z0-9]/g, "");
                    const cTitle = (c.title || "").toLowerCase().replace(/[^a-z0-9]/g, "");
                    return (cSlug && (cSlug.includes(cleanSlug) || cleanSlug.includes(cSlug))) ||
                           (cTitle && (cTitle.includes(cleanSlug) || cleanSlug.includes(cTitle)));
               });
          }

          // Fallback to first enabled course if requested slug is not found
          if (!courseItem) {
               courseItem = enabledCourses[0];
          }

          const result = courseItem.toObject ? courseItem.toObject() : JSON.parse(JSON.stringify(courseItem));
          result.caseStudies = (coursesPage.caseStudies && coursesPage.caseStudies.items && coursesPage.caseStudies.items.length > 0)
               ? coursesPage.caseStudies
               : result.caseStudies;
          result.careerDomains = (coursesPage.careerDomains && coursesPage.careerDomains.items && coursesPage.careerDomains.items.length > 0)
               ? coursesPage.careerDomains
               : result.careerDomains;

          return NextResponse.json(result);
     } catch (error) {
          return NextResponse.json({ error: error.message }, { status: 500 });
     }
};
