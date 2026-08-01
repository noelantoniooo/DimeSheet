import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/schema'
import type { AppSettings } from '../../db/types'

/** Built-in brand maroon; used when the user hasn't picked a custom accent. */
export const DEFAULT_ACCENT = '#7a1230'

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'app',
  leagueName: 'DimeSheet',
  themeMode: 'system',
  defaultFoulThreshold: 5,
  timeoutsPerQuarter: 2,
  quarters: 4,
  maxFoulsPerPlayer: 5,
  enableSubstitutions: false,
}

/** Live settings, always returned fully-populated (stored row merged over defaults). */
export function useSettings(): AppSettings {
  const stored = useLiveQuery(() => db.settings.get('app'), [])
  return { ...DEFAULT_SETTINGS, ...(stored ?? {}) }
}

export async function saveSettings(patch: Partial<AppSettings>): Promise<void> {
  const existing = (await db.settings.get('app')) ?? DEFAULT_SETTINGS
  await db.settings.put({ ...DEFAULT_SETTINGS, ...existing, ...patch, id: 'app' })
}
