#!/usr/bin/env node
import { execSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(ROOT, 'site.config.json');
const OUTPUT_PATH = path.join(ROOT, 'data', 'github-feed.json');
const MANIFESTS_OUTPUT_PATH = path.join(ROOT, 'data', 'manifests.json');

function resolveToken() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN.trim();
  if (process.env.GH_TOKEN) return process.env.GH_TOKEN.trim();
  try {
    const token = execSync('gh auth token', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (token) return token;
  } catch {
    // Fall back to unauthenticated public GitHub API
  }
  return null;
}

const TOKEN = resolveToken();

async function ghFetch(endpoint, { optional = false } = {}) {
  const url = endpoint.startsWith('http')
    ? endpoint
    : `https://api.github.com${endpoint}`;
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'WarrDoge-Blog-Sync/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (TOKEN) {
    headers.Authorization = `Bearer ${TOKEN}`;
  }

  const res = await fetch(url, { headers });
  if (res.status === 404 && optional) return null;
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`GitHub API ${res.status} for ${endpoint}: ${text.slice(0, 200)}`);
  }
  return res.json();
}

function cleanReadmeLead(markdown) {
  if (!markdown) return '';
  const lines = markdown.split(/\r?\n/);
  const paragraphs = [];
  let buf = [];
  let inCode = false;

  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith('```')) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    if (!line) {
      if (buf.length) {
        paragraphs.push(buf.join(' '));
        buf = [];
      }
      continue;
    }
    if (
      line.startsWith('#') ||
      line.startsWith('<') ||
      line.startsWith('![') ||
      line.startsWith('[![') ||
      line.startsWith('|') ||
      line.startsWith('---')
    ) {
      if (buf.length) {
        paragraphs.push(buf.join(' '));
        buf = [];
      }
      continue;
    }
    buf.push(line);
  }
  if (buf.length) paragraphs.push(buf.join(' '));

  const picked = paragraphs
    .map((p) =>
      p
        .replace(/<[^>]+>/g, '')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1')
        .replace(/\s+/g, ' ')
        .trim()
    )
    .filter((p) => p.length > 35 && !/^https?:\/\//i.test(p));

  return picked.slice(0, 2).join(' ').slice(0, 420);
}

