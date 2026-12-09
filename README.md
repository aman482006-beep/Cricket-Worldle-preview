# Cricket Wordle

A lightweight, touch-first HTML5 cricketer deduction game built for **YouTube Playables** and modularly architected for web game portals (Poki, CrazyGames, AdSense H5) and mobile wrappers.

## Gameplay

- **Guess the hidden cricketer in 6 tries** using instant Google-style autocomplete search (matches full names and nicknames like `MSD`, `Thala`, `King Kohli`, `SKY`, `Boom`, `Hitman`).
- Every guess reveals a **5-column comparison grid**:
  1. **Country** — Green on exact match, neutral grey otherwise.
  2. **IPL Team** — Green on same primary franchise, **Amber (`Ex-Team`)** if the player previously played for the target's franchise, grey otherwise.
  3. **Role** — Strictly `Batsman`, `Bowler`, `All-Rounder`, or `Wicketkeeper`.
  4. **Batting Hand** — `Right` or `Left`.
  5. **Age** — Green on exact age, **Amber** within ±3 years, with **↑** when the hidden player is **older** and **↓** when **younger**.
- **Modes & Difficulty**: Daily Match (resets at midnight **IST** with a live countdown), Endless Mode ("Next Player" loop), and **Easy** (famous stars) vs. **Hard** (deep IPL roster & classic legends).
- **Post-6th-Guess Bonus Chance**: Offers 1 **Extra Ball + Targeted Clue** via a modular `RewardProvider` (in-game lifeline on YouTube Playables with zero third-party ad SDKs; drop-in rewarded video hook for external portals).

---

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser (portrait mobile viewport `390×844` or desktop).

---

## Cricketer Data Pipeline

The bundled roster is generated and validated by `scripts/pipeline.ts` from raw catalogs under `data/raw/`.

```bash
# Validate, deduplicate, check ambiguous aliases, and build src/data/players.generated.json
npm run data:build

# Fetch ONLY reusable CC-BY / CC-BY-SA / CC0 / Public Domain thumbnails from Wikimedia Commons
# Saves compressed local thumbnails to public/avatars/ and logs attributions to src/data/attributions.json
npm run data:fetch-photos

# Fetch a capped batch (e.g., top 100 players first to stay ultra-lightweight)
npx tsx scripts/pipeline.ts --fetch-photos --limit 100

# Expand to thousands of players by merging a CSV file
# Columns: name,aliases,country,iplTeam,iplTeams,role,battingHand,birthYear,deceasedYear,fact,difficulty
npx tsx scripts/pipeline.ts --merge-csv ./path/to/players.csv
```

Players without a bundled photo render a zero-network bespoke SVG cricket jersey emblem automatically—zero broken images and zero external network calls at runtime.

---

## Packaging & Submitting to YouTube Playables

Run the automated compliance audit + ZIP packager:

```bash
npm run package:playable
```

This builds `dist/`, verifies YouTube Playables requirements, and outputs:

```text
dist-playable/cricket-wordle-playable.zip
```

### Automated Compliance Checks Included
- `index.html` placed directly at the ZIP root.
- `<script src="https://www.youtube.com/game_api/v1"></script>` loaded before all app scripts.
- Strict SDK lifecycle order: `firstFrameReady()` → `await loadData()` → `gameReady()`, plus `onPause`, `onResume`, `isAudioEnabled`, `onAudioEnabledChange`, and `sendScore`.
- In-app mute button automatically hidden inside `ytgame.IN_PLAYABLES_ENV` so YouTube's host audio toggle remains the single master control.
- Relative asset paths (`./assets/...`), self-hosted bundled fonts (`@fontsource`), and zero external runtime network requests.
- Initial bundle size well under the 15 MiB recommendation (30 MiB hard limit).

### Local Testing with YouTube Playables Test Suite
1. Download the official **YouTube Playables Test Suite** from the Google Playables Partner documentation.
2. Point it at `dist/` (or upload `dist-playable/cricket-wordle-playable.zip`).
3. Verify `firstFrameReady`, `gameReady`, `loadData` before `saveData`, host Mute/Unmute, and Pause/Resume checks all pass green.

---

## Re-Packaging for Other Platforms & Rewarded Ads

All platform hooks live in `src/platform/adapter.ts`:
- Swap `RewardProvider` to wire the **Extra Ball + Clue** button into **Poki SDK**, **CrazyGames SDK**, **Google H5 Games Ads**, or **AdMob** (via Capacitor/Cordova) without modifying any gameplay or UI components.
- Swap `PlatformAdapter` persistence if deploying to a custom portal backend or leaderboards in v2.
