// src/app/sitemap.ts
// The pages a visitor can read without an account.
import type { MetadataRoute } from "next";
import { COMMUNITY } from "@/config/community";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/register", "/login"].map((path) => ({ url: `${COMMUNITY.address}${path}` }));
}
