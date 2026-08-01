import Dexie, { type EntityTable } from 'dexie'
import type {
  Season,
  Team,
  Player,
  Game,
  GameRosterEntry,
  StatEvent,
  TimeoutEntry,
  AppSettings,
} from './types'

// The "very light" local database. Dexie is a thin wrapper over IndexedDB,
// which is built into every browser — so desktop and mobile run the exact
// same code, fully offline. Data is shared between devices in v1 via the
// JSON backup/restore feature (P7).
export class DimeSheetDB extends Dexie {
  seasons!: EntityTable<Season, 'id'>
  teams!: EntityTable<Team, 'id'>
  players!: EntityTable<Player, 'id'>
  games!: EntityTable<Game, 'id'>
  gameRoster!: EntityTable<GameRosterEntry, 'id'>
  events!: EntityTable<StatEvent, 'id'>
  timeouts!: EntityTable<TimeoutEntry, 'id'>
  settings!: EntityTable<AppSettings, 'id'>

  constructor() {
    super('dimesheet')
    this.version(1).stores({
      // Only indexed fields are listed; other fields are stored but unindexed.
      seasons: 'id, createdAt',
      teams: 'id, seasonId, createdAt',
      players: 'id, teamId, createdAt',
      games: 'id, seasonId, status, createdAt',
      gameRoster: 'id, gameId, teamId, playerId, [gameId+teamId]',
      events: 'id, gameId, playerId, teamId, ts, [gameId+period]',
    })
    // v2 adds league settings and per-game timeout tracking (existing tables
    // carry over unchanged).
    this.version(2).stores({
      settings: 'id',
      timeouts: 'id, gameId, [gameId+teamId+period]',
    })
  }
}

export const db = new DimeSheetDB()

/** Simple unique id (crypto.randomUUID is available in all modern browsers). */
export const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36)
