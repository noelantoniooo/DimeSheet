// Pure, side-effect-free functions that DERIVE all stats from the event log.
// Because every stat tap is one StatEvent, these are the single source of truth
// for the box score, running scores, team fouls, leaders, and play-by-play.
// Keeping them pure makes them trivial to unit-test (see selectors.test.ts).

import type { ID, Period, StatEvent, StatType } from './types'

/** A single player's accumulated stat line. */
export interface BoxLine {
  playerId: ID
  pts: number
  reb: number
  ast: number
  stl: number
  blk: number
  to: number
  pf: number // personal fouls (includes technicals)
  tech: number // technical fouls (subset of pf)
  twoM: number // made 2-pointers
  threeM: number // made 3-pointers
  ftm: number // made free throws
  fgm: number // made field goals (2M + 3M)
}

export function emptyLine(playerId: ID): BoxLine {
  return {
    playerId,
    pts: 0,
    reb: 0,
    ast: 0,
    stl: 0,
    blk: 0,
    to: 0,
    pf: 0,
    tech: 0,
    twoM: 0,
    threeM: 0,
    ftm: 0,
    fgm: 0,
  }
}

/** Fold a single event into a box line (mutates and returns for efficiency). */
function applyEvent(line: BoxLine, e: StatEvent): BoxLine {
  switch (e.type) {
    case 'PT1':
      line.pts += 1
      line.ftm += 1
      break
    case 'PT2':
      line.pts += 2
      line.twoM += 1
      line.fgm += 1
      break
    case 'PT3':
      line.pts += 3
      line.threeM += 1
      line.fgm += 1
      break
    case 'REB':
      line.reb += 1
      break
    case 'AST':
      line.ast += 1
      break
    case 'STL':
      line.stl += 1
      break
    case 'BLK':
      line.blk += 1
      break
    case 'TO':
      line.to += 1
      break
    case 'FOUL':
      line.pf += 1
      break
    case 'TECH':
      line.pf += 1
      line.tech += 1
      break
  }
  return line
}

/** Box line for one player from a set of events. */
export function boxLineFor(events: StatEvent[], playerId: ID): BoxLine {
  const line = emptyLine(playerId)
  for (const e of events) {
    if (e.playerId === playerId) applyEvent(line, e)
  }
  return line
}

/** Box lines for every player present in the events, keyed by playerId. */
export function aggregateBox(events: StatEvent[]): Map<ID, BoxLine> {
  const map = new Map<ID, BoxLine>()
  for (const e of events) {
    let line = map.get(e.playerId)
    if (!line) {
      line = emptyLine(e.playerId)
      map.set(e.playerId, line)
    }
    applyEvent(line, e)
  }
  return map
}

/** Sum a set of box lines into a single total line. */
export function sumLines(lines: BoxLine[]): BoxLine {
  const total = emptyLine('total')
  for (const l of lines) {
    total.pts += l.pts
    total.reb += l.reb
    total.ast += l.ast
    total.stl += l.stl
    total.blk += l.blk
    total.to += l.to
    total.pf += l.pf
    total.tech += l.tech
    total.twoM += l.twoM
    total.threeM += l.threeM
    total.ftm += l.ftm
    total.fgm += l.fgm
  }
  return total
}

/** Total points scored by a team. */
export function teamScore(events: StatEvent[], teamId: ID): number {
  let pts = 0
  for (const e of events) if (e.teamId === teamId) pts += e.points
  return pts
}

/** Number of team fouls committed by a team within a given period. */
export function teamFoulsInPeriod(
  events: StatEvent[],
  teamId: ID,
  period: Period,
): number {
  let n = 0
  for (const e of events) {
    if (
      (e.type === 'FOUL' || e.type === 'TECH') &&
      e.teamId === teamId &&
      e.period === period
    )
      n += 1
  }
  return n
}

/** Personal fouls a player has committed (all periods) — for foul-out. */
export function playerFouls(events: StatEvent[], playerId: ID): number {
  let n = 0
  for (const e of events) {
    if ((e.type === 'FOUL' || e.type === 'TECH') && e.playerId === playerId) n += 1
  }
  return n
}

/** Whether a team-foul count has reached the BONUS/penalty threshold. */
export function inBonus(fouls: number, threshold: number): boolean {
  return fouls >= threshold
}

