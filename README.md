<div align="center">

<img src="docs/feature-graphic.png" alt="DimeSheet" width="720">

# DimeSheet

**Offline-first basketball stat tracker — for the scorer's table.**
Runs on Android, Windows desktop, and the web from one codebase.

![Platforms](https://img.shields.io/badge/platforms-Android%20%C2%B7%20Windows%20%C2%B7%20Web-7a1230)
![Offline](https://img.shields.io/badge/works-offline-2e9e5b)
![Data](https://img.shields.io/badge/data-stays%20on%20device-e0940a)

</div>

## ⬇️ Download

| Platform | File | |
|---|---|---|
| **Android** | [**DimeSheet.apk**](https://github.com/noelantoniooo/DimeSheet/releases/latest/download/DimeSheet.apk) | Tap to install (allow "install from unknown apps"). |
| **Windows** | [**DimeSheet-win-x64.zip**](https://github.com/noelantoniooo/DimeSheet/releases/latest/download/DimeSheet-win-x64.zip) | Unzip and run `DimeSheet.exe`. |

See all builds on the [**Releases**](https://github.com/noelantoniooo/DimeSheet/releases) page.

## ✨ Features

- **Live stat entry** — tap a player, tap a stat: points (2PT/3PT/FT), rebounds,
  assists, steals, blocks, turnovers, fouls, and technical fouls.
- **Scoreboard** — auto-updating team scores, quarter/overtime, team fouls with a
  **BONUS** indicator, big **timeout** buttons, and per-player **foul-out** warnings.
- **Play-by-play** with one-tap **Undo** and remove-any-entry corrections.
- **Substitutions mode** (optional) — show only the 5 on court and swap on the fly.
- **Leaders** — per-game leaders after each game, a season **MVP ladder**, and
  category leaders with **totals and per-game averages**.
- **Team & player season stats** at a glance.
- **Export** to **CSV / PDF**, plus one-file **JSON backup & restore** to move a
  whole league between devices.
- **Live share (Pro)** — publish a read-only scoreboard link for parents and fans.
  It updates automatically, needs no app or account to view, can require a PIN, and
  expires after 24 hours.
- **Bulk import** teams & players from a CSV template.
- **Light / dark theme** that follows your system setting; configurable accent, logo,
  and default rules.
- **Private by design** — your league stays on your device unless you choose to
  publish a live scoreboard. No account, no tracking. Pro purchases are handled by
  Google Play.

## 📸 Screenshots

<img src="docs/feature-graphic.png" alt="DimeSheet" width="640">

<!-- Device screenshots: drop PNGs into docs/screenshots/ and uncomment:
| Live game | Box score | Leaders |
|---|---|---|
| ![](docs/screenshots/live.png) | ![](docs/screenshots/box.png) | ![](docs/screenshots/leaders.png) |
-->

## 🧱 Built with

React · TypeScript · Vite · Tailwind CSS · Dexie (IndexedDB) · jsPDF · PapaParse ·
Electron (desktop) · Capacitor (Android). The stat model is **event-sourced**: every
tap is one stored event, so box scores, leaders, play-by-play, and undo all derive
from the same data.

## 🛠️ Build from source

```bash
npm install
npm run dev        # dev server at http://localhost:5173
npm run build      # production web build into dist/
npm run test       # unit tests (Vitest)
```

- **Desktop:** `npm run build`, then package with Electron (see `electron/`).
- **Android:** `npm run build && npx cap sync android`, then build in `android/`
  (Android Studio, or `./gradlew assembleRelease`). Signing config is read from a
  local `android/keystore.properties` (never committed).
- **Live share:** needs Firebase env vars (`.env.example` → `.env.local`) and a
  deployed viewer. Step-by-step in [`docs/FIREBASE-SETUP.md`](docs/FIREBASE-SETUP.md).
  Without them the Share button is hidden; scoring is unaffected.

## 🔒 Privacy

DimeSheet collects nothing by default. All league data lives on your device. If you
choose **Share live**, the current scoreboard is published to Google Firebase until
it expires (24 hours). See the [privacy policy](docs/privacy-policy.html).
