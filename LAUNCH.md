# Search launch guide for Divesh Shetty

## 1 · Release the new site

1. Follow README.md to deploy through GitHub Actions. Keep the existing custom domain set to diveshshetty.in, with Enforce HTTPS selected. Preserve public/CNAME and the current routing records. Only the contents of dist/ are public website files. Do not copy this report or the source tree into dist/.
2. Open https://diveshshetty.in/ in a private browser window. The title should be “Divesh Shetty | Software Developer & Engineer”. Check the photo, project demos and email address. Confirm https://diveshshetty.in/robots.txt and https://diveshshetty.in/sitemap.xml now return 200 and their expected content. The XML should have 17 URLs at this release. An HTML error page with a 200 status is a failure.
3. Check HTTP and HTTPS with and without www, both for the homepage and /engineering/. HTTP or www should permanently redirect to the same path on the HTTPS apex domain. Test with e.g. `curl -IL https://www.diveshshetty.in/engineering/`. Recheck the custom domain, TLS certificate and DNS if paths are lost or a variant returns a separate copy. There is no server-side redirect file in this static build.
4. Test /about.html, /blog.html, /post.html and /contact.html. These static HTML files use immediate meta refresh and point canonical links to the new routes. Both old writing URLs go to /writing/ because the articles had shared one address. The private hosting configuration controls redirects outside the site.
5. Open https://validator.schema.org/ and https://search.google.com/test/rich-results after launch. Test the home page, About and an article. Confirm the same person ID appears. Check the share image at https://diveshshetty.in/social.png and use [LinkedIn Post Inspector](https://www.linkedin.com/post-inspector/) to refresh a stale preview. Other platforms may cache their own previews.
6. Add original essay dates to Markdown only if verified. Add employment dates to src/components/Profile.astro after confirming them. Keep the ASB designation accurate. Current source titles distinguish employment and career interests.

## 2 · Verify the domain in Google Search Console

