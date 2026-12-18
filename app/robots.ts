import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/private/", "/pipeline"],
      },
    ],
    sitemap: "https://zanepriddle.com/sitemap.xml",
    host: "https://zanepriddle.com",
  };
}
