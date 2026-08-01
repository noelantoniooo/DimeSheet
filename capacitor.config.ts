import type { CapacitorConfig } from '@capacitor/cli'

// Capacitor wraps the built web app (dist/) in a native Android shell.
const config: CapacitorConfig = {
  appId: 'com.dimesheet.app',
  appName: 'DimeSheet',
  webDir: 'dist',
}

export default config
