import type { Metadata } from "next";
import config from "@/data/config.json";

export function pageMeta(options: {
  title: string;
  description: string;
  path: string;
  image: string;
  alt: string;
}): Metadata {
  const url = config.siteUrl ? new URL(options.path, config.siteUrl).toString() : undefined;
  return {
    title: options.title,
    description: options.description,
    alternates: url ? { canonical: options.path } : undefined,
    openGraph: {
      title: options.title,
      description: options.description,
      url,
      siteName: config.site.name,
      type: "website",
      images: [{ url: options.image, width: 1200, height: 630, alt: options.alt }],
    },
    twitter: {
      card: "summary_large_image",
      title: options.title,
      description: options.description,
      images: [options.image],
    },
  };
}
