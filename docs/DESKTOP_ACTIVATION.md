# DimeSheet Desktop — One-Time Activation Key

Purpose: Let you give the compiled Windows desktop app to trusted people while preventing casual sharing. Mobile (Android) is **not affected** — this is desktop-only.

---

## How it works

When someone runs `DimeSheet.exe` for the **very first time**:

1. The app shows an **activation window** before the main app loads.
2. That window displays their **Device ID** — a code generated from their computer name + system info.
3. They send you that Device ID.
4. You generate an activation key from it (see below) and send it back.
5. They enter the key once. After that, the app unlocks permanently on that machine.

Subsequent launches skip the gate and go straight to the app.

---

## Where the trusted user finds their Device ID

**It appears automatically on the first screen they see after launching `DimeSheet.exe`.**

```
┌─────────────────────────────────────┐
│   🏀  Activate DimeSheet            │
│                                     │
│   This desktop copy needs a one-    │
│   time activation key. Send the     │
│   Device ID below to the developer  │
│   to receive your key.              │
│                                     │
│   Device ID                         │
│   ┌─────────────────────────────┐   │
│   │ 35b08861dbd1622b70...       │   │
│   └─────────────────────────────┘   │
│   [Copy Device ID]                  │
│                                     │
│   Activation Key                    │
│   ┌─────────────────────────────┐   │
│   │                             │   │
│   └─────────────────────────────┘   │
│                                     │
│         [Activate]                  │
└─────────────────────────────────────┘
```

The Device ID is shown in a text box with a **Copy** button next to it. They copy it and send it to you (email, message, etc.).

---

## How you generate their activation key

Run this on your computer (Node.js), paste their Device ID:

```bash
node -e "
const crypto = require('crypto');
const salt = 'dimesheet-desktop-v1-2026-secret-only-dev-knows';
const deviceCode = 'PASTE_THEIR_DEVICE_ID_HERE';
const key = crypto.createHash('sha256').update(salt + '|' + deviceCode).digest('hex').substring(0, 24).toUpperCase();
console.log('Key:', key);
"
```

Send them the 24-character key (e.g. `9AD87DE00E02EBBA817D7826`).

They paste it into the **Activation Key** field and click **Activate**. The app opens and will never ask again on that computer.

---

## Important notes

- **One key per computer.** The key is tied to their machine fingerprint. If they move the app to a different PC, it generates a different Device ID and needs a new key.
- **The activation is stored locally** in the user's app data folder (`%APPDATA%\DimeSheet\activation.json`). If they delete that file, the gate reappears.
- **Change the secret salt.** Before giving out keys, edit `ACTIVATION_SALT` in `electron/main.cjs` to something only you know. The salt is used to derive keys, so if someone knows the salt they could generate keys themselves.
- **This stops casual sharing, not determined reverse-engineering.** It is a speed bump for trusted-circle distribution, not professional DRM.

---

## Files involved (desktop only)

| File | Role |
|------|------|
| `electron/main.cjs` | Activation gate logic, key verification, saves activation status |
| `electron/preload.cjs` | Secure bridge between activation HTML and Electron |
| `electron/activation.html` | The first-run activation UI screen |
| `docs/DESKTOP_ACTIVATION.md` | This document |

Mobile files are unchanged — no activation on Android.

---

## Release file to share

Give trusted people this zip:

```
release/desktop/DimeSheet-win-x64.zip
```

They unzip it and run `DimeSheet.exe`.
