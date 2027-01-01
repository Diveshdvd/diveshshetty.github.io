import { escapeXML as esc, published, pathFor } from "../lib/site";
import type { APIRoute } from "astro";

export const GET: APIRoute = async ({ site }) => {
  const posts = await published();
  const items = posts.map((post) => {
    const { title, description, date, category } = post.data;
    const url = new URL(pathFor(post), site).href;
    return `<item>
      <title>${esc(title)}</title>
      <link>${url}</link><guid>${url}</guid>
      <description>${esc(description)}</description>
      <category>${esc(category)}</category>
      ${date ? `<pubDate>${new Date(date).toUTCString()}</pubDate>` : ""}
    </item>`;
  });
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
  <title>Writing by Divesh Shetty</title>
  <link>${new URL("/writing/", site)}</link>
  <description>Essays on technology, discipline and life in Mumbai.</description>
  <language>en-IN</language>
  <atom:link href="${new URL("/rss.xml", site)}" rel="self" type="application/rss+xml"/>
  ${items.join("\n")}
</channel></rss>`,
    { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } },
  );
};
