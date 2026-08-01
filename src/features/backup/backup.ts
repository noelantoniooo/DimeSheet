import { db } from '../../db/schema'
import { saveFile } from '../../lib/download'
import type {
  AppSettings,
  Game,
  GameRosterEntry,
  Player,
  Season,
  StatEvent,
  Team,
  TimeoutEntry,
} from '../../db/types'

// Full-database backup as a single portable JSON file. This is how a league is
// moved between devices (laptop → laptop, or to the phone/desktop app): Export
// writes everything to one file; Restore replaces this device's data with it.

interface BackupData {
  seasons: Season[]
  teams: Team[]
  players: Player[]
  games: Game[]
  gameRoster: GameRosterEntry[]
  events: StatEvent[]
  timeouts: TimeoutEntry[]
  settings: AppSettings[]
}

export interface BackupFile {
  app: string
  version: number
  exportedAt: string
  data: Partial<BackupData>
}

export async function exportAll(): Promise<BackupFile> {
  const [seasons, teams, players, games, gameRoster, events, timeouts, settings] =
    await Promise.all([
      db.seasons.toArray(),
      db.teams.toArray(),
      db.players.toArray(),
      db.games.toArray(),
      db.gameRoster.toArray(),
      db.events.toArray(),
      db.timeouts.toArray(),
      db.settings.toArray(),
    ])
  return {
    app: 'dimesheet',
    version: 2,
    exportedAt: new Date().toISOString(),
    data: { seasons, teams, players, games, gameRoster, events, timeouts, settings },
  }
}

export async function downloadBackup(backup: BackupFile): Promise<void> {
  const json = JSON.stringify(backup, null, 2)
  await saveFile(
    `dimesheet-backup-${backup.exportedAt.slice(0, 10)}.json`,
    json,
    'application/json',
  )
}

/** Small summary for confirming a file before restoring it. */
export function backupSummary(b: BackupFile): string {
  const d = b.data
  return `${d.seasons?.length ?? 0} season(s), ${d.teams?.length ?? 0} team(s), ${
    d.players?.length ?? 0
  } player(s), ${d.games?.length ?? 0} game(s)`
}

export function parseBackup(text: string): BackupFile {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('That file is not valid JSON.')
  }
  const b = parsed as BackupFile
  if (!b || b.app !== 'dimesheet' || typeof b.data !== 'object') {
    throw new Error('That does not look like a DimeSheet backup file.')
  }
  return b
}

/** Wipe every table — a full factory reset of the app's local data. */
export async function resetAllData(): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.seasons,
      db.teams,
      db.players,
      db.games,
      db.gameRoster,
      db.events,
      db.timeouts,
      db.settings,
    ],
    async () => {
      await Promise.all([
        db.seasons.clear(),
        db.teams.clear(),
        db.players.clear(),
        db.games.clear(),
        db.gameRoster.clear(),
        db.events.clear(),
        db.timeouts.clear(),
        db.settings.clear(),
      ])
    },
  )
}

/** Replace ALL local data with the backup's contents. */
export async function restoreAll(backup: BackupFile): Promise<void> {
  const d = backup.data
  await db.transaction(
    'rw',
    [
      db.seasons,
      db.teams,
      db.players,
      db.games,
      db.gameRoster,
      db.events,
      db.timeouts,
      db.settings,
    ],
    async () => {
      await Promise.all([
        db.seasons.clear(),
        db.teams.clear(),
        db.players.clear(),
        db.games.clear(),
        db.gameRoster.clear(),
        db.events.clear(),
        db.timeouts.clear(),
        db.settings.clear(),
      ])
      if (d.seasons?.length) await db.seasons.bulkAdd(d.seasons)
      if (d.teams?.length) await db.teams.bulkAdd(d.teams)
      if (d.players?.length) await db.players.bulkAdd(d.players)
      if (d.games?.length) await db.games.bulkAdd(d.games)
      if (d.gameRoster?.length) await db.gameRoster.bulkAdd(d.gameRoster)
      if (d.events?.length) await db.events.bulkAdd(d.events)
      if (d.timeouts?.length) await db.timeouts.bulkAdd(d.timeouts)
      if (d.settings?.length) await db.settings.bulkAdd(d.settings)
    },
  )
}
