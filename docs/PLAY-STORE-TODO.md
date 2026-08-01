# DimeSheet — Google Play publishing (paused, resume anytime)

Status: **paused while Google verifies the developer account.** Everything below is
ready; pick up from "Remaining steps" when verification is done.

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

## Before you can submit (2 quick fixes)
- [ ] Make the **privacy policy public**: open the URL above → page **Share** menu → share/publish.
- [ ] Replace `REPLACE_WITH_YOUR_EMAIL` in the privacy policy with your contact email
      (ask Claude to bake it in + republish, or edit `docs/privacy-policy.html`).
- [ ] Capture **2–8 phone screenshots** on your device (live game, box score + game
      leaders, MVP/leaders, team season stats, seasons list).

## Remaining steps (Play Console)
1. play.google.com/console → create **Individual** account → pay **$25** → finish ID verification.
2. **Create app**: Name `DimeSheet`, App, Free.
3. Complete **"Set up your app"**: App access (all open) · No ads · Content rating
   questionnaire · Target audience · **Data safety = "No data collected"** · Privacy policy URL.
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
# JAVA_HOME=jdk-17, ANDROID_HOME set
./gradlew.bat bundleRelease
```
Bump `versionCode`/`versionName` in `android/app/build.gradle` for each new Play upload.

## Also pending (unrelated to Play)
- Rename the project **folder** `pupspaba` → `DimeSheet` (run after closing the editor;
  it's locked while open): `Move-Item C:\Users\Asus\Projects\pupspaba C:\Users\Asus\Projects\DimeSheet`
