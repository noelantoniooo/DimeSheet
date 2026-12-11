# Firebase setup — live share (Pro)

One Firebase project serves every Pro user. Users never create or see a Firebase
account; the app signs each device in anonymously and writes only its own room.
Viewing a shared link needs no sign-in at all.

Cost at launch: **$0/month** on the Firebase Spark plan. There is no domain to buy;
the viewer is a static build hosted on a free subdomain.

---

## 1. Create the project (once)

1. Open <https://console.firebase.google.com> and click **Add project**.
2. Name it `dimesheet` (the project ID becomes part of the database URL).
3. Google Analytics is **not** needed — turn it off.
4. Wait for the project to finish creating.

## 2. Register the web app

1. Project overview → **Add app** → **Web** (`</>`).
2. Nickname: `DimeSheet web`.
3. Do **not** enable Firebase Hosting — the viewer is hosted on Cloudflare Pages
   (or Vercel/Netlify) to avoid Firebase Hosting's 360 MB/day limit.
4. Copy the `firebaseConfig` values.

## 3. Enable anonymous sign-in

1. **Build → Authentication → Get started**.
2. **Sign-in method → Anonymous → Enable → Save**.

Only anonymous accounts are used. No email, Google, or phone sign-in should be
enabled.

## 4. Create the Realtime Database

1. **Build → Realtime Database → Create database**.
2. Pick the region closest to the league (for the Philippines,
   `asia-southeast1`).
3. Start in **locked mode** — the rules below open exactly what is needed.

## 5. Deploy the security rules

The rules file is [`firebase.database.rules.json`](../firebase.database.rules.json):

- Anyone may **read** a room until its `expiresAt`.
- Only the anonymous UID stored in `owner` may **write or delete** that room.
- A room must contain `owner`, `payload.schema = 1`, and the timestamp fields.

Deploy with the Firebase CLI:

```bash
npx firebase-tools login
npx firebase-tools deploy --only database --project <your-project-id>
```

Or paste the contents of the rules file into
**Realtime Database → Rules → Publish** in the console.

> The web config in the app (`apiKey`, `databaseURL`, …) is public by design.
> Rules are the security boundary, not the API key.

## 6. Point the app at the project

Add the values to `.env.local` (gitignored):

```ini
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=dimesheet.firebaseapp.com
VITE_FIREBASE_DATABASE_URL=https://dimesheet-default-rtdb.asia-southeast1.firebasedatabase.app
VITE_FIREBASE_PROJECT_ID=dimesheet
VITE_FIREBASE_APP_ID=...

# Public address of the viewer (see step 7). Required for Android share links.
VITE_SHARE_BASE_URL=https://dimesheet.pages.dev
```

`VITE_*` values are inlined at build time. Rebuild after changing them — editing
`.env.local` does nothing to an already-built APK/AAB.

## 7. Deploy the viewer

The viewer is the same Vite app at `/#/live/CODE`. Hash routing means **no
rewrite rules** are needed.

**Cloudflare Pages**

1. Push the repo to GitHub.
2. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git**.
3. Build command `npm run build`, output directory `dist`.
4. Add the `VITE_*` variables from step 6 under **Settings → Environment
   variables** (Production).
5. Deploy. The site is served at `https://<project>.pages.dev`.

Set `VITE_SHARE_BASE_URL` to that exact URL (no trailing slash) and redeploy.
Vercel and Netlify work the same way.

> Until `VITE_SHARE_BASE_URL` is set, Android shares show a warning that the link
> only works on the device. The web build can infer its own origin.

## 8. Test end to end

1. Build the web app with the Firebase env vars and open it on the phone/desktop.
2. Unlock Pro (purchase, restore, or the dev override on an internal build).
3. Create a season → team → game, then tap **Share live** on the Live Game
   screen. Copy the link.
4. Open the link in a private window on another device. It must show the
   scoreboard without signing in.
5. Score a basket. The viewer should update within ~4 seconds.
6. Turn on **Require a PIN**, save, and confirm the viewer asks for it.
7. Tap **Stop sharing**; the viewer should show “This live link has ended.”

## 9. Free-tier limits

| Resource | Spark (free) |
|---|---|
| Simultaneous connections | 100 |
| Stored data | 1 GB |
| Downloads | 10 GB/month |
| Anonymous sign-ins | Free, included |
| Hosting of the viewer | Cloudflare Pages free tier (unlimited static requests) |

A live room payload is ~1–4 KB and writes are throttled to one per 4 seconds, so
a full game with dozens of viewers is far inside the free tier. If a league ever
exceeds 100 simultaneous viewers, split into a second database or move to Blaze
(pay-as-you-go) — but that is not expected at launch.

## 10. Abuse and privacy notes

- Rooms expire after **24 hours**; expired rows are unreadable by rule. Cleanup
  of old rows is cosmetic, not required for privacy (Firebase keeps them until
  deleted, but nobody can read them after expiry).
- Player names are **off by default**; the scorer can opt in per share.
- No accounts, emails, contacts, or analytics are collected by the viewer.
- The Pro gate is client-side, like the rest of the app. Short expiry and
  per-device anonymity keep casual abuse cheap to contain.
- Optional hardening later: Firebase App Check (Play Integrity) to block scripted
  writes.

## 11. Rollout checklist

- [ ] Firebase project created, Anonymous auth enabled
- [ ] Realtime Database created and rules deployed
- [ ] `.env.local` filled in
- [ ] Viewer deployed to `*.pages.dev`
- [ ] `VITE_SHARE_BASE_URL` set to the deployed viewer
- [ ] New signed AAB built **with** the Firebase env vars
- [ ] Privacy policy and Play Data safety updated (live share is optional)
- [ ] Two-device test passes, including PIN and expiry
