# DimeSheet — Free + Pro Monetization Plan

**Status:** Draft v0.4 — Phase 1 implemented · **Last updated:** 2026-12-04
**Owner:** Noel
**Related docs:** `PRO-SETUP.md` · `PLAY-STORE-TODO.md` · `play-store-listing.md` · `privacy-policy.html` · `DESKTOP_ACTIVATION.md`

> Living doc. Update the **Decision log** when we choose something, tick the checkboxes as
> work lands, and bump the version/date. Do not let this drift from the store listing or
> privacy policy.

> **Update 2026-12-04 — real launch state.** The app **is already on Closed testing**, but it
> is currently listed at **₱60 paid**. That price is blocking tester recruitment (new personal
> Play accounts need **12 testers opted in for 14 continuous days** to unlock production). The
> immediate move is: **switch the app to Free first, finish the 12-tester/14-day requirement,
> get production access, then ship Pro subscriptions and ads as an update.** Do not mix the
> monetization build into the test that unlocks production unless you are comfortable with the
> extra review time and risk.

---

## 0. TL;DR — the recommendation

1. **Launch free.** Do not launch paid-upfront. A paid utility app with no trial, no reviews,
   and no ad reach is the slowest possible start.
2. **Sell Pro as a subscription (monthly or annual).** Free core scoring; Pro for
   league organizers, presentation, and advanced stats. The lifetime launch tier is
   **retired** (Dec 2026); the product stays hidden in Play only for Founding Pro.
3. **Do not paywall backup/restore.** Data portability is the trust feature of an
   offline-only app. Locking it looks like holding data hostage and will generate 1-star
   reviews. Keep manual backup/restore **free**; sell **automatic snapshots, cloud backup, and
   cross-device sync** as Pro instead.
4. **Keep the launch paywall small.** Gate things that are clearly "organizer/presentation"
   value: branded PDF, league branding, advanced stats, standings, season reports. Add more
   gates only after conversion data.
5. **Ads are a nudge, not the business.** Banner-only, **never on the Live Game screen**, no
   interstitials, non-personalized by default. Use ads to make Pro feel worth it. If ads earn
   meaningful money, that's a bonus; do not build the plan around it.
6. **The biggest risk is your current brand promise.** The app, store listing, Help, README,
   and privacy policy currently say **"no ads, no tracking, nothing leaves your device."**
   Ads and billing invalidate all of that. It must be rewritten everywhere *before* release.
7. **Handle the existing ₱60 testers with care.** The app is in Closed testing at ₱60, so a
   small number of real buyers may exist. Refund them and/or grandfather them into lifetime
   Pro — see §0.1 and §12. Do not silently downgrade people who paid.

**Chosen launch gate set (value-add only — 2026-12-04)**

| Free forever | Pro |
|---|---|
| Live scoring, all stats, scoreboard, fouls, timeouts, undo, play-by-play | Advanced stats: FG%, 3P%, FT%, eFG%, TS%, AST/TO, splits |
| Unlimited seasons/teams/players | Standings, team records |
| Box score + current game leaders | Player game logs / season profiles |
| Season leaders/MVP (current feature) | Season report PDF (multi-page) |
| CSV **and PDF** export | Local auto-snapshots + restore points |
| League branding (logo + custom accent) | Cloud backup / cross-device sync (later) |
| **Manual JSON backup & restore** | Ad-free, early access, Pro badge |
| Light/dark theme, custom rules, substitutions, bulk import | Founding Pro (existing paid testers — not sold) |
| Ads (light, non-personalized) | — |

> **Why PDF/branding stay free:** you chose the value-add paywall. Current features are not
> taken away at launch. Pro sells *new* organizer/insight value, which is safer for reviews.
> Revisit gating PDF/branding only if conversion data says you need it.

---

## 0.1 Immediate action — unblock Closed testing (do this before monetization)

**Goal:** get 12 testers opted in for 14 continuous days → production access. Everything else
waits.

### A. Switch the listing to Free

- [ ] In Play Console, check **Monetize → Products → App pricing** (or **Store presence →
      Pricing**). Change **₱60 → Free**.
- [ ] Know the one-way door: **Google Play does not let a free app become paid again.** That is
      fine for this plan — Pro will be an in-app subscription, not a paid app.
- [ ] A price change can trigger a store-listing review. Do it **now**, before recruiting, so
      testers don't hit the paywall while it processes.
- [ ] Confirm the closed-testing track still has your build and the opt-in link works after the
      change.

### B. Handle the few people who already paid ₱60

**Current reality:** a few league organizers bought it out of goodwill, mainly your alumni
basketball club. Treat them as Founding Pro.

- [ ] Check **Play Console → Orders / Financial reports** for real purchases. License-test
      purchases are not charged.
- [ ] **Refund the ₱60** to anyone who actually paid, and tell them to reinstall the now-free
      build.
- [ ] Give each of them **Founding Pro** (permanent Pro, no recurring charge). This is a label,
      not a Play feature — implementation options in §7.4.
- [ ] Do not promise public "free forever" until the Pro build exists; tell them privately.
- [ ] Do **not** leave paid testers stuck on a paid build they can no longer update for free.
      Refund + reinstall is the clean path.

### C. Recruit 12 testers (the actual blocker)

