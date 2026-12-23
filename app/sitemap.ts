import type { MetadataRoute } from "next";
import { projects } from "@/lib/content";
import { getNotes } from "@/lib/notes";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "",
    "/notes",
    "/assistant",
    ...projects.map((p) => `/projects/${p.slug}`),
    ...getNotes().map((n) => `/notes/${n.slug}`),
  ];
  return paths.map((path) => ({ url: `${SITE_URL}${path}` }));
}
