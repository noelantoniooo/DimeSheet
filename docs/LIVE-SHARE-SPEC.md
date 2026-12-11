# Live Share & Hosted Season Pages — v1 spec

Status: **live game share implemented; season page not started.** Backend chosen:
**Firebase Realtime Database (Spark / free)**. Viewer is the same Vite app served
from a free static host (e.g. Cloudflare Pages).

Chosen 2026-12-11 (see `MONETIZATION-PLAN.md` §14). Firebase replaced Supabase
because free Supabase projects pause after 7 idle days, which breaks “always
online” for a weekly league.

---

## 1. Why this first

- Real unmet need: parents, players, and fans who are not at the venue.
- One-way publishing means **no collaborative conflict resolution** — the hard
  part of multi-device sync disappears.
- Every shared link is a DimeSheet ad (“Powered by DimeSheet”).
- Reuses the existing box score data; no new stats engine.
- Cloud sync stays a later, larger project.

## 2. Goals / non-goals

**Goals**

1. A scorer can publish a live game in ≤3 taps and get a link and 6-character
   code.
2. A viewer on any phone browser sees score, period, team fouls, timeouts, and
   top scorers update within ~5 seconds.
3. Publishing never blocks or slows local scoring; losing connectivity degrades
   gracefully.
4. No accounts, no email collection, no player contact data.

**Non-goals (v1)**

- Two devices tallying the same game.
- Editing from the viewer.
- Cloud backup/sync of the league database.
- Push notifications.
- Chat, comments, or reactions.
- Video/streaming.
- Game clock (the app does not track one; the period is shown instead).

## 3. User experience

### 3.1 Scorer: share a live game

Entry point on the Live Game screen, below Undo / Finish Game:

```
[ 🔴 Share live ]  →  sheet:
  Live link is on
  https://dimesheet.pages.dev/#/live/7KQ2M9   [Copy]
  Everyone with the link can watch. The page updates
  automatically and expires after 24 hours.
  [x] Show player names      (default off — jersey numbers only)
  [ ] Require a PIN          (4 digits)
  [ Save live settings ]
  [ Stop sharing ]
```

- Tapping **Share live** (Pro; otherwise opens `UpgradeSheet`).
- First publish creates the room; later taps open the same sheet.
- The app publishes a snapshot when meaningful values change (score, period,
  fouls, timeouts, leaders), throttled to **one write per 4 seconds**.
- If offline, the sheet shows an error and the game continues locally; the next
  change retries automatically.
- The room code is stored in `localStorage` so reopening the app resumes sharing.

### 3.2 Viewer: live game page

Route: `/#/live/:code` (web build; any browser, no install).

```
🏀 DIMESHEET                         ● LIVE
──────────────────────────────────────
Barangay League
  TIGERS                          58
  4 team fouls · 2 TO
  ─────────── Q3 ───────────
  EAGLES                          54
  7 team fouls · 1 TO
──────────────────────────────────────
Top scorers
  Home · #23 Miguel Santos    18 PTS
         #11 Ana Cruz         14 PTS
  Away · #9 Sam Diaz          16 PTS
──────────────────────────────────────
Updated 2s ago          Auto-updating
Get DimeSheet free →
```

- Live updates come from Firebase Realtime Database (`onValue`); no polling.
- “Updated Xs ago” is derived from `payload.game.updatedAt`.
- Optional PIN gate: the viewer enters the 4-digit PIN once; the unlock is kept
  in `sessionStorage` for that browser tab.
- `FINAL` badge when the game is finished. The link stays readable for 24 hours.
- Expired/unknown code: friendly page + “Get DimeSheet” CTA.
- The viewer is public and accountless; viewing never requires Pro.

### 3.3 Scorer: publish a season page (not built)

Season → Share → **Publish season page**.

```
[ Publish season page ]
  https://dimesheet.pages.dev/#/s/abc123   [Copy]
  Includes standings, schedule, results, team pages, and league logo.
  [ ] Hide player names
  [ Re-publish ]  [ Unpublish ]
```

- Manual snapshot (not continuous), with a “behind” banner after new games.
- Default life: **90 days since last publish**.

## 4. Architecture

