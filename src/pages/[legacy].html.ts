import type { APIRoute } from "astro";

export function getStaticPaths() {
  return Object.entries({
    about: "/about/",
    contact: "/contact/",
    blog: "/writing/",
    post: "/writing/",
  }).map(([legacy, target]) => ({
    params: { legacy },
    props: { target, legacy },
  }));
}
export const GET: APIRoute = ({ props, site }) =>
  new Response(
    `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${props.legacy} · Moved — Divesh Shetty</title><meta name="description" content="The former ${props.legacy} page has moved to ${props.target}">
<link rel="canonical" href="${new URL(props.target, site)}">
<meta http-equiv="refresh" content="0;url=${props.target}">
</head><body><a href="${props.target}">Continue to Divesh Shetty’s site</a></body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
