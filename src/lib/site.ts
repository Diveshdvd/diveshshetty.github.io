import { getCollection, type CollectionEntry } from "astro:content";

export const name = "Divesh Shetty";
export const email = "diveshdvd28@gmail.com";
export const profiles = [
  {
    icon: "linkedin",
    label: "LinkedIn",
    handle: "Divesh Shetty",
    url: "https://www.linkedin.com/in/divesh-shetty-049949214/",
  },
  {
    icon: "instagram",
    label: "Instagram",
    handle: "@divesh_dvd",
    url: "https://instagram.com/divesh_dvd",
  },
  {
    icon: "x",
    label: "Twitter / X",
    handle: "@Diveshdvd",
    url: "https://twitter.com/Diveshdvd",
  },
] as const;
export type Post = CollectionEntry<"writing">;
export const pathFor = (p: Post) => `/writing/${p.data.slug}/`;
export const minutes = (p: Post) =>
  p.data.minutes ??
  Math.max(1, Math.ceil((p.body ?? "").trim().split(/\s+/).length / 220));
export const formatDate = (day: string) =>
  new Date(day).toLocaleDateString("en-GB", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
export async function published() {
  const posts = await getCollection("writing", (p) => !p.data.draft);
  if (new Set(posts.map(pathFor)).size !== posts.length)
    throw Error("Duplicate article slug");
  return posts.sort(
    (a, b) =>
      (b.data.date ?? "").localeCompare(a.data.date ?? "") ||
      a.data.slug.localeCompare(b.data.slug),
  );
}
export function highlights(posts: Post[]) {
  return posts
    .slice()
    .sort((a, b) => Number(b.data.featured) - Number(a.data.featured));
}
export const escapeXML = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