- [ ] Use a **Google Group or email list** for the closed test; Play gives you an opt-in URL.
- [ ] Recruit from: your own league/barangay, school coaches and team managers, basketball
      Facebook groups, local tournament organizers, friends who actually keep score.
- [ ] Ask for a **14-day commitment**, not just an install. Testers must stay opted in.
- [ ] Send a 5-minute onboarding: create a season → add 2 teams → score one game → export CSV.
- [ ] Ask each tester for **one real game** and one piece of feedback. Real usage catches the
      bugs that will otherwise hit production.
- [ ] Keep a simple tracker: name, email, opted-in date, device, last feedback. You need proof
      of the 14 days.

### D. Keep the testing build boring

- [ ] Do **not** add ads, billing, or a paywall to the build you are using to unlock production.
      Extra SDKs, Data Safety changes, and billing review add risk and time.
- [ ] Ship only crash fixes and small UX fixes during the 14 days.
- [ ] Use **Internal testing** for your own rapid builds; use **Closed testing** for the 12.

### E. After production access

- [ ] Tag the production build as **v1.0 Free** (core scoring, CSV, manual backup).
- [ ] Then start **Phase 1 (entitlement foundation)** and ship Pro + ads as **v1.1**.
- [ ] Keep the free tier fully usable so early reviews stay positive.

**Estimated time:** price change same day; tester recruitment 3–7 days; 14-day clock; total
~2–4 weeks before you can apply for production. Monetization code can be developed in parallel
but must not block this track.

---

## 1. Current state (facts from the repo)

### Platform

| Surface | Tech | Notes |
|---|---|---|
| Android | Capacitor 8 | `minSdk 24`, `targetSdk 36`; RevenueCat 14.2.0 (Play Billing 9.1.0) wired for Pro |
| Windows | Electron | One-time activation key gate (`electron/main.cjs`) |
| Web | Vite + React | Same app, no payments/ads |

- **Offline-first**, data in IndexedDB via Dexie. Event-sourced stat model
  (`StatEvent` → box score, leaders, play-by-play, undo).
- **No backend, no accounts, no analytics.** Billing via RevenueCat + Play;
  ads are planned for a later phase.
- **On Play Closed testing, listed at ₱60 paid.** Not yet in production. The paid price is
  blocking the 12-tester requirement; making it free is the immediate priority (§0.1).
- Desktop already has a manual **one-time activation key** — a precedent for a license-key
  entitlement on desktop.

### Feature inventory and where it lives

| Feature | File(s) | Notes |
|---|---|---|
| Seasons CRUD | `src/routes/Home.tsx`, `src/db/repo.ts` | Unlimited |
| Teams + bulk CSV import | `src/routes/Season.tsx`, `src/features/import/bulkImport.ts` | Template + import |
| Players / roster | `src/routes/TeamDetail.tsx` | Season totals + per-game |
| Game setup | `src/routes/GameSetup.tsx` | Pick teams, active players, date, venue, bonus |
| Live scoring | `src/routes/LiveGame.tsx` | All stat buttons, scoreboard, periods, timeouts, foul-out, subs, undo, PBP |
| Box score | `src/routes/BoxScore.tsx` | Box + game leaders |
| CSV/PDF export | `src/features/export/gameExport.ts` | PDF includes league logo |
| Season leaders/MVP | `src/features/leaders/LeadersTab.tsx` | Totals + per-game |
| Branding / rules / theme | `src/routes/Settings.tsx`, `src/features/settings/settings.ts` | League name, logo, accent, theme, rules, subs |
| Backup/restore/reset | `src/features/backup/backup.ts`, `Settings.tsx` | Single JSON file, replaces all |
| Help | `src/routes/Help.tsx` | Claims "no accounts or ads" |

### Existing promises that conflict with ads/billing

- `README.md`: "No account, no ads, no tracking, and nothing ever leaves your phone."
- `docs/play-store-listing.md`: "No account, no sign-in, no ads, and no data ever leaves your
  phone." Also "PRIVATE BY DESIGN".
- `src/routes/Help.tsx` FAQ: "Nothing is uploaded, and there are no accounts or ads."
- `docs/privacy-policy.html`: likely "no data collected" — must be checked and rewritten.
- `docs/PLAY-STORE-TODO.md` says **Data safety = "No data collected"** — false once AdMob runs.

---

## 2. Who pays, and why

| Persona | Need | Likely payer? |
|---|---|---|
| Weekend scorer / pickup group | Fast scoring, box score, share result | No — must stay free |
| Barangay / school league organizer | Season history, standings, reports, branding, reliability | **Yes** |
| Tournament organizer | Many teams/games, schedule, presentation, share to social | **Yes** |
| Coach / statistician | Player development, advanced splits, game logs | **Yes** |
| Parents / fans | Follow results | No (future spectator feature) |

**Rule of thumb:** keep *scoring* free, sell *league operations, insight, presentation, and
convenience*. The free app must be genuinely useful on its own, or retention and reviews die.

---

## 3. Model options

| Model | Pros | Cons | Verdict |
|---|---|---|---|
| Paid upfront | Simple, no ads | Tiny reach, no trial, high refund risk | No |
| Free + ads only | Max reach | Low revenue, privacy damage, no upgrade path | No |
| Free + Pro only | Trust preserved, best reviews | Slower revenue, no ad nudge | Good fallback |
| **Free + light ads + Pro** | Reach + upsell + ad-removal incentive | Privacy rewrite, complexity | **Recommended** |
| Donation / tip jar | No gating | Unreliable | No |

