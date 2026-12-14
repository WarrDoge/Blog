#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';
import { marked } from 'marked';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const STATIC_DIR = path.join(ROOT, 'static');
const POSTS_DIR = path.join(ROOT, 'content', 'posts');
const FEED_PATH = path.join(ROOT, 'data', 'github-feed.json');
const MANIFESTS_DATA_PATH = path.join(ROOT, 'data', 'manifests.json');
const CONFIG_PATH = path.join(ROOT, 'site.config.json');

marked.setOptions({
  gfm: true,
  breaks: false,
});

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(str = '') {
  return escapeHtml(str);
}

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
  return d.toISOString().slice(0, 10);
}

function formatDateLong(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function readingTime(text) {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.round(words / 220))} min read`;
}

function langColor(lang) {
  const map = {
    TypeScript: '#3178c6',
    Go: '#00add8',
    Rust: '#dea584',
    Python: '#3572a5',
    Shell: '#89e051',
    Ruby: '#cc342d',
    C: '#555555',
    Zig: '#ec915c',
    Nix: '#7e7eff',
    Kotlin: '#a97bff',
    Dockerfile: '#384d54',
  };
  return map[lang] || '#c2410c';
}

function canonicalUrl(siteUrl, routePath) {
  const base = siteUrl.replace(/\/+$/, '');
  if (!routePath || routePath === '/') return `${base}/`;
  const clean = routePath.startsWith('/') ? routePath : `/${routePath}`;
  return `${base}${clean.endsWith('/') || clean.includes('.') ? clean : `${clean}/`}`;
}

async function copyDir(src, dest) {
  await fs.mkdir(dest, { recursive: true });
  const entries = await fs.readdir(src, { withFileTypes: true });
  for (const entry of entries) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      await copyDir(s, d);
    } else {
      await fs.copyFile(s, d);
    }
  }
}

async function writePage(relPath, content) {
  const fullPath = path.join(DIST, relPath);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, content, 'utf8');
}

function jsonLdScript(data) {
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return `<script type="application/ld+json">${json}</script>`;
}

function renderLayout({
  config,
  siteUrl,
  title,
  description,
  routePath,
  navKey,
  ogType = 'website',
  ogImage = '/images/og-default.png',
  keywords = [],
  jsonLd = [],
  publishedTime,
  modifiedTime,
  bodyHtml,
  extraScript = '',
}) {
  const canonical = canonicalUrl(siteUrl, routePath);
  const fullOgImage = ogImage.startsWith('http')
    ? ogImage
    : `${siteUrl.replace(/\/+$/, '')}${ogImage}`;
  const googleVerify =
    process.env.GOOGLE_SITE_VERIFICATION || config.googleSiteVerification || '';

  const navItems = [
    { key: 'home', href: '/', label: 'Home' },
    { key: 'projects', href: '/projects/', label: 'Projects' },
    { key: 'manifests', href: '/manifests/', label: 'Manifests' },
    { key: 'posts', href: '/posts/', label: 'Writing' },
    { key: 'feed', href: '/feed/', label: 'Dev Feed' },
    { key: 'about', href: '/about/', label: 'About' },
  ];

  const metaExtra = [
    keywords.length
      ? `<meta name="keywords" content="${escapeHtml(keywords.join(', '))}">`
      : '',
    googleVerify
      ? `<meta name="google-site-verification" content="${escapeHtml(googleVerify)}">`
      : '',
    publishedTime
      ? `<meta property="article:published_time" content="${escapeHtml(publishedTime)}">`
      : '',
    modifiedTime
      ? `<meta property="article:modified_time" content="${escapeHtml(modifiedTime)}">`
      : '',
  ]
    .filter(Boolean)
    .join('\n  ');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="author" content="${escapeHtml(config.author.name)} (${escapeHtml(config.author.handle)})">
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
  <link rel="canonical" href="${escapeHtml(canonical)}">
  ${metaExtra}
  <meta property="og:site_name" content="${escapeHtml(config.siteName)}">
  <meta property="og:type" content="${escapeHtml(ogType)}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:image" content="${escapeHtml(fullOgImage)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(fullOgImage)}">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="alternate" type="application/rss+xml" title="${escapeHtml(config.siteName)} RSS" href="/rss.xml">
  <link rel="alternate" type="application/atom+xml" title="${escapeHtml(config.siteName)} Atom" href="/atom.xml">
  <link rel="stylesheet" href="/styles.css">
  <script>(function(){try{var t=localStorage.getItem('wd-theme');if(t==='dark'||t==='light'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();</script>
  ${jsonLd.map(jsonLdScript).join('\n  ')}
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="/">
        <img class="brand-mark" src="/favicon.svg" alt="" width="26" height="26">
        <span>WarrDoge<span style="color:var(--accent)">.</span>devlog</span>
      </a>
      <nav class="nav" aria-label="Main navigation">
        ${navItems
          .map(
            (n) =>
              `<a href="${n.href}"${navKey === n.key ? ' aria-current="page"' : ''}>${n.label}</a>`
          )
          .join('')}
        <a href="${escapeHtml(config.author.github)}" rel="me noopener">GitHub ↗</a>
        <button class="theme-btn" id="theme-toggle" type="button" aria-label="Toggle light or dark theme">theme</button>
      </nav>
    </div>
  </header>

  <main id="main">
    <div class="container">
      ${bodyHtml}
    </div>
  </main>

  <footer class="site-footer">
    <div class="container footer-inner">
      <div>
        <strong>${escapeHtml(config.author.name)}</strong> (<a href="${escapeHtml(config.author.github)}" rel="me noopener">@${escapeHtml(config.author.handle)}</a>) — Open-source infrastructure &amp; self-hosted developer software.
      </div>
      <div class="footer-links">
        <a href="/projects/rvna/">RVNA</a>
        <a href="/projects/octops/">OctOps</a>
        <a href="/manifests/">Manifests</a>
        <a href="/feed/">Dev Feed</a>
        <a href="/rss.xml">RSS</a>
        <a href="/atom.xml">Atom</a>
        <a href="/sitemap.xml">Sitemap</a>
        <a href="/llms.txt">llms.txt</a>
      </div>
    </div>
  </footer>

  <script>
  (function(){
    var btn = document.getElementById('theme-toggle');
    if(!btn) return;
    function current(){
      var attr = document.documentElement.getAttribute('data-theme');
      if(attr) return attr;
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    function sync(){ btn.textContent = current() === 'dark' ? 'light' : 'dark'; }
    sync();
    btn.addEventListener('click', function(){
      var next = current() === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('wd-theme', next); } catch(e) {}
      sync();
    });
  })();
  </script>
  ${extraScript}
</body>
</html>
`;
}

function renderFeedRows(items, { showRepoFilter = false } = {}) {
  const repos = [...new Set(items.map((i) => i.repo))];
  const controls = showRepoFilter
    ? `<div class="feed-controls" role="group" aria-label="Filter feed by repository">
        <button class="filter-chip active" type="button" data-filter="all">All (${items.length})</button>
        ${repos
          .map(
            (r) =>
              `<button class="filter-chip" type="button" data-filter="${escapeHtml(r)}">${escapeHtml(r)}</button>`
          )
          .join('')}
      </div>`
    : '';

  const rows = items
    .map((item) => {
      const badge =
        item.type === 'release'
          ? `<span class="badge badge-release">${escapeHtml(item.tag)}</span>`
          : `<a class="feed-sha" href="${escapeHtml(item.url)}" rel="noopener">${escapeHtml(item.sha || 'commit')}</a>`;
      return `<li class="feed-row" data-repo="${escapeHtml(item.repo)}">
        <time class="feed-date" datetime="${escapeHtml(item.date)}">${formatDate(item.date)}</time>
        <span class="feed-repo"><a href="/projects/${escapeHtml(item.repoSlug)}/">${escapeHtml(item.repo)}</a></span>
        <span class="feed-msg"><a href="${escapeHtml(item.url)}" rel="noopener" style="color:inherit">${escapeHtml(item.title)}</a></span>
        <span>${badge}</span>
      </li>`;
    })
    .join('\n');

  return `${controls}<ol class="feed-list">${rows}</ol>`;
}

