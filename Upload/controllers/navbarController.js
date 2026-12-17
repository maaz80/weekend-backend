import Navbar from "../models/Navbar.js";
import connectDB from "../config/db.js";
import { uploadToCloudinary } from "../config/cloudinary.js";
import { NextResponse } from "next/server";
import { triggerFrontendBuild } from "../services/deployService.js";

// GET NAVBAR SETTINGS
export const getNavbar = async (req) => {
     try {
          await connectDB();
          let navbar = await Navbar.findOne();
          if (!navbar) {
               navbar = new Navbar({
                    logo: {
                         image: "",
                         alt: "Weekend UX Logo"
                    },
                    searchPlaceholder: "Search courses...",
                    dropdownName: "Courses",
                    loginButtonName: "Sign In",
                    mainLinks: [
                         { label: "Home", href: "/" },
                         { label: "About Us", href: "/about-us" },
                         { label: "Blogs", href: "/blog" },
                         { label: "Contact Us", href: "/contact-us" }
                    ],
                    topBar: {
                         enabled: true,
                         phone: "+91 9599272764",
                         email: "info@weekendux.in",
                         socials: [
                              { icon: "SiFacebook", platform: "facebook", path: "https://www.facebook.com/weekendux/" },
                              { icon: "FaInstagram", platform: "instagram", path: "https://www.instagram.com/weekendux1/" },
                              { icon: "FaLinkedinIn", platform: "linkedin", path: "https://www.linkedin.com/in/weekend-ux-7b03212a8/" },
                              { icon: "SiYoutube", platform: "youtube", path: "https://www.youtube.com/" },
                              { icon: "FaXTwitter", platform: "x", path: "https://x.com/" }
                         ]
                    },
                     moreItems: {
                          title: "More",
                          dropdown_items: [
                               {
                                    title: "AI Tools & Models",
                                    items: [
                                         { name: "ChatGPT", link: "#" },
                                         { name: "Midjourney", link: "#" }
                                    ]
                               },
                               {
                                    title: "Learning Paths",
                                    items: [
                                         { name: "UI Design", link: "#" },
                                         { name: "UX Research", link: "#" }
                                    ]
                               }
                          ]
                     }
               });
               await navbar.save();
          }
          const response = NextResponse.json(navbar);
          // response.headers.set("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
          return response;
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};

// UPDATE NAVBAR SETTINGS
export const updateNavbar = async (req) => {
     try {
          await connectDB();
          const formData = await req.formData();

          const searchPlaceholder = formData.get("searchPlaceholder");
          const dropdownName = formData.get("dropdownName");
          const loginButtonName = formData.get("loginButtonName");
          const logoAlt = formData.get("logoAlt") || formData.get("alt");
          const logoFile = formData.get("logoImage") || formData.get("image");
          const moreItemsStr = formData.get("moreItems");
          const authDecorativeImageFile = formData.get("authDecorativeImage");
          const authMobileDecorativeImageFile = formData.get("authMobileDecorativeImage");
          const authSignupDecorativeImageFile = formData.get("authSignupDecorativeImage");
          const authSignupMobileDecorativeImageFile = formData.get("authSignupMobileDecorativeImage");
          const topBarStr = formData.get("topBar");
          const mainLinksStr = formData.get("mainLinks");

          let navbar = await Navbar.findOne();
          if (!navbar) {
               navbar = new Navbar();
          }

          if (searchPlaceholder !== null && searchPlaceholder !== undefined) navbar.searchPlaceholder = searchPlaceholder;
          if (dropdownName !== null && dropdownName !== undefined) navbar.dropdownName = dropdownName;
          if (loginButtonName !== null && loginButtonName !== undefined) navbar.loginButtonName = loginButtonName;
          if (moreItemsStr !== null && moreItemsStr !== undefined) {
               try {
                    navbar.moreItems = JSON.parse(moreItemsStr);
               } catch (e) {
                    console.error("Failed to parse moreItems:", e);
               }
          }
          if (topBarStr !== null && topBarStr !== undefined) {
               try {
                    navbar.topBar = JSON.parse(topBarStr);
               } catch (e) {
                    console.error("Failed to parse topBar:", e);
                    return NextResponse.json({ error: "Invalid top bar settings" }, { status: 400 });
               }
          }
          if (mainLinksStr !== null && mainLinksStr !== undefined) {
               try {
                    navbar.mainLinks = JSON.parse(mainLinksStr);
               } catch (e) {
                    console.error("Failed to parse mainLinks:", e);
                    return NextResponse.json({ error: "Invalid navigation links" }, { status: 400 });
               }
          }

          if (!navbar.logo) {
               navbar.logo = { image: "", alt: "" };
          }
          if (logoAlt !== null && logoAlt !== undefined) navbar.logo.alt = logoAlt;

          if (logoFile) {
               navbar.logo.image = await uploadToCloudinary(logoFile, "navbar");
          }

          if (authDecorativeImageFile !== null && authDecorativeImageFile !== undefined) {
               navbar.authDecorativeImage = await uploadToCloudinary(authDecorativeImageFile, "navbar");
          }

          if (authMobileDecorativeImageFile !== null && authMobileDecorativeImageFile !== undefined) {
               navbar.authMobileDecorativeImage = await uploadToCloudinary(authMobileDecorativeImageFile, "navbar");
          }

          if (authSignupDecorativeImageFile !== null && authSignupDecorativeImageFile !== undefined) {
               navbar.authSignupDecorativeImage = await uploadToCloudinary(authSignupDecorativeImageFile, "navbar");
          }

          if (authSignupMobileDecorativeImageFile !== null && authSignupMobileDecorativeImageFile !== undefined) {
               navbar.authSignupMobileDecorativeImage = await uploadToCloudinary(authSignupMobileDecorativeImageFile, "navbar");
          }

          await navbar.save();
          await triggerFrontendBuild();
          return NextResponse.json(navbar);
     } catch (err) {
          return NextResponse.json({ error: err.message }, { status: 500 });
     }
};