**Recommendation:** Free + light ads + Pro subscription (monthly/annual). The public
**lifetime** tier is retired; keep the product hidden for Founding Pro grants.
Position Pro as "run your league like a pro" — not "pay to unlock your own data."

---

## 4. Free vs Pro matrix

### 4.1 Launch recommendation (value-add paywall, not take-away)

| Feature | Free | Pro | Why | Code touchpoint |
|---|---|---|---|---|
| Live scoring + all stats | ✅ | ✅ | Core; never gate | `LiveGame.tsx` |
| Scoreboard, BONUS, timeouts, foul-out | ✅ | ✅ | Core correctness | `LiveGame.tsx` |
| Play-by-play, undo, corrections | ✅ | ✅ | Usability/trust | `LiveGame.tsx` |
| Substitutions mode | ✅ | ✅ | Improves data quality; keep free at launch | `Settings.tsx`, `LiveGame.tsx` |
| Unlimited teams/players/games | ✅ | ✅ | Don't cripple a league | `repo.ts` |
| Seasons | ✅ | ✅ | Keep unlimited at launch | `Home.tsx` |
| Box score + game leaders | ✅ | ✅ | Core output | `BoxScore.tsx` |
| Current season leaders/MVP | ✅ | ✅ | Already built; good free hook | `LeadersTab.tsx` |
| CSV export | ✅ | ✅ | Raw data portability | `gameExport.ts` |
| **Manual JSON backup/restore** | ✅ | ✅ | **Trust; do not gate** | `backup.ts`, `Settings.tsx` |
| **PDF game report** | ✅ | ✅ | **Chosen: keep free at launch** (value-add paywall) | `gameExport.ts`, `BoxScore.tsx` |
| **League branding** (logo + accent) | ✅ | ✅ | **Chosen: keep free at launch** | `Settings.tsx`, `AppShell.tsx` |
| **Bulk CSV import** | ✅ | ✅ | Free at launch; cap/gate later only with data | `bulkImport.ts`, `Season.tsx` |
| **Advanced stats** (per-game rates, AST/TO, 3PM share, EFF/G, splits) | ❌ | ✅ | New value, derived from events. **FG%/3P%/FT%/eFG%/TS% need miss tracking — later.** | new selectors |
| **Standings / team records** | ❌ | ✅ | New; organizer value | new `Standings` tab |
| **Player game logs / profiles** | ❌ | ✅ | New; coach value | new route |
| **Season report PDF** | ❌ | ✅ | New; high perceived value | `gameExport.ts` pattern |
| **Local auto-snapshots** | ❌ | ✅ | Backup convenience without hostage-taking | `backup.ts` |
| **Ad-free** | ❌ | ✅ | Upgrade incentive | ads layer |
| Cloud backup / sync | ❌ | ✅ later | Requires backend/OAuth | future |
| Custom rules / theme | ✅ | ✅ | Don't make the app "wrong" for a league | `Settings.tsx` |

### 4.2 Phase-2 gate candidates (only after data)

Do **not** launch with all of these. Test one at a time.

| Candidate | Upside | Risk | Recommendation |
|---|---|---|---|
| Substitutions mode | Organizer conversion | Worse free stat accuracy | Test later; keep free at launch |
| Bulk CSV import | Organizer conversion | Hurts onboarding/activation | Free at launch; later cap rows or gate "advanced import" |
| Multiple seasons / archive | Recurring leagues pay | Feels artificial locally | Test "1 active season" later |
| Custom rules (quarters, fouls, timeouts) | Saves dev rulesets | App unusable if wrong for league | Keep free; Pro adds saved rule presets |
| Season leaders depth | Clear insight upsell | Current feature is a hook | Free top-5 PTS; Pro all metrics — test later |
| Backup/restore | Tempting | **Trust disaster** | **Do not gate** |

### 4.3 What to remove from free (summary)

**Chosen strategy: value-add only.** Nothing that exists today is taken away at launch.

- **Move to Pro (new features):** advanced stats, standings, player game logs, season report
  PDF, auto-snapshots, ad-free, cloud backup/sync later.
- **Keep free:** all live scoring, box score, current leaders, **CSV + PDF export**, **league
  branding**, bulk import, manual backup/restore, unlimited teams/players, custom rules,
  substitutions.
- **Never gate:** undo/corrections, data export/backup, core scoring, offline use.
- **Revisit only with data:** PDF, branding, substitutions, bulk import, season limits.

---

## 5. New Pro features backlog (ranked)

Effort: S (≤2 days), M (3–7 days), L (1–3 weeks), XL (multi-week/backend).

