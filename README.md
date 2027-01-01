# Divesh Shetty · Software developer portfolio

The Astro source and a production snapshot in `dist/` are included. The site is designed for the root of https://diveshshetty.in/. Rebuild whenever the content or design changes.

## WorldScope and appearance

WorldScope is the first Engineering project. Open the case study at `/engineering/worldscope/` and the app at `/engineering/worldscope/demo/`. To preview the static build, serve `dist/` at a web server’s root. Replace the entire old build when publishing so retired files are removed.

- The original dark theme is the default. The sun and moon button follows Contact in the shared header. A small script in `Page.astro` reads `ds-theme` before the page renders. A blocked storage API limits that preference to the current document. The standalone PaperPilot editor keeps its own interface.
- The map starts on India. The first year shown is the latest year available across the five historical series with at least 100 reporting economies per series. A layer can have more recent data on its timeline. Orange marks the selected economy, white outlines its comparison, and grey indicates missing data. Values are national or territory estimates. Rank covers only reporting economies. Changing the historical year leaves weather, air quality and seismic activity on their own clocks.
- Press / for country search. Use arrow keys on the focused globe to rotate, + or − to zoom and Home to reset. Click the trend to set the year. Use the rankings dialog for a CSV of the chosen indicator and year. Bookmarks stay in `ws-places` on this device. Share copies the country, layer, year, comparison, map mode and applicable magnitude filter. Live events and temporary city searches are excluded.
- [World Development Indicators](https://data.worldbank.org/) and geography from [Natural Earth](https://www.naturalearthdata.com/) via World Atlas ship locally. The app uses local flags and no external map tiles. `public/worldscope/licenses.txt` records the library licences. ISO codes join series to boundaries. Small territories can be found through search even when the geometry has no polygon.
- The browser requests forecasts and air quality from [Open-Meteo](https://open-meteo.com/), including CAMS data. The city finder sends the submitted city name. Weather requests send the selected coordinates. No device location is requested. The earthquake view calls [USGS](https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php) for M4.5+ events during the past week and labels a dated snapshot if the request fails. Each feed can be retried. The app uses public endpoints without secrets. Check provider usage terms and limits before changing hosting or traffic patterns.
- Run `npm run refresh:worldscope` from the project root with Node 24, installed dependencies, curl and network access to refresh the annual series, flags, licences and earthquake fallback. Review the changes in `public/worldscope/`, then run `npm run verify`. Ordinary builds use the checked-in snapshots. The live feeds refresh on demand.

## PaperPilot

The new [PaperPilot guide](paperpilot/README.md) covers local setup, the document tools, the [architecture](paperpilot/ARCHITECTURE.md), [support matrix](paperpilot/SUPPORT.md) and [test results](paperpilot/QA.md).

- Case study at `/engineering/paperpilot/`
- Working application at `/engineering/paperpilot/demo/`
- Use `npm run build` so the browser bundles and offline manifest are generated. Use `npm run preview` to serve the included build after installing dependencies.

## Release contents

- The seven primary pages, three project case studies, three standalone tools and four archived essays generate 17 canonical HTML URLs. The error page and four compatibility files stay out of the sitemap.
- See [LAUNCH.md](LAUNCH.md) for DNS ownership, search setup, redirects, post-release checks and profile updates. See [QA.md](QA.md) and the audit folder for test coverage and results. Keep those records out of public/.
- The first screen, primary navigation, career background, skills, essays and case studies are present in the static HTML. JavaScript powers the three tools, filtering, reading progress and optional motion. Cross-document transitions depend on browser support.

## Update your profile

The first screen uses the original photograph at `src/assets/portrait.jpg`. An SVG outline fits that specific photo. To use a new portrait, update the outline and social image together or remove the silhouette clip from both. The handwritten first name is decorative lettering drawn for the page.

Edit the introduction in `Hero.astro`, professional experience in `Profile.astro`, and technology groups in `Skills.astro`. All three live in `src/components/`. Edit the email address and social links in `src/lib/site.ts`. Update the Person metadata in `src/layouts/Page.astro` if your role or city changes.

## Run locally

Use Node.js 24.14 or later in the 24.x line and npm. In the project folder run the following commands.

```sh
npm ci
npm run dev
```

Open the address Astro prints. Stop the server with Ctrl+C. For a production check, run the following.

```sh
npm run verify
npm run preview
```

Verification runs Astro's TypeScript checks, generates the static site in `dist/` and runs the tests against the generated files. A static server is necessary because the links start at the site root. To serve the included snapshot, run `python3 -m http.server 8080` in the directory containing `index.html`. Open http://localhost:8080/.

## First deployment to the existing repository

1. Make a branch or backup of the current repository. Keep existing domain settings and DNS records. In GitHub under **Settings → Pages → Build and deployment**, select **GitHub Actions**. Confirm that the custom domain is `diveshshetty.in`. The original `CNAME` is preserved at `public/CNAME` and copied to the output. GitHub uses the Pages domain setting with a custom workflow, so keeping the file alone is insufficient.
2. Replace the old site files with the **contents** of this project at the repository root. Keep the repository’s `.git` directory. Include hidden files, particularly `.github/workflows/pages.yml`, `.nvmrc` and `.gitignore`. Check that `package.json` is at the root. Retire all old root HTML, scripts and styles. Do not merge old pages into `public/`. Leave the downloaded ZIP and `dist/` outside version control. The included `.gitignore` excludes generated output.
3. Run `npm ci` and `npm run verify`. Commit the reviewed changes to a branch, push it and open a pull request against `main`. The workflow validates pull requests. Merge after the build succeeds. A push to `main` runs a new build and publishes only `dist/`. If the default branch has a different name, adjust the branch filters and both ref conditions in the workflow.
4. Check **Actions → Verify and publish**. The deploy job uses GitHub’s built-in deployment permissions. No personal access token or frontend secret is necessary. If deployment policy requires approval, approve the GitHub Pages environment in the repository. A manual run from `main` is also supported.
5. Check HTTPS and the custom domain after deployment. Visit the home, contact, about and writing pages, one article, `/rss.xml`, `/sitemap.xml`, `/robots.txt` and an unknown path. Test the pre-existing `/about.html`, `/contact.html`, `/blog.html` and `/post.html` bookmarks. The first two redirect to their new pages. Both old writing links open the archive because the original articles shared a single URL.

For rollback, revert the offending changes on a branch, review the diff and merge to rebuild the last good version. The old source branch should never be served as an unbuilt Astro site. The dist/ snapshot can also be served on its own from the site root.

## Publish an essay

1. Copy `templates/article.md` to `src/content/writing/my-new-article.md`. You can also use **Add file → Create new file** in GitHub and paste the template there. GitHub handles sign-in and review. The public site has no editor, passwords or database.
2. Give it a unique lowercase hyphenated slug. Keep it stable after publication. The URL is `/writing/my-new-article/`. Set the title, one-sentence description, category and tags. Use double quotes around text and ISO date strings. The filename can differ from the slug.
3. Add Markdown paragraphs below the second line of three dashes. The headline comes from the title. Use `##` headings for sections. Three or more section headings generate a linked table of contents. Write ordinary Markdown in trusted files. Review embedded HTML and links before merging.
4. For an optional photo, place it in `src/assets/`, then uncomment and set both `image` and `alt`. For files in the standard writing directory the path is `../../assets/my-photo.jpg`. Use an image you have permission to publish. Strip location metadata and any sensitive material from the source before committing it.
5. Set `date` to the actual publication day in quotes, e.g. `"2026-12-29"`. Set `updated` only after a real revision. Reading time is estimated at 220 words per minute. Uncomment `minutes` to override it. Mark a piece `featured: true` to promote it in the archive and homepage selections. Dated entries sort newest first within each group. The feed and next/previous navigation use date order, with undated work ordered by slug.
6. A draft is excluded from generated pages, search, RSS and the sitemap. A draft committed to a public repository is still public source. Keep private drafts offline. To preview a post, temporarily set `draft: false` with a valid date on a local branch and run `npm run dev`. Restore `draft: true` before committing if it is unfinished. Publication happens on merge, even if a date is in the future.
7. When ready, set `draft: false`, run `npm run verify`, commit, push and merge into `main`. Check the article, title, photo, category filter, archive and feed after deployment. No separate HTML, index or sitemap edits are required.

The four migrated essays had no recorded dates. Their `archived: true` flag permits a missing date. Web pages indicate this, and feeds and structured data omit unknown dates. If you recover a date, add it and remove the flag. The writing archive searches titles, descriptions, categories and tags locally. Each essay has a copyable canonical link and sharing links targeting the public domain, including when previewed privately.

## Maintain the independent projects

- Change project descriptions, stacks, architecture steps and engineering notes in src/lib/projects.ts. The slug controls its case-study URL. Keep it stable. Adjust the associated demo directory, internal links and tests together if you ever change it.
- WorldScope uses the dedicated Astro route, scripts in `src/scripts/worldscope/` and `src/styles/worldscope.css`. API Studio uses `Tool.astro`, `tool.css` and `studio.ts`. The PNG previews in `src/assets/` are captures of the running tools.
- API Studio calls the configured endpoint from the browser. The default GET resolves against the current site’s /projects.json. Saved request templates contain method, URL template, name, collection and body in localStorage. Do not put confidential data in URLs or stored bodies. The variable {base} comes from the environment input each time. Reloading clears history and headers. Remove individual saved requests using the adjacent × button.
- The palette and shared font rules are in src/styles/base.css. The application icons on Skills use [Font Awesome Free by Fonticons](https://fontawesome.com/) under CC BY 4.0, displayed in the portfolio palette. See public/font-awesome-license.txt and the Inter and IBM Plex font licences in public/. The social PNG is generated from the actual photo at build time. Review /social.png when changing the build host because system fonts may vary.

## Search setup after launch

- **Google Search Console**. Add the domain property `diveshshetty.in`. Use the DNS TXT verification value from your account. Keep the verification record. Alternatively add a URL-prefix property for `https://diveshshetty.in/` and use the HTML tag method described below.
- **Bing Webmaster Tools**. Import the verified Search Console property or add the site directly and use Bing’s verification instructions. For the HTML tag option, use the second repository variable below.
- **Optional HTML tags**. In **Settings → Secrets and variables → Actions → Variables**, add `PUBLIC_GOOGLE_VERIFICATION` or `PUBLIC_BING_VERIFICATION` with just the public meta tag content. Redeploy and verify from the provider account. For local testing copy `.env.example` to `.env`. Leave unused values empty. These are deliberately public fields.
- **Submit** `https://diveshshetty.in/sitemap.xml` to both Sitemaps reports. Check that it is fetched successfully. The RSS feed is `https://diveshshetty.in/rss.xml`.
- **Inspect** the root, About, Writing and each new essay with URL Inspection. Check the rendered page, availability, indexability and chosen canonical. Request indexing for important changed URLs. Investigate redirects, blocking rules and duplicate titles if the indexed URL differs. Validate article and profile data with Google’s Rich Results Test or Schema.org Validator.
- **Monitor** indexing, errors, search appearance, queries, impressions, clicks, CTR and device breakdown monthly. Compare periods for name and topic searches. Track Core Web Vitals when enough field data exists. Make improvements based on the actual queries. Discovery, rich search results and rankings are never guaranteed.

### References

- [GitHub Pages workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) and [custom domains](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)
- [Astro content collections](https://docs.astro.build/en/guides/content-collections/)
- [Google ownership verification](https://support.google.com/webmasters/answer/9008080), [sitemap submission](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) and [URL Inspection](https://support.google.com/webmasters/answer/9012289)
- [Bing Webmaster Tools](https://www.bing.com/webmasters/) and [importing verified sites](https://blogs.bing.com/webmaster/2019/9/Import-sites-from-Search-Console-to-Bing-Webmaster-Tools/)

## Maintenance map

| Location | Purpose |
| --- | --- |
| `src/layouts/Page.astro` | Shared markup, navigation, metadata, navigation state and footer |
| `src/lib/site.ts` | Contact information, profile URLs, article queries and helpers |
| `src/content.config.ts` | Build-time validation of Markdown metadata |
| `src/styles/base.css` | Colour, spacing, typography, focus and motion rules |
| `src/components/Hero.astro` and `Portrait.astro` | Opening composition, portrait, lettering and entry choreography |
| `src/lib/portrait.ts` | Shared portrait outline for the hero and social preview |
| `src/scripts/motion.ts` | Pointer effects and scroll choreography |
| `src/components/Profile.astro` and `Skills.astro` | Experience, education, community and technical background |
| `src/pages/` | Pages, compatibility redirects, RSS, sitemap and social image |
| `public/` | Custom domain, favicon, robots rules and font licences |
| `tests/static.test.mjs` | Automated checks of built routes, metadata, links, images, profiles and feeds |

Inter and IBM Plex Mono load locally. It has no analytics, tracking scripts or site-managed cookies. GitHub Pages and any external sites you open have their own hosting policies. Keep both font licences with redistributed builds. GSAP and ScrollTrigger are bundled locally on the home page. Third-party dependencies retain their own licences.

## Motion and performance

CSS handles the first paint, photo reveal and lettering. GSAP and ScrollTrigger add parallax and scroll effects on the home page. The pointer effects only run on larger screens with a fine pointer. Reduced motion disables these sequences and keeps all content visible. Cross-document transitions are progressive enhancements. Navigation uses static links. All skill groups are visible in the initial HTML.

The copy controls use the Clipboard API and offer selectable text if it is unavailable.

## Before publishing future changes

Check keyboard focus, skip link, Escape on the phone menu, reduced motion, text zoom, browser console, search and empty results, copy fallback, long headlines, article progress and navigation. Test small phones, tablets and large screens. Run Lighthouse on the deployed HTTPS domain, where cache and delivery behaviour match production. An automated pass cannot establish full accessibility conformance.
