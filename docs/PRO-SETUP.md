# DimeSheet Pro — manual setup guide

**Status:** Phase 1 code is in place. Billing stays disabled until you create the
store products and add the RevenueCat key.
**Last updated:** 2026-12-04
**Related:** `MONETIZATION-PLAN.md` · `PLAY-STORE-TODO.md` · `play-store-listing.md`

This guide covers the work that must happen outside the codebase: Play Console,
RevenueCat, AdMob, and the privacy/store updates. Do the sections in order.

> **Important:** finish the free-app / 12-tester / 14-day track **before**
> uploading a build with billing or ads. Keep the production-unlock build boring.
>
> **Do not publish a billing build until the Pro features it advertises are
> usable.** Phase 1 ships standings + advanced stats; season report PDF and
> auto-snapshots are Phase 4. Use an internal track for billing tests until the
> full v1 bundle is ready.

---

## 0. What is already wired in code

| Piece | Location | State |
|---|---|---|
| Entitlement cache/rules | `src/features/pro/entitlements.ts` | Done |
| RevenueCat adapter | `src/features/pro/purchases.ts` | Done, gated by env key |
| App-wide Pro state | `src/features/pro/ProProvider.tsx` | Done |
| Upgrade sheet | `src/features/pro/UpgradeSheet.tsx` | Done |
| Locked-feature panel | `src/features/pro/ProGate.tsx` | Done |
| Standings (Pro) | `src/routes/Season.tsx` + `src/features/standings/` | Done |
| Advanced stats (Pro) | `src/routes/TeamDetail.tsx` | Done |
| Settings Pro card / restore | `src/routes/Settings.tsx` | Done |
| Dev Pro override | Settings (dev builds only) | Done |
| Play Billing via RevenueCat | Capacitor 8.6.3 + RC 14.2.0 | Bundles Billing 9.1.0 |

Entitlements are stored in `localStorage` under `dimesheet.entitlement.v1`, **not**
in the Dexie database. A restored JSON backup can never grant Pro (covered by a test).

Product IDs expected by the app:

```
dimesheet_pro_monthly      subscription
dimesheet_pro_annual       subscription
dimesheet_pro_lifetime     one-time product
```

RevenueCat entitlement identifier: **`pro`** (exact match required).

---

## 1. Unblock Closed testing first

Do this before creating products or uploading a monetization build.

### 1.1 Make the app free

1. Play Console → your app → **Monetize with Play → Products → App pricing**
   (wording may vary: **Store presence → Pricing**).
2. Change **₱60 → Free**.
3. Accept the warning: **a free app cannot be changed back to paid.**
4. Wait for the listing change to process, then re-check the closed-test opt-in
   link on a phone that is not signed in as you.

### 1.2 Refund the existing ₱60 buyers

1. Play Console → **Order management** (or **Financial reports**).
2. Refund each real charge. License-test purchases are not charged.
3. Tell each buyer to uninstall the paid build and install the free build from
   the same opt-in link.
4. Record who they are. They get **Founding Pro** later (§3.4).

### 1.3 Recruit 12 testers for 14 continuous days

- Use a Google Group or email list for the closed track.
- Track: name, email, opted-in date, device, feedback.
- The 14-day clock only counts while they stay opted in.
- Ship only crash/UX fixes during the clock.

See `MONETIZATION-PLAN.md` §0.1 for the full tester plan.

---

## 2. Play Console products

> **Before you can create products**, Play requires at least one uploaded
> artifact that declares `com.android.vending.BILLING`. Until then the
> Subscriptions / In-app products pages show *“Your app doesn't have any
> subscriptions yet”* with an **Upload a new APK** button. This is expected —
> it does not mean the app is broken.

Create these **after** the app is free and you are ready to test billing on an
internal track.

### 2.0 Upload a billing build first (unlocks product creation)

1. Build a signed AAB from this branch. It already contains the BILLING
   permission:

   ```bash
   npm run build
   npx cap sync android
   cd android
   JAVA_HOME="C:/Users/Asus/.sdkman/candidates/java/21.0.13.1+2-tem" ./gradlew bundleRelease
   ```

   Output: `android/app/build/outputs/bundle/release/app-release.aab`.

2. Play Console → **Testing → Internal testing** → **Create new release**.
   Upload the AAB and roll it out.

   **Do not** put this build on the closed-testing track that is running the
   12-tester / 14-day production-access clock. Internal testing is separate and
   safe to use for billing.

3. Add yourself as an internal tester. On the **Testers** tab, copy the
   **Internal testing opt-in link** and open it on the phone — not the
   closed-testing link. Confirm **Settings → Apps → DimeSheet** shows the new
   version (e.g. `1.2.1`), not the old closed-testing build.