| # | Feature | Value | Effort | Notes |
|---|---|---|---|---|
| 1 | Advanced stats: per-game rates, AST/TO, 3PM share, EFF/G, period splits | High | S | Derive from existing `StatEvent`s; **FG%/TS% need missed-shot events first** |
| 2 | Standings (W-L, PF, PA, diff, streak) | High | S–M | Derive from final games; new Season tab |
| 3 | Branded PDF game report (already exists) | High | S | Gate + polish; add watermark-free Pro |
| 4 | League branding (logo/accent — exists) | Medium | S | Gate; keep league name free |
| 5 | Player game log + season profile | High | M | Filter events by player/game; new route |
| 6 | Season report PDF (leaderboards, standings, team pages) | High | M | Reuse jsPDF/autotable |
| 7 | Local auto-snapshots / restore points | Medium | S–M | IndexedDB snapshots, keep last N; no backend |
| 8 | Quarter / half splits, home-away splits | Medium | S | `period` and venue already stored |
| 9 | Shareable player/game graphic (social card) | High | M | Canvas render + Capacitor Share |
| 10 | Fullscreen scoreboard / cast mode | High (gyms) | M | Big screen/TV; strong organizer hook |
| 11 | Saved rule presets / game templates | Medium | S–M | Pro convenience |
| 12 | Custom rule sets per league | Medium | S | Keep defaults free |
| 13 | Bulk import enhancements (Excel/Sheets, validation) | Medium | M | Organizer onboarding |
| 14 | Player photos/avatars | Low | S–M | Nice polish |
| 15 | Cross-season career stats | Medium | M | Needs season selector |
| 16 | Cloud backup (Google Drive) | High | L | OAuth + Drive API; no custom backend |
| 17 | Cross-device sync / accounts | Very high | XL | Backend + conflict handling; conflicts with offline-first |
| 18 | Live spectator link | Very high | XL | Realtime backend |
| 19 | Shot charts | High | L | New event fields (x/y, made/missed) + UI |
| 20 | Game clock / buzzer | High | L | New state + clock UI; battery/screen concerns |
| 21 | Multi-scorer collaboration | Very high | XL | Backend + concurrency |
| 22 | Team/league license (multiple admins) | High | XL | Accounts + seats |

**Launch v1 Pro bundle (chosen):** 1 (advanced stats), 2 (standings), 5 (player game log),
6 (season report PDF), 7 (auto-snapshots), plus **ad-free**. PDF and branding remain free but
are still part of the polished product. This is a coherent "organizer/insight" package with no
backend. Add share cards/fullscreen scoreboard later if conversion needs a boost.

---

## 6. Ads plan

### 6.1 Principles

- **Never interrupt scoring.** No ads on Live Game, Game Setup, or any modal.
- **No interstitials in v1.** They are the fastest way to get 1-star reviews.
- **Non-personalized by default.** Protects minors/school use, simplifies consent, and keeps
  the privacy story closer to the original brand.
- **Ads are an upsell.** Pro removes them. Revenue is secondary.
- **Graceful offline.** If an ad fails to load, collapse the slot — never show a blank box.

### 6.2 Formats and placement

| Screen | Format | Notes |
|---|---|---|
| Seasons home | Anchored adaptive banner, below list | Only after content loads |
| Season dashboard | Banner below tabs/list | Not between tabs and content |
| Box score | Banner at very bottom, after content | Never above the score |
| Help | Banner bottom | Low priority |
| Live Game | **None** | Hard rule |
| Game Setup | **None** | Avoid distraction |
| Settings | Optional banner bottom | Keep upgrade card first |

- Frequency cap: one banner per screen, no aggressive refresh.
- Rewarded ad (optional): watch once to unlock a single PDF export for free users. Good
  non-subscriber revenue; keep it opt-in and skippable.
- Block sensitive ad categories (gambling, dating, etc.) in AdMob console.
- Set max ad content rating conservatively; decide target audience first (see §9).

### 6.3 Revenue reality

Utility app ads are low-RPM, especially in PH. Treat ads as:
- a reminder that Pro exists,
- a small subsidy for free users,
- not a growth engine.

If ads meaningfully hurt ratings/retention, remove them and go Pro-only. Measure before
committing to more placements.

### 6.4 Implementation

- `@capacitor-community/admob` (Android/iOS); no ads on web/Electron in v1.
- Add AdMob **App ID** to `android/app/src/main/AndroidManifest.xml`.
- Use Google **test ad IDs** in development; real IDs only in release.
- Consent: Google **UMP SDK** for EEA/UK; initialize ads only after consent.
- `src/features/ads/ads.ts` + `<AdSlot />` that returns `null` when `isPro` or unsupported.
- Update privacy policy + Play **Data safety** (device/ad ID, approximate location, ad
  interactions) before shipping.

---

## 7. Pricing & packaging

### 7.1 Tiers

| Tier | Role | Notes |
|---|---|---|
| Free | Acquisition | Ads, core scoring, CSV + PDF, branding, bulk import, manual backup |
| **Pro Monthly** | Low commitment | Anchor price |
| **Pro Annual** | Default / best value | 30–40% cheaper than monthly; pre-selected |
| **Founding Pro** | Existing ₱60 buyers | Permanent Pro, no recurring charge; not sold publicly |
| School/League | Later | Multi-admin, invoice, seats; needs accounts |

> **Retired:** the public **Pro Lifetime** tier (Dec 2026). The Play one-time product
> `dimesheet_pro_lifetime` stays active but hidden, solely to deliver Founding Pro
> promo codes. Existing lifetime entitlements keep working.

### 7.2 Suggested launch pricing (validate, don't treat as final)

| Market | Monthly | Annual |
|---|---|---|
| Philippines | ₱99 | ₱799 |
| Global (USD) | $2.99 | $19.99 |

- Use Play **country-specific pricing**; don't force USD on PH.
- 7-day free trial on annual (and maybe monthly). Play handles conversion emails.
- Intro offer: first year discounted for early adopters.
- Do **not** sell a lifetime tier — it caps recurring revenue and creates permanent support
  obligations. Retired at ₱1,490 / $49.99.
