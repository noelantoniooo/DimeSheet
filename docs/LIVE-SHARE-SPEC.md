# Live Share & Hosted Season Pages — v1 spec

Status: **approved direction, not built.** Design target: Pro-only, read-only
sharing. Free live scoring stays local and offline; publishing is opt-in.

Chosen 2026-12-11 (see `MONETIZATION-PLAN.md` §14).

---

## 1. Why this first

- Real unmet need: parents, players, and fans who are not at the venue.
- One-way publishing means **no collaborative conflict resolution** — the hard
  part of multi-device sync disappears.
- Every shared link is a DimeSheet ad (“Powered by DimeSheet”).
- Reuses the existing box score and standings data; no new stats engine.
- Cloud sync stays a later, larger project.

## 2. Goals / non-goals

**Goals**

1. A scorer can publish a live game in ≤3 taps and get a link, QR code, and
   6-character code.
2. A viewer on any phone browser sees score, quarter, game clock, team fouls,
   timeouts, and top scorers update within ~5 seconds.
3. A Pro user can publish a read-only season page with standings, schedule,
   results, and league branding.
4. Publishing never blocks or slows local scoring; losing connectivity degrades
   gracefully.
5. No accounts, no email collection, no player contact data.

**Non-goals (v1)**

- Two devices tallying the same game.
- Editing from the viewer.
- Cloud backup/sync of the league database.
- Push notifications.
- Chat, comments, or reactions.
- Video/streaming.

## 3. User experience

### 3.1 Scorer: share a live game

Entry point on the Live Game screen, next to Undo:

```
[ Share live ]  →  sheet:
  Live link is on
  dimesheet.app/live/7KQ2M9        [Copy] [QR]
  Anyone with the link can watch. Score updates automatically.
  [ ] Require a PIN  (4 digits)
  [ ] Show player names  (default off — jersey numbers only)
  [ Stop sharing ]
```

- Tapping **Share live** (Pro; otherwise opens `UpgradeSheet`).
- First publish creates the room; later taps open the same sheet.
- The app publishes a snapshot when meaningful values change (score, quarter,
  clock minute, fouls, timeouts), throttled to **one write per 4 seconds**.
- If offline, the sheet shows “Waiting for connection…” and retries with
  backoff. Local scoring continues.
- When the game is finished, show **Share final box score** (same room, final
  state) and keep it live for 24 hours.

### 3.2 Viewer: live game page

Route: `/live/:code` (web build; opens in any browser, no install).

```
DimeSheet            LIVE · Q3 04:12
─────────────────────────────────────
  TIGERS        58
  EAGLES        54
─────────────────────────────────────
Team fouls  4 · 7      Timeouts 2 · 1
Top scorers
  #23 Santos      18 pts
  #11 Cruz        14 pts
  #7  Reyes       11 pts
─────────────────────────────────────
Updated 2s ago · Powered by DimeSheet
Get DimeSheet free →
```

- Auto-refresh via Supabase Realtime; fall back to 5-second polling.
- “Updated Xs ago” from the row's `updated_at`.
- PIN gate: viewer enters the 4-digit PIN once; stored in `sessionStorage`.
- Final state keeps a `FINAL` badge and final box score link.
- Expired/unknown code: friendly page + “Get DimeSheet” CTA.

### 3.3 Scorer: publish a season page

Season → Share → **Publish season page**.

```
[ Publish season page ]
  dimesheet.app/s/abc123          [Copy] [QR]
  Includes standings, schedule, results, team pages, and league logo.
  [ ] Hide player names
  [ Re-publish ]  [ Unpublish ]
```

- Publishing is a manual snapshot (not continuous). A “Re-publish” action and a
  banner (“Season page is 3 games behind”) keep it honest.
- Optional auto-republish after each finished game (one write per game).
- Default life: **90 days since last publish**, then the page shows an expired
  notice. No automatic deletion of local data.

## 4. Architecture

```
 Android app (Capacitor)                  Web viewer (same Vite app)
 ─────────────────────                    ─────────────────────────
 LiveGame.tsx                             /live/:code
   └─ share/liveShare.ts                    └─ share/LiveViewer.tsx
        │  (4s throttle)                         │ subscribe/poll
        ▼                                        ▼
   Supabase RPC publish_live()  ◄────────  Supabase PostgREST/Realtime
        │                                        │
        └────────► Postgres (RLS) ◄──────────────┘
                     live_sessions
                     public_seasons
```