async function syncManifests(config) {
  const username = config.githubUsername;
  const repoName = config.manifestsRepo || 'Manifests';
  const repoUrl = `https://github.com/${username}/${repoName}`;

  let items = [];
  let source = 'github';

  try {
    const entries = await ghFetch(`/repos/${username}/${repoName}/contents/manifests`, {
      optional: true,
    });
    if (Array.isArray(entries)) {
      const mdFiles = entries
        .filter((e) => e.type === 'file' && e.name.endsWith('.md'))
        .sort((a, b) => a.name.localeCompare(b.name));

      for (const entry of mdFiles) {
        const fileData = await ghFetch(`/repos/${username}/${repoName}/contents/${entry.path}`);
        const rawMarkdown = fileData?.content
          ? Buffer.from(fileData.content, 'base64').toString('utf8')
          : '';
        if (!rawMarkdown.trim()) continue;
        items.push({
          filename: entry.name,
          path: entry.path,
          sha: fileData.sha || entry.sha || '',
          htmlUrl: fileData.html_url || `${repoUrl}/blob/main/${entry.path}`,
          rawMarkdown,
        });
      }
    }
  } catch (err) {
    console.warn(`GitHub manifests sync warning: ${err.message}`);
  }

  // Optional local sibling fallback when working before pushing to GitHub
  if (items.length === 0) {
    const localDir = process.env.MANIFESTS_DIR || path.resolve(ROOT, '..', repoName, 'manifests');
    try {
      const files = (await fs.readdir(localDir))
        .filter((f) => f.endsWith('.md'))
        .sort((a, b) => a.localeCompare(b));
      for (const file of files) {
        const rawMarkdown = await fs.readFile(path.join(localDir, file), 'utf8');
        items.push({
          filename: file,
          path: `manifests/${file}`,
          sha: '',
          htmlUrl: `${repoUrl}/blob/main/manifests/${file}`,
          rawMarkdown,
        });
      }
      if (items.length > 0) source = 'local';
    } catch {
      // Ignore missing local directory (e.g., CI environment)
    }
  }

  if (items.length === 0) {
    try {
      await fs.access(MANIFESTS_OUTPUT_PATH);
      console.warn('No manifests fetched; keeping existing cached data/manifests.json.');
      return;
    } catch {
      // Write empty manifest index so build stays predictable
    }
  }

  const payload = {
    syncedAt: new Date().toISOString(),
    repo: `${username}/${repoName}`,
    repoUrl,
    items,
  };
  await fs.mkdir(path.dirname(MANIFESTS_OUTPUT_PATH), { recursive: true });
  await fs.writeFile(MANIFESTS_OUTPUT_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`Wrote ${MANIFESTS_OUTPUT_PATH}: ${items.length} manifesto(s) from ${source}.`);
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const username = config.githubUsername;
  const excluded = new Set(config.excludedRepos || []);
  const highlighted = new Set(config.highlightedRepos || []);
  const featured = new Set(config.featuredRepos || []);

  console.log(`Syncing public GitHub feed for @${username} (${TOKEN ? 'authenticated' : 'public API'})...`);

  const [profile, rawRepos] = await Promise.all([
    ghFetch(`/users/${username}`),
    ghFetch(`/users/${username}/repos?type=owner&sort=pushed&per_page=100`),
  ]);

  // Strictly public, non-fork, non-excluded repos
  const publicRepos = rawRepos
    .filter((r) => r.private === false && r.fork === false && !excluded.has(r.name))
    .sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at));

  // Decide which repos get full commit/release/README enrichment
  const enrichSet = new Set();
  for (const name of featured) enrichSet.add(name);
  for (const name of highlighted) enrichSet.add(name);
  for (const r of publicRepos.slice(0, 12)) enrichSet.add(r.name);

  const enrichedRepos = [];
  const activity = [];

  for (const repo of publicRepos) {
    const base = {
      name: repo.name,
      slug: repo.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      fullName: repo.full_name,
      description: repo.description || '',
      homepage: repo.homepage || '',
      htmlUrl: repo.html_url,
      language: repo.language || null,
      license: repo.license?.spdx_id && repo.license.spdx_id !== 'NOASSERTION'
        ? repo.license.spdx_id
        : null,
      stars: repo.stargazers_count || 0,
      forks: repo.forks_count || 0,
      openIssues: repo.open_issues_count || 0,
      topics: Array.isArray(repo.topics) ? repo.topics : [],
      defaultBranch: repo.default_branch || 'main',
      archived: Boolean(repo.archived),
      createdAt: repo.created_at,
      updatedAt: repo.updated_at,
      pushedAt: repo.pushed_at,
      featured: featured.has(repo.name),
      highlighted: highlighted.has(repo.name),
      readmeSummary: '',
      releases: [],
      commits: [],
    };

    if (enrichSet.has(repo.name)) {
      const [releases, commits, readme] = await Promise.all([
        ghFetch(`/repos/${username}/${repo.name}/releases?per_page=8`, { optional: true }),
        ghFetch(`/repos/${username}/${repo.name}/commits?per_page=10`, { optional: true }),
        ghFetch(`/repos/${username}/${repo.name}/readme`, { optional: true }),
      ]);

      if (readme?.content) {
        const decoded = Buffer.from(readme.content, 'base64').toString('utf8');
        base.readmeSummary = cleanReadmeLead(decoded);
      }

      if (Array.isArray(releases)) {
        base.releases = releases
          .filter((rel) => !rel.draft)
          .map((rel) => ({
            tag: rel.tag_name,
            name: rel.name || rel.tag_name,
            publishedAt: rel.published_at || rel.created_at,
            htmlUrl: rel.html_url,
            body: (rel.body || '').trim().slice(0, 600),
          }));

        for (const rel of base.releases) {
          activity.push({
            type: 'release',
            repo: repo.name,
            repoSlug: base.slug,
            repoUrl: repo.html_url,
            language: base.language,
            date: rel.publishedAt,
            title: `${repo.name} ${rel.tag} released`,
            summary: rel.body.split(/\r?\n/).find((l) => l.trim() && !l.startsWith('#'))?.replace(/^\*\s*/, '') || rel.name,
            url: rel.htmlUrl,
            tag: rel.tag,
          });
        }
      }

      if (Array.isArray(commits)) {
        const filteredCommits = commits
          .map((c) => {
            const firstLine = (c.commit?.message || '').split(/\r?\n/)[0].trim();
            return {
              sha: c.sha.slice(0, 7),
              fullSha: c.sha,
              date: c.commit?.author?.date || c.commit?.committer?.date,
              message: firstLine,
              author: c.commit?.author?.name || username,
              htmlUrl: c.html_url,
            };
          })
          .filter((c) => c.message && !/^Merge (remote-tracking )?branch /i.test(c.message));

        base.commits = filteredCommits.slice(0, 8);

        for (const c of filteredCommits.slice(0, 6)) {
          activity.push({
            type: 'commit',
            repo: repo.name,
            repoSlug: base.slug,
            repoUrl: repo.html_url,
            language: base.language,
            date: c.date,
            title: c.message,
            summary: `${repo.name} · ${c.sha}`,
            url: c.htmlUrl,
            sha: c.sha,
          });
        }
      }
    }

    enrichedRepos.push(base);
  }

  // Sort unified development feed newest first
  activity.sort((a, b) => new Date(b.date) - new Date(a.date));

  const payload = {
    syncedAt: new Date().toISOString(),
    profile: {
      login: profile.login,
      name: profile.name || config.author.name,
      bio: profile.bio || '',
      blog: profile.blog || '',
      avatarUrl: profile.avatar_url,
      htmlUrl: profile.html_url,
      publicRepos: profile.public_repos,
      followers: profile.followers,
    },
    repos: enrichedRepos,
    activity: activity.slice(0, 60),
  };

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(
    `Wrote ${OUTPUT_PATH}: ${enrichedRepos.length} public repos, ${payload.activity.length} feed items.`
  );

  await syncManifests(config);
}

main().catch(async (err) => {
  console.error(`sync-github failed: ${err.message}`);
  try {
    await fs.access(OUTPUT_PATH);
    console.warn('Keeping existing cached data/github-feed.json.');
    process.exit(0);
  } catch {
    process.exit(1);
  }
});