- Show annual as default with "save X%" copy.
- Include "Manage subscription" deep link to Play and a "Restore purchases" button.

### 7.3 Desktop / web

Google Play Billing only covers Android. Options:

1. **Keep desktop as a separate one-time license** (reuse activation-key flow). Simplest.
2. **Manual Pro license key** emailed after purchase (works offline, no accounts).
3. **Accounts + cross-platform entitlement** (big; only with sync).

**Recommendation:** v1 = Android subscription + separate desktop license. Revisit unified
accounts when cloud sync lands.

### 7.4 Founding Pro (existing ₱60 buyers)

**What it is:** your label for a **permanent Pro entitlement** given to the few people who
already paid. It is not a special Play concept.

**Recommended Play setup**
- Use the existing hidden one-time product `dimesheet_pro_lifetime` (display name
  “DimeSheet Pro — Lifetime”). It is not sold in the app; it exists only to carry
  Founding Pro promo codes.
- Issue **promo codes** to the paid testers after refunding them. They redeem once; the app’s
  purchase/restore check unlocks Pro permanently.
- Verify promo-code availability in Play Console for your app/track. If codes are not available
  yet, use the fallback below and migrate later.
- Keep the product **active** until outstanding codes are redeemed.

**Fallback for a handful of people**
- Issue a **manual license key** (reuse the desktop activation-key pattern) entered in Settings.
  Works offline, no Play product needed. Track who has one; migrate to Play promo codes later.

**Rules**
- Refund first, then grant — don’t leave them paying twice.
- Don’t advertise “free forever” publicly until the Pro build exists.
- Founding Pro gets the same feature set as paid Pro; the difference is only billing status.

---

## 8. Technical plan

### 8.1 Entitlement architecture

```
Purchase / license key
        │
        ▼
Platform adapter (Play Billing | desktop key | dev override)
        │
        ▼
Entitlement cache  ──►  usePro() / hasFeature()
        │                    │
        │                    ├─ <ProGate> in UI
        │                    └─ guard in feature code
        ▼
ProProvider (app-wide)
```

**Rules**
- One source of truth: `src/features/pro/entitlements.ts`.
- Cache `{ tier, productId, expiresAt, lastVerifiedAt, platform, source }`.
- Store **outside** the backup file. Never let a restored backup grant Pro.
- Offline grace: allow Pro for 7–14 days after `lastVerifiedAt`; then re-check when online.
- Pro lapse must **never** hide or delete data. Free features and export always work.
- Client-side gating is a speed bump, not DRM. Accept that; don't punish users.

### 8.2 Files to add

```
src/features/pro/entitlements.ts    // types, cache, hasFeature, dev override
src/features/pro/ProProvider.tsx    // context + load/refresh
src/features/pro/ProGate.tsx        // locked UI + upgrade CTA
src/features/pro/UpgradeSheet.tsx   // pricing, trial, restore, manage
src/features/pro/purchases.ts       // platform adapter (Play/desktop/web)
src/features/ads/ads.ts             // init, consent, show banner
src/features/ads/AdSlot.tsx         // hides for Pro/unsupported
```

### 8.3 Gating points (chosen: value-add only)

| Gate | File | Behaviour |
|---|---|---|
| Advanced stats | new selector + views | Pro panel/tab; free teaser |
| Standings | `Season.tsx` new tab | Pro tab |
| Player game log / profile | new route | Pro route |
| Season report PDF | new export | Pro button |
| Auto-snapshots | `Settings.tsx` | Pro card |
| Cloud sync (later) | future | Pro |
| Ads | `AdSlot` placements | Hidden when Pro |
| Upgrade entry | `AppShell.tsx` / `Settings.tsx` | Crown/Pro badge |
| PDF game report | `BoxScore.tsx` | **Free — not gated** |
| Branding logo/accent | `Settings.tsx` | **Free — not gated** |
| Bulk import | `Season.tsx` | **Free — not gated** |
| Substitutions | `LiveGame.tsx` | **Free — not gated** |

> **Shooting percentages are not derivable yet.** The event model records makes
> only (`PT1`/`PT2`/`PT3`), not attempts. Do not advertise FG%, 3P%, FT%, eFG%,
> or TS% until missed-shot events (`PT2M`, `PT3M`, `FTM`) are added to the
> scoring UI and selectors. Phase 1 advanced stats stick to per-game rates,
> AST/TO, 3PM share of made field goals, and efficiency.

### 8.4 Billing options

**Chosen: RevenueCat** (`@revenuecat/purchases-capacitor`) behind the
`purchases.ts` adapter. It handles Play receipts, entitlement caching, restore,
and cross-platform entitlements later, without a custom backend. The adapter
keeps the UI provider-agnostic.

- **Version pin:** `@revenuecat/purchases-capacitor` **14.2.0** with Capacitor
  **8.6.3**. This combination bundles **Play Billing 9.1.0**, which satisfies
  Google Play's current Billing Library requirement (Billing 7 is no longer
  accepted for updates). Do not downgrade the SDK without re-checking the
  current Play Billing deadline.
- **Why not the older plugin:** RevenueCat 7.x (the last Capacitor 5 build)
  bundles Play Billing 6.2.1, which Play now rejects for app updates.
