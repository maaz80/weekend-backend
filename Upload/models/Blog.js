import mongoose from "mongoose";

const blogSchema = new mongoose.Schema({
     hero: {
          starttitle: String,
          endtitle: String,
          image: String,
          heroImage: String,
          alt: String
     },
     featuredblogs: {
          starttitle: String,
          endtitle: String

     },
     authorTemplates: [{
          id: String,
          label: String,
          name: String,
          designation: String,
          bio: String,
          avatar: String,
          twitter: String,
          linkedin: String
     }],
     reviewerTemplates: [{
          id: String,
          label: String,
          name: String,
          designation: String,
          bio: String,
          avatar: String,
          profileLink: String
     }],
     blogs: [{
          image: String,
          heroImage: String,
          category: String,
          badge: String,
          heroStartHeading: String,
          heroMidHeading: String,
          overview: String,
          buttonText: String,
          alt: String,
          title: String,
          seotitle: String,
          seodescription: String,
          slug: String,
          date: String,
          read: String,
          content: [{
               data: String
          }],
          keyTakeaways: [String],
          featured: {
               type: Boolean,
               default: false
          },
          faq: {
               title: String,
               startheading: String,
               midheading: String,
               endheading: String,
               description: String,
               items: [{
                    ques: String,
                    ans: String
               }]
          },
          author: {
               name: String,
               designation: String,
               bio: String,
               avatar: String,
               twitter: String,
               linkedin: String,
               updatedDate: String
          },
          reviewer: {
               name: String,
               designation: String,
               bio: String,
               avatar: String,
               profileLink: String
          },
          schemas: [String]
     }]

}, { timestamps: true });

const Blog = mongoose.models.Blog || mongoose.model("Blog", blogSchema);

export default Blog;