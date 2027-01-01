import { projects, projectLink } from "../lib/projects";
import { published, pathFor } from "../lib/site";
import type { APIRoute } from "astro";

export const GET: APIRoute = async ({ site }) => {
  const posts = await published();
  const entry = (path: string, day?: string) =>
    `<url><loc>${new URL(path, site)}</loc>${day ? `<lastmod>${day}</lastmod>` : ""}</url>`;
  const urls = [
    "/",
    "/about/",
    "/contact/",
    "/skills/",
    "/experience/",
    "/engineering/",
    "/writing/",
    ...projects.flatMap((p) => [
      projectLink(p.slug),
      projectLink(p.slug) + "demo/",
    ]),
  ].map((path) => entry(path));
  for (const p of posts)
    urls.push(entry(pathFor(p), p.data.updated ?? p.data.date));
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>`,
    { headers: { "Content-Type": "application/xml; charset=utf-8" } },
  );
};