- **Data processor:** RevenueCat receives purchase/customer-info data. Add it
  to the privacy policy and Data Safety disclosures.
- **Cost:** Play commission still applies. RevenueCat has a free tier for small
  apps, then a percentage of tracked revenue — verify current pricing.

**Direct Play Billing / backend validator** remain fallbacks if the vendor cost
or data-processing terms stop making sense. The adapter boundary means only
`purchases.ts` changes.

### 8.5 Ads integration

- Initialize after first paint and after consent; never block app start.
- Do not initialize on web/Electron.
- `<AdSlot />` checks `isPro`, platform, consent, and online state.
- Test: offline, slow network, ad blocker, low-end device, rotation, background/foreground.

### 8.6 Testing matrix

- [ ] Fresh install → free state
- [ ] Purchase monthly/annual → Pro immediately
- [ ] Kill app → Pro persists
- [ ] Reinstall → Restore purchases works
- [ ] Airplane mode → cached Pro works within grace
- [ ] Grace period expiry → Pro locks, data intact, export works
- [ ] Cancel → remains Pro until expiry
- [ ] Refund/revoke → Pro removed on next verify
- [ ] Restore backup → does **not** grant Pro
- [ ] Pro user → no ads anywhere
- [ ] Free user → no ads on Live Game
- [ ] Desktop license key unaffected

---

## 9. Compliance & store changes

### 9.1 Play Console

- [ ] App is in **Closed testing at ₱60**; switch to **Free** now (§0.1).
- [ ] Refund real paid buyers and grant **Founding Pro** (§7.4).
- [ ] Declare **in-app purchases** and create subscription products/base plans.
- [ ] Ads declaration = **Yes**.
- [ ] Re-do **content rating** (ads, user interaction, data sharing).
- [ ] **Data safety**: declare AdMob data (device/ad ID, approximate location, ad
      interactions). Do **not** claim "No data collected."
- [ ] Target audience: **13+** (chosen). Keep ads non-personalized and block sensitive
      categories. If under-13 use becomes likely, re-read Families policy.
- [ ] Privacy policy URL public and updated.
- [ ] Store listing: remove "no ads / no tracking / data never leaves"; add Pro benefits and
      subscription terms (price, renewal, trial, cancellation).
- [ ] Screenshots: show Pro features + free experience honestly.
- [ ] Test with **license testers** on an internal/closed track before production.

### 9.2 Policy rules to respect

- Digital features unlocked in-app **must** use Google Play Billing; no external payment links.
- Subscription listing must disclose recurring charge, trial conversion, and cancellation.
- Ads must be clearly distinguishable; no deceptive placement; no ads that mimic UI.
- Use current Play-required Billing Library version (check policy at build time).
- Account deletion requirement: not applicable unless you add accounts. If you add sync,
  it becomes applicable.

### 9.3 Copy to scrub/rewrite

- [ ] `README.md` — features + privacy section
- [ ] `docs/play-store-listing.md` — full description, short description
- [ ] `docs/privacy-policy.html` — ads, billing, third parties, retention, contact
- [ ] `src/routes/Help.tsx` — FAQ "no ads", "nothing leaves device"
- [ ] In-app Settings/About copy
- [ ] `docs/PLAY-STORE-TODO.md` — Data safety line
- [ ] Any screenshots/feature graphics implying "no ads"

---

## 10. Rollout phases

### Phase -1 — Unblock Closed testing (now, before any monetization code)

- [ ] Change Play app price **₱60 → Free** (one-way).
- [ ] Refund real paid testers **and** grant Founding Pro (§7.4).
- [ ] Recruit 12 testers and keep them opted in for 14 continuous days.
- [ ] Ship only stability fixes during the clock.
- [ ] Apply for production access; publish free v1.0.
- [ ] Then begin Phase 1.

**Exit:** app is free, 12 testers have completed 14 days, production access granted.

### Phase 0 — Decisions (1–2 days)

- [x] Confirm Play status: **closed testing at ₱60**
- [x] Target audience: **13+**
- [x] Launch gate set: **value-add only**; backup free
- [x] Pricing approved; **lifetime capped (later retired)**
- [x] Ads: **light, non-personalized**
- [x] Billing: **RevenueCat behind adapter**; play-billing-compatible SDK stack
- [x] Desktop: **separate license**
- [x] Cloud sync: **later**
- [x] Decisions recorded in §13 + Decision log
- [x] Lifetime: **retired Dec 2026; product kept hidden for Founding Pro codes**

**Exit:** decisions recorded; no code yet.

### Phase 1 — Entitlement foundation (3–5 days)

- [x] Add `src/features/pro/*` with RevenueCat adapter + dev override
- [x] Add `ProProvider` to app root
- [x] Add `UpgradeSheet` + Pro badge/entry point
- [x] Gate **advanced stats + standings** behind Pro
- [x] Verify **PDF, branding, bulk import, substitutions remain free**
- [x] Add "restore does not grant Pro" test
- [x] Verify free experience is fully usable

**Exit:** toggling dev Pro shows/hides gates correctly; no live billing yet.
Billing wiring is in place but disabled until the RevenueCat API key is set.

### Phase 2 — Billing (3–7 days)

> **Release gate:** billing code can land and be tested before the Pro features
> are finished, but **do not publish a build that charges for Pro until Phase 4
> is actually usable.** The upgrade sheet advertises the full v1 bundle.
> Keep the billing build on an internal track until then.