const CURATED_PROJECTS = {
  'tak-game-android': {
    heading: 'Tak for Android — Open-Source Tak Board Game & AI',
    title: 'Tak for Android — Open-Source Tak Board Game & AI (Kotlin) | WarrDoge',
    cardSummary:
      'Open-source Tak board game for Android (Kotlin, GPL-2.0): two-player pass-and-play or 3-level AI opponent, PTN notation, wooden 3D pieces, and a JVM CLI self-play harness.',
    description:
      'Tak for Android by WarrDoge: open-source Kotlin implementation of the Tak board game with three AI difficulty levels, PTN notation, and a CLI self-play harness.',
    keywords: [
      'Tak board game Android',
      'Tak game open source',
      'WarrDoge tak-game-android',
      'Kotlin Tak AI',
      'PlayTak PTN',
    ],
    specs: [
      ['Platform', 'Android (Kotlin) + JVM CLI'],
      ['AI Engine', 'Easy · Medium · Hard'],
      ['Rules & Notation', 'ustak.org · PlayTak PTN'],
      ['License', 'GPL-2.0'],
    ],
    proseHtml: `
      <h2>Features</h2>
      <ul>
        <li><strong>Two-player &amp; AI modes:</strong> Play two players on one phone or challenge the built-in AI across three difficulty levels (<code>easy</code>, <code>medium</code>, <code>hard</code>).</li>
        <li><strong>Official rules &amp; tactile board:</strong> Rules, piece counts, and PTN move notation follow <a href="https://ustak.org" rel="noopener">ustak.org</a> and <a href="https://playtak.com" rel="noopener">playtak.com</a>, paired with wooden-styled 3D pieces, marble board textures, and an adaptive launcher icon.</li>
        <li><strong>Standalone CLI harness:</strong> Replay Portable Tak Notation games, query AI replies, or benchmark AI strength via self-play directly from the terminal.</li>
      </ul>

      <h2>Build &amp; CLI Self-Play</h2>
      <pre><code>echo "sdk.dir=$HOME/Android/Sdk" &gt; local.properties
./gradlew test assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk

# Run the JVM CLI harness for PTN analysis &amp; AI self-play
./gradlew :cli:installDist
cli/build/install/cli/bin/cli 5 hard black a1 c4 c3
TAK_DEBUG=1 cli/build/install/cli/bin/cli selfplay 5 hard medium 2</code></pre>
    `,
  },
  'too-long-to-draw': {
    heading: 'too-long-to-draw — Freehand-to-Diagram Architecture Editor',
    title: 'too-long-to-draw — Local Freehand Architecture Diagram Editor | WarrDoge',
    cardSummary:
      'Local draw.io-inspired architecture diagram editor in TypeScript & Bun: sketch freehand, press Space, and a hybrid recognizer converts strokes into clean shapes and connectors.',
    description:
      'too-long-to-draw is a local TypeScript, Bun, and Preact architecture diagram editor that converts freehand sketches into clean shapes and connectors on Space.',
    keywords: [
      'too-long-to-draw',
      'WarrDoge too-long-to-draw',
      'freehand diagram editor',
      'architecture diagram tool',
      'local draw.io alternative',
      'Bun Preact TypeScript',
    ],
    specs: [
      ['Stack', 'TypeScript · Bun · Preact 11'],
      ['Validation', 'Zod 4 · Strict TS'],
      ['Key Feature', 'Freehand Draw Mode → Space'],
      ['License', 'Apache-2.0'],
    ],
    proseHtml: `
      <h2>Freehand Sketch to Clean Architecture Diagram</h2>
      <p>
        <strong>too-long-to-draw</strong> is a local, single-user diagram editor inspired by draw.io and tuned for architecture diagrams. In <strong>draw mode</strong>, sketch boxes, containers, and arrows freehand, press <code>Space</code>, and a hybrid stroke clustering and shape recognizer converts every sketch into clean shapes (<code>rectangle</code>, <code>rounded-rectangle</code>, <code>ellipse</code>, <code>diamond</code>, <code>triangle</code>, <code>parallelogram</code>, <code>hexagon</code>, <code>cylinder</code>, <code>cloud</code>) and straight or orthogonal connectors.
      </p>
      <ul>
        <li><strong>Smart sketching ergonomics:</strong> Hold <code>Ctrl</code> to force squares, favor rectangles over parallelograms cleanly, and automatically adopt contained shapes when placing or resizing a container.</li>
        <li><strong>Zero build step, single Bun process:</strong> <code>Bun.serve</code> serves both the Preact + Signals frontend and the REST API, saving Zod-validated diagram JSON atomically to <code>./diagrams/</code>.</li>
        <li><strong>Hardened local API:</strong> Binds strictly to <code>127.0.0.1</code>, enforces <code>Host</code> and <code>Origin</code> checks against DNS rebinding, and uses byte-hash <code>ETag</code> / <code>If-Match</code> concurrency guards so two tabs never clobber each other.</li>
      </ul>

      <h2>Run Locally</h2>
      <pre><code>git clone https://github.com/WarrDoge/too-long-to-draw.git
cd too-long-to-draw
bun run setup
bun run dev      # Bun HMR server + editor on http://127.0.0.1:3000
bun run check    # Biome + tsc (root/core/web) + unit tests</code></pre>
    `,
  },
  netsurf: {
    heading: 'NetSurf — No-GUI Linux Framebuffer Browser Renderer',
    title: 'NetSurf No-GUI Linux Framebuffer Browser Renderer (C) | WarrDoge',
    cardSummary:
      'Custom C fork of NetSurf 3.11 rendering directly to the Linux framebuffer without X11/Wayland, extended with CSS var(), flex gap, Promise/microtasks, querySelector, and ES2015 Duktape support.',
    description:
      'WarrDoge/netsurf: no-GUI Linux framebuffer browser renderer in C (headless-framebuffer) with CSS custom properties, flex gap, Promise, querySelector, and requestAnimationFrame.',
    keywords: [
      'NetSurf Linux framebuffer',
      'no-GUI browser renderer',
      'headless framebuffer browser',
      'WarrDoge netsurf',
      'Linux console web browser',
      'libcss var()',
    ],
    specs: [
      ['Language', 'C (NetSurf 3.11 + libs)'],
      ['Frontend', 'No-GUI Linux Framebuffer'],
      ['Modern Web', 'CSS var() · gap · Promise · DOM'],
      ['License', 'GPL-2.0'],
    ],
    proseHtml: `
      <h2>Web Rendering Directly on the Linux Framebuffer (No X11 / Wayland)</h2>
      <p>
        <strong>WarrDoge/netsurf</strong> builds on the complete NetSurf 3.11 C source tree (<code>libcss</code>, <code>libdom</code>, <code>libhubbub</code>, <code>libnsfb</code>, Duktape) to create a lightweight <strong>no-GUI Linux framebuffer browser renderer</strong> (<code>headless-framebuffer</code>) capable of rendering modern web layouts directly on raw Linux consoles without a display server.
      </p>
      <ul>
        <li><strong>Modern CSS additions:</strong> Added CSS custom properties and <code>var()</code> resolution to <code>libcss</code> alongside <code>row-gap</code> and the <code>gap</code> shorthand in flexbox layout.</li>
        <li><strong>Modern JavaScript &amp; DOM:</strong> Enabled JavaScript execution by default, added <code>Promise</code> with a microtask queue, implemented <code>querySelector</code>, <code>querySelectorAll</code>, <code>matches</code>, and <code>closest</code>, added <code>Storage</code>, <code>requestAnimationFrame</code>, and missing ES2015 standard library functions for Duktape.</li>
        <li><strong>Live reflow &amp; Linux VT hygiene:</strong> Rebuilds the box tree when scripts mutate the DOM while keeping the previous box tree drawable mid-reflow, preserves panel modes on shrink, drops input grab when another VT owns the display, and restores console state cleanly on termination signals.</li>
      </ul>

      <h2>Build from Source</h2>
      <pre><code>git clone https://github.com/WarrDoge/netsurf.git
cd netsurf
make TARGET=framebuffer</code></pre>
    `,
  },
  tuncat: {
    heading: 'tuncat — Pure-Go AnyConnect VPN & Tunnel Utility',
    title: 'tuncat — Pure-Go Cisco AnyConnect Tunnel Management Utility | WarrDoge',
    cardSummary:
      'Universal tunnel management utility in pure Go inspired by netcat and rclone. Embeds a Cisco AnyConnect-compatible VPN core in-process with zero openconnect or openssl runtime binaries.',
    description:
      'tuncat by WarrDoge: pure-Go Cisco AnyConnect-compatible VPN and tunnel utility with in-process TLS/TUN handling, YAML split routes, and automatic config secret obscuring.',
    keywords: [
      'tuncat',
      'WarrDoge tuncat',
      'Go AnyConnect VPN client',
      'pure Go OpenConnect alternative',
      'tunnel management CLI',
    ],
    specs: [
      ['Language', 'Pure Go (single binary)'],
      ['Protocol', 'Cisco AnyConnect-compatible'],
      ['Auth', 'PFX Cert + Password (mandatory)'],
      ['License', 'MIT'],
    ],
    proseHtml: `
      <h2>In-Process Tunnel Management Without External Binaries</h2>
      <p>
        Inspired by <code>netcat</code> and <code>rclone</code>, <strong>tuncat</strong> embeds a Cisco AnyConnect-compatible VPN engine directly inside a single Go binary — requiring no external <code>openconnect</code> or <code>openssl</code> runtime executables on Linux, macOS, or Windows.
      </p>
      <ul>
        <li><strong>Drop-in config &amp; CLI workflow:</strong> Supports YAML configuration (<code>./tuncat/config.yaml</code>, <code>~/.tuncat/config.yaml</code>) with <code>split_routes</code>, <code>dns_domains</code>, <code>base_mtu</code>, and <code>verify_url</code> health checks.</li>
        <li><strong>Automatic secret obscuring:</strong> Run <code>tuncat obscure</code> to generate <code>obscured:...</code> secrets; if a config file holds plaintext <code>password</code> or <code>pfx_password</code>, <code>tuncat</code> automatically rewrites them to obscured values after a successful connection.</li>
        <li><strong>Cross-platform TUN support:</strong> Works on Linux (<code>/dev/net/tun</code>), macOS, and Windows with administrator privileges.</li>
      </ul>

      <h2>Quick Start</h2>
      <pre><code># Obscure credentials for config.yaml
tuncat obscure

# Connect using your YAML profile (disconnect with Ctrl+C)
sudo tuncat -config ./tuncat/config.yaml</code></pre>
    `,
  },
  skills: {
    heading: 'WarrDoge/skills — Custom AI Agent Skills & Hermes Plugins',
    title: 'WarrDoge/skills — Custom AI Agent Skills, Hardware Triage & Hermes Plugins | WarrDoge',
    cardSummary:
      'Reusable AI coding agent skills (functional simplicity, no-AI-attribution git hooks, Herdr multi-agent orchestration, Raspberry Pi / Jetson / SWD-JTAG hardware bring-up) and Hermes plugins.',
    description:
      'Installable collection of custom AI agent skills and Hermes plugins from WarrDoge covering clean architecture, no-AI-attribution git hooks, Herdr fleet orchestration, and embedded SBC triage.',
    keywords: [
      'WarrDoge skills',
      'AI agent skills',
      'Claude Code skills',
      'Hermes plugins',
      'Raspberry Pi boot triage skill',
      'Jetson Orin triage skill',
      'no-ai-attribution git hooks',
    ],
    specs: [
      ['Skills Included', '7 Curated Agent Skills'],
      ['Plugins', 'caveman-reinforce (Hermes)'],
      ['Installers', 'npx skills · skillfish'],
      ['License', 'Apache-2.0'],
    ],
    proseHtml: `
      <h2>Included Agent Skills</h2>
      <ul>
        <li><code>functional-simplicity</code> — Separates actions, calculations, and data during coding work (can auto-load on every session via a <code>SessionStart</code> hook).</li>
        <li><code>no-ai-attribution</code> — Keeps AI attribution lines out of commits, PRs, docs, and comments, shipping global git hooks that enforce the rule automatically.</li>
        <li><code>herdr</code> — Drives <a href="https://herdr.dev" rel="noopener">Herdr</a> panes, tabs, and worker agent fleets with worktree-per-writer isolation and stalled-prompt recovery.</li>
        <li><code>board-console-access</code> — Opens and verifies serial, SSH, netconsole, and USB gadget debug channels on headless single-board computers.</li>
        <li><code>raspberry-pi-boot-triage</code> — Diagnoses Raspberry Pi 4/5 boot failures from activity LED flash codes to bootloader EEPROM and <code>config.txt</code>.</li>
        <li><code>jetson-orin-triage</code> — Troubleshoots Jetson Orin Nano/NX/AGX over the J14 debug UART, forced recovery, <code>nvbootctrl</code> A/B slots, and L4T boot logs.</li>
        <li><code>debug-probe-swd-jtag</code> — Configures Raspberry Pi Debug Probes and CMSIS-DAP/FTDI adapters for UART console vs SWD/JTAG debugging with OpenOCD/GDB.</li>
      </ul>

      <h2>Hermes Plugins</h2>
      <ul>
        <li><code>caveman-reinforce</code> — Re-injects the active caveman verbosity level into every Hermes turn so terse output style never drifts across long sessions.</li>
      </ul>

      <h2>Install</h2>
      <pre><code># Install skills with skills CLI or skillfish
npx skills@latest add WarrDoge/skills
skillfish add WarrDoge/skills --all --global

# Install the Hermes plugin
hermes plugins install WarrDoge/skills/hermes-plugins/caveman-reinforce --enable</code></pre>
    `,
  },
};

function renderProjectCard(repo, customSummary = '') {
  const curated = CURATED_PROJECTS[repo.name];
  const desc =
    customSummary ||
    curated?.cardSummary ||
    repo.description ||
    repo.readmeSummary ||
    'Open-source repository by WarrDoge.';
  const latestRel = repo.releases?.[0];
  return `<article class="card">
    <div class="card-title-row">
      <h3><a href="/projects/${escapeHtml(repo.slug)}/">${escapeHtml(repo.name)}</a></h3>
      ${latestRel ? `<span class="badge badge-release">${escapeHtml(latestRel.tag)}</span>` : ''}
    </div>
    <p>${escapeHtml(desc)}</p>
    <div class="meta-row">
      ${repo.language ? `<span><span class="lang-dot" style="background:${langColor(repo.language)}"></span> ${escapeHtml(repo.language)}</span>` : ''}
      ${repo.license ? `<span>${escapeHtml(repo.license)}</span>` : ''}
      ${repo.stars > 0 ? `<span>★ ${repo.stars}</span>` : ''}
      <span>updated ${formatDate(repo.pushedAt)}</span>
    </div>
    <div class="card-links">
      <a href="/projects/${escapeHtml(repo.slug)}/">Project overview →</a>
      <a href="${escapeHtml(repo.htmlUrl)}" rel="noopener">GitHub repo ↗</a>
    </div>
  </article>`;
}