**Backend:** Supabase (Postgres + PostgREST + Realtime). Free tier is enough for
launch. No custom server to operate.

**Why an RPC for writes:** the anon key is public. Publishing must not rely on it
alone. `publish_live(code, write_token, payload)` is a `SECURITY DEFINER`
function that verifies a per-room token before updating the row. The viewer only
needs `SELECT` on published rows.

### 4.1 Schema (draft)

```sql
create table live_sessions (
  id            uuid primary key default gen_random_uuid(),
  code          text unique not null,              -- 6 chars, Crockford base32
  write_hash    text not null,                     -- sha256(write_token)
  pin_hash      text,                              -- null = no PIN
  show_names    boolean not null default false,
  payload       jsonb not null,                    -- sanitized snapshot
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  expires_at    timestamptz not null default now() + interval '24 hours'
);

create table public_seasons (
  id            uuid primary key default gen_random_uuid(),
  slug          text unique not null,              -- 8 chars
  write_hash    text not null,
  payload       jsonb not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  expires_at    timestamptz not null default now() + interval '90 days'
);
```

- `payload` is a versioned, sanitized JSON object (`schema: 1`). Never dump Dexie
  tables directly; build it explicitly.
- Expired rows are deleted by a `pg_cron` job every hour.
- `code`/`slug` are generated server-side with retry on collision; exclude
  ambiguous characters (`0/O`, `1/I/L`).

### 4.2 Snapshot payload (live)

```json
{
  "schema": 1,
  "status": "live",
  "league": { "name": "DimeSheet", "logo": null },
  "game": {
    "home": { "name": "Tigers", "score": 58, "fouls": 4, "timeouts": 2 },
    "away": { "name": "Eagles", "score": 54, "fouls": 7, "timeouts": 1 },
    "quarter": 3,
    "clock": "04:12",
    "updatedAt": "2026-12-11T12:34:56Z"
  },
  "leaders": [
    { "team": "home", "label": "#23", "name": "Santos", "pts": 18 },
    { "team": "away", "label": "#11", "name": "Cruz", "pts": 14 }
  ]
}
```

- Max ~4 KB. Cap leaders at 3 per team.
- If `show_names` is false, omit `name` entirely and keep `label`.
- No player IDs, birthdates, contacts, or free-text notes.

### 4.3 Season payload

```json
{
  "schema": 1,
  "league": { "name": "DimeSheet", "logo": null },
  "season": { "name": "Season 6", "updatedAt": "..." },
  "standings": [{ "team": "Tigers", "w": 8, "l": 2, "pf": 720, "pa": 650 }],
  "games": [{ "date": "2026-12-01", "home": "Tigers", "away": "Eagles",
              "hs": 72, "as": 68, "status": "final" }]
}
```

## 5. Security, privacy, moderation

- **No accounts.** Create a random `write_token` (32 bytes) per room and store
  only its SHA-256 hash. Losing the token means the room can't be updated; the
  app keeps it in `localStorage` for the room's lifetime.
- **Pro gate is client-side**, like every other Pro feature. Server-side
  enforcement would require RevenueCat entitlement checks; not worth it for v1.
  Mitigate abuse with per-IP and per-room rate limits and short expiry.
- **RLS:** `SELECT` allowed only when `expires_at > now()`; no direct
  `INSERT/UPDATE/DELETE` for anon. All writes go through RPCs.
- **PIN** is a UX gate, not encryption. Hash it; compare server-side would leak
  the payload to anyone with the code. Instead, the viewer fetches the row and
  the app checks `pin_hash` client-side — acceptable because the payload is
  public by design. If the PIN must be meaningful, use a separate RPC that
  returns the payload only with the correct PIN.
- **Names off by default.** Youth leagues: jersey numbers only unless the scorer
  opts in. Never publish contact info.
- **Expiry:** live 24h, season 90 days. A “Delete now” action calls an RPC with
  the write token.
- **Rate limits:** max 6 live rooms and 2 season pages per device per day; max 1
  write per 4s per room; payload size cap 16 KB.
- **Privacy policy:** add “Live share (optional): when you publish, scores and
  optional player names are sent to our hosting provider and are public to
  anyone with the link. No account or contact data is collected.”
- **Data safety form:** declare “App activity / other user-generated content”
  only after this ships. Purchase history is already declared for billing.