- [ ] Create Play subscription products + base plans + trial
- [ ] Create hidden **Founding Pro one-time product** + promo codes (§7.4)
- [ ] Integrate billing plugin/SDK
- [ ] Purchase, restore, manage-subscription links
- [ ] Cache + offline grace + expiry handling
- [ ] Internal testing with license testers
- [ ] Test all cases in §8.6

**Exit:** real sandbox purchase unlocks Pro; restore works after reinstall.

### Phase 3 — Ads (2–4 days)

- [ ] AdMob account, app, ad units
- [ ] Android App ID + SDK
- [ ] Consent (UMP) + non-personalized config
- [ ] `<AdSlot />` on approved screens only
- [ ] Pro hides ads; Live Game never shows ads
- [ ] Offline/failed-load collapse
- [ ] Block sensitive categories; content rating

**Exit:** free user sees tasteful banners; Pro sees none; no ads courtside.

### Phase 4 — Pro features v1 (1–2 weeks)

- [ ] Advanced stats selectors + UI
- [ ] Standings tab
- [ ] Player game log/profile
- [ ] Season report PDF
- [ ] Local auto-snapshots + restore points
- [ ] Pro empty/locked states + contextual upsells
- [ ] Tests for derived stats

**Exit:** a real league can see clear Pro value using its own data.

### Phase 5 — Compliance & store (2–3 days)

- [ ] Privacy policy rewrite + publish
- [ ] Data safety + ads + content rating
- [ ] Store listing rewrite + screenshots
- [ ] README/Help/in-app copy
- [ ] Version bump + signed AAB
- [ ] Internal/closed track review

**Exit:** submission-ready, no false privacy claims.

### Phase 6 — Soft launch (2 weeks)

- [ ] Closed testing with 20–50 real scorers
- [ ] Watch activation, conversion, crashes, ad complaints
- [ ] Fix paywall copy/placement
- [ ] Validate pricing (do not change mid-test without logging)

**Exit:** conversion + retention acceptable; no blocking bugs.

### Phase 7 — Production & iterate

- [ ] Roll out
- [ ] Weekly metrics review
- [ ] One experiment at a time
- [ ] Expand gates only with evidence

---

## 11. Metrics & experiments

### North-star and guardrails

| Metric | Why |
|---|---|
| Install → first game completed | Activation |
| First game → second game (7-day) | Retention |
| Paywall views → purchase | Conversion |
| Trial → paid | Trial quality |
| Monthly churn | Subscription health |
| Ad RPM / fill rate | Ads viability |
| Crash-free sessions | Quality |
| 1-star reviews mentioning ads/paywall | Brand damage |
| Refund rate | Expectation mismatch |

**Tooling:** Play Console + AdMob + RevenueCat/Play Billing reports. Add minimal product
analytics only if the privacy policy covers it; don't add a heavyweight tracker on day one.

### Experiments (one at a time)

1. Annual-first vs monthly-first default
2. 7-day vs 14-day trial
3. Paywall copy: "Run your league like a pro" vs "Unlock advanced stats"
4. PDF as Pro vs one free PDF per season
5. Banner on Home only vs Home + Season
6. Annual price anchoring (12× monthly) vs. flat discount
7. Later: gate substitutions or bulk import

---

## 12. Risks & mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Privacy brand damage from ads | High | High | Non-personalized ads, no ads in-game, accurate policy, Pro = ad-free/private |
| Backup paywall backlash | High if gated | Very high | Keep manual backup free; sell automation/cloud |
| Ads annoy courtside users | High | High | Hard ban on Live Game ads; banner-only; easy removal via Pro |
| Ad revenue disappoints | High | Medium | Treat ads as upsell; price Pro for value, not ad subsidy |
| Billing bugs block paying users | Medium | High | Test restore/offline/grace; server-side validation later; support path |
| Play rejection (billing/ads/data safety) | Medium | High | Follow policy; use Play Billing; accurate declarations; test track |
| Existing paid users feel cheated | Medium | High | Grandfather to lifetime Pro; public note; no refund drama |
| Desktop vs Android entitlement confusion | High | Medium | Separate desktop license in v1; clear copy |
| Client-side Pro spoofing | Medium | Low | Accept for utility; add validation when revenue justifies |
| School/minor data concerns | Medium | High | 13+ targeting, non-personalized ads, no accounts, local data |
| Ad SDK slows low-end phones | Medium | Medium | Lazy init, test on low-end device, kill ads if bad |
| Scope creep (sync/live/clock) | High | High | Ship v1 bundle first; backlog the XL items |

---

## 13. Open decisions (fill these before coding)

