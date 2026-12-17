import mongoose from "mongoose";

const navbarSchema = new mongoose.Schema({

     logo: {
          image: String,
          alt: String
     },

     searchPlaceholder: String,

     dropdownName: String, //more

     loginButtonName: String,

     mainLinks: {
          type: [{ label: String, href: String }],
          default: () => [
               { label: "Home", href: "/" },
               { label: "About Us", href: "/about-us" },
               { label: "Blogs", href: "/blog" },
               { label: "Contact Us", href: "/contact-us" }
          ]
     },

     topBar: {
          enabled: { type: Boolean, default: true },
          phone: { type: String, default: "+91 9599272764" },
          email: { type: String, default: "info@weekendux.in" },
          socials: {
               type: [{ icon: String, platform: String, path: String }],
               default: () => [
                    { icon: "SiFacebook", platform: "facebook", path: "https://www.facebook.com/weekendux/" },
                    { icon: "FaInstagram", platform: "instagram", path: "https://www.instagram.com/weekendux1/" },
                    { icon: "FaLinkedinIn", platform: "linkedin", path: "https://www.linkedin.com/in/weekend-ux-7b03212a8/" },
                    { icon: "SiYoutube", platform: "youtube", path: "https://www.youtube.com/" },
                    { icon: "FaXTwitter", platform: "x", path: "https://x.com/" }
               ]
          }
     },
     
     authDecorativeImage: String,
     authMobileDecorativeImage: String,
     authSignupDecorativeImage: String,
     authSignupMobileDecorativeImage: String,

     moreItems: {
          title: String,
          dropdown_items: [{
               title: String,
               items: [{
                    name: String,
                    link: String
               }]
          }]
     }


}, { timestamps: true });

const Navbar = mongoose.models.Navbar || mongoose.model("Navbar", navbarSchema);

export default Navbar;