function renderRvnaPage(repo, posts, config, siteUrl) {
  const rvnaPosts = posts.filter((p) => (p.repo || '').toLowerCase() === 'rvna');
  const title = 'RVNA — Self-Hosted Jira, Service Management & Confluence Alternative | WarrDoge';
  const description =
    'RVNA (say "runa") is an open-source, self-hosted issue tracker, service desk, and wiki built in SvelteKit and PostgreSQL 17, with Jira and Confluence import.';

  const softwareJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareSourceCode',
    name: 'RVNA',
    alternateName: ['Runa', 'WarrDoge/RVNA'],
    description,
    url: canonicalUrl(siteUrl, '/projects/rvna/'),
    codeRepository: repo.htmlUrl,
    programmingLanguage: ['TypeScript', 'Svelte', 'SQL'],
    runtimePlatform: 'Node.js 26, SvelteKit, PostgreSQL 17',
    license: 'https://www.apache.org/licenses/LICENSE-2.0',
    dateCreated: repo.createdAt,
    dateModified: repo.pushedAt,
    author: {
      '@type': 'Person',
      name: config.author.name,
      alternateName: config.author.handle,
      url: config.author.github,
    },
    keywords: [
      'RVNA',
      'self-hosted Jira alternative',
      'open source Confluence alternative',
      'self-hosted Jira Service Management alternative',
      'SvelteKit issue tracker',
      'JQL issue search',
      'Jira importer',
      'Confluence importer',
      'PostgreSQL 17',
    ],
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: canonicalUrl(siteUrl, '/') },
      { '@type': 'ListItem', position: 2, name: 'Projects', item: canonicalUrl(siteUrl, '/projects/') },
      { '@type': 'ListItem', position: 3, name: 'RVNA', item: canonicalUrl(siteUrl, '/projects/rvna/') },
    ],
  };

  const bodyHtml = `
    <nav class="breadcrumb" aria-label="Breadcrumb">
      <a href="/">Home</a> <span>/</span> <a href="/projects/">Projects</a> <span>/</span> <span>RVNA</span>
    </nav>

    <header class="page-header">
      <span class="badge badge-accent">Flagship Open-Source Project · Apache-2.0</span>
      <h1>RVNA — Self-Hosted Issue Tracker, Service Desk &amp; Wiki</h1>
      <p class="page-lead">
        <strong>RVNA</strong> (pronounced <em>"runa"</em>) replaces Jira, Jira Service Management, and Confluence inside a single SvelteKit + PostgreSQL 17 application — complete with JQL search, sprint boards, SLA-tracked service queues, hierarchical wiki pages, and idempotent Jira &amp; Confluence importers.
      </p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="${escapeHtml(repo.htmlUrl)}" rel="noopener">View WarrDoge/RVNA on GitHub ↗</a>
        ${rvnaPosts[0] ? `<a class="btn" href="/posts/${escapeHtml(rvnaPosts[0].slug)}/">Read architecture deep dive →</a>` : ''}
      </div>
    </header>

    <div class="spec-grid">
      <div class="spec-box"><div class="spec-label">Stack</div><div class="spec-value">SvelteKit · Node.js 26 · TS</div></div>
      <div class="spec-box"><div class="spec-label">Database &amp; Jobs</div><div class="spec-value">PostgreSQL 17 · Drizzle · pg-boss</div></div>
      <div class="spec-box"><div class="spec-label">License</div><div class="spec-value">${escapeHtml(repo.license || 'Apache-2.0')}</div></div>
      <div class="spec-box"><div class="spec-label">GitHub Stars</div><div class="spec-value">★ ${repo.stars}</div></div>
      <div class="spec-box"><div class="spec-label">Last Push</div><div class="spec-value">${formatDate(repo.pushedAt)}</div></div>
    </div>

    <section class="section">
      <h2>Screenshots</h2>
      <div class="gallery">
        <figure class="shot">
          <img src="/images/rvna-dashboard.png" width="1440" height="900" alt="RVNA dashboard showing issue list, pie chart, created vs resolved chart, statistics table, and activity stream" loading="eager">
          <figcaption>Configurable dashboard with issue gadgets, statistics tables, and activity stream.</figcaption>
        </figure>
        <figure class="shot">
          <img src="/images/rvna-board.png" width="1440" height="900" alt="RVNA agile sprint board with drag-and-drop columns" loading="lazy">
          <figcaption>Active sprint board alongside backlog, epics, versions, and burndown reports.</figcaption>
        </figure>
        <figure class="shot">
          <img src="/images/rvna-service-desk.png" width="1440" height="520" alt="RVNA service desk agent queue with SLA timers" loading="lazy">
          <figcaption>Built-in service desk portal and agent queues with working-hours SLA timers.</figcaption>
        </figure>
        <figure class="shot">
          <img src="/images/rvna-wiki.png" width="1440" height="1100" alt="RVNA wiki page with sidebar page tree, table of contents, tasks, panels, and code" loading="lazy">
          <figcaption>Confluence-compatible wiki with page tree, read restrictions, and rich editor.</figcaption>
        </figure>
      </div>
    </section>

    <section class="prose section">
      <h2>What RVNA Includes Out of the Box</h2>
      <ul>
        <li><strong>Issue Tracker &amp; Agile Boards:</strong> Sprint boards with drag-and-drop, backlog with epics and versions, four board reports including burndown charts, visual workflow diagrams, dashboards with isolated gadgets, and JQL search with saved filters and CSV/data export.</li>
        <li><strong>Service Desk with SLAs:</strong> Customer-facing help desk portal organized by request type groups, agent queues with live SLA timer columns, SLA working-hours calendars, attachments, and conversation threads.</li>
        <li><strong>Knowledge Base &amp; Wiki:</strong> Hierarchical spaces and page trees, table of contents, tasks, info panels, code blocks, page version history, and page-level read restrictions.</li>
        <li><strong>Idempotent Jira &amp; Confluence Importer:</strong> Upserts users, projects, issues, comments, worklogs, watchers, links, attachments (content-addressed by SHA-256), boards, sprints, permissions, and Confluence spaces. Tracks local edits via <code>locally_changed_at</code> so re-imports never clobber changes made inside RVNA unless <code>--overwrite-local</code> is passed.</li>
        <li><strong>Drop-In URL Routing &amp; Integrations:</strong> Reroutes legacy Jira and Confluence URLs automatically, supports OIDC SSO alongside local accounts &amp; API tokens, integrates with GitLab webhooks/REST API, and runs background mail/webhook workers on PostgreSQL via <code>pg-boss</code>.</li>
      </ul>

      <h2>Run RVNA Locally</h2>
      <pre><code>git clone https://github.com/WarrDoge/RVNA.git
cd RVNA
cp .env.example .env      # configure DATABASE_URL and ORIGIN
npm install
docker compose up -d db   # PostgreSQL 17 on 127.0.0.1:55440
npm run dev               # single SvelteKit server on :6460</code></pre>

      <h3>Import Existing Jira &amp; Confluence Data</h3>
      <pre><code>npm run import -- jira
npm run import -- jira --project DEMO --skip-attachments
npm run import -- confluence
npm run import -- confluence-groups</code></pre>
      <p>
        Optional Atlassian private REST endpoints (agile board layouts, SLA calendars, dashboards, workflow designer) stay off by default and require passing <code>--private-apis</code> explicitly.
      </p>
    </section>

    ${
      repo.commits?.length
        ? `<section class="section">
            <div class="section-head">
              <h2>Recent Commits on WarrDoge/RVNA</h2>
              <a class="section-link" href="${escapeHtml(repo.htmlUrl)}/commits" rel="noopener">All commits ↗</a>
            </div>
            ${renderFeedRows(
              repo.commits.map((c) => ({
                type: 'commit',
                repo: 'RVNA',
                repoSlug: 'rvna',
                date: c.date,
                title: c.message,
                url: c.htmlUrl,
                sha: c.sha,
              }))
            )}
          </section>`
        : ''
    }

    <div class="repo-banner">
      <div>
        <strong>Explore the RVNA source code &amp; architecture diagrams</strong>
        <div style="color:var(--ink-muted);font-size:0.92rem">Full README, Mermaid diagrams, Drizzle schema, and Playwright QA tools live on GitHub.</div>
      </div>
      <a class="btn btn-primary" href="${escapeHtml(repo.htmlUrl)}" rel="noopener">github.com/WarrDoge/RVNA ↗</a>
    </div>
  `;

  return renderLayout({
    config,
    siteUrl,
    title,
    description,
    routePath: '/projects/rvna/',
    navKey: 'projects',
    ogImage: '/images/og-rvna.png',
    keywords: [
      'RVNA',
      'WarrDoge RVNA',
      'self-hosted Jira alternative',
      'open source Confluence alternative',
      'SvelteKit issue tracker',
      'Jira Service Management alternative',
      'JQL',
    ],
    jsonLd: [softwareJsonLd, breadcrumbJsonLd],
    modifiedTime: repo.pushedAt,
    bodyHtml,
  });
}