4. Wait for Play to finish processing the release (usually minutes, sometimes a
   few hours). The release must say **Available to internal testers**; a draft
   or paused release never reaches the phone.
5. Return to **Monetize with Play → Products → Subscriptions**. The page should
   now let you create products.

The artifact for this first upload does **not** need the RevenueCat key. It only
needs the BILLING permission to unlock product creation. After the products and
RevenueCat are configured (§2, §3), rebuild with the key and upload a new
version (bump `versionCode` in `android/app/build.gradle`) to test purchases.

**Expected warnings on this upload — safe to acknowledge:**

- *“This release no longer supports N devices…”* — the previous Play release was
  v1.1.0 (`minSdk 22`). Capacitor 8.6.3 and RevenueCat 14.2.0 both require
  **`minSdk 24`** (Android 7.0), so Android 5.1–6.0 devices are dropped. This is
  unavoidable with the Play Billing 9.1.0 stack; acknowledge it and continue.
  The closed-testing track can stay on the old v1.1.0 build for the 14-day clock.
- *“There is no deobfuscation file…”* — release builds currently use
  `minifyEnabled false`, so R8 produces no `mapping.txt`. There is nothing to
  upload. If R8 is enabled later, upload the mapping file with every release.

### 2.1 Subscriptions

Create two subscription products (simpler than one product with two base plans):

| Product ID | Name | Billing period | Notes |
|---|---|---|---|
| `dimesheet_pro_monthly` | DimeSheet Pro — Monthly | Monthly, auto-renewing | Base plan active |
| `dimesheet_pro_annual` | DimeSheet Pro — Annual | Yearly, auto-renewing | Base plan active; optional 7-day free trial |

For each:

1. **Monetize with Play → Products → Subscriptions → Create subscription**.
2. Enter the exact product ID above.
3. Create an **auto-renewing base plan** (e.g. `monthly` / `annual`) and activate it.
4. Set the price:
   - Philippines: **₱99/month** and **₱799/year**.
   - United States: **$2.99/month** and **$19.99/year**.
   - Let Play auto-convert other countries, then spot-check a few.
5. Optional: add a **7-day free trial** offer to the annual base plan.
6. Add a clear description: “Advanced stats, standings, season reports,
   auto-snapshots, and no ads.”
7. **Activate** the product and base plan.

> Google may show “base plan” and “offer” wording instead of a single price.
> The app reads the package price from RevenueCat, so the Play price is the
> source of truth.

### 2.2 Lifetime product (Founding Pro only)

> **Decision (Dec 2026):** Lifetime is **no longer sold**. It stays active in Play
> only as the vehicle for Founding Pro promo codes. Do not add it to the app
> offering or upgrade sheet. Existing lifetime/founding entitlements keep working.

1. **Monetize with Play → Products → One-time products → Create one-time product**.
2. Product ID: `dimesheet_pro_lifetime`.
3. Name: **DimeSheet Pro — Lifetime**.
4. Price: **₱1,490** / **$49.99** (irrelevant while hidden — codes are free).
5. Keep it **active** while Founding codes are outstanding; deactivating can
   invalidate unredeemed codes.
6. Do **not** consume the purchase in code — it is a permanent entitlement.
7. Do not surface it in `UpgradeSheet.tsx` or the RevenueCat offering.

### 2.3 License testers

1. Play Console → **Setup → License testing**.
2. Add your Google account and any helper accounts.
3. These accounts can purchase without being charged.
4. Use an **Internal testing** release for the first billing test.

### 2.4 Founding Pro promo codes

Use Play promo codes, not a custom license server, for the handful of early buyers.

1. Use the hidden lifetime product from §2.2.
2. Play Console → the product → **Promo codes** (availability depends on account
   type and product state).
3. Generate one code per founding member.
4. Refund first, then send the code with short instructions:
   “Redeem this code in Google Play, install DimeSheet, then open
   Settings → DimeSheet Pro → Restore purchases. Pro unlocks permanently.”
5. If promo codes are not available on your account yet, keep the list and use a
   temporary internal build with `VITE_PRO_DEV_TOOLS=1` (Settings → developer
   override) for those devices. Migrate them to promo codes when available.
   Do not advertise a public “free forever” promise.

---

## 3. RevenueCat setup

### 3.1 Create the project and app

1. Create a RevenueCat account → **Create project** (e.g. `DimeSheet`).
2. Add an **Android app**:
   - Package name: `com.dimesheet.app`
   - App name: `DimeSheet`
3. Copy the **public SDK key** (`goog_...`) from
   **Project settings → API keys → Public app-specific key**.
   The secret key is not used in the app.

