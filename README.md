# DimeSheet Stats

Offline-first basketball league stats app for the DimeSheet league â€” one React PWA
that runs on **desktop, mobile, and the web**, stores data in a **light local
database** (Dexie/IndexedDB), and exports game records to **CSV / PDF**.

All tooling is free and open source.

## Requirements

- [Node.js](https://nodejs.org/) LTS (installed) and npm

## Getting started

```bash
npm install
npm run dev
```

Then open the printed URL (default http://localhost:5173).

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server with hot reload |
| `npm run build` | Type-check and build the production PWA into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run test` | Run unit tests (Vitest) |

## Project layout

```
src/
  db/            Dexie schema, domain types, derived stat selectors
  components/    Shared UI (app shell, etc.)
  routes/        Screens (Home / season picker, â€¦)
  store/         Live-game session state (Zustand) â€” added in P4
  features/      Feature modules: game setup, live, leaders, export
```

## Roadmap

See the plan & wireframes: `docs/wireframes.html` (also published as a Claude
Artifact). Phases P0â€“P8 â€” P0 scaffold is done; the rest follow.

## Data model (event-sourced)

Every stat tap is one immutable event (`src/db/types.ts`). Box scores, team
scores, team fouls, play-by-play, and Undo are all derived from events.