```
 Android app (Capacitor)                  Web viewer (same Vite app)
 ─────────────────────                    ─────────────────────────
 LiveGame.tsx                             /#/live/:code
   └─ features/share/                       └─ features/share/
        LiveShareControl.tsx                     LiveViewer.tsx
        liveShare.ts                             liveShare.ts
             │  (4s throttle, anonymous UID)          │ subscribe
             ▼                                        ▼
        Firebase Realtime Database  ◄────────────  public read
             rooms/{CODE}                          (until expiresAt)
```

**Backend:** Firebase Realtime Database on the free Spark plan + Anonymous
Authentication. No server to operate, no custom domain, no pausing.

**Why not Google Drive / Sheets:** Drive is file storage with no realtime,
browser CORS blocks direct reads, and viewers would need Google accounts. Sheets
adds ~20k fetches/day, ~30 concurrent executions, and 1–3 s latency. Both are
backup tools, not live scoreboards.

**Why not Supabase Free:** projects pause after 7 idle days, which conflicts with
“not offline”. Firebase Spark does not pause.

### 4.1 Data model

```
rooms/{CODE}
  owner:     string   // anonymous Firebase UID that created the room
  pinHash:   string|null
  payload:   object   // sanitized snapshot, schema 1
  createdAt: number   // ms epoch
  updatedAt: number
  expiresAt: number   // now + 24h
```

- `CODE` is 6 characters of Crockford base32 without `0/O`, `1/I/L`, `U`, so it
  is easy to read aloud. Collisions retry up to 6 times.
- Expiry is enforced by security rules (`expiresAt > now`), so an expired room is
  unreadable even before cleanup.
- Phase 2 adds `seasons/{SLUG}` with the same owner pattern and a 90-day expiry.

### 4.2 Snapshot payload (live)

```json
{
  "schema": 1,
  "status": "live",
  "league": { "name": "Barangay League" },
  "game": {
    "home": { "name": "Tigers", "score": 58, "fouls": 4, "timeouts": 2 },
    "away": { "name": "Eagles", "score": 54, "fouls": 7, "timeouts": 1 },
    "period": "Q3",
    "updatedAt": 1765456496000
  },
  "leaders": [
    { "side": "home", "jersey": "23", "name": "Miguel Santos", "pts": 18 },
    { "side": "home", "jersey": "11", "pts": 14 },
    { "side": "away", "jersey": "9", "name": "Sam Diaz", "pts": 16 }
  ]
}
```

- Max ~4 KB. Leaders are capped at **3 per team**; zero-point players are omitted.
- If **Show player names** is off, every `name` is omitted and only the jersey is
  kept.
- No player IDs, birthdates, contacts, or free-text notes.
- `timeouts` is the number **remaining** in the current period.
- All strings are trimmed and length-capped by `buildLiveSnapshot()`.

## 5. Security, privacy, moderation

- **No accounts.** The app signs the scorer's device in *anonymously*; Firebase
  creates a UID with no email or profile. The UID is stored as `owner` on the
  room.
- **Rules, not API keys.** The web config ships in the app and is public. The
  rule file (`firebase.database.rules.json`) allows:
  - public `read` of a room only while `expiresAt > now`;
  - `write`/`delete` only by `auth.uid === owner`.
- **Pro gate is client-side**, like every other Pro feature. Server-side
  enforcement would require RevenueCat entitlement checks; not worth it for v1.
  Short expiry and anonymous identity keep abuse cheap to contain.
- **PIN** is a UX gate, not encryption. The PIN is SHA-256 hashed, but the
  payload is public by design; the viewer checks the hash locally. Use it to stop
  casual sharing, not determined readers.
- **Names off by default.** Youth leagues: jersey numbers only unless the scorer
  opts in. Never publish contact info.
- **Expiry:** live 24h, season 90 days. “Stop sharing” deletes the room. Expired
  rooms are unreadable by rule; a scheduled cleanup is optional.
- **Rate limits:** the client throttles to one write per 4s per room. Firebase
  Spark caps simultaneous connections at **100**; that is plenty for one league
  night. Add App Check (Play Integrity) if scripted writes ever appear.
- **Privacy policy:** “Live share (optional, Pro)” section added, naming Firebase
  and describing exactly what is published.
- **Data safety form:** declare “App activity / other user-generated content”
  only after this ships. Purchase history is already declared for billing.