### 3.2 Connect Google Play

RevenueCat needs a Google service account to validate purchases.

1. In Google Cloud Console, create a service account (e.g.
   `revenuecat-play-validator`).
2. Create a JSON key for it and download it.
3. In Play Console → **Users and permissions → Invite new users**, add the
   service-account email.
4. Grant it at least:
   - **View financial data, orders, and cancellation survey responses**
   - **Manage orders and subscriptions** (needed for some operations)
5. In RevenueCat → your Android app → **Play Store credentials**, upload the
   JSON key.
6. RevenueCat should report the connection as valid.

### 3.3 Products, entitlement, offering

1. RevenueCat → **Products** → import/add. For Google Play subscriptions,
   RevenueCat uses `subscriptionId:basePlanId` as the product identifier:
   - `dimesheet_pro_monthly:monthly`
   - `dimesheet_pro_annual:annual`
   - `dimesheet_pro_lifetime` (one-time product — Founding only, not in the offering)
2. RevenueCat → **Entitlements** → create **`pro`** (exact identifier).
3. Attach the monthly, annual, **and lifetime** products to the `pro` entitlement.
   The lifetime product is not sold, but attaching it lets Founding Pro promo
   codes unlock Pro.
4. RevenueCat → **Offerings** → create **`default`** and mark it current.
5. Add packages:
   - `$rc_monthly` → monthly product
   - `$rc_annual` → annual product
   - **Do not add a lifetime package** — the app no longer offers it.
6. Save. The app reads `offerings.current` and prefers these package slots.

> The app matches a package by the product ID **prefix before `:`**, so
> `dimesheet_pro_monthly:monthly` satisfies the `dimesheet_pro_monthly` plan.
> Enter the identifiers exactly as shown above; a missing `:basePlanId` is the
> usual reason a Google Play subscription does not import.

### 3.4 Add the API key to the app

1. Copy `.env.example` to `.env.local`.
2. Set:

```bash
VITE_REVENUECAT_ANDROID_API_KEY=goog_your_public_sdk_key
```

3. Rebuild and sync:

```bash
npm run build
npx cap sync android
```

4. Build/install the Android app from Android Studio or Gradle.

Notes:

- `VITE_*` values are embedded in the app bundle. Only put the **public** SDK
  key there, never a RevenueCat secret key or a Play service-account JSON.
- `.env.local` is gitignored.
- Without the key, the app runs in free mode and the upgrade sheet says the
  store is unavailable. That is expected on web/desktop and in unconfigured builds.

### 3.5 Test purchases

1. Install an **internal testing** build on a device signed in with a license
   tester account. Install through the **Play internal-testing opt-in link** —
   Play Billing will not work on a sideloaded APK (`adb install`).
2. Open **Settings → DimeSheet Pro → Upgrade**. The plans should show the real
   Play prices. If they show the fallback prices and **Continue** stays disabled,
   the RevenueCat offering is not marked current or the API key is wrong.
3. Buy monthly. Google Play should show a test purchase dialog.
4. Confirm:
   - Pro badge appears immediately.
   - Standings and advanced stats unlock.
   - Kill/reopen the app → still Pro.
   - Clear app data/reinstall → **Restore purchases** restores Pro.
   - `adb logcat | grep -i revenuecat` shows the entitlement.
5. In RevenueCat → **Customers**, find the test customer and confirm the `pro`
   entitlement is active.
6. Refund the test purchase in Play Console/RevenueCat sandbox and confirm the
   entitlement eventually clears.

---

## 4. Build requirements (Capacitor 8)

The Android project was upgraded for Play-required Billing 9.1.0:

| Tool | Version |
|---|---|
| Capacitor | 8.6.3 |
| `@revenuecat/purchases-capacitor` | 14.2.0 |
| Play Billing (bundled) | 9.1.0 |
| Gradle wrapper | 8.14.3 |
| Android Gradle Plugin | 8.13.0 |
| compileSdk / targetSdk | 36 |
| JDK | 21 |

Build locally:

```bash
npm install
npm run build
npx cap sync android
cd android
JAVA_HOME="C:/Users/Asus/.sdkman/candidates/java/21.0.13.1+2-tem" ./gradlew assembleDebug
```

For Play, build a signed **AAB** from Android Studio
(**Build → Generate Signed App Bundle**) or `./gradlew bundleRelease`.

If Gradle cannot download dependencies (TLS/handshake errors), check VPN/proxy
or run `./gradlew --refresh-dependencies` on a normal connection. The first
build downloads Gradle 8.14.3 and the Play Billing artifacts.

---

## 5. Ads (Phase 3 — not yet wired)

