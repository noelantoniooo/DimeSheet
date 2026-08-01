// Domain types for the DimeSheet stats app.
// The stat model is EVENT-SOURCED: every tap during a game is one immutable
// `StatEvent`. Box scores, team scores, team fouls, play-by-play, and Undo are
// all derived from these events — see src/db/selectors.ts (P1).

export type ID = string

export interface Season {
  id: ID
  name: string
  createdAt: number
}

export interface Team {
  id: ID
  seasonId: ID
  name: string
  createdAt: number
}

export interface Player {
  id: ID
  teamId: ID
  surname: string
  firstName: string
  jersey: string
  createdAt: number
}

export type GameStatus = 'setup' | 'live' | 'final'

/** Q1–Q4 then overtime periods OT1, OT2, … */
export type Period = 'Q1' | 'Q2' | 'Q3' | 'Q4' | `OT${number}`

export interface Game {
  id: ID
  seasonId: ID
  homeTeamId: ID
  awayTeamId: ID
  date: string // ISO yyyy-mm-dd
  venue?: string
  status: GameStatus
  currentPeriod: Period
  foulThreshold: number // team fouls per period that trigger BONUS/penalty (default 5)
  timeoutsPerQuarter?: number // timeouts each team gets per period
  quarters?: number // regulation periods before overtime (default 4)
  maxFouls?: number // personal fouls before a player fouls out (default 5)
  substitutions?: boolean // when true, only the 5 on-court players are tallied
  createdAt: number
  finishedAt?: number
}

/** One timeout charged to a team in a period (tracked separately from stats). */
export interface TimeoutEntry {
  id: ID
  gameId: ID
  teamId: ID
  period: Period
  ts: number
}

/** Global, league-wide configuration (a single row, id === 'app'). */
export interface AppSettings {
  id: 'app'
  leagueName: string
  logoDataUrl?: string
  accent?: string // custom accent hex; when unset the built-in brand maroon is used
  themeMode: 'system' | 'light' | 'dark' // light/dark override; 'system' follows the OS
  defaultFoulThreshold: number
  timeoutsPerQuarter: number
  quarters: number
  maxFoulsPerPlayer: number // personal fouls before a player fouls out
  enableSubstitutions: boolean // show only the 5 on-court players + a sub control
}

/** A player selected as active for a specific game (today's lineup). */
export interface GameRosterEntry {
  id: ID
  gameId: ID
  teamId: ID
  playerId: ID
  onCourt?: boolean // used only when the game runs in substitutions mode
}

/** The stat categories a single tap can record. */
export type StatType =
  | 'PT1' // made free throw (1)
  | 'PT2' // made 2-pointer
  | 'PT3' // made 3-pointer
  | 'REB'
  | 'AST'
  | 'STL'
  | 'BLK'
  | 'TO'
  | 'FOUL'
  | 'TECH' // technical foul — also counts as a personal + team foul

export interface StatEvent {
  id: ID
  gameId: ID
  teamId: ID
  playerId: ID
  period: Period
  type: StatType
  points: number // 1 | 2 | 3 for PT*, else 0
  ts: number // wall-clock timestamp; also defines play-by-play order
}

export const POINTS_BY_TYPE: Record<StatType, number> = {
  PT1: 1,
  PT2: 2,
  PT3: 3,
  REB: 0,
  AST: 0,
  STL: 0,
  BLK: 0,
  TO: 0,
  FOUL: 0,
  TECH: 0,
}
