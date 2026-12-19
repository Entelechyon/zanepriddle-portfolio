import { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: "https://zanepriddle.com", lastModified: new Date(), changeFrequency: "monthly", priority: 1 },
    { url: "https://zanepriddle.com/teardown", lastModified: new Date(), changeFrequency: "monthly", priority: 0.8 },
    { url: "https://zanepriddle.com/privacy", lastModified: new Date(), changeFrequency: "yearly", priority: 0.3 },
  ];
}