Do not add ads to the same build that unlocks production. When you get there:

1. Create an **AdMob** account and Android app.
2. Add the AdMob **App ID** to `android/app/src/main/AndroidManifest.xml`.
3. Create banner ad units for the approved screens only:
   Home, Season dashboard, Box score, Help.
4. Never place an ad on **Live Game**, **Game Setup**, or any modal.
5. Use **Google test ad IDs** in development.
6. Add the Google **UMP consent** flow for EEA/UK before initializing ads.
7. Configure **non-personalized ads** and block sensitive categories
   (gambling, dating, etc.).
8. Add `src/features/ads/ads.ts` + `<AdSlot />`; hide when `isPro`.
9. Verify offline/failed-load collapses the slot instead of leaving a blank box.

---

## 6. Privacy, store listing, and declarations

Billing and ads invalidate the current “no ads / no tracking / nothing leaves
your device” copy.

### 6.1 Data safety

Declare at least:

- **Purchase history** (RevenueCat / Google Play Billing).
- **Device or other IDs** (RevenueCat customer ID; AdMob ad ID once ads ship).
- **Approximate location** and **ad interactions** once AdMob ships.
- Data is encrypted in transit.
- Data is **not** sold.
- Users can request deletion by contacting support (no account system yet).

Do **not** submit “No data collected.”

### 6.2 Content and ads declarations

- Ads: **Yes** (once AdMob ships).
- In-app purchases: **Yes**.
- Target audience: **13+**.
- Re-do the content rating questionnaire.
- Block sensitive ad categories; keep ads non-personalized.

### 6.3 Copy to update before release

- [ ] `README.md`
- [ ] `docs/play-store-listing.md`
- [ ] `docs/privacy-policy.html` (add RevenueCat, Google Play Billing, AdMob,
      retention, contact, and deletion request)
- [ ] `src/routes/Help.tsx` FAQ (remove “no ads / nothing leaves device”)
- [ ] In-app Settings/About copy
- [ ] `docs/PLAY-STORE-TODO.md` Data safety line
- [ ] Screenshots/feature graphics that imply “no ads”

Subscription listing must disclose price, renewal period, trial conversion, and
cancellation. The in-app upgrade sheet already includes the renewal sentence;
keep the store listing consistent.

---

## 7. Launch checklist

- [ ] App switched to **Free**; real buyers refunded.
- [ ] 12 testers opted in for 14 continuous days; production access granted.
- [ ] Monthly and annual products created and active; lifetime kept **hidden** for Founding codes.
- [ ] RevenueCat app connected to Play; entitlement `pro` + offering `default` (monthly/annual only).
- [ ] `.env.local` has the public Android SDK key.
- [ ] Test purchase, restore, reinstall, offline grace, and refund tested.
- [ ] Internal/closed track passed.
- [ ] Privacy policy + Data safety + ads/content rating updated.
- [ ] Store listing and Help copy updated.
- [ ] Founding Pro promo codes issued.
- [ ] Signed AAB uploaded and rolled out.

---

## 8. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Play installs the old build (e.g. 1.1.1), not the internal one | Internal release is still a draft/paused, you copied the closed-testing link, or you are not on the internal testers list | Roll out the internal release, use the **Internal testing** opt-in link, uninstall, clear Play Store cache, reinstall |
| Upgrade sheet says “store is not available” | No `VITE_REVENUECAT_ANDROID_API_KEY`, or running web/desktop | Add `.env.local`, rebuild, run on Android |
| `getOfferings` returns null | Offering not marked current, products not attached, or Play products inactive | Check RevenueCat Offering + product state in Play |
| Purchase succeeds but no Pro | Entitlement identifier is not exactly `pro`, or product not attached to it | Fix RevenueCat entitlement attachment |
| Restore finds nothing | Different Google account, or purchase was refunded | Sign in with the buyer account; check Play order |
| Pro locks after ~14 days offline | Offline grace expired | Reconnect once to refresh the entitlement |
| Gradle TLS/handshake failure | Network/proxy blocking `dl.google.com` | Retry on another network or configure the proxy |
| Release build has no billing | Key only in `.env.local` on the wrong machine, or build not synced | Rebuild + `npx cap sync android` on the release machine |

---

## 9. Key files for future changes

- Add a new gated feature: wrap it in `<ProGate feature="…" …>`.
- Add a new product: update `PRO_PRODUCT_IDS` in `entitlements.ts`, the plans in
  `UpgradeSheet.tsx`, Play Console, and the RevenueCat offering.
- Swap billing provider: only `src/features/pro/purchases.ts` should change.
- Never move entitlements into Dexie or the backup file.