## 6. Free vs Pro

| Capability | Free | Pro |
|---|---|---|
| Live scoring, undo, box score | ✅ | ✅ |
| Share live scoreboard link/QR | — | ✅ |
| Hosted season page | — | ✅ |
| View any shared link | ✅ | ✅ (viewing is free — it's marketing) |

Viewing is deliberately free and accountless. Only publishing is Pro.

## 7. Failure modes

| Failure | Behaviour |
|---|---|
| No connection at publish | Sheet shows offline; retries; game unaffected |
| Connection drops mid-game | Last snapshot stays visible with “Updated Xs ago”; app queues latest state and resumes |
| Room expired | Viewer sees expired page; scorer can create a new room |
| Token lost (reinstall) | Old room can't be updated; create a new one. Final page still expires naturally |
| Supabase down | Publishing disabled; local scoring unaffected |
| Duplicate code | Server retries generation |

## 8. Build plan

| Phase | Work | Est. |
|---|---|---|
| 0 | Supabase project, schema, RPCs, RLS, expiry job, rate limits | 1 day |
| 1 | `share/liveShare.ts` adapter + publish throttle + token storage | 1 day |
| 2 | Share sheet UI + QR/copy + Pro gate on Live Game | 1 day |
| 3 | `/live/:code` viewer (Realtime + polling fallback + PIN) | 1–2 days |
| 4 | Season publish + `/s/:slug` viewer + republish banner | 1–2 days |
| 5 | Privacy copy, Data safety, empty/expired states, tests | 1 day |

Total: roughly **5–7 focused days**, plus Play review for the update.

### Acceptance criteria

- Scoring offline with 0 bars works exactly as today.
- Publishing adds **no** perceptible delay to a stat tap (writes are debounced).
- A viewer sees a score change within 5 seconds on 4G.
- Killing the scorer app and reopening resumes the same room via the stored
  token.
- Shared page renders with JavaScript only (no server-side rendering needed) and
  is usable at 360px width.
- Expired links show a clear page and a store CTA.
- `npm test` covers code generation, payload sanitization (names omitted), and
  throttle logic; no test requires the network.

## 9. Decisions still needed

1. **Hosting/domain.** Is `dimesheet.app` owned? If not, use the existing web
   deploy URL and add a custom domain later. Deep link stays
   `https://<host>/live/CODE`.
2. **Backend provider.** Supabase is assumed; Firebase is the alternative but
   weaker for SQL/RLS.
3. **PIN default.** Recommend off (links are already unguessable) with an opt-in
   toggle.
4. **Show player names default.** Recommend off; opt-in per share.
5. **Season auto-republish.** Recommend manual + a “behind” banner for v1.

## 10. Cost at launch

| Item | Free option | Paid option |
|---|---|---|
| Backend (Postgres + Realtime + RPCs) | **Supabase Free — $0** | Supabase Pro — **$25/mo** |
| Viewer hosting | Vercel / Netlify / Cloudflare Pages free subdomain | Custom domain (~$10–15/yr) |
| Domain | `dimesheet.vercel.app`, `dimesheet.pages.dev`, etc. | `.app` ≈ **$8–14 first year**, ≈ **$14–23/yr renewal** |
| Supabase custom domain | **Not needed** — the viewer lives on the static host | $10/mo add-on (skip it) |

**Supabase Free includes:** 500 MB database, 5 GB egress, 2M Realtime messages/month,
200 concurrent Realtime connections, 500k Edge Function calls, 50k MAU, 2 projects.
DimeSheet's payloads are ~4 KB and updates are throttled to one per 4 seconds, so a
full game with 50 viewers is well inside the free tier.

**Caveat:** free projects **pause after 1 week without activity**. A weekly league can
sit idle between game days. Options: unpause manually before games, run a daily
keep-alive ping, or upgrade to Pro ($25/mo) once there is revenue. Pro also removes
pausing and raises egress to 250 GB and Realtime connections to 500.

**Launch total: $0/month** with a free hosting subdomain. A branded `.app` domain is
the only optional recurring cost, and Supabase's own custom-domain add-on is not
needed because the public pages are served by the static host, not Supabase.

## 11. Later (not v1)

- OBS/browser-source score bug for Facebook streams.
- Post-game recap image (can ship without a backend).
- Push notifications for schedule changes (needs accounts).
- Cloud sync / multi-device leagues (needs identity, merge strategy, storage).
