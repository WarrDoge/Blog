---
title: "Beyond RVNA & OctOps: Tak for Android, too-long-to-draw, No-GUI NetSurf, tuncat & Agent Skills"
slug: "tak-too-long-to-draw-netsurf-tuncat-skills"
date: "2026-12-10"
updated: "2026-12-10"
ogImage: "/images/og-default.png"
description: "A tour of five more open-source repositories from WarrDoge: Tak for Android (Kotlin), too-long-to-draw freehand diagram editor (Bun/TS), a no-GUI Linux framebuffer NetSurf renderer (C), tuncat (Go), and custom AI agent skills."
tags:
  - Open Source
  - Kotlin
  - TypeScript
  - C
  - Go
  - Agent Skills
keywords:
  - Tak board game Android
  - too-long-to-draw
  - NetSurf no-GUI Linux framebuffer browser
  - tuncat Go AnyConnect VPN
  - WarrDoge skills
  - Claude Code skills
  - Hermes plugins
---

Alongside [RVNA](/projects/rvna/) and [OctOps](/projects/octops/), [`github.com/WarrDoge`](https://github.com/WarrDoge) hosts five focused open-source projects spanning mobile board games, local architecture diagramming, no-GUI Linux web rendering, VPN tunnels, and AI coding agent skills.

## 1. too-long-to-draw — Freehand-to-Diagram Architecture Editor

**[too-long-to-draw](/projects/too-long-to-draw/)** ([github.com/WarrDoge/too-long-to-draw](https://github.com/WarrDoge/too-long-to-draw), Apache-2.0) is a local, single-user architecture diagram editor in the spirit of draw.io built on **Bun**, **TypeScript**, **Preact 11**, and **Zod 4**.

Its signature workflow is **draw mode**: sketch boxes, containers, and arrows freehand, then press `Space`. A hybrid stroke-clustering and shape-recognition engine snaps every sketch into clean geometric shapes (`rectangle`, `rounded-rectangle`, `ellipse`, `diamond`, `triangle`, `parallelogram`, `hexagon`, `cylinder`, `cloud`) and straight or orthogonal connectors. Recent updates (`fac38f5`, `36b3c2c`) add `Ctrl` to force squares, bias recognition toward rectangles over parallelograms, and automatically adopt contained shapes whenever a container is placed or resized.

Everything runs inside a single `Bun.serve` process bound strictly to `127.0.0.1`, with Host/Origin validation against DNS rebinding, atomic JSON persistence to `./diagrams/`, and byte-hash `ETag` / `If-Match` concurrency protection.

## 2. Tak for Android — Open-Source Tak Board Game & CLI AI

**[Tak for Android](/projects/tak-game-android/)** ([github.com/WarrDoge/tak-game-android](https://github.com/WarrDoge/tak-game-android), GPL-2.0) brings the abstract strategy board game **Tak** to Android phones in **Kotlin**, following official [ustak.org](https://ustak.org) and [playtak.com](https://playtak.com) rules, piece counts, and PTN notation.

- **Two-player & 3-level AI:** Play pass-and-play on one phone or face the built-in AI on `easy`, `medium`, or `hard`, rendered with wooden-styled 3D pieces and marble board textures.
- **Standalone JVM CLI harness:** Test AI strength or analyze games from the terminal using Portable Tak Notation:

```sh
./gradlew :cli:installDist
cli/build/install/cli/bin/cli 5 hard black a1 c4 c3
TAK_DEBUG=1 cli/build/install/cli/bin/cli selfplay 5 hard medium 2
```

## 3. NetSurf — No-GUI Linux Framebuffer Browser Renderer

**[WarrDoge/netsurf](/projects/netsurf/)** ([github.com/WarrDoge/netsurf](https://github.com/WarrDoge/netsurf), GPL-2.0) is a custom C fork of NetSurf 3.11 focused on a **no-GUI Linux framebuffer browser renderer** (`headless-framebuffer`) that paints modern web pages directly on the Linux framebuffer without X11 or Wayland.

Key additions landed on top of NetSurf's C stack (`libcss`, `libdom`, `libnsfb`, Duktape):

- **Modern CSS:** Custom properties and `var()` in `libcss`, plus `row-gap` and the `gap` shorthand in flex layout.
- **Modern JS & DOM:** JavaScript enabled by default, `Promise` + microtask queue, `querySelector` / `querySelectorAll` / `matches` / `closest`, `Storage`, `requestAnimationFrame`, ES2015 standard library helpers for Duktape, and live box-tree rebuilds on DOM mutation while keeping the old box tree drawable mid-reflow.
- **Clean Linux VT behavior:** Releases the input grab when another console owns the display and restores the terminal cleanly when terminated by signals.

## 4. tuncat — Pure-Go AnyConnect VPN & Tunnel Utility

**[tuncat](/projects/tuncat/)** ([github.com/WarrDoge/tuncat](https://github.com/WarrDoge/tuncat), MIT, `v0.2.1`) is a universal tunnel management CLI in pure Go inspired by `netcat` and `rclone`. It embeds a Cisco AnyConnect-compatible VPN core directly in-process — no external `openconnect` or `openssl` runtime binaries needed — with mandatory PFX certificate + password auth, YAML `split_routes` and `dns_domains`, and automatic secret obscuring (`tuncat obscure`) that rewrites plaintext config passwords to `obscured:...` after a successful connection.

## 5. WarrDoge/skills — Custom AI Agent Skills & Hermes Plugins

**[WarrDoge/skills](/projects/skills/)** ([github.com/WarrDoge/skills](https://github.com/WarrDoge/skills), Apache-2.0) packages reusable AI coding agent skills and Hermes plugins installable in one command:

```sh
npx skills@latest add WarrDoge/skills
# or
skillfish add WarrDoge/skills --all --global
```

Included skills cover clean architecture (`functional-simplicity`, auto-loadable via a `SessionStart` hook), removing AI credit lines via global git hooks (`no-ai-attribution`), multi-agent fleet orchestration (`herdr`), and four embedded hardware bring-up guides (`board-console-access`, `raspberry-pi-boot-triage`, `jetson-orin-triage`, `debug-probe-swd-jtag`), plus the `caveman-reinforce` Hermes plugin to hold terse output levels steady across long sessions.