function renderOctopsPage(repo, posts, config, siteUrl) {
  const octPosts = posts.filter((p) => (p.repo || '').toLowerCase() === 'octops');
  const latestRel = repo.releases?.[0];
  const title = 'OctOps — Like kubectx for Docker Over WireGuard Without SSH | WarrDoge';
  const description =
    'OctOps is an open-source Go CLI and WireGuard relay for running stock docker and docker compose on remote Linux hosts without SSH or open inbound ports.';

  const softwareJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareSourceCode',
    name: 'OctOps',
    alternateName: ['oct', 'WarrDoge/OctOps'],
    description,
    url: canonicalUrl(siteUrl, '/projects/octops/'),
    codeRepository: repo.htmlUrl,
    programmingLanguage: ['Go', 'Shell'],
    runtimePlatform: 'Linux 5.6+, macOS, Docker CLI, WireGuard',
    softwareVersion: latestRel?.tag || 'v0.2.2',
    license: 'https://www.apache.org/licenses/LICENSE-2.0',
    dateCreated: repo.createdAt,
    dateModified: repo.pushedAt,
    author: {
      '@type': 'Person',
      name: config.author.name,
      alternateName: config.author.handle,
      url: config.author.github,
    },
    keywords: [
      'OctOps',
      'kubectx for Docker',
      'Docker WireGuard relay',
      'remote Docker without SSH',
      'Docker context WireGuard',
      'Gobra verified Go',
      'AI agent Docker deployment',
    ],
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: canonicalUrl(siteUrl, '/') },
      { '@type': 'ListItem', position: 2, name: 'Projects', item: canonicalUrl(siteUrl, '/projects/') },
      { '@type': 'ListItem', position: 3, name: 'OctOps', item: canonicalUrl(siteUrl, '/projects/octops/') },
    ],
  };

  const bodyHtml = `
    <nav class="breadcrumb" aria-label="Breadcrumb">
      <a href="/">Home</a> <span>/</span> <a href="/projects/">Projects</a> <span>/</span> <span>OctOps</span>
    </nav>

    <header class="page-header">
      <div style="display:flex;align-items:center;gap:1.25rem;flex-wrap:wrap;margin-bottom:0.8rem">
        <img src="/images/octops-logo.png" alt="OctOps logo" width="84" height="72" style="border-radius:10px;background:#101319;padding:8px;border:1px solid var(--border)">
        <div>
          <span class="badge badge-accent">Flagship Open-Source Project · Apache-2.0</span>
          ${latestRel ? `<span class="badge badge-release" style="margin-left:0.4rem">${escapeHtml(latestRel.tag)}</span>` : ''}
          <h1 style="margin:0.35rem 0 0">OctOps — kubectx for Docker Over WireGuard</h1>
        </div>
      </div>
      <p class="page-lead">
        Run stock <code>docker</code> and <code>docker compose</code> on remote Linux machines through a single WireGuard relay — with <strong>no SSH</strong>, <strong>no open inbound ports on worker VMs</strong>, and private host-to-host mesh networking.
      </p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="${escapeHtml(repo.htmlUrl)}" rel="noopener">View WarrDoge/OctOps on GitHub ↗</a>
        <a class="btn" href="${escapeHtml(repo.htmlUrl)}/releases" rel="noopener">Releases (${escapeHtml(latestRel?.tag || 'latest')}) ↗</a>
        ${octPosts[0] ? `<a class="btn" href="/posts/${escapeHtml(octPosts[0].slug)}/">Read technical write-up →</a>` : ''}
      </div>
    </header>

    <div class="spec-grid">
      <div class="spec-box"><div class="spec-label">Language</div><div class="spec-value">Go (single binary: <code>oct</code>)</div></div>
      <div class="spec-box"><div class="spec-label">Latest Release</div><div class="spec-value">${escapeHtml(latestRel?.tag || 'v0.2.2')}</div></div>
      <div class="spec-box"><div class="spec-label">Transport</div><div class="spec-value">WireGuard UDP/51820 + TCP/7443</div></div>
      <div class="spec-box"><div class="spec-label">Formal Verification</div><div class="spec-value">Gobra (<code>internal/rules</code>)</div></div>
      <div class="spec-box"><div class="spec-label">License</div><div class="spec-value">${escapeHtml(repo.license || 'Apache-2.0')}</div></div>
    </div>

    <section class="prose section">
      <h2>How OctOps Works</h2>
      <p>
        OctOps ships as one binary, <code>oct</code>, with three roles:
      </p>
      <ul>
        <li><strong>Relay:</strong> Runs on a single host with a public address (TCP <code>7443</code> + UDP <code>51820</code>) and forwards Docker requests and inter-machine WireGuard traffic.</li>
        <li><strong>Machine Client:</strong> Dials out from each Linux host (Linux 5.6+) over WireGuard and exposes the local Docker socket to the relay — no SSH daemon or inbound firewall holes required.</li>
        <li><strong>Local CLI:</strong> Creates a native Docker context per machine so every plain <code>docker</code> or <code>docker compose</code> command works natively from your laptop or an AI coding agent.</li>
      </ul>

      <h2>Daily Workflow</h2>
      <pre><code>oct ls                        # list joined machines &amp; private IPs
oct vm1                       # switch docker context to vm1 (like kubectx)
docker compose up -d          # runs on vm1; .env &amp; compose.yaml stay local
oct vm2 'docker logs -f web'  # target one machine without switching context
docker context use default    # switch back to local Docker</code></pre>

      <h2>Three-Command Setup</h2>
      <pre><code># 1. On the relay host (open TCP 7443 and UDP 51820)
curl -fsSL https://raw.githubusercontent.com/WarrDoge/OctOps/main/install.sh | sudo bash -s -- relay init --addr 203.0.113.7
sudo oct relay token add my-laptop

# 2. On your workstation
curl -fsSL https://raw.githubusercontent.com/WarrDoge/OctOps/main/install.sh | bash -s -- login &lt;access-token&gt;
oct invite vm1

# 3. On each Linux machine (even behind NAT)
curl -fsSL https://raw.githubusercontent.com/WarrDoge/OctOps/main/install.sh | sudo bash -s -- join &lt;join-token&gt;</code></pre>

      <h2>Built for AI Agents &amp; Verified Core Rules</h2>
      <ul>
        <li><strong>First-class agent skill:</strong> <code>oct skill</code> prints ready-to-install agent instructions (including explicit single-command targeting <code>oct vm1 '...'</code> and tracking deployments in git-backed <code>~/.oct/state.md</code>).</li>
        <li><strong>Survives reboots cleanly:</strong> As of <code>v0.2.1</code>, OctOps starts before Docker so containers bound to private mesh addresses (e.g. <code>10.99.0.x</code>) come back cleanly after a reboot.</li>
        <li><strong>Gobra formal verification:</strong> Core invariants in <code>internal/rules</code> — valid machine naming and conflict-free private IP allocation — are mathematically proven using <a href="https://github.com/viperproject/gobra" rel="noopener">Gobra</a>, alongside ~40 real network-namespace WireGuard integration checks.</li>
      </ul>
    </section>

    ${
      repo.releases?.length
        ? `<section class="section">
            <div class="section-head">
              <h2>Release History</h2>
              <a class="section-link" href="${escapeHtml(repo.htmlUrl)}/releases" rel="noopener">GitHub Releases ↗</a>
            </div>
            <ul class="post-list">
              ${repo.releases
                .map(
                  (rel) => `<li class="post-item">
                    <div class="meta-row">
                      <span class="badge badge-release">${escapeHtml(rel.tag)}</span>
                      <time datetime="${escapeHtml(rel.publishedAt)}">${formatDateLong(rel.publishedAt)}</time>
                    </div>
                    <h3><a href="${escapeHtml(rel.htmlUrl)}" rel="noopener">OctOps ${escapeHtml(rel.name)}</a></h3>
                    <p>${escapeHtml(rel.body.replace(/\s+/g, ' ').slice(0, 260))}</p>
                  </li>`
                )
                .join('\n')}
            </ul>
          </section>`
        : ''
    }

    ${
      repo.commits?.length
        ? `<section class="section">
            <div class="section-head">
              <h2>Recent Commits on WarrDoge/OctOps</h2>
              <a class="section-link" href="${escapeHtml(repo.htmlUrl)}/commits" rel="noopener">All commits ↗</a>
            </div>
            ${renderFeedRows(
              repo.commits.map((c) => ({
                type: 'commit',
                repo: 'OctOps',
                repoSlug: 'octops',
                date: c.date,
                title: c.message,
                url: c.htmlUrl,
                sha: c.sha,
              }))
            )}
          </section>`
        : ''
    }

    <div class="repo-banner">
      <div>
        <strong>Get started with OctOps</strong>
        <div style="color:var(--ink-muted);font-size:0.92rem">Prebuilt binaries, install script, WireGuard integration suite, and Gobra proofs on GitHub.</div>
      </div>
      <a class="btn btn-primary" href="${escapeHtml(repo.htmlUrl)}" rel="noopener">github.com/WarrDoge/OctOps ↗</a>
    </div>
  `;

  return renderLayout({
    config,
    siteUrl,
    title,
    description,
    routePath: '/projects/octops/',
    navKey: 'projects',
    ogImage: '/images/og-octops.png',
    keywords: [
      'OctOps',
      'WarrDoge OctOps',
      'kubectx for Docker',
      'Docker WireGuard relay',
      'remote Docker without SSH',
      'Docker context',
      'Gobra',
    ],
    jsonLd: [softwareJsonLd, breadcrumbJsonLd],
    modifiedTime: repo.pushedAt,
    bodyHtml,
  });
}

function renderGenericProjectPage(repo, config, siteUrl) {
  const curated = CURATED_PROJECTS[repo.name];
  const summary =
    curated?.cardSummary ||
    repo.description ||
    repo.readmeSummary ||
    `${repo.name} is an open-source project by WarrDoge on GitHub.`;
  const heading = curated?.heading || repo.name;
  const title = curated?.title || `${repo.name} — ${repo.description || 'Open-Source Project'} | WarrDoge`;
  const description = (curated?.description || `${repo.name} by WarrDoge: ${summary}`).slice(0, 160);
  const keywords = curated?.keywords || [repo.name, `WarrDoge ${repo.name}`, repo.language, 'open source'].filter(Boolean);

  const softwareJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareSourceCode',
    name: repo.name,
    alternateName: `WarrDoge/${repo.name}`,
    description,
    url: canonicalUrl(siteUrl, `/projects/${repo.slug}/`),
    codeRepository: repo.htmlUrl,
    programmingLanguage: repo.language || undefined,
    softwareVersion: repo.releases?.[0]?.tag || undefined,
    dateCreated: repo.createdAt,
    dateModified: repo.pushedAt,
    keywords,
    author: {
      '@type': 'Person',
      name: config.author.name,
      alternateName: config.author.handle,
      url: config.author.github,
    },
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: canonicalUrl(siteUrl, '/') },
      { '@type': 'ListItem', position: 2, name: 'Projects', item: canonicalUrl(siteUrl, '/projects/') },
      { '@type': 'ListItem', position: 3, name: repo.name, item: canonicalUrl(siteUrl, `/projects/${repo.slug}/`) },
    ],
  };

  const specs = curated?.specs || [
    ['Repository', repo.fullName],
    ['Language', repo.language || 'Mixed'],
    ['License', repo.license || 'See repository'],
    ['Last Push', formatDate(repo.pushedAt)],
  ];

  const mainSection = curated?.proseHtml
    ? `<section class="prose section">${curated.proseHtml}</section>`
    : repo.readmeSummary && repo.readmeSummary !== repo.description
      ? `<section class="prose section">
          <h2>Overview</h2>
          <p>${escapeHtml(repo.readmeSummary)}</p>
          <p>Full documentation, source files, and installation instructions are maintained at <a href="${escapeHtml(repo.htmlUrl)}" rel="noopener">${escapeHtml(repo.htmlUrl)}</a>.</p>
        </section>`
      : '';

  const bodyHtml = `
    <nav class="breadcrumb" aria-label="Breadcrumb">
      <a href="/">Home</a> <span>/</span> <a href="/projects/">Projects</a> <span>/</span> <span>${escapeHtml(repo.name)}</span>
    </nav>

    <header class="page-header">
      <div class="meta-row" style="margin-bottom:0.4rem">
        ${repo.language ? `<span class="badge"><span class="lang-dot" style="background:${langColor(repo.language)}"></span> ${escapeHtml(repo.language)}</span>` : ''}
        ${repo.license ? `<span class="badge">${escapeHtml(repo.license)}</span>` : ''}
        ${repo.releases?.[0] ? `<span class="badge badge-release">${escapeHtml(repo.releases[0].tag)}</span>` : ''}
      </div>
      <h1>${escapeHtml(heading)}</h1>
      <p class="page-lead">${escapeHtml(summary)}</p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="${escapeHtml(repo.htmlUrl)}" rel="noopener">View WarrDoge/${escapeHtml(repo.name)} on GitHub ↗</a>
        ${repo.homepage && !repo.homepage.includes(siteUrl) ? `<a class="btn" href="${escapeHtml(repo.homepage)}" rel="noopener">Project Homepage ↗</a>` : ''}
      </div>
    </header>

    <div class="spec-grid">
      ${specs
        .map(
          ([label, val]) =>
            `<div class="spec-box"><div class="spec-label">${escapeHtml(label)}</div><div class="spec-value">${escapeHtml(val)}</div></div>`
        )
        .join('\n      ')}
    </div>

    ${mainSection}

    ${
      repo.releases?.length
        ? `<section class="section">
            <h2>Releases</h2>
            <ul class="post-list">
              ${repo.releases
                .map(
                  (rel) => `<li class="post-item">
                    <div class="meta-row">
                      <span class="badge badge-release">${escapeHtml(rel.tag)}</span>
                      <time datetime="${escapeHtml(rel.publishedAt)}">${formatDateLong(rel.publishedAt)}</time>
                    </div>
                    <h3><a href="${escapeHtml(rel.htmlUrl)}" rel="noopener">${escapeHtml(repo.name)} ${escapeHtml(rel.name)}</a></h3>
                    ${rel.body ? `<p>${escapeHtml(rel.body.replace(/\s+/g, ' ').slice(0, 240))}</p>` : ''}
                  </li>`
                )
                .join('\n')}
            </ul>
          </section>`
        : ''
    }

    ${
      repo.commits?.length
        ? `<section class="section">
            <div class="section-head">
              <h2>Recent Commits</h2>
              <a class="section-link" href="${escapeHtml(repo.htmlUrl)}/commits" rel="noopener">Full history ↗</a>
            </div>
            ${renderFeedRows(
              repo.commits.map((c) => ({
                type: 'commit',
                repo: repo.name,
                repoSlug: repo.slug,
                date: c.date,
                title: c.message,
                url: c.htmlUrl,
                sha: c.sha,
              }))
            )}
          </section>`
        : ''
    }

    <div class="repo-banner">
      <div>
        <strong>Browse ${escapeHtml(repo.fullName)} on GitHub</strong>
        <div style="color:var(--ink-muted);font-size:0.92rem">Source code, issue tracker, and full commit log.</div>
      </div>
      <a class="btn btn-primary" href="${escapeHtml(repo.htmlUrl)}" rel="noopener">github.com/${escapeHtml(repo.fullName)} ↗</a>
    </div>
  `;

  return renderLayout({
    config,
    siteUrl,
    title,
    description,
    routePath: `/projects/${repo.slug}/`,
    navKey: 'projects',
    keywords,
    jsonLd: [softwareJsonLd, breadcrumbJsonLd],
    modifiedTime: repo.pushedAt,
    bodyHtml,
  });
}