1. Sign in to [Search Console](https://search.google.com/search-console/) with the account that should own the property. Open the property selector, choose Add property, then Domain. Enter `diveshshetty.in` alone, without a scheme, subdomain or slash.
2. Choose DNS TXT verification and copy the entire record value Google issues. Use your own verification value. The project contains no sample credential.
3. Sign in at the provider that hosts your authoritative DNS zone. Open DNS records for diveshshetty.in. Add a new TXT record at the root. Depending on the provider the name is @, blank or the full root domain. Paste the exact Google value in the content field, leave TTL at its default and save. Keep existing TXT, mail, A, AAAA and CNAME records intact.
4. Return to Google and choose Verify. If it fails, confirm you edited the authoritative provider and check the published root TXT with `dig TXT diveshshetty.in +short`. Wait for DNS propagation and retry. Leave the verification record in place once ownership is confirmed.
5. Under Indexing → Sitemaps, submit https://diveshshetty.in/sitemap.xml once it is publicly reachable. Check the last read date, status and discovered pages. If the sitemap cannot be fetched, check the URL, XML response and redirects first.
6. Inspect the homepage, /about/, /engineering/, /skills/, /experience/, /writing/, /contact/, each case study and a representative essay by full HTTPS URL. For new pages run Test Live URL. Confirm that the crawl is allowed, the page fetch succeeds, the rendered mobile HTML contains the expected name, links and article content, and resources are available. Use Request Indexing for the priority pages after release or meaningful revisions.
7. Return later to the indexed result to compare Google's selected canonical with the declared canonical. A live test alone cannot establish inclusion or Google's final canonical. Inspect the Page indexing report for blocked pages, soft 404s, duplication and discovered or crawled pages still awaiting indexing. Validate fixes when appropriate. Redirects and the error document are intentionally outside the sitemap.
8. Open Core Web Vitals for mobile and desktop when data is available. Also run [PageSpeed Insights](https://pagespeed.web.dev/) against the deployed URL, test the menu and demos on a real phone and check for layout movement. Low traffic may mean there is no field data yet.

Optional Google URL-prefix verification uses the HTTPS property and a public HTML tag. Put only its content value into the GitHub Actions variable PUBLIC_GOOGLE_VERIFICATION and rebuild. This method is separate from Domain verification via DNS.

## 3 · Set up Bing Webmaster Tools

1. Sign in at [Bing Webmaster Tools](https://www.bing.com/webmasters/). Import the verified Google property, authorise access and select diveshshetty.in. Confirm the imported website and sitemap.
2. For manual verification instead, add https://diveshshetty.in/ and choose the HTML meta tag. Copy only Bing's public content value to the repository's Settings → Secrets and variables → Actions → Variables → PUBLIC_BING_VERIFICATION. Redeploy. Check the homepage source for msvalidate.01 with the exact value. Return to Bing and choose Verify. Keep that value in place.
3. In Sitemaps, submit https://diveshshetty.in/sitemap.xml if missing. Check processing status and URL counts. Inspect the homepage, About, Engineering and Writing under URL Inspection. Compare the live fetch to the indexed page and look for crawl, SEO and markup issues. Request indexing for important changed URLs as needed.
4. Review Search Performance by query and page. Track clicks and impressions and investigate new crawl errors in Site Explorer. Follow meaningful changes over comparable time periods.

## 4 · Build consistent references

- [ ] LinkedIn — Add https://diveshshetty.in/ to Contact info, feature the Engineering page and check the name and actual role.
- [ ] GitHub — If you use a public profile, add the website to its URL field. Link real public project READMEs to their working demo and corresponding case study. Do not connect an unconfirmed account to Person.sameAs.
- [ ] Instagram and Twitter/X — Use the same preferred website link, name, recognisable portrait and concise professional description. Check each link while signed out.
- [ ] Review genuine community biographies, speaker pages and portfolio listings. Suggested short bio “Divesh Shetty is a software developer in Mumbai, India, working with Java, Python, SQL and web applications.”
- [ ] Write an original engineering note using a reproducible example, such as comparing two economies for the same year or distinguishing a readable HTTP error from a blocked fetch. Include limitations and an appropriate project link. Share only where it answers a real question.
- [ ] Contribute tested fixes or documentation upstream. Accept relevant opportunities for a technical guest article, talk or interview. Request author credit with the canonical URL when appropriate. Avoid paid backlinks, link exchanges, synthetic identities and automated posting.

## 5 · Monitor real search results

At launch record the property, release date and URLs. Check indexing after a few days and weekly in the first month. Every month compare the most recent complete 28 days with the previous 28 days in Search Console Performance → Search results and Bing Search Performance. Track clicks, impressions, CTR and Google average position by page, device and country. Separate “Divesh Shetty”, “Divesh Shetty portfolio”, “Divesh Shetty software developer” and related Java, Python and software engineer searches. Track “Divesh” separately because it is ambiguous. Keep a change log and investigate declines before rewriting titles. Search engines choose the displayed snippets and rankings.

## Official guidance

- [Google ownership](https://support.google.com/webmasters/answer/9008080) · [Sitemaps](https://support.google.com/webmasters/answer/7451001) · [URL Inspection](https://support.google.com/webmasters/answer/9012289) · [Performance](https://support.google.com/webmasters/answer/7576553)
- [Google profile pages](https://developers.google.com/search/docs/appearance/structured-data/profile-page) · [Article markup](https://developers.google.com/search/docs/appearance/structured-data/article) · [Web Vitals](https://web.dev/articles/vitals)
- [Bing verification](https://www.bing.com/webmasters/help/add-and-verify-site-12184f8b) · [Sitemaps](https://www.bing.com/webmasters/help/Sitemaps-3b5cf6ed) · [URL Inspection](https://www.bing.com/webmasters/help/url-inspection-55a30305) · [Performance](https://www.bing.com/webmasters/help/search-performance-c680da36)
- [GitHub Pages domain guidance](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)
