import Blog from "../models/Blog.js";
import connectDB from "../config/db.js";
import { uploadToCloudinary } from "../config/cloudinary.js";
import { NextResponse } from "next/server";
import { triggerFrontendBuild } from "../services/deployService.js";

// Slug generator
const createSlug = (title) => {
     return title
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9\s-]/g, "") // Keep alphanumeric, spaces, and existing hyphens
          .replace(/\s+/g, "-");
};

// GET BLOG PAGE CONFIGURATION / ALL BLOGS
export const getBlogs = async (req) => {
     try {
          await connectDB();
          let blogPage = await Blog.findOne().lean();
          if (!blogPage) {
               const newBlogPage = new Blog({
                    hero: {
                         starttitle: "Our Latest",
                         endtitle: "Blogs",
                         image: "/images/blogs-hero-graphic.png",
                         heroImage: "/images/blogs-hero-graphic.png",
                         alt: "Our Latest Blogs Graphic"
                    },
                    featuredblogs: {
                         starttitle: "Featured",
                         endtitle: "Stories"
                    },
                    blogs: [
                         {
                              image: "",
                              alt: "Getting Started with UI/UX",
                              title: "Getting Started with UI/UX",
                              seotitle: "Getting Started with UI/UX | Weekend UX",
                              seodescription: "A comprehensive guide to starting your career in UI/UX design.",
                              slug: "getting-started-with-ui-ux",
                              date: "June 19, 2026",
                              read: "5 min read",
                              content: [
                                   { data: "Design is not just what it looks like and feels like. Design is how it works." },
                                   { data: "In this article, we explore the fundamentals of user experience and user interface design..." }
                              ]
                         }
                    ]
               });
               await newBlogPage.save();
               blogPage = newBlogPage.toObject();
          }
          const response = NextResponse.json(blogPage);
          // response.headers.set("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
          return response;
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// UPDATE BLOG PAGE CONFIGURATION (GLOBAL)
export const updateBlogPage = async (req) => {
     try {
          await connectDB();
          const contentType = req.headers.get("content-type") || "";
          
          let updateData = {};

          if (contentType.includes("multipart/form-data")) {
               const formData = await req.formData();
               const dataStr = formData.get("data");
               updateData = dataStr ? JSON.parse(dataStr) : {};
               
               // Handle images in the blogs list
               if (updateData.blogs && Array.isArray(updateData.blogs)) {
                    for (let i = 0; i < updateData.blogs.length; i++) {
                         const imageFile = formData.get(`blogImage_${i}`);
                         if (imageFile) {
                              updateData.blogs[i].image = await uploadToCloudinary(imageFile, "blogs");
                         }

                         const heroImageFile = formData.get(`blogHeroImage_${i}`) || formData.get(`blog_${i}_heroImage`);
                         if (heroImageFile) {
                              updateData.blogs[i].heroImage = await uploadToCloudinary(heroImageFile, "blogs/hero");
                         }
                         
                         // Generate slug if not present
                         if (updateData.blogs[i].title && !updateData.blogs[i].slug) {
                              updateData.blogs[i].slug = createSlug(updateData.blogs[i].title);
                         } else if (updateData.blogs[i].slug) {
                              updateData.blogs[i].slug = createSlug(updateData.blogs[i].slug);
                         }
                    }
               }
               if (updateData.authorTemplates && Array.isArray(updateData.authorTemplates)) {
                    for (let i = 0; i < updateData.authorTemplates.length; i++) {
                         const avatarFile = formData.get(`templateAvatar_${i}`);
                         if (avatarFile) {
                              const avatarUrl = await uploadToCloudinary(avatarFile, "blog-authors");
                              if (!avatarUrl) {
                                   throw new Error(`Author image upload failed for template ${i + 1}: Cloudinary returned no image URL.`);
                              }
                              updateData.authorTemplates[i].avatar = avatarUrl;
                         }
                    }
               }
               if (updateData.reviewerTemplates && Array.isArray(updateData.reviewerTemplates)) {
                    for (let i = 0; i < updateData.reviewerTemplates.length; i++) {
                         const avatarFile = formData.get(`templateReviewerAvatar_${i}`) || formData.get(`reviewerTemplateAvatar_${i}`);
                         if (avatarFile) {
                              const avatarUrl = await uploadToCloudinary(avatarFile, "blog-reviewers");
                              if (!avatarUrl) {
                                   throw new Error(`Reviewer image upload failed for template ${i + 1}: Cloudinary returned no image URL.`);
                              }
                              updateData.reviewerTemplates[i].avatar = avatarUrl;
                         }
                    }
               }

               // Handle Blogs page hero graphic upload if present
               const pageHeroImageFile = formData.get("pageHeroImage") || formData.get("heroImage") || formData.get("hero_image");
               if (pageHeroImageFile && typeof pageHeroImageFile === "object" && typeof pageHeroImageFile.arrayBuffer === "function") {
                    console.log("Uploading Blogs page hero graphic...");
                    const uploadedHeroUrl = await uploadToCloudinary(pageHeroImageFile, "blogs/hero");
                    if (!updateData.hero) updateData.hero = {};
                    updateData.hero.image = uploadedHeroUrl;
                    updateData.hero.heroImage = uploadedHeroUrl;
                    console.log(`Blogs page hero graphic uploaded: ${uploadedHeroUrl}`);
               }
          } else {
               updateData = await req.json();
               if (updateData.blogs && Array.isArray(updateData.blogs)) {
                    for (let i = 0; i < updateData.blogs.length; i++) {
                         if (updateData.blogs[i].title && !updateData.blogs[i].slug) {
                              updateData.blogs[i].slug = createSlug(updateData.blogs[i].title);
                         } else if (updateData.blogs[i].slug) {
                              updateData.blogs[i].slug = createSlug(updateData.blogs[i].slug);
                         }
                    }
               }
          }

          let blogPage = await Blog.findOne();
          if (!blogPage) {
               blogPage = new Blog();
          }

          // Preserve existing hero image if none uploaded and not explicitly cleared
          if (updateData.hero) {
               if (!updateData.hero.image && blogPage.hero?.image) {
                    updateData.hero.image = blogPage.hero.image;
               }
               if (!updateData.hero.heroImage && blogPage.hero?.heroImage) {
                    updateData.hero.heroImage = blogPage.hero.heroImage;
               }
               if (!updateData.hero.alt && blogPage.hero?.alt) {
                    updateData.hero.alt = blogPage.hero.alt;
               }
          }

          if (updateData.hero !== undefined) blogPage.hero = updateData.hero;
          if (updateData.featuredblogs !== undefined) blogPage.featuredblogs = updateData.featuredblogs;
          if (updateData.authorTemplates !== undefined) {
               blogPage.authorTemplates = updateData.authorTemplates;
               blogPage.markModified("authorTemplates");
          }
          if (updateData.reviewerTemplates !== undefined) {
               blogPage.reviewerTemplates = updateData.reviewerTemplates;
               blogPage.markModified("reviewerTemplates");
          }
          if (updateData.blogs !== undefined) blogPage.blogs = updateData.blogs;

          await blogPage.save();
          await triggerFrontendBuild("Blog", blogPage?._id);
          return NextResponse.json(blogPage);
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// GET SINGLE BLOG BY SLUG / ID (from the list of blogs)
export const getBlogBySlug = async (req, { params }) => {
     try {
          await connectDB();
          const { idOrSlug } = await params;
          const blogPage = await Blog.findOne().select("blogs").lean();
          
          if (!blogPage) {
               return NextResponse.json({ error: "No blogs configured" }, { status: 404 });
          }

          // Search in blogs array by slug or _id
          const blog = blogPage.blogs.find(b => b.slug === idOrSlug || (b._id && b._id.toString() === idOrSlug));

          if (!blog) {
               return NextResponse.json({ error: "Blog not found" }, { status: 404 });
          }

          const response = NextResponse.json(blog);
          // response.headers.set("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
          return response;
     } catch (error) {
          return NextResponse.json({ error: error.message }, { status: 500 });
     }
};

// CREATE INDIVIDUAL BLOG (POST /api/blogs)
export const createBlog = async (req) => {
     try {
          await connectDB();
          const formData = await req.formData();
          
          const title = formData.get("title");
          const alt = formData.get("alt");
          const seotitle = formData.get("seotitle");
          const seodescription = formData.get("seodescription");
          const date = formData.get("date");
          const read = formData.get("read");
          
          // Content is sent as serialized JSON array of { data: String }
          const contentStr = formData.get("content");
          const content = contentStr ? JSON.parse(contentStr) : [];

          const keyTakeawaysStr = formData.get("keyTakeaways");
          const keyTakeaways = keyTakeawaysStr
               ? JSON.parse(keyTakeawaysStr).map(item => String(item).trim()).filter(Boolean)
               : [];

          // FAQ is sent as serialized JSON object containing meta and items
          const faqStr = formData.get("faq");
          const faq = faqStr ? JSON.parse(faqStr) : { title: "", startheading: "", midheading: "", endheading: "", description: "", items: [] };

          // Author is sent as serialized JSON object
          const authorStr = formData.get("author");
          const author = authorStr ? JSON.parse(authorStr) : {};
          const authorAvatarFile = formData.get("authorAvatar");
          if (authorAvatarFile) {
               const avatarUrl = await uploadToCloudinary(authorAvatarFile, "blog-authors");
               if (!avatarUrl) {
                    throw new Error("Author avatar upload failed: Cloudinary returned no image URL.");
               }
               author.avatar = avatarUrl;
          }

          // Reviewer is sent as serialized JSON object
          const reviewerStr = formData.get("reviewer");
          const reviewer = reviewerStr ? JSON.parse(reviewerStr) : {};
          const reviewerAvatarFile = formData.get("reviewerAvatar");
          if (reviewerAvatarFile) {
               const avatarUrl = await uploadToCloudinary(reviewerAvatarFile, "blog-reviewers");
               if (!avatarUrl) {
                    throw new Error("Reviewer avatar upload failed: Cloudinary returned no image URL.");
               }
               reviewer.avatar = avatarUrl;
          }
          
          const imageFile = formData.get("image");
          let imageUrl = "";
          if (imageFile) {
               imageUrl = await uploadToCloudinary(imageFile, "blogs");
          }

          const heroImageFile = formData.get("heroImage");
          let heroImageUrl = formData.get("heroImageUrl") || "";
          if (heroImageFile && typeof heroImageFile === "object" && typeof heroImageFile.arrayBuffer === "function") {
               heroImageUrl = await uploadToCloudinary(heroImageFile, "blogs/hero");
          }

          const category = formData.get("category") || "UI UX DESIGN";
          const badge = formData.get("badge") || "✓";
          const heroStartHeading = formData.get("heroStartHeading") || "";
          const heroMidHeading = formData.get("heroMidHeading") || "";
          const overview = formData.get("overview") || "";
          const buttonText = formData.get("buttonText") || "READ ARTICLE";

          const options = { month: 'short', day: 'numeric', year: 'numeric' };
          author.updatedDate = `Updated ${new Date().toLocaleDateString('en-US', options)}`;
          // Slug generation
          const customSlug = formData.get("slug");
          const baseSlug = customSlug ? createSlug(customSlug) : createSlug(title);
          
          let blogPage = await Blog.findOne();
          if (!blogPage) {
               blogPage = new Blog({
                    hero: { starttitle: "Our Latest", endtitle: "Blogs" },
                    featuredblogs: { starttitle: "Featured", endtitle: "Stories" },
                    blogs: []
               });
          }

          // Ensure slug uniqueness inside array
          let slug = baseSlug;
          let count = 1;
          while (blogPage.blogs.some(b => b.slug === slug)) {
               slug = `${baseSlug}-${count++}`;
          }

          const featuredVal = formData.get("featured");
          const featured = featuredVal === "true" || featuredVal === true;

          const schemasStr = formData.get("schemas");
          const schemas = schemasStr ? JSON.parse(schemasStr) : [];

          const newBlogItem = {
               image: imageUrl,
               heroImage: heroImageUrl,
               category: category,
               badge: badge,
               heroStartHeading: heroStartHeading,
               heroMidHeading: heroMidHeading,
               overview: overview,
               buttonText: buttonText,
               alt: alt || title,
               title,
               seotitle: seotitle || title,
               seodescription: seodescription || (content.length > 0 ? content[0].data?.slice(0, 150) : ""),
               slug,
               date: date || new Date().toLocaleDateString(),
               read: read || "5 min read",
               content: content,
               keyTakeaways: keyTakeaways,
               featured: featured,
               faq: faq,
               author: author,
               reviewer: reviewer,
               schemas: schemas
          };

          blogPage.blogs.push(newBlogItem);
          await blogPage.save();

          // Return the newly created blog item (with its assigned _id)
          const createdBlog = blogPage.blogs[blogPage.blogs.length - 1];
          await triggerFrontendBuild("Blog", createdBlog?._id);
          return NextResponse.json(createdBlog);
     } catch (error) {
          return NextResponse.json({ error: error.message }, { status: 500 });
     }
};

// UPDATE INDIVIDUAL BLOG BY SLUG / ID (PUT /api/blogs/[idOrSlug])
export const updateBlog = async (req, { params }) => {
     try {
          await connectDB();
          const { idOrSlug } = await params;
          const formData = await req.formData();
          
          let blogPage = await Blog.findOne();
          if (!blogPage) {
               return NextResponse.json({ error: "No blogs configured" }, { status: 404 });
          }

          // Find index of the blog post
          const blogIndex = blogPage.blogs.findIndex(b => b.slug === idOrSlug || (b._id && b._id.toString() === idOrSlug));
          if (blogIndex === -1) {
               return NextResponse.json({ error: "Blog not found" }, { status: 404 });
          }

          const existingBlog = blogPage.blogs[blogIndex];

          // Read fields from formData
          const title = formData.get("title");
          const alt = formData.get("alt");
          const seotitle = formData.get("seotitle");
          const seodescription = formData.get("seodescription");
          const date = formData.get("date");
          const read = formData.get("read");
          
          const contentStr = formData.get("content");
          if (contentStr) {
               existingBlog.content = JSON.parse(contentStr);
          }

          const keyTakeawaysStr = formData.get("keyTakeaways");
          if (keyTakeawaysStr !== null && keyTakeawaysStr !== undefined) {
               existingBlog.keyTakeaways = JSON.parse(keyTakeawaysStr)
                    .map(item => String(item).trim())
                    .filter(Boolean);
          }

          const faqStr = formData.get("faq");
          if (faqStr) {
               existingBlog.faq = JSON.parse(faqStr);
          }

          const schemasStr = formData.get("schemas");
          if (schemasStr) {
               existingBlog.schemas = JSON.parse(schemasStr);
          }

          const authorStr = formData.get("author");
          if (authorStr) {
               const author = JSON.parse(authorStr);
               const existingAuthor = existingBlog.author?.toObject?.() || existingBlog.author || {};
               existingBlog.author = { ...existingAuthor, ...author };
          }
          const authorAvatarFile = formData.get("authorAvatar");
          if (authorAvatarFile) {
               const avatarUrl = await uploadToCloudinary(authorAvatarFile, "blog-authors");
               if (!avatarUrl) {
                    throw new Error("Author avatar upload failed: Cloudinary returned no image URL.");
               }
               existingBlog.author = {
                    ...(existingBlog.author?.toObject?.() || existingBlog.author || {}),
                    avatar: avatarUrl
               };
          }

          const reviewerStr = formData.get("reviewer");
          if (reviewerStr) {
               const reviewer = JSON.parse(reviewerStr);
               const existingReviewer = existingBlog.reviewer?.toObject?.() || existingBlog.reviewer || {};
               existingBlog.reviewer = { ...existingReviewer, ...reviewer };
          }
          const reviewerAvatarFile = formData.get("reviewerAvatar");
          if (reviewerAvatarFile) {
               const avatarUrl = await uploadToCloudinary(reviewerAvatarFile, "blog-reviewers");
               if (!avatarUrl) {
                    throw new Error("Reviewer avatar upload failed: Cloudinary returned no image URL.");
               }
               existingBlog.reviewer = {
                    ...(existingBlog.reviewer?.toObject?.() || existingBlog.reviewer || {}),
                    avatar: avatarUrl
               };
          }

          // Automatically set/update the updatedDate to current date (e.g. Jul 30, 2026)
          if (!existingBlog.author) existingBlog.author = {};
          const options = { month: 'short', day: 'numeric', year: 'numeric' };
          existingBlog.author.updatedDate = `Updated ${new Date().toLocaleDateString('en-US', options)}`;
          
          if (title) existingBlog.title = title;
          if (alt !== null && alt !== undefined) existingBlog.alt = alt;
          if (seotitle !== null && seotitle !== undefined) existingBlog.seotitle = seotitle;
          if (seodescription !== null && seodescription !== undefined) existingBlog.seodescription = seodescription;
          if (date) existingBlog.date = date;
          if (read) existingBlog.read = read;

          const featuredVal = formData.get("featured");
          if (featuredVal !== null && featuredVal !== undefined) {
               existingBlog.featured = featuredVal === "true" || featuredVal === true;
          }

          // Handle slug update if custom slug or title changes
          const customSlug = formData.get("slug");
          if (customSlug) {
               const baseSlug = createSlug(customSlug);
               let slug = baseSlug;
               let count = 1;
               while (blogPage.blogs.some((b, idx) => idx !== blogIndex && b.slug === slug)) {
                    slug = `${baseSlug}-${count++}`;
               }
               existingBlog.slug = slug;
          } else if (title) {
               const baseSlug = createSlug(title);
               let slug = baseSlug;
               let count = 1;
               while (blogPage.blogs.some((b, idx) => idx !== blogIndex && b.slug === slug)) {
                    slug = `${baseSlug}-${count++}`;
               }
               existingBlog.slug = slug;
          }

          const imageFile = formData.get("image");
          if (imageFile) {
               existingBlog.image = await uploadToCloudinary(imageFile, "blogs");
          }

          const heroImageFile = formData.get("heroImage");
          if (heroImageFile && typeof heroImageFile === "object" && typeof heroImageFile.arrayBuffer === "function") {
               existingBlog.heroImage = await uploadToCloudinary(heroImageFile, "blogs/hero");
          } else {
               const heroImageUrl = formData.get("heroImageUrl");
               if (heroImageUrl !== null && heroImageUrl !== undefined) {
                    existingBlog.heroImage = heroImageUrl;
               }
          }

          const category = formData.get("category");
          if (category !== null && category !== undefined) existingBlog.category = category;

          const badge = formData.get("badge");
          if (badge !== null && badge !== undefined) existingBlog.badge = badge;

          const heroStartHeading = formData.get("heroStartHeading");
          if (heroStartHeading !== null && heroStartHeading !== undefined) existingBlog.heroStartHeading = heroStartHeading;

          const heroMidHeading = formData.get("heroMidHeading");
          if (heroMidHeading !== null && heroMidHeading !== undefined) existingBlog.heroMidHeading = heroMidHeading;

          const overview = formData.get("overview");
          if (overview !== null && overview !== undefined) existingBlog.overview = overview;

          const buttonText = formData.get("buttonText");
          if (buttonText !== null && buttonText !== undefined) existingBlog.buttonText = buttonText;

          // Mark nested array path as modified
          blogPage.markModified('blogs');
          blogPage.markModified(`blogs.${blogIndex}.keyTakeaways`);
          blogPage.markModified(`blogs.${blogIndex}.author`);
          blogPage.markModified(`blogs.${blogIndex}.reviewer`);
          await blogPage.save();

          await triggerFrontendBuild("Blog", blogPage.blogs[blogIndex]?._id);
          return NextResponse.json(blogPage.blogs[blogIndex]);
     } catch (error) {
          return NextResponse.json({ error: error.message }, { status: 500 });
     }
};

// DELETE INDIVIDUAL BLOG BY SLUG / ID (DELETE /api/blogs/[idOrSlug])
export const deleteBlog = async (req, { params }) => {
     try {
          await connectDB();
          const { idOrSlug } = await params;
          let blogPage = await Blog.findOne();
          if (!blogPage) {
               return NextResponse.json({ error: "No blogs configured" }, { status: 404 });
          }

          const blogIndex = blogPage.blogs.findIndex(b => b.slug === idOrSlug || (b._id && b._id.toString() === idOrSlug));
          if (blogIndex === -1) {
               return NextResponse.json({ error: "Blog not found" }, { status: 404 });
          }

          blogPage.blogs.splice(blogIndex, 1);
          await blogPage.save();

          await triggerFrontendBuild("Blog", idOrSlug);
          return NextResponse.json({ message: "Blog post deleted successfully" });
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};