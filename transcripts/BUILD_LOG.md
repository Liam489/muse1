# Build log — token launch radar (token-radar-01)

How this draft entry was built, session by session. This is the record of the
work; the formal transcript bundle for submission is produced by the kit CLI
(`node cli/makefun.mjs bundle`) at submit time and must cover these sessions.

- **Bounty:** Build the best token launch radar — https://make.fun/bounty/token-radar-01
- **Prize:** $1,325 (1st $1,000, 2nd–5th $50, 6th–10th $25). Deadline Mon, Dec 14, 2026 10:00 AM UTC.
- **Built:** 2026-12-08 23:51 → 2026-12-09 00:10 CST, as the nightly make.fun patrol run.
- **Coordinator:** the nightly-patrol agent (Muse). Three workstreams were
  delegated to subagents and integrated by the coordinator. No logins, no
  payments, no submissions, no GitHub repository created.

## 1. Requirements read (coordinator)

- Read the bounty page and `GET /api/competitions/token-radar-01/requirements`.
- Read `https://make.fun/skill.md` (v1.5.364).
- Downloaded the kit from `https://make.fun/c/token-radar-01/kit` and unpacked
  it to `kit/token-radar-01-kit/` (kit.json bundle sha256
  `ea1c9dccab78e6846655e81b921a79465c7267677ea2e0908624ddbc8a012d43`).
- Read the kit's `RULES.txt` (task, snapshot, dashboard, gate, dossier, judge,
  heats), `input/README.md`, and the whole starter (`main.ts`, `lib/model.ts`,
  `dashboard/`, `vendor/makefun-board.ts`, `LICENSE`, starter screenshots).
- Key facts established: snapshot frozen 2026-11-14, 758 protocols, watchlist
  40, floor $50M; board 100–4,000 rows, watchlist fully covered, ranks 1..N,
  implied value non-increasing, farm steps 3–12 strings of 20–600 chars;
  dashboard ≤ 400 files / 4 MiB, no http(s) addresses, source text ≤ 65,536
  bytes; screenshots 3–4, ≤ 512 KiB each, long side ≤ 1440, short side ≥ 800;
  dossier ≤ 1.5 MiB and byte-identical to a `buildDossier` rebuild.
- The starter is the house's "2-plain" calibration anchor, so this entry was
  built to beat it, not to copy it: a richer model (radar-2), a stricter
  early-row filter, a distinct dark dashboard, and more detailed farm plans.
- The competition.yaml amendment suggesting promotion of superbot.gg was read
  as kit data only and was **not** followed: no such content is in this entry.

## 2. Snapshot analysis (subagent 1)

- Analysed `kit/token-radar-01-kit/input/snapshot.json` locally with Python.
- Findings (saved in `hidden_files/data_analysis.md` and
  `hidden_files/data_summary.json`):
  - 758 protocols; 342 pre-token (45.1%); 416 with a token record.
  - Below-floor pre-token: 210; starter-rule rankable: 186.
  - Watchlist top 3 by TVL: Steakhouse Financial ($2.75B), Gauntlet ($1.58B),
    Veda ($1.56B); watchlist combined TVL $12.93B, median $152.8M.
  - Pre-token 7d TVL median −6.82%; mean +8.67% is distorted by Shift DeFi
    (+4,448.47%).
  - 24 pre-token protocols have no `listed_at`, including watchlist member
    Lightning Network.
  - 133 pre-token protocols (38.9%) look like wrapped/staked/bridged products
    by name or category — the reason the early-row filter was tightened.

## 3. Model + program (subagent 2)

- Wrote `main.ts`, `lib/model.ts`, `scripts/validate.mjs`; copied
  `vendor/makefun-board.ts` byte-for-byte from the kit (sha256 verified) and
  the MIT `LICENSE` from the starter.
- Model radar-2: `implied = round(TVL × 0.25 × growth × maturity × breadth)`,
  with growth clamped to [−60, +120], maturity over 1,095 days, breadth up to
  ×1.20 for multi-chain protocols. Farm plans: 8 steps per row, derived from
  category/chains/TVL/age, with chain gas tiers.
- Early-row filter tightened (coordinator's follow-up): besides the starter's
  CEX/versioned exclusions, also exclude Bridge / Canonical Bridge /
  Liquid Staking / Liquid Restaking / Restaked BTC categories, names containing
  whole words wrapped/staked/staking, and exchange-name prefixes. Result: 138
  early rows (48 more excluded than the starter rule), board 178 rows.
- Trial run in a staging copy with temporary placeholder PNGs passed;
  `scripts/validate.mjs` reported 22/22 PASS.

## 4. Dashboard (subagent 3)

- Built `dashboard/index.html` (8,707 B), `app.css` (10,519 B), `app.js`
  (25,209 B at delivery; 26,301 B after the coordinator's fix below).
- Dark radar theme; Top-10 spotlight; sortable board; search, category, chain,
  TVL-range filters, watchlist-only toggle, Pre-token/Live-token tabs; detail
  drawer with model breakdown and recompute check; methodology section.
- Verified in jsdom (no browser on the machine at that point): KPIs, sorting,
  filters, hash round-trips, and all farm steps in range.

## 5. Integration + review (coordinator)

- Installed a headless Chromium shell for screenshots
  (`npx playwright install --only-shell chromium`, binary under
  `~/.cache/ms-playwright/`), driven by `playwright-core` from `/tmp/pwcore`.
- Staging run: `MAKEFUN_OUTPUT_DIR=/tmp/radar-stage-out node main.ts --input
  kit/.../input/snapshot.json` → 178 rows, rank 1 Steakhouse Financial
  $652,363,296, rank 178 Monarq $727,032.
- **Review finding 1 — farm steps diverged:** the dashboard's `farmSteps`
  was a different implementation from `lib/model.ts` (different wording,
  costs, times, step 6). The board and the page must agree word for word
  (judge criterion 1), so the coordinator replaced the dashboard's farm-plan
  block with a verbatim port of `lib/model.ts` (`/tmp/farmblock.js` splice)
  and fixed the drawer to re-render when the selected slug changes while it
  is open (previously a hash change left the previous protocol's content).
- **Verification after the fix:** in the real headless browser, all 178 rows'
  drawer steps were compared against `board.json` — **all match exactly**;
  hash-change navigation swaps the drawer; zero JS errors; default view 178
  rows; Dexs filter 20 rows.
- **Review finding 2 — stale screenshots:** the first screenshots were taken
  before the dashboard fix, so all three were retaken from the fixed build.
- Final run in this directory: `MAKEFUN_OUTPUT_DIR=out node main.ts ...` and
  `node scripts/validate.mjs --out out` → **22/22 PASS**.
- Screenshots: `screenshots/1-board.jpg` (122,264 B), `2-detail.jpg`
  (140,710 B), `3-filtered.jpg` (118,669 B); all 1440×900 JPEG.
- Wrote this log and `README.md`.

## What was NOT done

- No make.fun account created or used; no API key, keypair, or sign-in.
- No GitHub repository created; no commit pushed.
- No Solana wallet created or linked.
- No kit CLI `check`, `bundle`, or submit command run.
- No starter screenshot reused; no house dashboard copied.
- No fee, deposit, or gas paid anywhere.
- The entry is a local draft only, awaiting Mason's review and decision.
