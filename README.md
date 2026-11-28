# FearlessOS — Cloud9 Kia Hard Fearless Draft Bo5 Simulator & Macro Scouting Workbench

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Hackathon: Cloud9 x JetBrains 2026](https://img.shields.io/badge/Cloud9_x_JetBrains-Sky's_The_Limit_2026-0ea5e9.svg)](#)
[![Category: League of Legends](https://img.shields.io/badge/Category_2-LoL_Macro_Scouting_%26_Draft-10b981.svg)](#methodology)

**FearlessOS** is an open-source **League of Legends Macro Scouting & Hard Fearless Draft Management System** built for **Cloud9 × JetBrains: Sky's The Limit Hackathon 2026 (Category 2: LoL)** and the **Best AI-Powered Workflow Story** bonus prize.

- **Live Hosted Demo (GitHub Pages):** https://torpedas.github.io/fearless-os/
- **AI-Powered Workflow Case Study:** [`AI_SHOWCASE.md`](./AI_SHOWCASE.md) (also live at https://torpedas.github.io/fearless-os/?tab=workflow)

---

## Real Insights Discovered from Official GRID 2025–2026 Data

By ingesting **1,697 valid finished professional LoL games across 728 series** (LCK, LEC, LTA, LCS) from the official `cloud9esports/stl-hackathon-2026-grid-starter` corpus (strictly kept outside git per license rules):

- **Cloud9 Kia Side Dominance:** **72.5% win rate on Blue Side (`N=69`)** vs **54.8% on Red Side (`N=73`)** — a **+17.7% side differential** (compared to the 52.7% global pro Blue-side baseline).
- **Cloud9 Kia Fearless Endurance Drop-Off:** **67.9% WR in Game 1 (`N=53`)** → **64.4% in Game 2 (`N=45`)** → **56.8% in Game 3–5 (`N=44`)** — revealing a real **-11.1% deep-series vulnerability** when 20–40 champions are locked out.
- **Actionable Comfort Pool Evidence:** E.g., Thanatos holds an **80.0% WR on Gnar (`16W–4L`, `N=20`)** and **68.8% on Ambessa (`N=16`)**; Blaber anchors Jungle with **66.7% WR on Vi (`N=18`)** and **66.7% on Wukong (`N=15`)** across 20 unique champions.

---

## Core Modules

1. **Interactive Hard Fearless Draft Bo5 Simulator (`?tab=draft`)**
   - Enforces official 2025–2026 **Hard Fearless Draft** rules across Games 1–5 (10 burned in G2, 20 in G3, 30 in G4, 40 in G5 — locked for BOTH teams).
   - Live **Role Pool Depletion Meters** (`SAFE` / `WARNING` / `CRITICAL`) pinpointing which enemy player collapses below 2 comfort champions first.
   - Real-time **Blue vs Red Win Probability Gauge** and 1-click **Target Ban / Pick Recommendations** backed by exact `N` sample sizes.
2. **Macro Scouting & Cloud9 Kia Self-Scouting Dossier (`?tab=scouting`)**
   - Side-by-side **Fearless Endurance SVG Curve** (Game 1 vs Game 2 vs Game 3–5) comparing any two of the 10 featured pro teams (`Cloud9 Kia`, `FlyQuest`, `Shopify Rebellion`, `Team Liquid`, `100 Thieves`, `Karmine Corp`, `G2 Esports`, `Fnatic`, `Gen.G Esports`, `T1`).
   - 5-player roster champion breadth cards + Global Game 3–5 Fearless Risers table.
3. **"How to Win" Coach Series Prep Playbook (`?tab=playbook`)**
   - Eliminates spreadsheet chaos: generates a matchup-specific **Side Selection Strategy**, **Game 3–5 Fearless Shift Analysis**, **Priority Bans**, **Opponent Pool Pinch Targets**, and **Cloud9 Kia Self-Scouting Alerts** with 1-click Markdown export.
4. **Zero-Decompression GRID `.jsonl.zst` Streaming Pipeline (`pipeline/`)**
   - `pipeline/build_aggregates.py` computes compact statistical aggregates directly from a local clone of `STL_DATA_DIR` without redistributing raw GRID files.
   - `pipeline/stream_series.py` streams any `lol/events_{seriesId}_grid.jsonl.zst` line-by-line (zero 1 GB disk expansion) to extract Fearless lockouts and objective counts (Drakes, Voidgrubs, Heralds, Barons, Towers).

---

## Screenshots

| Fearless Draft Bo5 Simulator | Macro & Self-Scouting Dossier |
| --- | --- |
| ![Fearless Draft](./docs/fearless-draft.png) | ![Macro Scouting](./docs/fearless-scouting.png) |

| "How to Win" Coach Playbook | JetBrains AI Workflow & GRID Pipeline |
| --- | --- |
| ![Coach Playbook](./docs/fearless-playbook.png) | ![JetBrains Workflow](./docs/fearless-workflow.png) |

---

## Methodology

Pro League of Legends coaching staffs previously prepared Bo3/Bo5 drafts in static spreadsheets that break down under **Hard Fearless Draft**, where champion availability shrinks non-linearly by 10 picks per game. **FearlessOS** models each team's live series state as a constrained bipartite pool over `(Player × Role × Verified GRID Comfort Picks)` minus `(Prior Games Burned ∪ Active Bans ∪ Active Picks)`. When a player's remaining verified comfort pool drops to `<= 2`, FearlessOS elevates target bans on that role (`+16` pinch weight) and surfaces a clear `CRITICAL` indicator alongside hard sample-size evidence (`N` games).

---

## JetBrains Tooling Used

- **JetBrains Air (Public Preview 262.1102.13):** Installed and configured (`.air/workspace.json`) as the agentic development workspace for structuring tasks, reviewing multi-file edits across `pipeline/` and `src/core/`, and verifying GRID license compliance before commits.
- **JetBrains IDE Project Metadata (`.idea/`):** Configured run configurations (`verify`, `dev`, `build_aggregates`) and TypeScript inspection scope so any developer opening FearlessOS in WebStorm / IntelliJ IDEA / JetBrains Air gets immediate zero-config test and build execution.

See [`AI_SHOWCASE.md`](./AI_SHOWCASE.md) for the full AI-powered workflow case study.

---

## Quick Start & Verification

### 1. Run the Web App & Tests Locally
```bash
git clone https://github.com/Torpedas/fearless-os.git
cd fearless-os
npm install
npm run verify   # TypeScript check + Node unit tests + Vite production build
npm run dev      # Opens http://localhost:5173
```

### 2. Optional: Re-Run Against Your Local Official GRID Starter Clone
Per the official GRID hackathon data license, **zero `.zst`, `.jsonl`, or `meta/*.csv` files are committed to this repository**. To regenerate aggregates or stream any match feed locally:
```bash
# Clone official GRID data OUTSIDE the fearless-os directory
git clone --filter=blob:none --sparse https://github.com/cloud9esports/stl-hackathon-2026-grid-starter.git ../stl-hackathon-2026-grid-starter
cd ../stl-hackathon-2026-grid-starter
git sparse-checkout set meta lol

# Rebuild compact aggregate summaries
cd ../fearless-os
STL_DATA_DIR=../stl-hackathon-2026-grid-starter python pipeline/build_aggregates.py

# Stream a single .jsonl.zst match feed without decompressing
STL_DATA_DIR=../stl-hackathon-2026-grid-starter python pipeline/stream_series.py --series 2754341
```

---

## License

MIT License — see [`LICENSE`](./LICENSE). Official GRID data remains subject to the Sky's The Limit 2026 hackathon data license and is not redistributed here.