function formatManifestNumber(n) {
  return String(n ?? 1).padStart(2, '0');
}

function renderEffortWidget(effort) {
  const total = effort.reduce((sum, e) => sum + (Number(e.share) || 0), 0) || 100;
  const segments = effort
    .map((e, idx) => {
      const pct = (((Number(e.share) || 0) / total) * 100).toFixed(2);
      return `<div class="effort-seg effort-seg-${idx % 4}" style="width:${pct}%" title="${escapeHtml(e.label)}: ${escapeHtml(e.display || `${e.share}%`)}"></div>`;
    })
    .join('');

  const legend = effort
    .map(
      (e, idx) => `<div class="effort-legend-item">
        <div class="effort-legend-head">
          <span class="effort-swatch effort-seg-${idx % 4}"></span>
          <span>${escapeHtml(e.label)}</span>
          <span class="effort-share">${escapeHtml(e.display || `${e.share}%`)}</span>
        </div>
      </div>`
    )
    .join('\n');

  return `<figure class="effort-widget" aria-label="Post-AI software effort distribution">
    <div class="effort-bar" role="img" aria-label="${escapeHtml(effort.map((e) => `${e.label} ${e.display || `${e.share}%`}`).join(', '))}">${segments}</div>
    <figcaption class="effort-legend">${legend}</figcaption>
  </figure>`;
}

function enhanceManifestoHtml(html, meta) {
  let out = html;

  // 1. Upgrade core "Left over right" values list + closing blockquote into a Manifesto Values Tablet
  if (Array.isArray(meta.values) && meta.values.length > 0) {
    const tabletHtml = `<section class="manifesto-tablet" aria-label="Core values">
      <ul class="manifesto-tablet-list">
        ${meta.values
          .map(
            (v) => `<li class="manifesto-tablet-row">
              <span class="mv-left">${escapeHtml(v.left)}</span>
              <span class="mv-over">over</span>
              <span class="mv-right">${escapeHtml(v.right)}</span>
            </li>`
          )
          .join('\n')}
      </ul>
      ${meta.valuesClosing ? `<p class="manifesto-tablet-closing">${escapeHtml(meta.valuesClosing)}</p>` : ''}
    </section>`;

    const valuesBlockRegex =
      /<ul>\s*(?:<li>\s*<strong>[^<]+<\/strong>\s+over\s+[\s\S]*?<\/li>\s*)+<\/ul>(?:\s*<blockquote>[\s\S]*?<\/blockquote>)?/i;
    if (valuesBlockRegex.test(out)) {
      out = out.replace(valuesBlockRegex, tabletHtml);
    } else {
      out = `${tabletHtml}\n${out}`;
    }
  }

  // 2. Insert visual Effort Breakdown bar right before the first table
  if (Array.isArray(meta.effort) && meta.effort.length > 0) {
    const widget = renderEffortWidget(meta.effort);
    if (out.includes('<table>')) {
      out = out.replace('<table>', `${widget}\n<table>`);
    }
  }

  // 3. Upgrade ordered list under any "Principles" section into numbered manifesto principle cards
  out = out.replace(
    /(<h2[^>]*>[^<]*Principles[^<]*<\/h2>\s*)<ol>/i,
    '$1<ol class="principles-list">'
  );

  // 4. Upgrade paired H3 failure modes / traps into side-by-side cards
  out = out.replace(
    /(<h2[^>]*>[^<]*(?:Traps|Failure [Mm]odes)[^<]*<\/h2>\s*(?:<p>[\s\S]*?<\/p>\s*)?)((?:<h3>[\s\S]*?<\/h3>\s*<p>[\s\S]*?<\/p>\s*){2})/i,
    (_, heading, cardsBlock) => {
      const cards = [];
      const cardRe = /(<h3>[\s\S]*?<\/h3>\s*<p>[\s\S]*?<\/p>)/gi;
      let m;
      while ((m = cardRe.exec(cardsBlock)) !== null) {
        cards.push(`<div class="trap-card">${m[1]}</div>`);
      }
      return `${heading}<div class="traps-grid">${cards.join('\n')}</div>\n`;
    }
  );

  // 5. Upgrade triple H3 scarce resource blocks into a 3-column card grid
  out = out.replace(
    /(<h2[^>]*>[^<]*[Rr]esources[^<]*<\/h2>[\s\S]*?)((?:<h3>[\s\S]*?<\/h3>\s*<p>[\s\S]*?<\/p>\s*){3})/,
    (_, intro, cardsBlock) => {
      const cards = [];
      const cardRe = /(<h3>[\s\S]*?<\/h3>\s*<p>[\s\S]*?<\/p>)/gi;
      let m;
      while ((m = cardRe.exec(cardsBlock)) !== null) {
        cards.push(`<div class="resource-card">${m[1]}</div>`);
      }
      return `${intro}<div class="resources-grid">${cards.join('\n')}</div>\n`;
    }
  );

  return out;
}

function renderManifestoCard(m) {
  const num = formatManifestNumber(m.number);
  const previewValues = m.values.slice(0, 4);
  return `<article class="manifesto-card">
    <div class="meta-row">
      <span class="badge badge-accent">Manifesto № ${num} · v${escapeHtml(m.version)}</span>
      <time datetime="${escapeHtml(m.date)}">${formatDateLong(m.date)}</time>
      <span>${escapeHtml(m.readTime)}</span>
      ${m.tags.slice(0, 2).map((t) => `<span class="badge">${escapeHtml(t)}</span>`).join('')}
    </div>
    <h3><a href="/manifests/${escapeHtml(m.slug)}/">${escapeHtml(m.title)}</a></h3>
    <p class="manifesto-subtitle">${escapeHtml(m.subtitle || m.description)}</p>
    ${
      previewValues.length
        ? `<ul class="manifesto-preview-values" aria-label="Core values preview">
            ${previewValues
              .map(
                (v) =>
                  `<li><strong>${escapeHtml(v.left)}</strong> <span class="mv-over">over</span> <span>${escapeHtml(v.right)}</span></li>`
              )
              .join('\n')}
          </ul>`
        : ''
    }
    <div class="card-links">
      <a href="/manifests/${escapeHtml(m.slug)}/">Read manifesto →</a>
      <a href="${escapeHtml(m.sourceUrl)}" rel="noopener">Source on GitHub ↗</a>
    </div>
  </article>`;
}