/** Simple, transparent efficiency rating used for the MVP ladder. */
export function efficiency(line: BoxLine): number {
  return line.pts + line.reb + line.ast + line.stl + line.blk - line.to
}

/** A season aggregate row: totals across games + games played + efficiency. */
export interface LeaderRow extends BoxLine {
  games: number
  eff: number
  effPerGame: number
}

/**
 * Aggregate a player's stats across ALL final-game events for a season.
 * `games` counts distinct games the player recorded at least one event in.
 */
export function seasonAggregate(events: StatEvent[]): Map<ID, LeaderRow> {
  const box = aggregateBox(events)
  const gameSets = new Map<ID, Set<ID>>()
  for (const e of events) {
    let set = gameSets.get(e.playerId)
    if (!set) {
      set = new Set<ID>()
      gameSets.set(e.playerId, set)
    }
    set.add(e.gameId)
  }

  const rows = new Map<ID, LeaderRow>()
  for (const [playerId, line] of box) {
    const games = gameSets.get(playerId)?.size ?? 0
    const eff = efficiency(line)
    rows.set(playerId, {
      ...line,
      games,
      eff,
      effPerGame: games ? eff / games : 0,
    })
  }
  return rows
}

/** Metric keys we build leaderboards for. */
export type LeaderMetric =
  | 'eff'
  | 'pts'
  | 'reb'
  | 'ast'
  | 'stl'
  | 'blk'
  | 'threeM'

/** Sorted leaderboard for a metric (descending), ties broken by efficiency. */
export function leaderboard(
  rows: Iterable<LeaderRow>,
  metric: LeaderMetric,
): LeaderRow[] {
  return [...rows]
    .filter((r) => r[metric] > 0)
    .sort((a, b) => b[metric] - a[metric] || b.eff - a.eff)
}

// ---------- Per-game (single game) category leaders ----------

/** Metrics that exist on a plain BoxLine (leaderboard 'eff' is derived). */
export type BoxMetric = Exclude<LeaderMetric, 'eff'>

export const GAME_LEADER_CATS: { metric: BoxMetric; label: string }[] = [
  { metric: 'pts', label: 'Points' },
  { metric: 'reb', label: 'Rebounds' },
  { metric: 'ast', label: 'Assists' },
  { metric: 'stl', label: 'Steals' },
  { metric: 'blk', label: 'Blocks' },
  { metric: 'threeM', label: '3-Pointers' },
]

export interface CatLeader {
  metric: BoxMetric
  label: string
  playerId: ID
  value: number
}

/** The top player in each category among a set of box lines (skips zeros). */
export function gameLeaders(lines: BoxLine[]): CatLeader[] {
  const out: CatLeader[] = []
  for (const c of GAME_LEADER_CATS) {
    let best: BoxLine | null = null
    for (const l of lines) {
      if (l[c.metric] > 0 && (!best || l[c.metric] > best[c.metric])) best = l
    }
    if (best) {
      out.push({
        metric: c.metric,
        label: c.label,
        playerId: best.playerId,
        value: best[c.metric],
      })
    }
  }
  return out
}

// ---------- Play-by-play ----------

const STAT_LABEL: Record<StatType, string> = {
  PT1: 'makes a free throw',
  PT2: 'scores 2',
  PT3: 'hits a 3',
  REB: 'grabs a rebound',
  AST: 'dishes an assist',
  STL: 'steals it',
  BLK: 'blocks a shot',
  TO: 'turns it over',
  FOUL: 'is called for a foul',
  TECH: 'is called for a TECHNICAL foul',
}

/** Per-game average of a numeric stat. */
export function perGame(row: LeaderRow, metric: LeaderMetric): number {
  return row.games ? row[metric] / row.games : 0
}

/** Human-readable play-by-play line, e.g. "#23 Santos hits a 3". */
export function describeEvent(e: StatEvent, playerLabel: string): string {
  return `${playerLabel} ${STAT_LABEL[e.type]}`
}

/** Events sorted newest-first, for the play-by-play feed. */
export function playByPlay(events: StatEvent[]): StatEvent[] {
  return [...events].sort((a, b) => b.ts - a.ts)
}
