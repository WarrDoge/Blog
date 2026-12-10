# WarrDoge DevLog

Static developer blog and live open-source project hub for **Denys Dudko (`@WarrDoge`)**, built to make **[RVNA](https://github.com/WarrDoge/RVNA)**, **[OctOps](https://github.com/WarrDoge/OctOps)**, and other public GitHub repositories fast to discover and index on Google.

- **Live site:** https://blog.warrdoge.workers.dev
- **Projects indexed:** `/projects/rvna/`, `/projects/octops/`, plus public repos from `github.com/WarrDoge`
- **Feeds & discovery:** `/sitemap.xml`, `/robots.txt`, `/rss.xml`, `/atom.xml`, `/llms.txt`

## Local Development

```sh
npm install
npm run sync      # refresh data/github-feed.json from public GitHub API
npm run build     # generate static site into dist/
npm run verify    # validate HTML, canonicals, JSON-LD, sitemap, internal links
npm run dev       # build and serve locally on http://localhost:4321
```

## Adding a Post

Create a Markdown file in `content/posts/<slug>.md` with frontmatter (`title`, `slug`, `date`, `description`, `repo`, `tags`, `keywords`, `ogImage`) and run `npm run build && npm run verify`.

## Deploying to Cloudflare

```sh
npm run sync && npm run build && npm run verify
npm run deploy    # runs `cf deploy ./dist`
```

To enable daily automatic GitHub feed rebuilds and deploys in GitHub Actions (`.github/workflows/deploy.yml`), add repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

## Switching to a Custom Domain (e.g. `warrdoge.dev`)

1. Register or add the domain in Cloudflare and attach a custom domain route to the `blog` Worker.
2. Update `siteUrl` in `site.config.json` (or set the `SITE_URL` repo variable).
3. Add your Google Search Console token to `googleSiteVerification` in `site.config.json` (or `GOOGLE_SITE_VERIFICATION` repo variable), rebuild, and deploy.