## 6. Free vs Pro

| Capability | Free | Pro |
|---|---|---|
| Live scoring, undo, box score | ✅ | ✅ |
| Share live scoreboard link | — | ✅ |
| Hosted season page | — | ✅ (phase 2) |
| View any shared link | ✅ | ✅ (viewing is free — it's marketing) |

Viewing is deliberately free and accountless. Only publishing is Pro.

## 7. Failure modes

| Failure | Behaviour |
|---|---|
| No connection at publish | Sheet shows an error; local scoring continues; next change retries |
| Connection drops mid-game | Last snapshot stays visible with “Updated Xs ago”; the next change republishes |
| Room expired | Viewer sees “This live link has ended”; scorer can create a new room |
| App reinstalled | Room code is lost; create a new room. The old one expires naturally |
| Firebase unavailable | Publishing/viewing disabled; local scoring unaffected |
| Duplicate code | Client retries with a new code (6 attempts) |
| Viewer offline | Scoreboard stays on the last received snapshot |

## 8. Build plan

| Phase | Work | Status |
|---|---|---|
| 0 | Firebase project, Anonymous auth, database, rules | **Manual setup** — see `FIREBASE-SETUP.md` |
| 1 | `share/liveShare.ts` adapter, payload sanitizing, throttle, PIN hashing | ✅ done |
| 2 | Share sheet UI + copy + Pro gate on Live Game | ✅ done |
| 3 | `/#/live/:code` viewer + PIN + expired/unknown states | ✅ done |
| 4 | Season publish + `/#/s/:slug` viewer + republish banner | ☐ not started |
| 5 | Deploy viewer, privacy copy, Data safety, two-device test | ☐ pending config |

### Acceptance criteria

- Scoring offline with 0 bars works exactly as today.
- Publishing adds **no** perceptible delay to a stat tap (writes are debounced).
- A viewer sees a score change within 5 seconds on 4G.
- Killing the scorer app and reopening resumes the same room via `localStorage`.
- Shared page renders at 360px width and needs no install or account.
- Expired links show a clear page and a store CTA.
- `npm test` covers code generation, payload sanitization (names omitted), and PIN
  hashing; no test requires the network.

## 9. Decisions

1. **Hosting/domain.** No domain purchase. Viewer lives on a free subdomain
   (`dimesheet.pages.dev`, `dimesheet.vercel.app`, …). Hash routing means no
   rewrite rules and no server.
2. **Backend provider.** Firebase Realtime Database — always on, realtime,
   anonymous auth, free Spark tier. Supabase removed because of 7-day pausing.
3. **PIN default.** Off (links are already hard to guess) with an opt-in toggle.
4. **Show player names default.** Off; opt-in per share.
5. **Season auto-republish.** Manual + a “behind” banner for v1.
6. **`VITE_SHARE_BASE_URL`.** Required for Android builds; Capacitor reports
   `https://localhost`, which viewers cannot reach.

## 10. Cost at launch

| Item | Free option | Paid option |
|---|---|---|
| Backend (Realtime Database + Anonymous auth) | **Firebase Spark — $0** | Blaze pay-as-you-go, typically still ~$0 at this scale |
| Viewer hosting | **Cloudflare Pages / Vercel / Netlify free subdomain — $0** | — |
| Domain | `dimesheet.pages.dev`, `dimesheet.vercel.app`, … | `.app` ≈ $8–14 first year, ≈ $14–23/yr renewal (not needed) |
| Firebase Hosting | **Not used** (360 MB/day limit) | — |

**Firebase Spark includes:** 1 GB stored, 10 GB/month downloaded, 100
simultaneous connections, unlimited anonymous sign-ins, no pausing. DimeSheet
rooms are ~1–4 KB and write at most once per 4 seconds, so a full game with
dozens of viewers is far inside the free tier.

**Launch total: $0/month.** No pausing, no domain, no card on file.

## 11. Later (not v1)

- Hosted season page (`/#/s/:slug`).
- OBS/browser-source score bug for Facebook streams.
- Post-game recap image (can ship without a backend).
- Push notifications for schedule changes (needs accounts).
- Cloud sync / multi-device leagues (needs identity, merge strategy, storage).