| # | Decision | Options | Recommendation | Chosen |
|---|---|---|---|---|
| 1 | Is the app already published/paid anywhere? | Closed testing at ₱60 (confirmed) | Switch to Free now; refund/grandfather buyers | **Yes — closed test, ₱60** |
| 2 | Target audience | 13+ / All ages / Under 13 | **13+** | **13+** |
| 3 | Manual backup/restore | Free / Pro | **Free** | **Free** |
| 4 | Launch gate set | Value-add only / also gate existing | **Value-add only** | **Value-add only** |
| 5 | Ads | None / Light / Aggressive | **Light, non-personalized** | **Light, non-personalized** |
| 6 | Billing | RevenueCat / Direct Play / Backend | **RevenueCat (adapter)** | **RevenueCat 14.2.0 + Capacitor 8** |
| 7 | Pricing | PH/global numbers | See §7.2 | **Subscriptions: ₱99/₱799; $2.99/$19.99** |
| 8 | Lifetime offer | Yes/No, cap | **No** | **No — retired Dec 2026; hidden for Founding Pro codes** |
| 9 | Desktop model | Separate license / Accounts / Free | **Separate license** | **Separate license** |
| 10 | Cloud sync in v1? | Yes / Later | **Later** | **Later** |
| 11 | Gate substitutions? | Now / Later / Never | **Later** | **Free at launch** |
| 12 | Gate bulk import? | Now / Cap / Never | **Free at launch** | **Free at launch** |
| 13 | Product analytics | None / Lightweight | **None at launch** | **None at launch** |
| 14 | Founding Pro delivery | Play one-time + promo code / Manual key | **Play one-time + promo** | **Play one-time product + promo codes; manual key fallback** |
| 15 | Existing paid buyers | Refund / Grandfather / Both | **Both** | **Refund + Founding Pro** |

---

## 14. Decision log

| Date | Decision | Rationale | By |
|---|---|---|---|
| 2026-12-04 | Draft plan created; backup stays free; launch paywall = PDF/branding/advanced stats/standings/reports; light non-personalized ads | Protect trust and reviews; sell organizer value; ads as upsell | Draft |
| 2026-12-04 | **Change the Play listing from ₱60 paid to Free immediately**, before recruiting testers | Paid price blocks the 12-tester/14-day closed-testing requirement; free is also the intended long-term model | Noel |
| 2026-12-04 | Monetization (Pro + ads) ships as a **later update**, after production access, not in the build used to unlock testing | Keeps the 14-day clock simple and avoids extra billing/ads review risk | Noel |
| 2026-12-04 | Real paid testers get **refund + Founding Pro** | Low cost; protects goodwill and reviews; they are the target organizer persona | Noel |
| 2026-12-04 | **Value-add paywall**: PDF, branding, bulk import, substitutions stay free; Pro = advanced stats, standings, game logs, season report PDF, auto-snapshots, ad-free | Safer launch; no feature take-away; revisit with conversion data | Noel |
| 2026-12-04 | Target audience **13+**; **light non-personalized ads**; **manual backup free**; **no analytics at launch** | Privacy/minors, trust, simplicity | Noel |
| 2026-12-04 | Pricing approved: PH **₱99/₱799/₱1,490**; global **$2.99/$19.99/$49.99**; lifetime capped (cap TBD) | Validated against plan; keep launch urgency | Noel |
| 2026-12-04 | **Direct Google Play Billing** behind a `purchases.ts` adapter; RevenueCat only as fallback | Keep payments/vendors in Google; adapter avoids lock-in | Noel |
| 2026-12-04 | **Switch billing to RevenueCat**; upgrade to Capacitor 8.6.3 + `@revenuecat/purchases-capacitor` 14.2.0 | RevenueCat handles receipts/restore/entitlements; the new stack bundles Play Billing 9.1.0, which Play still accepts. The Capacitor 5-compatible SDK only bundled Billing 6.2.1. | Noel |
| 2026-12-04 | Lifetime cap = **first 100 buyers or 90 days**, whichever comes first | Creates launch urgency without permanently cannibalizing subscriptions | Noel |
| 2026-12-04 | Desktop = separate one-time license; cloud sync = later | Fastest v1; avoids accounts/backend | Noel |
| 2026-12-11 | **Retire the public Lifetime tier.** Keep `dimesheet_pro_lifetime` active but hidden in Play, and attached to the `pro` entitlement, only for Founding Pro promo codes | Lifetime caps recurring revenue and adds permanent support obligations; the tester base is too small to justify it. Hidden-but-active preserves unredeemed Founding codes and existing buyers | Noel |
| 2026-12-11 | **Next online Pro feature: live share scoreboard + hosted season page**, then cloud sync | Read-only sharing is high-impact, low-risk (no merge conflicts), and every shared link markets the app. Cloud sync remains the bigger later build | Noel |
| 2026-12-11 | **Live share backend = Firebase Realtime Database (Spark)**, viewer on a free static subdomain; no domain purchase | Free Supabase pauses after 7 idle days, which breaks “always online”; Drive/Sheets are file/polling tools with CORS and quota problems. Firebase is always on, realtime, accountless for viewers, and ~$0 | Noel |

---

## 15. Appendix — quick reference

### Recommended Pro one-liner

> **DimeSheet Pro** — advanced stats, league standings, player game logs, season reports,
> auto-backups, and an ad-free experience. Built for organizers who run real leagues.

### Free one-liner

> Free live scoring, box scores, season leaders, CSV **and PDF** export, league branding,
> and manual backup. No account needed. Works offline.

### Do / Don't

**Do**
- Keep scoring + data export free.
- Put the paywall at moments of value (viewing advanced stats, standings, or a player's
  game log; exporting a season report).
- Show locked Pro previews with real data.
- Use a 7-day trial.
- Keep ads out of the game.
- Update privacy copy everywhere before release.

**Don't**
- Hold backups/data hostage.
- Interstitial during a live game.
- Gate undo, corrections, or basic scoring.
- Claim "no ads/no tracking" while running AdMob.
- Launch six gates at once.
- Promise cross-device sync in v1.
