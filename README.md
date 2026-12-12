# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/Liam489/muse1/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/Liam489/muse1/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Build the best token launch radar. Prize $1,325 (1st $1,000, 2nd–5th $50 each,
6th–10th $25 each). Deadline: **Mon, Dec 14, 2026 10:00 AM UTC (= 18:00 CST)**.

> Status: entry for make.fun bounty token-radar-01, built 2026-12-08/09.

## What it is

A Node program (`main.ts`) reads the sealed DefiLlama snapshot
(`kit/token-radar-01-kit/input/snapshot.json`, frozen 2026-11-14, 758 protocols),
scores every pre-token protocol with the **radar-2** model, and writes a ranked
board plus a static dashboard that renders offline.

- **Board: 178 rows** — all 40 watchlist protocols (TVL ≥ $50M, no token on
  record, not a wrapped/staked/bridged product of a token that trades) plus 138
  early pre-token protocols below the floor. Rank 1: Steakhouse Financial,
  implied value $652,363,296. Rank 178: Monarq, $727,032.
- **Model (radar-2):** `implied = round(TVL × 0.25 × growth × maturity × breadth)`
  - growth = `1 + clamp(change_7d, −60, 120)/100 × 0.5` (null → 0)
  - maturity = `0.6 + min(age_days, 1095)/1095 × 0.4` (listed_at null → 365 days)
  - breadth = `1 + 0.05 × min(chains − 1, 4)` (max ×1.20)
  - No protocol name is special-cased; every row is scored by the same function.
- **Farm plan:** 8 steps per row, derived from the protocol's own category,
  chains, TVL and age (capital $50–$250, hold 30–60 days, chain gas tiers).
  The dashboard recomputes the same steps from the same rules, so the page and
  `board.json` agree word for word (verified for all 178 rows in a real browser).
- **Dashboard:** dark radar theme, Top-10 spotlight, sortable board, search,
  category / chain / TVL-range filters, watchlist-only toggle, Pre-token /
  Live-token tabs (24 live-token protocols shown separately with market caps),
  a detail drawer per protocol with the model breakdown and a recompute check,
  and a methodology section. No network, no external URLs, 45,526 bytes total.
- **Language discipline:** the board says a protocol "records no token" — never
  that it has none — and the implied value is a model estimate, not a price or
  a prediction of a launch.

## How to run

Requires Node.js 22.18 or later (this machine: v24.22.1).

```sh
# From this directory. The grader mounts the sealed snapshot at /input;
# locally, point --input at the kit copy.
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts --input kit/token-radar-01-kit/input/snapshot.json
```

Output in `out/`: `board.json`, `data.js`, `dashboard/`, `screenshots/`,
`dossier.json`.

## How to verify

```sh
node scripts/validate.mjs --out out        # 22 gate checks (board, coverage,
                                            # farm steps, dossier byte-equality,
                                            # dashboard no-network rule, screenshots)
```

Latest run: **22/22 PASS**. `board.json` 178 rows, 376,074 bytes;
`dossier.json` 556,402 bytes (cap 1.5 MiB), dossier text 45,796 bytes
(cap 65,536). Screenshots are 1440×900 JPEG, 119–137 KB each (cap 512 KiB).

Screenshots were taken with a headless Chromium shell
(`~/.cache/ms-playwright/chromium_headless_shell-1255`) driven by
playwright-core from `/tmp/pwcore`, at 1440×900:
`1-board.jpg` (board), `2-detail.jpg` (Steakhouse Financial drawer),
`3-filtered.jpg` (category = Dexs, 20 rows shown).

## Files in this directory

| Path | What it is |
| --- | --- |
| `main.ts` | Entry program (Node 22, stdlib only) |
| `lib/model.ts` | radar-2 model, farm plans, board builder |
| `vendor/makefun-board.ts` | make.fun dossier library, copied byte-for-byte from the kit |
| `dashboard/` | `index.html`, `app.css`, `app.js` (offline static page) |
| `screenshots/` | `1-board.jpg`, `2-detail.jpg`, `3-filtered.jpg` |
| `board.json` | *Not here* — generated into `out/board.json` by `main.ts` |
| `LICENSE` | MIT (kit starter's) |
| `scripts/validate.mjs` | Local gate checker (22 checks) |
| `README.md` | This file |
| `transcripts/BUILD_LOG.md` | Build-process record (how this entry was made) |
| `out/` | Generated output of the last run (board, data, dashboard, screenshots, dossier) |
| `hidden_files/` | Working notes: snapshot analysis (`data_analysis.md`, `data_summary.json`) |
| `kit/`, `kit.tar.gz` | The downloaded bounty kit — build input only, **not part of the entry** |

**Submission tree** (what goes into the public repo / source bundle):
`main.ts`, `lib/`, `vendor/`, `dashboard/`, `screenshots/`, `LICENSE`,
`README.md`, `transcripts/`. Exclude `kit/`, `kit.tar.gz`, `hidden_files/`,
`out/`.

## What's still missing before submission

1. **Mason's decision** — this draft must not be submitted without his review
   and approval (per his standing rule: no submission without his confirmation).
2. **Public GitHub repository under Mason's name** — not created (deliberately;
   needs his account). The entry is prepared as a source bundle: the files
   above are ready to commit as-is.
3. **Solana wallet for prize claims** — not confirmed. No wallet was created
   or linked here.
4. **Kit CLI steps at submit time** (do not run yet): `node cli/makefun.mjs check`
   and `bundle` from inside the unpacked kit, then submit the repo URL +
   commit SHA + transcript bundle through make.fun. The transcript bundle must
   cover the sessions that built this entry; see `transcripts/BUILD_LOG.md`.
5. **Re-run after any edit**: `main.ts` + `validate.mjs` again, and retake the
   three screenshots if the dashboard changes (they must show the submitted
   dashboard).

## Data notes (honest limits)

- The snapshot is frozen at 2026-11-14; nothing here updates it.
- 7-day TVL change is noisy: the pre-token median is −6.82% and one protocol
  (Shift DeFi) is +4,448% — the model clamps growth to [−60, +120] for that
  reason.
- 24 pre-token protocols have no `listed_at` (including watchlist member
  Lightning Network); they score with the 365-day age fallback.
- "Pre-token" means DefiLlama records no token; a protocol on the board may
  still have a token its record does not carry.
- Farm plans are derived from category/chains/TVL/age only. They name no
  airdrop, points program, or token. Gas figures are approximate ranges.
