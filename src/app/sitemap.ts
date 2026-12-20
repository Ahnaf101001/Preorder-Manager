import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/preorders`, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/preorders/create`, changeFrequency: "monthly", priority: 0.6 },
  ];
}
