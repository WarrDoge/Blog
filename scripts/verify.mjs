#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

async function walk(dir) {
  const out = [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

function assert(cond, msg) {
  if (!cond) throw new Error(`VERIFY FAILED: ${msg}`);
}

async function main() {
  const required = [
    'index.html',
    'projects/index.html',
    'projects/rvna/index.html',
    'projects/octops/index.html',
    'manifests/index.html',
    'manifests/concept-architect/index.html',
    'posts/index.html',
    'feed/index.html',
    'about/index.html',
    '404.html',
    'sitemap.xml',
    'robots.txt',
    'rss.xml',
    'atom.xml',
    'llms.txt',
    '_headers',
    'styles.css',
    'favicon.svg',
    'images/og-default.png',
    'images/og-rvna.png',
    'images/og-octops.png',
  ];

  for (const rel of required) {
    await fs.access(path.join(DIST, rel)).catch(() => {
      throw new Error(`VERIFY FAILED: missing required output ${rel}`);
    });
  }

  const allFiles = await walk(DIST);
  const htmlFiles = allFiles.filter(
    (f) => f.endsWith('.html') && !/^google[a-f0-9]+\.html$/i.test(path.basename(f))
  );
  const titles = new Map();
  let jsonLdCount = 0;

  for (const file of htmlFiles) {
    const rel = path.relative(DIST, file);
    const html = await fs.readFile(file, 'utf8');

    const titleMatch = html.match(/<title>([^<]+)<\/title>/);
    assert(titleMatch && titleMatch[1].trim().length > 5, `${rel}: missing/short <title>`);
    if (rel !== '404.html') {
      const t = titleMatch[1].trim();
      assert(!titles.has(t), `${rel}: duplicate <title> "${t}" (also in ${titles.get(t)})`);
      titles.set(t, rel);
    }

    assert(/<meta name="description" content="[^"]{15,}">/.test(html), `${rel}: missing meta description`);
    assert(/<link rel="canonical" href="https:\/\/[^"]+">/.test(html), `${rel}: missing canonical link`);

    // Validate all JSON-LD blocks
    const ldRegex = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
    let m;
    while ((m = ldRegex.exec(html)) !== null) {
      JSON.parse(m[1]);
      jsonLdCount++;
    }

    // Validate internal links & image sources exist in dist/
    const attrRegex = /(?:href|src)="(\/[^"#?]*)"/g;
    while ((m = attrRegex.exec(html)) !== null) {
      const target = m[1];
      let candidate = path.join(DIST, target);
      if (target.endsWith('/')) candidate = path.join(DIST, target, 'index.html');
      try {
        await fs.access(candidate);
      } catch {
        // Check if directory with index.html
        await fs.access(path.join(candidate, 'index.html')).catch(() => {
          throw new Error(`VERIFY FAILED: broken internal link ${target} in ${rel}`);
        });
      }
    }
  }

  const sitemap = await fs.readFile(path.join(DIST, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert(locs.length >= 10, `sitemap.xml has too few URLs (${locs.length})`);
  assert(new Set(locs).size === locs.length, 'sitemap.xml contains duplicate <loc>');
  assert(locs.some((u) => u.endsWith('/projects/rvna/')), 'sitemap missing /projects/rvna/');
  assert(locs.some((u) => u.endsWith('/projects/octops/')), 'sitemap missing /projects/octops/');
  assert(locs.some((u) => u.endsWith('/manifests/')), 'sitemap missing /manifests/');
  assert(
    locs.some((u) => u.endsWith('/manifests/concept-architect/')),
    'sitemap missing /manifests/concept-architect/'
  );

  const robots = await fs.readFile(path.join(DIST, 'robots.txt'), 'utf8');
  assert(robots.includes('Allow: /') && robots.includes('Sitemap: https://'), 'robots.txt malformed');

  const rss = await fs.readFile(path.join(DIST, 'rss.xml'), 'utf8');
  assert(rss.includes('<rss version="2.0"') && rss.includes('<item>'), 'rss.xml malformed');

  const atom = await fs.readFile(path.join(DIST, 'atom.xml'), 'utf8');
  assert(atom.includes('<feed xmlns="http://www.w3.org/2005/Atom"') && atom.includes('<entry>'), 'atom.xml malformed');

  console.log(
    `VERIFY OK: ${htmlFiles.length} HTML pages, ${locs.length} sitemap URLs, ${jsonLdCount} valid JSON-LD blocks, 0 broken internal links.`
  );
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
