const { app, BrowserWindow, shell } = require('electron')
const path = require('path')

// The desktop shell: a native window that loads our built web app. The app
// itself (React + IndexedDB) runs exactly as it does in a browser, but as a
// standalone .exe with no address bar.
function createWindow() {
  const win = new BrowserWindow({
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

  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))

  // Load diagnostics (harmless in production; useful for verifying packaging).
  win.webContents.on('did-finish-load', () => console.log('[electron] renderer loaded'))
  win.webContents.on('did-fail-load', (_e, code, desc, url) =>
    console.log('[electron] renderer FAILED', code, desc, url),
  )

  // Open any external links in the user's real browser, not inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http')) shell.openExternal(url)
    return { action: 'deny' }
  })
}

app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
