import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync as read, readdirSync, existsSync } from "node:fs";
import { parse } from "parse5";

const origin = "https://diveshshetty.in";
const files = readdirSync("dist", { recursive: true }).map((f) =>
  f.replaceAll("\\", "/"),
);
const content = (f) => read("dist/" + f, "utf8");
const attr = (n, key) => n.attrs?.find((a) => a.name === key)?.value;
function* walk(n) {
  yield n;
  for (const el of n.childNodes ?? []) yield* walk(el);
}
const pages = files.filter((f) => f.endsWith(".html"));
const parsed = Object.fromEntries(
  pages.map((f) => [f, [...walk(parse(content(f)))]]),
);
const canonical = pages.filter((f) => f.endsWith("index.html"));
const posts = canonical.filter(
  (f) => f.startsWith("writing/") && f !== "writing/index.html",
);
const route = (f) => origin + "/" + f.replace(/index\.html$/, "");
test("Domain, discovery and publication", () => {
  assert.equal(content("CNAME").trim(), new URL(origin).host);
  assert(content("robots.txt").includes(origin + "/sitemap.xml"));
  assert.deepEqual(
    [...content("sitemap.xml").matchAll(/<loc>(.*?)<\/loc>/g)]
      .map((m) => m[1])
      .sort(),
    canonical.map(route).sort(),
  );
  assert.deepEqual(
    [...content("rss.xml").matchAll(/<guid>(.*?)<\/guid>/g)]
      .map((m) => m[1])
      .sort(),
    posts.map(route).sort(),
  );
  for (const f of [
    "index.html",
    "writing/index.html",
    "contact/index.html",
    "about/index.html",
    "404.html",
    "about.html",
    "blog.html",
    "post.html",
    "contact.html",
  ])
    assert(pages.includes(f), f);
  for (const f of posts)
    assert(
      content("writing/index.html").includes(
        'href="/' + f.replace(/index.html$/, "") + '"',
      ),
    );
});
test("Local URLs, assets, anchors, images and identifiers", () => {
  for (const file of pages) {
    const ids = new Set();
    for (const node of parsed[file]) {
      const id = attr(node, "id");
      if (id) {
        assert(!ids.has(id), file + " duplicate #" + id);
        ids.add(id);
      }
      if (node.tagName === "img") {
        for (const key of ["alt", "width", "height"])
          assert.notEqual(attr(node, key), undefined, file + " " + key);
      }
      const urls = [attr(node, "href"), attr(node, "src")];
      if (attr(node, "property") === "og:image")
        urls.push(attr(node, "content"));
      for (const x of (attr(node, "srcset") ?? "").split(","))
        urls.push(x.trim().split(" ")[0]);
      for (const ref of urls.filter(Boolean)) {
        const u = new URL(ref, route(file));
        if (u.origin !== origin) continue;
        const to =
          decodeURIComponent(u.pathname.slice(1)) +
          (u.pathname.endsWith("/") ? "index.html" : "");
        assert(existsSync("dist/" + to), file + " missing " + to);
        if (u.hash && parsed[to])
          assert(
            parsed[to].some(
              (el) => attr(el, "id") === decodeURIComponent(u.hash.slice(1)),
            ),
            file + " invalid " + ref,
          );
      }
    }
  }
});
test("Metadata and structured data", () => {
  const titles = new Set(),
    descriptions = new Set();
  for (const file of canonical) {
    const elements = parsed[file];
    const elem = (tag, key, value) =>
      elements.find((n) => n.tagName === tag && attr(n, key) === value);
    const meta = (key) =>
      attr(
        elem("meta", key.startsWith("og:") ? "property" : "name", key),
        "content",
      );
    const title = elements.find((n) => n.tagName === "title").childNodes[0]
      .value;
    assert.equal(elements.filter((n) => n.tagName === "h1").length, 1, file);
    assert.equal(attr(elem("link", "rel", "canonical"), "href"), route(file));
    for (const prop of [
      "description",
      "og:title",
      "og:description",
      "og:image",
      "twitter:card",
      "twitter:title",
      "twitter:image",
    ])
      assert(meta(prop), file + " " + prop);
    assert(!titles.has(title) && !descriptions.has(meta("description")), file);
    titles.add(title);
    descriptions.add(meta("description"));
    const graph = JSON.parse(
      elem("script", "type", "application/ld+json").childNodes[0].value,
    )["@graph"];
    for (const schema of [
      "Person",
      "WebSite",
      ...(posts.includes(file) ? ["BlogPosting", "BreadcrumbList"] : []),
    ])
      assert(
        graph.some((node) => node["@type"] === schema),
        file + " " + schema,
      );
  }
});
test("Profile destinations and local runtime assets", () => {
  const social = parsed["contact/index.html"].map((n) => attr(n, "href"));
  for (const href of [
    "mailto:diveshdvd28@gmail.com",
    "https://www.linkedin.com/in/divesh-shetty-049949214/",
    "https://instagram.com/divesh_dvd",
    "https://twitter.com/Diveshdvd",
  ])
    assert(social.includes(href), href);
  for (const n of Object.values(parsed).flat()) {
    if (["script", "img", "iframe"].includes(n.tagName) && attr(n, "src"))
      assert(attr(n, "src").startsWith("/"), attr(n, "src"));
  }
});

