import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** Public pages only — the merchant dashboard is not for search engines. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/order`, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/track`, changeFrequency: "monthly", priority: 0.5 },
  ];
}
