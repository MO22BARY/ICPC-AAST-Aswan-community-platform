// src/app/robots.ts
// What search engines may open. The pages left out only lead a visitor to the login page.
import type { MetadataRoute } from "next";
import { COMMUNITY } from "@/config/community";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/trainee", "/duels", "/champions", "/settings"] },
    sitemap: `${COMMUNITY.address}/sitemap.xml`,
  };
}
