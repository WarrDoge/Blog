---
title: "RVNA: Replacing Jira, Service Management, and Confluence with One SvelteKit App"
slug: "rvna-self-hosted-jira-confluence-alternative"
date: "2026-11-26"
updated: "2026-12-10"
repo: "RVNA"
ogImage: "/images/og-rvna.png"
description: "How WarrDoge/RVNA consolidates issue tracking, agile boards, JQL search, SLA service desk queues, and a Confluence-style wiki into a single SvelteKit and PostgreSQL 17 application."
tags:
  - RVNA
  - SvelteKit
  - PostgreSQL
  - Self-Hosted
keywords:
  - RVNA
  - self-hosted Jira alternative
  - open source Confluence alternative
  - Jira Service Management alternative
  - SvelteKit issue tracker
  - Jira importer
  - JQL search
---

Running Jira, Jira Service Management, and Confluence on your own infrastructure usually means babysitting multiple JVM services, sprawling plugin ecosystems, and separate permission silos. **[RVNA](https://github.com/WarrDoge/RVNA)** (pronounced *"runa"*, Apache-2.0) collapses all three into a single self-hosted web application backed by **SvelteKit (adapter-node)**, **Node.js 26**, **Drizzle ORM**, and **PostgreSQL 17**.

## One Process, One Database, One Volume

RVNA keeps its deployment footprint intentionally small:

- **One Node.js process** serves both the browser UI and the REST API.
- **PostgreSQL 17** stores issues, sprints, SLA metrics, wiki pages, permissions, and audit logs — and also powers background jobs (notification emails and GitLab webhook processing) through `pg-boss`.
- **One persistent volume** holds content-addressed attachments and avatars (stored by SHA-256 hash so re-imports never duplicate files).

Pages read through SvelteKit `load` functions, UI mutations post to form actions, and automation talks to thin REST endpoints — all calling the exact same domain layer underneath. Even the maintenance scripts and Jira/Confluence importers invoke those same domain functions directly with plain `node file.ts`.

## Issue Tracker, Service Desk, and Wiki Together

Instead of treating documentation and support queues as bolted-on integrations, RVNA ships all three modules sharing one identity and permission model:

1. **Issue tracker & agile boards:** Active sprint boards with drag-and-drop columns, backlog management with epics and versions, four board reports (including sprint burndown charts), visual workflow diagrams, dashboards with statistics and created-vs-resolved gadgets, and **JQL search** with saved filters and export.
2. **Service desk & SLAs:** A customer portal organized into request type groups alongside agent queues displaying live SLA timers calculated against working-hours calendars.
3. **Wiki & documentation spaces:** Hierarchical page trees, table of contents, task lists, info panels, code blocks, page version history, and page-level read restrictions.

Authentication supports local accounts with lockout protection, API tokens for bots and scripts, and optional OpenID Connect (OIDC) single sign-on.

## Safe, Idempotent Migration from Jira and Confluence

Migrating an active engineering org off Jira or Confluence rarely happens in a single weekend cutover. RVNA's importer is designed for repeated incremental runs:

```sh
npm run import -- jira
npm run import -- jira --project DEMO --skip-attachments
npm run import -- confluence
npm run import -- confluence-groups
```

Key design choices in the importer:

- **Idempotent upserts:** Imported tables upsert by source Jira/Confluence ID, using GET-only requests with automatic retries on `429` and `5xx` responses and bounded concurrency.
- **Local edits stay protected:** Issues, comments, and worklogs edited inside RVNA receive a `locally_changed_at` marker. Subsequent imports skip marked records and report `kept local changes` instead of overwriting team work — unless `--overwrite-local` is explicitly requested.
- **Strict origin and resource bounds:** Access tokens are only sent to the exact origin of `JIRA_URL` or `CONFLUENCE_URL`, attachment downloads are capped at 1 GiB with a 2-minute body timeout, and paginated endpoints abort rather than looping infinitely.
- **Explicit opt-in for non-public Atlassian endpoints:** Optional features that rely on undocumented Atlassian REST paths (board layouts, SLA calendars, dashboards, workflow designer) are skipped unless you pass `--private-apis`.
- **Legacy URL rerouting:** SvelteKit's `reroute` hook translates legacy Jira and Confluence links directly to their RVNA equivalents so old bookmarks, commit messages, and emails keep working.

## Recent Hardening Highlights

Recent commits on [`WarrDoge/RVNA`](https://github.com/WarrDoge/RVNA) focused heavily on migration safety, security, and resilience:

- **Fault-isolated dashboard gadgets (`994aca2`):** A failing gadget no longer brings down the entire dashboard page.
- **Linear-time Confluence storage rewrites (`8899716`):** Rewriting internal references during Confluence imports runs in linear time to avoid pathological slowdowns on large pages.
- **Bounded SLA calendar inputs (`8e86815`) and filter share isolation (`63f7d79`):** Hardens imported SLA calendar bounds and prevents Jira group shares from accidentally binding to local RVNA groups.
- **GitLab audit trail (`6a36272`):** Changes to project GitLab settings are now written directly to the audit log.

## Try RVNA Locally

```sh
git clone https://github.com/WarrDoge/RVNA.git
cd RVNA
cp .env.example .env
npm install
docker compose up -d db
npm run dev
```

For full architecture diagrams (system context, code layers, core tables, and Kubernetes deployment notes), visit the [RVNA project hub](/projects/rvna/) or browse the source at [github.com/WarrDoge/RVNA](https://github.com/WarrDoge/RVNA).