test("Portfolio content, navigation and high-priority portrait", () => {
  const home = parsed["index.html"];
  const page = content("skills/index.html");
  const picture = home.find(
    (n) => n.tagName === "img" && attr(n, "alt")?.includes("Divesh Shetty"),
  );
  assert(picture);
  assert.equal(attr(picture, "fetchpriority"), "high");
  assert.equal(attr(picture, "loading"), "eager");
  for (const id of [
    "identity",
    "about",
    "skills",
    "profile",
    "writing",
    "contact",
  ])
    assert(
      home.some((n) => attr(n, "id") === id),
      id,
    );
  for (const text of [
    "Java",
    "Python",
    "C",
    "C#",
    "SQL",
    "HTML5",
    "CSS3",
    "JavaScript",
    "Prompt engineering",
  ])
    assert(page.includes(">" + text + "<"), text);
  for (const path of [
    "about",
    "skills",
    "engineering",
    "experience",
    "writing",
    "contact",
    "engineering/worldscope",
    "engineering/paperpilot",
    "engineering/api-studio",
  ])
    assert(
      home.some((n) => attr(n, "href") === "/" + path + "/"),
      path,
    );
  assert.equal(
    home.find((n) => n.tagName === "title").childNodes[0].value,
    "Divesh Shetty | Software Developer & Engineer",
  );
  assert(
    !home.some((n) => ["canvas", "pre", "code", "iframe"].includes(n.tagName)),
  );
  assert(!files.some((name) => /\.(py|java)$/.test(name)));
});
test("Keyboard escape route, motion options and local stylesheet assets", () => {
  for (const f of canonical) {
    const nodes = parsed[f];
    assert(
      nodes.some((n) => attr(n, "href") === "#main"),
      f,
    );
    assert(
      nodes.some((n) => attr(n, "id") === "nav"),
      f,
    );
    const css = nodes
      .filter((n) => attr(n, "rel") === "stylesheet")
      .map((n) => content(attr(n, "href").slice(1)))
      .join("\n");
    assert(css.includes("prefers-reduced-motion"), f);
    for (const [, url] of css.matchAll(/url\(["']?(\/[^'")]+)/g))
      assert(existsSync("dist" + url), url);
  }
});
test("Complete crawl, heading order and stable identity", () => {
  const seen = new Set(),
    queue = ["index.html"];
  while (queue.length) {
    const f = queue.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    for (const n of parsed[f].filter((n) => n.tagName === "a")) {
      const u = new URL(attr(n, "href"), route(f));
      if (u.origin === origin && u.pathname.endsWith("/"))
        queue.push(u.pathname.slice(1) + "index.html");
    }
  }
  assert.deepEqual([...seen].sort(), canonical.sort());
  for (const f of canonical) {
    const nodes = parsed[f],
      pick = (tag, key, value) =>
        nodes.find((n) => n.tagName === tag && attr(n, key) === value);
    let prev = 0;
    for (const n of nodes) {
      if (/^h[1-6]$/.test(n.tagName)) {
        const depth = Number(n.tagName.slice(-1));
        assert(depth <= prev + 1, f + " " + n.tagName);
        prev = depth;
      }
      if (n.tagName === "img" && attr(n, "src") !== "/mark.svg")
        assert(attr(n, "alt")?.trim(), f);
    }
    assert.equal(
      attr(
        nodes.find((n) => n.tagName === "html"),
        "lang",
      ),
      "en-IN",
    );
    assert.equal(attr(pick("meta", "property", "og:url"), "content"), route(f));
    assert.equal(
      attr(pick("meta", "name", "twitter:image"), "content"),
      attr(pick("meta", "property", "og:image"), "content"),
    );
    assert(
      !attr(pick("meta", "name", "robots"), "content").includes("noindex"),
    );
    const graph = JSON.parse(
      pick("script", "type", "application/ld+json").childNodes[0].value,
    )["@graph"];
    const person = graph.find((n) => n["@type"] === "Person"),
      page = graph.find((n) => n["@id"] === route(f) + "#page");
    assert.equal(page.url, route(f));
    assert.equal(person["@id"], origin + "/#divesh");
    assert.equal(person.name, "Divesh Shetty");
    assert.deepEqual(person.sameAs, [
      "https://www.linkedin.com/in/divesh-shetty-049949214/",
      "https://instagram.com/divesh_dvd",
      "https://twitter.com/Diveshdvd",
    ]);
    if (f === "about/index.html") {
      assert.equal(page["@type"], "ProfilePage");
      assert.equal(page.mainEntity["@id"], person["@id"]);
    }
    if (posts.includes(f)) {
      assert.equal(page.author["@id"], person["@id"]);
      for (const d of [page.datePublished, page.dateModified].filter(Boolean))
        assert(pick("time", "datetime", d), d);
      if (page.dateModified)
        assert(page.datePublished && page.dateModified >= page.datePublished);
    }
    if (f !== "index.html") {
      const list = graph.find(
        (n) => n["@type"] === "BreadcrumbList",
      ).itemListElement;
      assert.equal(list.at(-1).item, route(f));
      list.forEach((c, i) => {
        assert.equal(c.position, i + 1);
        assert(canonical.map(route).includes(c.item));
      });
    }
  }
  for (const f of ["about", "blog", "contact", "post"]) {
    const nodes = parsed[f + ".html"];
    const url = attr(
      nodes.find((n) => attr(n, "rel") === "canonical"),
      "href",
    );
    assert.equal(
      origin +
        attr(
          nodes.find((n) => attr(n, "http-equiv") === "refresh"),
          "content",
        ).split("url=")[1],
      url,
    );
    assert(canonical.map(route).includes(url));
  }
  assert(!/^Disallow:\s*\//im.test(content("robots.txt")));
  assert(files.includes(".nojekyll"));
});

test("WorldScope catalogue, historical series and offline data", () => {
  const catalogue = JSON.parse(content("projects.json")).projects;
  assert.deepEqual(
    catalogue.map((p) => p.name),
    ["WorldScope", "API Studio", "PaperPilot"],
  );
  assert.deepEqual(
    canonical
      .filter(
        (f) => f.startsWith("engineering/") && f !== "engineering/index.html",
      )
      .sort(),
    catalogue
      .flatMap((p) => [
        p.path.slice(1) + "index.html",
        p.path.slice(1) + "demo/index.html",
      ])
      .sort(),
  );
  const atlas = JSON.parse(content("worldscope/atlas.json"));
  assert(atlas.places.length > 200);
  assert.equal(
    new Set(atlas.places.map((p) => p.code)).size,
    atlas.places.length,
  );
  for (const p of atlas.places) {
    if (p.flag) assert(files.includes("worldscope/flags/" + p.flag + ".svg"));
    assert.equal(Object.keys(p.values).length, 5);
    for (const [key, a] of Object.entries(p.values)) {
      assert(atlas.updated[key]);
      assert.equal(a.length, atlas.end - atlas.start + 1);
      assert(a.every((v) => v === null || Number.isFinite(v)));
    }
  }
  const feed = JSON.parse(content("worldscope/week.json"));
  assert(Number.isFinite(feed.metadata.generated) && feed.features.length > 0);
  for (const f of feed.features)
    assert(f.properties.mag >= 4.5 && f.geometry.coordinates.length === 3);
});
test("Portfolio theme follows Contact in the main header", () => {
  for (const f of [...canonical, "404.html"]) {
    if (f === "engineering/paperpilot/demo/index.html") continue;
    const nodes = parsed[f],
      contact = nodes.find(
        (n) =>
          attr(n, "class")?.split(" ").includes("contact") &&
          attr(n, "href") === "/contact/",
      );
    const actions = contact.parentNode.childNodes.filter((n) => n.tagName);
    assert.equal(
      attr(actions[actions.indexOf(contact) + 1], "id"),
      "theme-switch",
      f,
    );
  }
});
