import type { MetadataRoute } from "next";
import { env } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Public luggage profiles and private areas must never be indexed.
        disallow: ["/dashboard", "/admin", "/api", "/b/", "/auth/"],
      },
    ],
    sitemap: `${env.siteUrl}/sitemap.xml`,
  };
}
