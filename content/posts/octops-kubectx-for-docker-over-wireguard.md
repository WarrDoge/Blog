---
title: "OctOps: Running Stock Docker on Remote Linux Hosts Over WireGuard Without SSH"
slug: "octops-kubectx-for-docker-over-wireguard"
date: "2026-12-09"
updated: "2026-12-10"
repo: "OctOps"
ogImage: "/images/og-octops.png"
description: "How OctOps turns a single WireGuard relay into native Docker contexts across remote Linux machines — like kubectx for Docker, with zero SSH, AI agent support, and Gobra-verified rules."
tags:
  - OctOps
  - Go
  - Docker
  - WireGuard
keywords:
  - OctOps
  - kubectx for Docker
  - Docker WireGuard relay
  - remote Docker without SSH
  - Docker context
  - Gobra formal verification
---

When you operate containers across a handful of Linux VMs — say a box on Hetzner, an instance in AWS Tokyo, and an on-prem machine behind office NAT — you normally face an awkward choice: juggle SSH jump hosts and scp'd compose files, or stand up a full Kubernetes cluster you did not actually want.

**[OctOps](https://github.com/WarrDoge/OctOps)** (`oct`, Apache-2.0) solves that middle ground in one Go binary. Every machine dials out to a single WireGuard relay, and your workstation gets a stock Docker context for each machine.

```sh
oct ls                          # joined machines, private IPs, last seen
oct vm1                         # switch docker to vm1 (like kubectx)
docker compose up -d            # plain docker now targets vm1
oct vm2 'docker logs -f web'    # run one command on vm2 without switching
```

## Architecture: One Binary, Three Roles

OctOps keeps moving parts to a minimum:

1. **Relay (`oct relay init`):** Runs on one public host with TCP `7443` and UDP `51820` open. It forwards traffic between authorized clients and joined machines, and lets joined machines reach each other over private WireGuard addresses (e.g. `10.99.0.x`).
2. **Machine Client (`oct join`):** Runs as a systemd service on any Linux 5.6+ host with outbound UDP. Because the machine initiates the WireGuard connection outward, worker hosts need **no SSH server** and **no inbound firewall ports**.
3. **Local CLI (`oct login`):** Configures one native Docker context per remote machine. Your laptop only needs the `docker` CLI — not even a local Docker daemon — and files like `compose.yaml` and `.env` remain on your computer while Compose sends their values directly in the request.

## Three-Line Deployment

```sh
# 1. Relay host
curl -fsSL https://raw.githubusercontent.com/WarrDoge/OctOps/main/install.sh | sudo bash -s -- relay init --addr 203.0.113.7
sudo oct relay token add my-laptop

# 2. Workstation
curl -fsSL https://raw.githubusercontent.com/WarrDoge/OctOps/main/install.sh | bash -s -- login <access-token>
oct invite vm1

# 3. Remote Linux host (works behind NAT)
curl -fsSL https://raw.githubusercontent.com/WarrDoge/OctOps/main/install.sh | sudo bash -s -- join <join-token>
```

The installer script installs Docker automatically when a host needs it, installs `oct`, and runs the join or relay setup step.

## What Shipped in v0.1.0 Through v0.2.2

OctOps moved rapidly across four tagged releases in December 2026:

- **`v0.1.0`:** Initial release of the `oct` CLI, WireGuard relay, machine daemon, network-namespace integration test suite (~40 WireGuard checks), and formal verification setup.
- **`v0.2.0`:** Added `install.sh` and optional `oct relay self <name>` so the relay host itself can run containers when every token holder is trusted to administer the relay.
- **`v0.2.1`:** Ordered the OctOps systemd unit to **start before Docker**, ensuring containers bound to private mesh addresses (`-p 10.99.0.2:5432:5432`) survive host reboots cleanly.
- **`v0.2.2`:** Updated the built-in AI agent skill (`oct skill`) to sync deployment records in `~/.oct/state.md` via Git whenever `~/.oct` is a repository — while explicitly guarding against committing `token` or `key.pem`.

## Designed for Both Humans and AI Agents

Running `oct skill` outputs a complete operational guide for coding agents:

```sh
mkdir -p ~/.claude/skills/octops && oct skill > ~/.claude/skills/octops/SKILL.md
```

Instead of switching the global Docker context (which would race with humans sharing the same laptop), agents target machines explicitly with `oct vm1 'docker compose up -d --wait'` and log every deployed workload in `~/.oct/state.md` so any dead VM can be rebuilt from a clean ledger.

## Formally Verified Core Rules with Gobra

Beyond unit tests and ~40 end-to-end checks across real Linux network namespaces and WireGuard interfaces, OctOps verifies critical invariants in `internal/rules/rules.go` using **[Gobra](https://github.com/viperproject/gobra)** (a deductive verifier for Go):

- Machine names can contain only lowercase letters, digits, and dashes.
- Newly joined machines can never be assigned a private address that is reserved or already in use.

## Honest Operational Trade-Offs

OctOps is explicit about its security boundary:

- **Access token = root on every joined machine**, because Docker socket access is root-equivalent. Revoke compromised tokens immediately with `oct relay token rm NAME`.
- **Single relay topology:** Running containers continue operating if the relay goes down, but `oct` control and cross-host relay traffic pause until `/var/lib/oct` is restored. Heavy east-west data workloads should stay on your cloud provider's private VPC.

Explore the full setup notes and live commit history on the [OctOps project page](/projects/octops/) or grab a binary directly from [github.com/WarrDoge/OctOps](https://github.com/WarrDoge/OctOps).
