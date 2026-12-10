---
title: "WarrDoge Dev Log — December 2026: OctOps v0.2.2, RVNA Hardening & Go/Rust Tooling"
slug: "warrdoge-dev-log-december-2026"
date: "2026-12-10"
updated: "2026-12-10"
ogImage: "/images/og-default.png"
description: "Latest development roundup across WarrDoge's public GitHub repositories: OctOps WireGuard Docker relay releases, RVNA self-hosted Jira/Confluence updates, tuncat, gomake, and nomad-rs."
tags:
  - DevLog
  - Open Source
  - OctOps
  - RVNA
keywords:
  - WarrDoge
  - OctOps
  - RVNA
  - tuncat
  - gomake
  - nomad-rs
  - GitHub development feed
---

This developer blog is now live as the public index and changelog for everything being built under **[github.com/WarrDoge](https://github.com/WarrDoge)**. Every day, a scheduled build syncs public repositories, releases, and commit streams straight from GitHub so search engines and developers can track active projects without digging through raw commit tabs.

## Recent Momentum Across Repositories

### OctOps (`v0.2.2`) — WireGuard Docker Relay
[OctOps](/projects/octops/) ([github.com/WarrDoge/OctOps](https://github.com/WarrDoge/OctOps)) shipped four releases in rapid succession (`v0.1.0` through `v0.2.2`), adding a one-line installer script, relay self-hosting (`oct relay self`), reboot-safe systemd ordering before Docker (`v0.2.1`), git-shared `~/.oct/state.md` tracking for AI agents (`v0.2.2`), and a comprehensive review hardening pass across the CLI, relay, host daemon, install script, and CI (`8228f57`).

### RVNA — Self-Hosted Issue Tracker, Service Desk & Wiki
[RVNA](/projects/rvna/) ([github.com/WarrDoge/RVNA](https://github.com/WarrDoge/RVNA)) received a focused series of importer and security fixes: dashboard gadget error isolation (`994aca2`), linear-time Confluence storage reference rewrites (`8899716`), bounded SLA calendar import parameters (`8e86815`), filter share group isolation (`63f7d79`), and GitLab project configuration audit logging (`6a36272`).

### Supporting Open-Source Projects & Utilities
Alongside the two flagship repos, several active public projects span diagramming, mobile games, framebuffer rendering, VPN tunneling, and AI agent tooling:

- **[too-long-to-draw](/projects/too-long-to-draw/)** ([WarrDoge/too-long-to-draw](https://github.com/WarrDoge/too-long-to-draw)) — Local draw.io-style architecture diagram editor in TypeScript & Bun that converts freehand sketches into clean shapes and connectors on `Space` (`fac38f5`).
- **[Tak for Android](/projects/tak-game-android/)** ([WarrDoge/tak-game-android](https://github.com/WarrDoge/tak-game-android)) — Open-source Kotlin Tak board game for Android with 3-level AI, PlayTak PTN notation, wooden 3D pieces, and a JVM CLI self-play harness.
- **[NetSurf No-GUI Renderer](/projects/netsurf/)** ([WarrDoge/netsurf](https://github.com/WarrDoge/netsurf)) — Custom C fork of NetSurf 3.11 targeting the Linux framebuffer without X11/Wayland, extended with CSS `var()`, flex `gap`, `Promise`, `querySelector`, and ES2015 Duktape support.
- **[tuncat](/projects/tuncat/)** ([WarrDoge/tuncat](https://github.com/WarrDoge/tuncat)) — Pure-Go VPN client for Cisco AnyConnect-compatible gateways with in-process tunnel handling (no external `openconnect` or `openssl` binaries) and automatic secret obscuring in `config.yaml`.
- **[WarrDoge/skills](/projects/skills/)** ([WarrDoge/skills](https://github.com/WarrDoge/skills)) — Custom AI agent skills (`functional-simplicity`, `no-ai-attribution`, `herdr`, Raspberry Pi/Jetson/SWD-JTAG hardware bring-up) and the `caveman-reinforce` Hermes plugin.
- **[gomake](/projects/gomake/)** ([WarrDoge/gomake](https://github.com/WarrDoge/gomake)) — Zero-dependency GNU Make port in pure Go for self-contained builds without relying on `/bin/sh`.
- **[nomad-rs](/projects/nomad-rs/)** ([WarrDoge/nomad-rs](https://github.com/WarrDoge/nomad-rs)) — Clean-room Apache-2.0 reimplementation of HashiCorp Nomad's scheduler, client agent, and server in Rust.

## Follow the Live Development Feed

Check the [Live Dev Feed](/feed/) for the chronological stream of public commits and releases, subscribe via [RSS](/rss.xml) or [Atom](/atom.xml), or browse every indexed repository on the [Projects](/projects/) page.
