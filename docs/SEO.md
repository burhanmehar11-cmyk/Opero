# Website SEO and blog

The website (operopro.app) is built by `node scripts/site/build-site.mjs` into `site/` and deployed by GitHub Pages
(`.github/workflows/pages.yml`) on pushes to the work branch and `main`.

## What every page gets
- Unique `<title>` and meta description, canonical URL, Open Graph + Twitter tags, RSS alternate link.
- JSON-LD: Organization, WebSite, SoftwareApplication (real prices only, **no ratings or reviews**) and FAQPage on the home page;
  BlogPosting, BreadcrumbList and FAQPage on articles; CollectionPage on hubs.
- Listed in `sitemap.xml` with `lastmod`. Articles are also in `blog/feed.xml`.

## Blog
- Articles are data files in `scripts/site/blog/posts/*.mjs` (default export: array of posts). The engine is
  `scripts/site/blog/engine.mjs`.
- Fields: `slug`, `cat` (compare, invoicing, quotes, get-paid, trades, business, opero), `date` (YYYY-MM-DD, the real
  publish date — never backdate), optional `updated`, `title`, `seoTitle`, `description` (≤170 chars), `body`, `faq`, `related`.
- Body is markdown-lite: `##`/`###`, lists, tables, `>` callouts, `**bold**`, `*italic*`, links, `!cta` for the app box.
  `[[slug]]` or `[[slug|text]]` links to another article; an unknown slug fails the build.
- Comparisons live at `/compare/<slug>/`, everything else at `/blog/<slug>/`.

## Content rules
1. **Competitor facts are dated and sourced.** Prices and limits say "checked on <date>" and link the vendor page or a
   named review site. If a fact can't be verified, write "Check with vendor". Re-check before changing `updated`.
2. **Be fair.** Every comparison says where the other product is the better choice.
3. **Describe Opero exactly as the shipped app works.** Use the app's real labels (e.g. More → Documents & numbering,
   Create invoice, Duplicate as new draft, Data & backup). Don't mention features that aren't released yet.
4. **No invented numbers:** no fake ratings, user counts, testimonials or tax rates. Tax and legal points stay general
   and point readers to their tax authority.
5. **The Google Play button is the official badge** (`site/assets/img/google-play-badge.png`, artwork unchanged).

## After publishing
Submit `https://operopro.app/sitemap.xml` in Google Search Console and Bing Webmaster Tools (domain verified by DNS).
