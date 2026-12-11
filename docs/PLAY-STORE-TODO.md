# DimeSheet — Google Play publishing

Status: **Free app in Closed testing**, Release 10 (`1.2.1`, versionCode 10) with
RevenueCat billing. Blocker: **12 testers opted in for 14 continuous days**
(4 so far). Production access is applied for only after that clock finishes.

Release 10 adds grouped Settings (General / Gameplay / Backup / Danger zone),
the Pro/FAQ copy update, and removes Lifetime from the upgrade sheet.

Billing is in the closed-test build. **Lifetime is retired** — the app sells
Monthly/Annual only; the hidden one-time product is for Founding Pro codes.

---

## Files already prepared (in this repo)
| Item | Location |
|---|---|
| Signed release bundle — Release 10 / 1.2.1 (UPLOAD THIS) | `release/DimeSheet-1.2.1-closed-v10.aab` |
| Previous signed bundle — Release 9 / 1.2.0 | `release/DimeSheet-1.2.0-internal-v9.aab` |
| Debug APK (sideload/testing) | `release/DimeSheet-1.2.1-debug-v10.apk` |
| Desktop app | `release/DimeSheet-win-x64.zip` |
| Feature graphic (1024×500) | `release/DimeSheet-feature-graphic.png` |
| App icon source (512 available) | `public/pwa-512x512.png` |
| Store descriptions (name/short/full) | `docs/play-store-listing.md` |
| Privacy policy (page source) | `docs/privacy-policy.html` |
| Privacy policy (published URL) | https://claude.ai/code/artifact/4a2d4ab8-867b-4556-bf51-5e9100921dbf |

## Signing key — DO NOT LOSE
- Keystore: `android/dimesheet-upload.jks` (git-ignored — never committed)
- Passwords + alias: in `android/keystore.properties` (git-ignored). The store/key
  password and alias are kept only in that local file — do not paste them anywhere public.
- **Back up both files somewhere safe (password manager + cloud).** Losing them blocks
  future updates (Play App Signing can reset the upload key via support, but avoid it).
- Both are git-ignored.

## Immediate actions (closed testing → production)
- [x] Play Console → **App pricing**: changed **₱60 → Free**.
- [x] Billing build: Release 9 (`1.2.0`) uploaded to Internal and promoted to Closed; Release 10 (`1.2.1`) built and ready to upload.
- [ ] Upload `release/DimeSheet-1.2.1-closed-v10.aab` to the **Internal** track, then promote to Closed testing.
- [ ] Refund real paid buyers and issue **Founding Pro** promo codes (`PRO-SETUP.md` §2.4).
- [ ] Recruit **12 testers**, keep them opted in for **14 continuous days** (4/12 so far).
- [ ] Ship only crash/UX fixes during the clock; use Internal testing for billing work.
- [ ] Apply for production access; publish the free build.
- [ ] Set up RevenueCat → Play RTDN so refunds revoke Pro automatically.

## Before you submit (store assets)
- [ ] Make the **privacy policy public**: open the published URL → **Share** menu → publish.
- [ ] Replace `REPLACE_WITH_YOUR_EMAIL` in the privacy policy with your contact email.
- [ ] Capture **2–8 phone screenshots** on your device (live game, box score + game
      leaders, MVP/leaders, team season stats, seasons list).

## Remaining steps (Play Console)
1. play.google.com/console → create **Individual** account → pay **$25** → finish ID verification.
2. **Create app**: Name `DimeSheet`, App, Free.
3. Complete **"Set up your app"**: App access (all open) · Ads declaration · Content rating
   questionnaire · Target audience · **Data safety** · Privacy policy URL.
   - Free build before monetization: “No data collected” is still accurate.
   - Once RevenueCat/Play Billing ships, declare purchase history.
   - Once AdMob ships, also declare device/ad ID, approximate location, and ad
     interactions. Never submit “No data collected” with ads. See `PRO-SETUP.md` §6.
   - Once live share ships, declare **App activity → other user-generated content**
     (the optional public scoreboard). See `docs/FIREBASE-SETUP.md` §10.
4. **Store listing**: app name + short + full description (from `docs/play-store-listing.md`),
   512×512 icon, feature graphic, phone screenshots.
5. **Production → Create new release** → opt in to **Play App Signing** →
   upload `DimeSheet-release.aab` → release notes → **Save → Review → Roll out to Production**.
6. First review (new account) can take a few days to ~2 weeks.

## To rebuild the AAB later (after code changes)
```
# Live share needs the Firebase + viewer env vars in .env.local first.
# Vite inlines them at build time; see docs/FIREBASE-SETUP.md.
npm run build
npx cap sync android
cd android
# JDK 21 required by Capacitor 8; ANDROID_HOME set
JAVA_HOME="C:/Users/Asus/.sdkman/candidates/java/21.0.13.1+2-tem" ./gradlew.bat bundleRelease
```
Bump `versionCode`/`versionName` in `android/app/build.gradle` for each new Play upload.
A build made without the Firebase env vars hides the **Share live** button.

## Also pending (unrelated to Play)
- Rename the project **folder** `pupspaba` → `DimeSheet` (run after closing the editor;
  it's locked while open): `Move-Item C:\Users\Asus\Projects\pupspaba C:\Users\Asus\Projects\DimeSheet`
