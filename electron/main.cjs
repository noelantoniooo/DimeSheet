const { app, BrowserWindow, shell, ipcMain } = require('electron')
const path = require('path')
const fs = require('fs')
const os = require('os')
const crypto = require('crypto')

// =====================================================================
// DESKTOP ACTIVATION (one-time, offline)
// This gate only exists in the compiled Windows desktop build.
// Mobile/web builds are unaffected.
// =====================================================================

// Change this to anything only you know. It is the secret used to derive
// per-machine activation keys. Do not ship it in a public repo if you want
// it to stay secret; for a personal/trusted-circle build it is fine here.
const ACTIVATION_SALT = 'dimesheet-desktop-v1-2026-secret-only-dev-knows'

function getAppDataDir() {
  return app.getPath('userData') // e.g. C:\Users\<User>\AppData\Roaming\DimeSheet
}

function getActivationPath() {
  return path.join(getAppDataDir(), 'activation.json')
}

/** Stable device code derived from hostname + system info. */
function machineFingerprint() {
  const parts = [
    os.hostname(),
    os.platform(),
    os.arch(),
    os.release(),
    os.cpus ? String(os.cpus().length) : '0',
  ]
  return crypto.createHash('sha256').update(parts.join('|')).digest('hex')
}

/** The activation key expected for a given device code. */
function expectedKey(deviceCode) {
  return crypto
    .createHash('sha256')
    .update(ACTIVATION_SALT + '|' + deviceCode)
    .digest('hex')
    .substring(0, 24)
    .toUpperCase()
}

function isActivated() {
  try {
    const data = JSON.parse(fs.readFileSync(getActivationPath(), 'utf8'))
    return data.activated === true && data.deviceCode === machineFingerprint()
  } catch (_) {
    return false
  }
}

function saveActivation() {
  const dir = getAppDataDir()
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(
    getActivationPath(),
    JSON.stringify({
      activated: true,
      deviceCode: machineFingerprint(),
      activatedAt: Date.now(),
    }),
    'utf8',
  )
}

let mainWin = null
let activationWin = null

function createActivationWindow() {
  activationWin = new BrowserWindow({
    width: 460,
    height: 420,
    minWidth: 440,
    minHeight: 380,
    backgroundColor: '#0d0e12',
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'icon.png'),
    title: 'Activate DimeSheet',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  })
  activationWin.loadFile(path.join(__dirname, 'activation.html'))
  activationWin.setResizable(false)
  activationWin.on('closed', () => { activationWin = null })
}

function createMainWindow() {
  mainWin = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 380,
    minHeight: 600,
    backgroundColor: '#0d0e12',
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'icon.png'),
    title: 'DimeSheet',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  })
  mainWin.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  mainWin.webContents.on('did-finish-load', () => console.log('[electron] renderer loaded'))
  mainWin.webContents.on('did-fail-load', (_e, code, desc, url) =>
    console.log('[electron] renderer FAILED', code, desc, url),
  )
  mainWin.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http')) shell.openExternal(url)
    return { action: 'deny' }
  })
  mainWin.on('closed', () => { mainWin = null })
}

ipcMain.handle('get-machine-id', () => machineFingerprint())
ipcMain.handle('verify-key', (_e, key) => {
  if (typeof key !== 'string') return false
  return key.trim() === expectedKey(machineFingerprint())
})
ipcMain.handle('activate', () => {
  saveActivation()
  if (activationWin) activationWin.close()
  createMainWindow()
})

app.whenReady().then(() => {
  if (isActivated()) {
    createMainWindow()
  } else {
    createActivationWindow()
  }
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      if (isActivated()) {
        createMainWindow()
      } else {
        createActivationWindow()
      }
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