async function loadManifests(config) {
  const repoName = config.manifestsRepo || 'Manifests';
  const repoUrl = `https://github.com/${config.githubUsername}/${repoName}`;
  let rawItems = [];

  try {
    const data = JSON.parse(await fs.readFile(MANIFESTS_DATA_PATH, 'utf8'));
    if (Array.isArray(data.items)) {
      rawItems = data.items;
    }
  } catch {
    // Fallback to sibling local repo if data/manifests.json is absent
    const localDir = process.env.MANIFESTS_DIR || path.resolve(ROOT, '..', repoName, 'manifests');
    try {
      const files = (await fs.readdir(localDir)).filter((f) => f.endsWith('.md')).sort();
      for (const file of files) {
        const rawMarkdown = await fs.readFile(path.join(localDir, file), 'utf8');
        rawItems.push({
          filename: file,
          path: `manifests/${file}`,
          htmlUrl: `${repoUrl}/blob/main/manifests/${file}`,
          rawMarkdown,
        });
      }
    } catch {
      return [];
    }
  }

  const manifests = [];
  for (const item of rawItems) {
    const { data, content } = matter(item.rawMarkdown || '');
    const slug = data.slug || item.filename.replace(/\.md$/, '');
    const bodyWithoutH1 = content.replace(/^\s*#\s+[^\r\n]+\r?\n+/, '');
    const rawHtml = marked.parse(bodyWithoutH1);
    const html = enhanceManifestoHtml(rawHtml, data);

    manifests.push({
      number: Number(data.number) || manifests.length + 1,
      slug,
      title: data.title || slug,
      shortTitle: data.shortTitle || data.title || slug,
      subtitle: data.subtitle || '',
      version: String(data.version || '1.0'),
      description: data.description || data.subtitle || '',
      date: data.date ? new Date(data.date).toISOString() : new Date().toISOString(),
      updated: data.updated
        ? new Date(data.updated).toISOString()
        : data.date
          ? new Date(data.date).toISOString()
          : new Date().toISOString(),
      author: data.author || `${config.author.name} (@${config.author.handle})`,
      tags: Array.isArray(data.tags) ? data.tags : [],
      keywords: Array.isArray(data.keywords) ? data.keywords : [],
      values: Array.isArray(data.values) ? data.values : [],
      valuesClosing: data.valuesClosing || '',
      effort: Array.isArray(data.effort) ? data.effort : [],
      ogImage: data.ogImage || '/images/og-default.png',
      readTime: readingTime(bodyWithoutH1),
      sourceUrl: item.htmlUrl || `${repoUrl}/blob/main/manifests/${item.filename}`,
      repoUrl,
      html,
    });
  }

  manifests.sort((a, b) => a.number - b.number);
  return manifests;
}

async function loadPosts() {
  let files = [];
  try {
    files = (await fs.readdir(POSTS_DIR)).filter((f) => f.endsWith('.md'));
  } catch {
    return [];
  }

  const posts = [];
  for (const file of files) {
    const raw = await fs.readFile(path.join(POSTS_DIR, file), 'utf8');
    const { data, content } = matter(raw);
    const slug = data.slug || file.replace(/\.md$/, '');
    const html = marked.parse(content);
    posts.push({
      slug,
      title: data.title || slug,
      description: data.description || '',
      date: data.date ? new Date(data.date).toISOString() : new Date().toISOString(),
      updated: data.updated
        ? new Date(data.updated).toISOString()
        : data.date
          ? new Date(data.date).toISOString()
          : new Date().toISOString(),
      tags: Array.isArray(data.tags) ? data.tags : [],
      keywords: Array.isArray(data.keywords) ? data.keywords : [],
      repo: data.repo || '',
      ogImage: data.ogImage || '/images/og-default.png',
      readTime: readingTime(content),
      markdown: content,
      html,
    });
  }

  posts.sort((a, b) => new Date(b.date) - new Date(a.date));
  return posts;
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const feed = JSON.parse(await fs.readFile(FEED_PATH, 'utf8'));
  const posts = await loadPosts();
  const manifests = await loadManifests(config);
  const siteUrl = (process.env.SITE_URL || config.siteUrl).replace(/\/+$/, '');

  // Clean & recreate dist/
  await fs.rm(DIST, { recursive: true, force: true });
  await fs.mkdir(DIST, { recursive: true });
  await copyDir(STATIC_DIR, DIST);

  const repoByName = new Map(feed.repos.map((r) => [r.name, r]));
  const rvnaRepo = repoByName.get('RVNA');
  const octopsRepo = repoByName.get('OctOps');
  const highlightedRepos = (config.highlightedRepos || [])
    .map((n) => repoByName.get(n))
    .filter(Boolean);

  // Decide which repos get dedicated pages: all highlighted repos + any repo with description or commits
  const pageRepos = feed.repos.filter(
    (r) => r.featured || r.highlighted || r.description || r.commits?.length > 0
  );

  const sitemapEntries = [];
  function registerUrl(routePath, lastmod, priority = '0.7', changefreq = 'weekly') {
    sitemapEntries.push({
      loc: canonicalUrl(siteUrl, routePath),
      lastmod: formatDate(lastmod || feed.syncedAt),
      priority,
      changefreq,
    });
  }

  const personJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: config.author.name,
    alternateName: config.author.handle,
    url: canonicalUrl(siteUrl, '/'),
    sameAs: [config.author.github],
  };

  const websiteJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: config.siteName,
    url: canonicalUrl(siteUrl, '/'),
    description: config.tagline,
    author: {
      '@type': 'Person',
      name: config.author.name,
      alternateName: config.author.handle,
      url: config.author.github,
    },
  };

  // 1. Homepage (/)
  const homeBody = `
    <section class="hero">
      <div class="eyebrow">Open-Source Engineering Log · @${escapeHtml(config.author.handle)}</div>
      <h1>Self-hosted developer tools, container networking &amp; build logs.</h1>
      <p class="hero-lead">
        Engineering articles, architecture notes, and a live GitHub development feed from <strong>${escapeHtml(config.author.name)}</strong> (<a href="${escapeHtml(config.author.github)}" rel="me noopener">@WarrDoge</a>) — focused on <a href="/projects/rvna/">RVNA</a> (self-hosted Jira, Service Management &amp; Confluence alternative) and <a href="/projects/octops/">OctOps</a> (<code>kubectx</code> for Docker over WireGuard).
      </p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="/projects/rvna/">Explore RVNA →</a>
        <a class="btn btn-primary" href="/projects/octops/">Explore OctOps →</a>
        <a class="btn" href="/feed/">Live Dev Feed</a>
        <a class="btn" href="${escapeHtml(config.author.github)}" rel="me noopener">GitHub Profile ↗</a>
      </div>
    </section>

    <section class="section" aria-labelledby="flagship-heading">
      <div class="section-head">
        <h2 id="flagship-heading">Flagship Open-Source Projects</h2>
        <a class="section-link" href="/projects/">All ${pageRepos.length} projects →</a>
      </div>
      <div class="grid-2">
        ${
          rvnaRepo
            ? `<article class="card card-featured">
                <a class="card-media" href="/projects/rvna/">
                  <img src="/images/rvna-dashboard.png" width="1440" height="900" alt="RVNA self-hosted Jira and Confluence alternative dashboard" loading="eager">
                </a>
                <div class="card-body">
                  <div class="card-title-row">
                    <h3><a href="/projects/rvna/">RVNA</a></h3>
                    <span class="badge badge-accent">★ ${rvnaRepo.stars} · ${escapeHtml(rvnaRepo.license || 'Apache-2.0')}</span>
                  </div>
                  <p>Self-hosted issue tracker, service desk, and wiki in one SvelteKit + PostgreSQL 17 app. Replaces Jira, Jira Service Management, and Confluence — with JQL, SLAs, and an idempotent importer.</p>
                  <div class="meta-row">
                    <span><span class="lang-dot" style="background:${langColor('TypeScript')}"></span> TypeScript / SvelteKit</span>
                    <span>PostgreSQL 17</span>
                    <span>updated ${formatDate(rvnaRepo.pushedAt)}</span>
                  </div>
                  <div class="card-links">
                    <a href="/projects/rvna/">Project page →</a>
                    <a href="${escapeHtml(rvnaRepo.htmlUrl)}" rel="noopener">github.com/WarrDoge/RVNA ↗</a>
                  </div>
                </div>
              </article>`
            : ''
        }
        ${
          octopsRepo
            ? `<article class="card card-featured">
                <a class="card-media logo-frame" href="/projects/octops/">
                  <img src="/images/octops-logo.png" width="724" height="624" alt="OctOps WireGuard Docker relay logo" loading="eager">
                </a>
                <div class="card-body">
                  <div class="card-title-row">
                    <h3><a href="/projects/octops/">OctOps</a></h3>
                    <span class="badge badge-release">${escapeHtml(octopsRepo.releases?.[0]?.tag || 'v0.2.2')}</span>
                  </div>
                  <p>Like <code>kubectx</code> for Docker over a WireGuard relay. Run stock <code>docker</code> and <code>docker compose</code> on remote Linux hosts behind NAT with no SSH, no inbound ports, and Gobra-verified rules.</p>
                  <div class="meta-row">
                    <span><span class="lang-dot" style="background:${langColor('Go')}"></span> Go</span>
                    <span>WireGuard</span>
                    <span>updated ${formatDate(octopsRepo.pushedAt)}</span>
                  </div>
                  <div class="card-links">
                    <a href="/projects/octops/">Project page →</a>
                    <a href="${escapeHtml(octopsRepo.htmlUrl)}" rel="noopener">github.com/WarrDoge/OctOps ↗</a>
                  </div>
                </div>
              </article>`
            : ''
        }
      </div>
    </section>

    ${
      manifests.length
        ? `<section class="section" aria-labelledby="manifests-heading">
            <div class="section-head">
              <h2 id="manifests-heading">Manifests</h2>
              <a class="section-link" href="/manifests/">All ${manifests.length} manifesto${manifests.length === 1 ? '' : 's'} →</a>
            </div>
            <div style="display:flex;flex-direction:column;gap:1.25rem">
              ${manifests
                .slice()
                .reverse()
                .slice(0, 2)
                .map((m) => renderManifestoCard(m))
                .join('\n')}
            </div>
          </section>`
        : ''
    }

    <section class="section" aria-labelledby="writing-heading">
      <div class="section-head">
        <h2 id="writing-heading">Latest Engineering Writing</h2>
        <a class="section-link" href="/posts/">All ${posts.length} articles →</a>
      </div>
      <ul class="post-list">
        ${posts
          .map(
            (post) => `<li class="post-item">
              <div class="meta-row">
                <time datetime="${escapeHtml(post.date)}">${formatDateLong(post.date)}</time>
                <span>${escapeHtml(post.readTime)}</span>
                ${post.repo ? `<span class="badge">${escapeHtml(post.repo)}</span>` : ''}
                ${post.tags.slice(0, 3).map((t) => `<span class="badge">${escapeHtml(t)}</span>`).join('')}
              </div>
              <h3><a href="/posts/${escapeHtml(post.slug)}/">${escapeHtml(post.title)}</a></h3>
              <p>${escapeHtml(post.description)}</p>
            </li>`
          )
          .join('\n')}
      </ul>
    </section>

    <section class="section" aria-labelledby="feed-heading">
      <div class="section-head">
        <h2 id="feed-heading">Live GitHub Development Feed</h2>
        <a class="section-link" href="/feed/">Full stream (${feed.activity.length} updates) →</a>
      </div>
      ${renderFeedRows(feed.activity.slice(0, 14))}
      <p style="margin-top:0.75rem;font-family:var(--font-mono);font-size:0.78rem;color:var(--ink-faint)">
        Synced automatically from public <a href="${escapeHtml(config.author.github)}" rel="noopener">github.com/WarrDoge</a> activity · last sync ${formatDate(feed.syncedAt)}.
      </p>
    </section>

    <section class="section" aria-labelledby="tools-heading">
      <div class="section-head">
        <h2 id="tools-heading">More Open-Source Repositories</h2>
        <a class="section-link" href="/projects/">Browse all →</a>
      </div>
      <div class="grid-3">
        ${highlightedRepos
          .filter((r) => r.name !== 'RVNA' && r.name !== 'OctOps')
          .slice(0, 6)
          .map((r) => renderProjectCard(r))
          .join('\n')}
      </div>
    </section>
  `;

  await writePage(
    'index.html',
    renderLayout({
      config,
      siteUrl,
      title: config.siteTitle,
      description: config.tagline,
      routePath: '/',
      navKey: 'home',
      keywords: [
        'WarrDoge',
        'RVNA',
        'OctOps',
        'too-long-to-draw',
        'Tak for Android',
        'NetSurf Linux framebuffer',
        'tuncat',
        'WarrDoge skills',
        'self-hosted Jira alternative',
        'kubectx for Docker',
      ],
      jsonLd: [websiteJsonLd, personJsonLd],
      modifiedTime: feed.syncedAt,
      bodyHtml: homeBody,
    })
  );
  registerUrl('/', feed.syncedAt, '1.0', 'daily');

  // 2. Projects Index (/projects/)
  const projectsJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Open-Source Projects by WarrDoge',
    url: canonicalUrl(siteUrl, '/projects/'),
    description:
      'Open-source repositories by Denys Dudko (@WarrDoge), including RVNA, OctOps, tuncat, gomake, and nomad-rs.',
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: pageRepos.map((r, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: r.name,
        url: canonicalUrl(siteUrl, `/projects/${r.slug}/`),
      })),
    },
  };

  const projectsBody = `
    <header class="page-header">
      <span class="badge badge-accent">${pageRepos.length} Public Repositories Indexed</span>
      <h1>Open-Source Projects by WarrDoge</h1>
      <p class="page-lead">
        Self-hosted engineering platforms, Go and Rust infrastructure utilities, and container tooling published on <a href="${escapeHtml(config.author.github)}" rel="noopener">github.com/WarrDoge</a>.
      </p>
    </header>

    <section class="section">
      <h2>Flagship Projects</h2>
      <div class="grid-2">
        ${rvnaRepo ? renderProjectCard(rvnaRepo, 'Self-hosted Jira, Jira Service Management, and Confluence alternative in one SvelteKit + PostgreSQL 17 web app.') : ''}
        ${octopsRepo ? renderProjectCard(octopsRepo, 'Like kubectx for Docker over a WireGuard relay — remote Linux container management with zero SSH and Gobra-verified rules.') : ''}
      </div>
    </section>

    <section class="section">
      <h2>Tools, Experiments &amp; Utilities</h2>
      <div class="grid-3">
        ${pageRepos
          .filter((r) => r.name !== 'RVNA' && r.name !== 'OctOps')
          .map((r) => renderProjectCard(r))
          .join('\n')}
      </div>
    </section>
  `;

  await writePage(
    'projects/index.html',
    renderLayout({
      config,
      siteUrl,
      title: 'Open-Source Projects — RVNA, OctOps & Tools | WarrDoge',
      description:
        'Explore public open-source repositories from WarrDoge including RVNA, OctOps, tuncat, gomake, nomad-rs, and rbag.',
      routePath: '/projects/',
      navKey: 'projects',
      keywords: ['WarrDoge projects', 'RVNA', 'OctOps', 'tuncat', 'gomake', 'nomad-rs'],
      jsonLd: [projectsJsonLd],
      modifiedTime: feed.syncedAt,
      bodyHtml: projectsBody,
    })
  );
  registerUrl('/projects/', feed.syncedAt, '0.9', 'daily');

  // 3. Dedicated Project Pages
  for (const repo of pageRepos) {
    let html;
    let priority = '0.7';
    if (repo.name === 'RVNA') {
      html = renderRvnaPage(repo, posts, config, siteUrl);
      priority = '1.0';
    } else if (repo.name === 'OctOps') {
      html = renderOctopsPage(repo, posts, config, siteUrl);
      priority = '1.0';
    } else {
      html = renderGenericProjectPage(repo, config, siteUrl);
      priority = CURATED_PROJECTS[repo.name] ? '0.9' : repo.highlighted ? '0.8' : '0.6';
    }
    await writePage(`projects/${repo.slug}/index.html`, html);
    registerUrl(`/projects/${repo.slug}/`, repo.pushedAt, priority, 'weekly');
  }

  // 4. Manifests Index (/manifests/) & Individual Manifests (/manifests/<slug>/)
  const manifestsRepoUrl = `https://github.com/${config.githubUsername}/${config.manifestsRepo || 'Manifests'}`;
  const manifestsCollectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Manifests by WarrDoge',
    url: canonicalUrl(siteUrl, '/manifests/'),
    description:
      'Position papers and engineering manifestos on post-AI software craft, concept architecture, and restraint by Denys Dudko (@WarrDoge).',
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: manifests.map((m, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: m.title,
        url: canonicalUrl(siteUrl, `/manifests/${m.slug}/`),
      })),
    },
  };

  const manifestsIndexBody = `
    <header class="page-header">
      <span class="badge badge-accent">${manifests.length} Published Manifesto${manifests.length === 1 ? '' : 's'}</span>
      <h1>Manifests</h1>
      <p class="page-lead">
        Short engineering manifestos on how we design, scope, and ship software alongside AI agents, in the tradition of the Agile Manifesto and Unix.
      </p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="${escapeHtml(manifestsRepoUrl)}" rel="noopener">WarrDoge/Manifests on GitHub ↗</a>
        <a class="btn" href="/rss.xml">Subscribe via RSS</a>
      </div>
    </header>
    <section class="section" style="display:flex;flex-direction:column;gap:1.25rem">
      ${manifests.map((m) => renderManifestoCard(m)).join('\n')}
    </section>
  `;

  await writePage(
    'manifests/index.html',
    renderLayout({
      config,
      siteUrl,
      title: 'Manifests — Post-AI Engineering & Concept Architecture | WarrDoge',
      description:
        'Engineering manifestos and position papers by Denys Dudko (@WarrDoge), starting with The Concept Architect Manifesto.',
      routePath: '/manifests/',
      navKey: 'manifests',
      keywords: [
        'WarrDoge Manifests',
        'Concept Architect Manifesto',
        'post-AI software engineering',
        'engineering manifesto',
      ],
      jsonLd: [manifestsCollectionJsonLd],
      modifiedTime: manifests[manifests.length - 1]?.updated || feed.syncedAt,
      bodyHtml: manifestsIndexBody,
    })
  );
  registerUrl('/manifests/', manifests[manifests.length - 1]?.updated || feed.syncedAt, '0.9', 'weekly');

  for (const m of manifests) {
    const num = formatManifestNumber(m.number);
    const manifestoJsonLd = {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: m.title,
      alternativeHeadline: m.subtitle || undefined,
      description: m.description,
      url: canonicalUrl(siteUrl, `/manifests/${m.slug}/`),
      image: `${siteUrl}${m.ogImage}`,
      datePublished: m.date,
      dateModified: m.updated,
      version: m.version,
      author: {
        '@type': 'Person',
        name: config.author.name,
        alternateName: config.author.handle,
        url: config.author.github,
      },
      publisher: {
        '@type': 'Person',
        name: config.author.name,
        url: canonicalUrl(siteUrl, '/'),
      },
      keywords: [...new Set([...m.tags, ...m.keywords])].join(', '),
    };

    const breadcrumbJsonLd = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: canonicalUrl(siteUrl, '/') },
        { '@type': 'ListItem', position: 2, name: 'Manifests', item: canonicalUrl(siteUrl, '/manifests/') },
        { '@type': 'ListItem', position: 3, name: m.shortTitle, item: canonicalUrl(siteUrl, `/manifests/${m.slug}/`) },
      ],
    };

    const manifestoBody = `
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <a href="/">Home</a> <span>/</span> <a href="/manifests/">Manifests</a> <span>/</span> <span>${escapeHtml(m.shortTitle)}</span>
      </nav>
      <article>
        <header class="manifesto-masthead">
          <div class="meta-row">
            <span class="badge badge-accent">Manifesto № ${num} · v${escapeHtml(m.version)}</span>
            <time datetime="${escapeHtml(m.date)}">${formatDateLong(m.date)}</time>
            <span>${escapeHtml(m.readTime)}</span>
            ${m.tags.map((t) => `<span class="badge">${escapeHtml(t)}</span>`).join('')}
          </div>
          <h1>${escapeHtml(m.title)}</h1>
          ${m.subtitle ? `<p class="page-lead">${escapeHtml(m.subtitle)}</p>` : ''}
          <div class="hero-actions">
            <a class="btn" href="${escapeHtml(m.sourceUrl)}" rel="noopener">Canonical Markdown on GitHub ↗</a>
            <a class="btn" href="/manifests/">All Manifests</a>
          </div>
        </header>

        <div class="prose manifesto-prose">
          ${m.html}
        </div>

        <aside class="repo-banner" aria-label="Manifesto source repository">
          <div>
            <strong>Source: ${escapeHtml(config.githubUsername)}/${escapeHtml(config.manifestsRepo || 'Manifests')}</strong>
            <div style="color:var(--ink-muted);font-size:0.92rem">Versioned as plain Markdown on GitHub. Open an issue or PR to push back on any point.</div>
          </div>
          <div class="hero-actions">
            <a class="btn" href="/manifests/">All Manifests</a>
            <a class="btn btn-primary" href="${escapeHtml(m.sourceUrl)}" rel="noopener">View on GitHub ↗</a>
          </div>
        </aside>
      </article>
    `;

    await writePage(
      `manifests/${m.slug}/index.html`,
      renderLayout({
        config,
        siteUrl,
        title: `${m.title} | WarrDoge`,
        description: m.description,
        routePath: `/manifests/${m.slug}/`,
        navKey: 'manifests',
        ogType: 'article',
        ogImage: m.ogImage,
        keywords: [...new Set([...m.tags, ...m.keywords])],
        jsonLd: [manifestoJsonLd, breadcrumbJsonLd],
        publishedTime: m.date,
        modifiedTime: m.updated,
        bodyHtml: manifestoBody,
      })
    );
    registerUrl(`/manifests/${m.slug}/`, m.updated, '0.95', 'monthly');
  }

  // 5. Posts Index (/posts/)
  const postsIndexBody = `
    <header class="page-header">
      <span class="badge badge-accent">${posts.length} Articles</span>
      <h1>Engineering Writing &amp; Release Logs</h1>
      <p class="page-lead">
        Deep dives into architecture, implementation trade-offs, and progress across RVNA, OctOps, and other WarrDoge open-source projects.
      </p>
    </header>
    <ul class="post-list">
      ${posts
        .map(
          (post) => `<li class="post-item">
            <div class="meta-row">
              <time datetime="${escapeHtml(post.date)}">${formatDateLong(post.date)}</time>
              <span>${escapeHtml(post.readTime)}</span>
              ${post.repo ? `<span class="badge">${escapeHtml(post.repo)}</span>` : ''}
              ${post.tags.map((t) => `<span class="badge">${escapeHtml(t)}</span>`).join('')}
            </div>
            <h3><a href="/posts/${escapeHtml(post.slug)}/">${escapeHtml(post.title)}</a></h3>
            <p>${escapeHtml(post.description)}</p>
          </li>`
        )
        .join('\n')}
    </ul>
  `;

  await writePage(
    'posts/index.html',
    renderLayout({
      config,
      siteUrl,
      title: 'Engineering Blog & Release Notes | WarrDoge',
      description: 'Technical articles and dev logs covering RVNA, OctOps, WireGuard container tooling, SvelteKit, Go, and Rust.',
      routePath: '/posts/',
      navKey: 'posts',
      jsonLd: [websiteJsonLd],
      modifiedTime: posts[0]?.updated || feed.syncedAt,
      bodyHtml: postsIndexBody,
    })
  );
  registerUrl('/posts/', posts[0]?.updated || feed.syncedAt, '0.9', 'weekly');

  // 5. Individual Blog Posts (/posts/<slug>/)
  for (let i = 0; i < posts.length; i++) {
    const post = posts[i];
    const linkedRepo = post.repo ? repoByName.get(post.repo) : null;
    const articleJsonLd = {
      '@context': 'https://schema.org',
      '@type': 'TechArticle',
      headline: post.title,
      description: post.description,
      url: canonicalUrl(siteUrl, `/posts/${post.slug}/`),
      image: `${siteUrl}${post.ogImage}`,
      datePublished: post.date,
      dateModified: post.updated,
      author: {
        '@type': 'Person',
        name: config.author.name,
        alternateName: config.author.handle,
        url: config.author.github,
      },
      publisher: {
        '@type': 'Person',
        name: config.author.name,
        url: canonicalUrl(siteUrl, '/'),
      },
      keywords: [...post.tags, ...post.keywords].join(', '),
    };

    const breadcrumbJsonLd = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: canonicalUrl(siteUrl, '/') },
        { '@type': 'ListItem', position: 2, name: 'Writing', item: canonicalUrl(siteUrl, '/posts/') },
        { '@type': 'ListItem', position: 3, name: post.title, item: canonicalUrl(siteUrl, `/posts/${post.slug}/`) },
      ],
    };

    const postBody = `
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <a href="/">Home</a> <span>/</span> <a href="/posts/">Writing</a> <span>/</span> <span>${escapeHtml(post.slug)}</span>
      </nav>
      <article>
        <header class="page-header">
          <div class="meta-row">
            <time datetime="${escapeHtml(post.date)}">${formatDateLong(post.date)}</time>
            <span>${escapeHtml(post.readTime)}</span>
            ${post.tags.map((t) => `<span class="badge">${escapeHtml(t)}</span>`).join('')}
          </div>
          <h1>${escapeHtml(post.title)}</h1>
          <p class="page-lead">${escapeHtml(post.description)}</p>
        </header>

        <div class="prose">
          ${post.html}
        </div>

        ${
          linkedRepo
            ? `<aside class="repo-banner" aria-label="Related repository">
                <div>
                  <strong>Related Repository: ${escapeHtml(linkedRepo.fullName)}</strong>
                  <div style="color:var(--ink-muted);font-size:0.92rem">${escapeHtml(linkedRepo.description || linkedRepo.readmeSummary)}</div>
                </div>
                <div class="hero-actions">
                  <a class="btn" href="/projects/${escapeHtml(linkedRepo.slug)}/">Project page →</a>
                  <a class="btn btn-primary" href="${escapeHtml(linkedRepo.htmlUrl)}" rel="noopener">GitHub ↗</a>
                </div>
              </aside>`
            : ''
        }
      </article>
    `;

    await writePage(
      `posts/${post.slug}/index.html`,
      renderLayout({
        config,
        siteUrl,
        title: `${post.title} | WarrDoge`,
        description: post.description,
        routePath: `/posts/${post.slug}/`,
        navKey: 'posts',
        ogType: 'article',
        ogImage: post.ogImage,
        keywords: [...post.tags, ...post.keywords],
        jsonLd: [articleJsonLd, breadcrumbJsonLd],
        publishedTime: post.date,
        modifiedTime: post.updated,
        bodyHtml: postBody,
      })
    );
    registerUrl(`/posts/${post.slug}/`, post.updated, '0.9', 'monthly');
  }

  // 6. Live Development Feed (/feed/)
  const feedFilterScript = `<script>
  (function(){
    var chips = document.querySelectorAll('.filter-chip');
    var rows = document.querySelectorAll('.feed-row');
    if(!chips.length) return;
    chips.forEach(function(chip){
      chip.addEventListener('click', function(){
        var target = chip.getAttribute('data-filter');
        chips.forEach(function(c){ c.classList.toggle('active', c === chip); });
        rows.forEach(function(r){
          r.style.display = (target === 'all' || r.getAttribute('data-repo') === target) ? '' : 'none';
        });
      });
    });
  })();
  </script>`;

  const feedBody = `
    <header class="page-header">
      <span class="badge badge-accent">Live Public Stream · Synced ${formatDate(feed.syncedAt)}</span>
      <h1>WarrDoge GitHub Development Feed</h1>
      <p class="page-lead">
        Chronological stream of public releases and commits across <a href="/projects/octops/">OctOps</a>, <a href="/projects/rvna/">RVNA</a>, and all active open-source repositories under <a href="${escapeHtml(config.author.github)}" rel="noopener">github.com/WarrDoge</a>.
      </p>
      <div class="hero-actions">
        <a class="btn" href="/rss.xml">RSS Feed</a>
        <a class="btn" href="/atom.xml">Atom Feed</a>
        <a class="btn btn-primary" href="${escapeHtml(config.author.github)}" rel="noopener">Follow @WarrDoge on GitHub ↗</a>
      </div>
    </header>
    <section class="section">
      ${renderFeedRows(feed.activity, { showRepoFilter: true })}
    </section>
  `;

  await writePage(
    'feed/index.html',
    renderLayout({
      config,
      siteUrl,
      title: 'Live GitHub Development Feed — RVNA, OctOps & Repos | WarrDoge',
      description:
        'Real-time changelog of public commits and releases from WarrDoge across OctOps, RVNA, tuncat, and open-source infrastructure repos.',
      routePath: '/feed/',
      navKey: 'feed',
      jsonLd: [websiteJsonLd],
      modifiedTime: feed.syncedAt,
      bodyHtml: feedBody,
      extraScript: feedFilterScript,
    })
  );
  registerUrl('/feed/', feed.syncedAt, '0.85', 'daily');

  // 7. About Page (/about/)
  const aboutBody = `
    <header class="page-header">
      <span class="badge badge-accent">About</span>
      <h1>Denys Dudko (@WarrDoge)</h1>
      <p class="page-lead">
        Software &amp; infrastructure engineer building self-hosted collaboration tools, WireGuard container networking, and pragmatic Go/Rust/TypeScript utilities.
      </p>
    </header>

    <section class="prose section">
      <h2>Active Open-Source Focus</h2>
      <ul>
        <li><a href="/projects/rvna/"><strong>RVNA</strong></a> (<a href="https://github.com/WarrDoge/RVNA" rel="noopener">WarrDoge/RVNA</a>) — Self-hosted issue tracker, service desk, and wiki replacing Jira, Jira Service Management, and Confluence in a single SvelteKit + PostgreSQL 17 app.</li>
        <li><a href="/projects/octops/"><strong>OctOps</strong></a> (<a href="https://github.com/WarrDoge/OctOps" rel="noopener">WarrDoge/OctOps</a>) — Remote Linux Docker management over a WireGuard relay with <code>kubectx</code>-style context switching, zero SSH, and Gobra-verified rules.</li>
        <li><a href="/projects/too-long-to-draw/"><strong>too-long-to-draw</strong></a> (<a href="https://github.com/WarrDoge/too-long-to-draw" rel="noopener">WarrDoge/too-long-to-draw</a>) — Local draw.io-style architecture diagram editor in TypeScript &amp; Bun that converts freehand sketches to clean shapes on Space.</li>
        <li><a href="/projects/tak-game-android/"><strong>Tak for Android</strong></a> (<a href="https://github.com/WarrDoge/tak-game-android" rel="noopener">WarrDoge/tak-game-android</a>) — Open-source Kotlin Tak board game with 3-level AI, PlayTak PTN notation, and a CLI self-play harness.</li>
        <li><a href="/projects/netsurf/"><strong>NetSurf (No-GUI Framebuffer)</strong></a> (<a href="https://github.com/WarrDoge/netsurf" rel="noopener">WarrDoge/netsurf</a>) — Linux framebuffer browser renderer in C extended with CSS <code>var()</code>, flex <code>gap</code>, <code>Promise</code>, <code>querySelector</code>, and ES2015 Duktape support.</li>
        <li><a href="/projects/tuncat/"><strong>tuncat</strong></a> (<a href="https://github.com/WarrDoge/tuncat" rel="noopener">WarrDoge/tuncat</a>) — Pure-Go Cisco AnyConnect-compatible VPN and tunnel utility with automatic secret obscuring.</li>
        <li><a href="/projects/skills/"><strong>skills</strong></a> (<a href="https://github.com/WarrDoge/skills" rel="noopener">WarrDoge/skills</a>) — Custom AI agent skills (functional simplicity, no-AI-attribution git hooks, Herdr orchestration, Pi/Jetson/SWD-JTAG bring-up) and Hermes plugins.</li>
        <li><a href="/projects/gomake/"><strong>gomake</strong></a> (<a href="https://github.com/WarrDoge/gomake" rel="noopener">WarrDoge/gomake</a>) — Dependency-free GNU Make port in pure Go.</li>
        <li><a href="/projects/nomad-rs/"><strong>nomad-rs</strong></a> (<a href="https://github.com/WarrDoge/nomad-rs" rel="noopener">WarrDoge/nomad-rs</a>) — Apache-2.0 Nomad rewrite in Rust.</li>
      </ul>

      <h2>Machine-Readable Feeds &amp; Links</h2>
      <ul>
        <li>GitHub: <a href="${escapeHtml(config.author.github)}" rel="me noopener">${escapeHtml(config.author.github)}</a></li>
        <li>RSS 2.0: <a href="/rss.xml">${escapeHtml(siteUrl)}/rss.xml</a></li>
        <li>Atom 1.0: <a href="/atom.xml">${escapeHtml(siteUrl)}/atom.xml</a></li>
        <li>XML Sitemap: <a href="/sitemap.xml">${escapeHtml(siteUrl)}/sitemap.xml</a></li>
        <li>LLM / AI Index: <a href="/llms.txt">${escapeHtml(siteUrl)}/llms.txt</a></li>
      </ul>
    </section>
  `;

  await writePage(
    'about/index.html',
    renderLayout({
      config,
      siteUrl,
      title: 'About Denys Dudko (@WarrDoge) — Open-Source Software & Infrastructure',
      description: 'About Denys Dudko (@WarrDoge), author of RVNA and OctOps, and links to public GitHub projects and feeds.',
      routePath: '/about/',
      navKey: 'about',
      jsonLd: [personJsonLd],
      modifiedTime: feed.syncedAt,
      bodyHtml: aboutBody,
    })
  );
  registerUrl('/about/', feed.syncedAt, '0.7', 'monthly');

  // 8. Custom 404 page
  await writePage(
    '404.html',
    renderLayout({
      config,
      siteUrl,
      title: 'Page Not Found | WarrDoge DevLog',
      description: 'The requested page could not be found on WarrDoge DevLog.',
      routePath: '/404.html',
      navKey: '',
      bodyHtml: `
        <section class="hero" style="border-bottom:0">
          <div class="eyebrow">404 · Not Found</div>
          <h1>That page does not exist.</h1>
          <p class="hero-lead">Head back to the project hubs for RVNA and OctOps, or browse the live GitHub development feed.</p>
          <div class="hero-actions">
            <a class="btn btn-primary" href="/">Home</a>
            <a class="btn" href="/manifests/">Manifests</a>
            <a class="btn" href="/projects/rvna/">RVNA</a>
            <a class="btn" href="/projects/octops/">OctOps</a>
            <a class="btn" href="/feed/">Dev Feed</a>
          </div>
        </section>
      `,
    })
  );

  // 9. sitemap.xml
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapEntries
  .map(
    (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${escapeXml(u.lastmod)}</lastmod>
    <changefreq>${escapeXml(u.changefreq)}</changefreq>
    <priority>${escapeXml(u.priority)}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;
  await writePage('sitemap.xml', sitemapXml);

  // 10. robots.txt
  const robotsTxt = `User-agent: *
Allow: /

Sitemap: ${siteUrl}/sitemap.xml
`;
  await writePage('robots.txt', robotsTxt);

  // 11. RSS 2.0 & Atom 1.0 (combine manifests + blog posts + GitHub releases)
  const feedItems = [
    ...manifests.map((m) => ({
      title: `${m.title} (Manifesto № ${formatManifestNumber(m.number)})`,
      link: canonicalUrl(siteUrl, `/manifests/${m.slug}/`),
      guid: canonicalUrl(siteUrl, `/manifests/${m.slug}/`),
      date: m.date,
      description: m.description,
    })),
    ...posts.map((p) => ({
      title: p.title,
      link: canonicalUrl(siteUrl, `/posts/${p.slug}/`),
      guid: canonicalUrl(siteUrl, `/posts/${p.slug}/`),
      date: p.date,
      description: p.description,
    })),
    ...feed.activity
      .filter((a) => a.type === 'release')
      .map((r) => ({
        title: r.title,
        link: r.url,
        guid: r.url,
        date: r.date,
        description: r.summary,
      })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date));

  const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(config.siteName)}</title>
    <link>${escapeXml(siteUrl)}/</link>
    <description>${escapeXml(config.tagline)}</description>
    <language>en-us</language>
    <lastBuildDate>${new Date(feed.syncedAt).toUTCString()}</lastBuildDate>
    <atom:link href="${escapeXml(siteUrl)}/rss.xml" rel="self" type="application/rss+xml"/>
${feedItems
  .map(
    (i) => `    <item>
      <title>${escapeXml(i.title)}</title>
      <link>${escapeXml(i.link)}</link>
      <guid isPermaLink="true">${escapeXml(i.guid)}</guid>
      <pubDate>${new Date(i.date).toUTCString()}</pubDate>
      <description>${escapeXml(i.description)}</description>
    </item>`
  )
  .join('\n')}
  </channel>
</rss>
`;
  await writePage('rss.xml', rssXml);

  const atomXml = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>${escapeXml(config.siteName)}</title>
  <subtitle>${escapeXml(config.tagline)}</subtitle>
  <link href="${escapeXml(siteUrl)}/atom.xml" rel="self"/>
  <link href="${escapeXml(siteUrl)}/"/>
  <id>${escapeXml(siteUrl)}/</id>
  <updated>${new Date(feed.syncedAt).toISOString()}</updated>
  <author><name>${escapeXml(config.author.name)}</name><uri>${escapeXml(config.author.github)}</uri></author>
${feedItems
  .map(
    (i) => `  <entry>
    <title>${escapeXml(i.title)}</title>
    <link href="${escapeXml(i.link)}"/>
    <id>${escapeXml(i.guid)}</id>
    <updated>${new Date(i.date).toISOString()}</updated>
    <summary>${escapeXml(i.description)}</summary>
  </entry>`
  )
  .join('\n')}
</feed>
`;
  await writePage('atom.xml', atomXml);

  // 12. llms.txt
  const llmsTxt = `# ${config.siteName}

> ${config.tagline}

Author: ${config.author.name} (@${config.author.handle})
GitHub: ${config.author.github}
Site: ${siteUrl}/

## Flagship Open-Source Projects

- [RVNA](${siteUrl}/projects/rvna/): Self-hosted issue tracker, service desk, and wiki in one SvelteKit + PostgreSQL 17 app (open-source alternative to Jira, Jira Service Management, and Confluence). Source: https://github.com/WarrDoge/RVNA
- [OctOps](${siteUrl}/projects/octops/): Like kubectx for Docker over a WireGuard relay — run stock docker on remote Linux hosts with no SSH, no open ports, AI agent skill, and Gobra-verified rules. Source: https://github.com/WarrDoge/OctOps

## Manifests

${manifests.map((m) => `- [${m.title}](${siteUrl}/manifests/${m.slug}/): ${m.description} (Source: ${m.sourceUrl})`).join('\n')}

## Articles

${posts.map((p) => `- [${p.title}](${siteUrl}/posts/${p.slug}/): ${p.description}`).join('\n')}

## Additional Public Repositories

${highlightedRepos
  .filter((r) => r.name !== 'RVNA' && r.name !== 'OctOps')
  .map((r) => `- [${r.name}](${siteUrl}/projects/${r.slug}/): ${CURATED_PROJECTS[r.name]?.cardSummary || r.description || r.readmeSummary || r.htmlUrl} (${r.htmlUrl})`)
  .join('\n')}

## Feeds & Discovery

- [Live Development Feed](${siteUrl}/feed/)
- [XML Sitemap](${siteUrl}/sitemap.xml)
- [RSS 2.0](${siteUrl}/rss.xml)
- [Atom 1.0](${siteUrl}/atom.xml)
`;
  await writePage('llms.txt', llmsTxt);

  console.log(
    `Built static site into dist/: ${sitemapEntries.length} canonical URLs (${pageRepos.length} projects, ${manifests.length} manifests, ${posts.length} posts). SITE_URL=${siteUrl}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
