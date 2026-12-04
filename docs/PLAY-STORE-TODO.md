# DimeSheet — Google Play publishing

Status: **Closed testing at ₱60 paid.** The immediate priority is to switch the
listing to **Free**, refund real buyers, and finish the 12-tester / 14-day
requirement before applying for production. See `MONETIZATION-PLAN.md` §0.1.
Do **not** include billing or ads in the build used to unlock production.

---

## Files already prepared (in this repo)
| Item | Location |
|---|---|
| Signed release bundle (UPLOAD THIS) | `release/DimeSheet-release.aab` |
| Debug APK (sideload/testing) | `release/DimeSheet-debug.apk` |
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
- [ ] Play Console → **App pricing**: change **₱60 → Free** (one-way door).
- [ ] Refund real paid buyers and offer **Founding Pro** later (`PRO-SETUP.md` §2.4).
- [ ] Recruit **12 testers**, keep them opted in for **14 continuous days**.
- [ ] Ship only crash/UX fixes during the clock; use Internal testing for billing work.
- [ ] Apply for production access; publish the free build.
- [ ] Then follow `PRO-SETUP.md` for Pro products, RevenueCat, and ads.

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
4. **Store listing**: app name + short + full description (from `docs/play-store-listing.md`),
   512×512 icon, feature graphic, phone screenshots.
5. **Production → Create new release** → opt in to **Play App Signing** →
   upload `DimeSheet-release.aab` → release notes → **Save → Review → Roll out to Production**.
6. First review (new account) can take a few days to ~2 weeks.

## To rebuild the AAB later (after code changes)
```
npm run build
npx cap sync android
cd android
# JDK 21 required by Capacitor 8; ANDROID_HOME set
JAVA_HOME="C:/Users/Asus/.sdkman/candidates/java/21.0.13.1+2-tem" ./gradlew.bat bundleRelease
```
Bump `versionCode`/`versionName` in `android/app/build.gradle` for each new Play upload.

## Also pending (unrelated to Play)
- Rename the project **folder** `pupspaba` → `DimeSheet` (run after closing the editor;
  it's locked while open): `Move-Item C:\Users\Asus\Projects\pupspaba C:\Users\Asus\Projects\DimeSheet`
