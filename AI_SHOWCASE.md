# AI-Powered Workflow Story: Building FearlessOS with JetBrains Air

> **Bonus Prize Submission:** Best AI-Powered Workflow Story — Cloud9 × JetBrains: Sky's The Limit Hackathon 2026  
> **Project:** [FearlessOS](https://torpedas.github.io/fearless-os/) (`https://github.com/Torpedas/fearless-os`)  
> **JetBrains Tooling:** **JetBrains Air (Public Preview `262.1102.13`)** + JetBrains `.idea/` run configurations & inspection profiles

---

## The Challenge

Building a tournament-grade **League of Legends Hard Fearless Draft & Macro Scouting** platform on top of a **1.4 GB official GRID esports corpus** (1,697 valid LoL games, 728 series, 50–150× uncompressed `.jsonl.zst` feeds) under tight hackathon deadlines creates three sharp engineering risks:

1. **Data License & Git Hygiene Risk:** Accidentally committing raw GRID `.zst`, `.jsonl`, or `meta/*.csv` files violates redistribution rules.
2. **Domain Modeling Complexity:** Hard Fearless Draft rules dynamically lock 10, 20, 30, or 40 champions across Bo5 games, requiring real-time pool depletion math per player/role rather than static win-rate tables.
3. **Coach-First UX Under Time Pressure:** Coaches reject raw chatbot text walls; they need visual, click-to-ban/pick draft boards with hard sample sizes (`N`) and instant side-selection playbooks.

---

## How JetBrains Air + Agentic Workflow Solved It

### Phase 1: Contract-First Architecture & Zero-Leak Guardrails
Before writing a single line of React UI, we inspected `stl-hackathon-2026-grid-starter/AGENTS.md` and locked down repository boundaries inside our **JetBrains Air** workspace (`.air/workspace.json`) and `.gitignore`:
- Isolated the official GRID clone completely outside the repository (`../stl-hackathon-2026-grid-starter` via `STL_DATA_DIR`).
- Verified zero raw GRID files in git using the exact pre-push audit check (`git ls-files | grep -Ei '\.(zst|jsonl|csv|parquet|sqlite|duckdb)$'`).

### Phase 2: Real Data Discovery Before UI Design
Using our Python ingestion script (`pipeline/build_aggregates.py`), we filtered `session_valid == True` & `finished == True` across all 1,697 pro LoL games and surfaced concrete Cloud9 Kia insights that directly shaped the product:
- **Cloud9 Kia Blue vs Red Split:** `72.5%` Blue WR (`N=69`) vs `54.8%` Red WR (`N=73`) → drove the **Side Selection Strategy** card in the Series Prep Playbook.
- **Cloud9 Kia Game 1 → Game 3+ Decay:** `67.9%` (`N=53`) → `56.8%` (`N=44`) → drove the **Fearless Endurance SVG Curve** (`FearlessEnduranceSvg.tsx`) and **Self-Scouting Alerts**.
- **Team Liquid Alias Normalization:** Detected `Team Liquid`, `Team Liquid Honda`, and `Team Liquid Alienware` across 2025–2026 splits and unified them cleanly in `pipeline/build_aggregates.py`.

### Phase 3: Pure TypeScript Draft Engine + Automated Unit Gates
We separated all Fearless Draft logic into a pure, framework-free module (`src/core/draftEngine.ts`) backed by native Node tests (`src/core/draftEngine.test.ts`) wired into `.idea/runConfigurations/Verify_FearlessOS.xml`:
- Asserted that **zero Fearless-locked or banned champions** can ever leak into recommended picks or bans in Game 5 (40 champions locked).
- Verified monotonic comfort-pool shrinkage from Game 1 → Game 5 and strict `Blue% + Red% = 100.0%` probability bounds.

### Phase 4: Coach-Ready Visual Polish & Headless Verification
- Built 4 URL-addressable tabs (`?tab=draft`, `?tab=scouting`, `?tab=playbook`, `?tab=workflow`) with 1-click Game 3 (20 locked) and Game 5 (40 locked) presets so coaches and judges immediately experience deep-series Fearless pinch points.
- Verified every rendered view via headless Chrome `1440×900` screenshots (`scripts/capture-previews.mjs`) before publishing to GitHub Pages.

---

## Measurable Workflow Impact

| Metric | Result |
| --- | --- |
| Official GRID Games Analyzed | **1,697 valid pro LoL games** (728 series, LCK/LEC/LTA/LCS) |
| Raw Licensed Data Leaked to Git | **0 bytes** (verified via `git ls-files`) |
| TypeScript & Unit Test Verification | **100% passing** (`tsc --noEmit` + `node --test` + `vite build`) |
| End-to-End Coach Deliverables | Live Web App, Markdown Playbook Exporter, `.jsonl.zst` Streamer, 1080p Demo Video |
