import type { ID } from '../../db/types'

export interface FinalGameResult {
  homeTeamId: ID
  awayTeamId: ID
  homeScore: number
  awayScore: number
  /** Chronological order is supplied by the caller; ties keep insertion order. */
  order?: number
}

export interface StandingRow {
  teamId: ID
  games: number
  wins: number
  losses: number
  ties: number
  pointsFor: number
  pointsAgainst: number
  diff: number
  winPct: number
  streak: string
}

/**
 * Build league standings from final-game scores. Pure so it can be tested and
 * reused by the season report PDF later.
 */
export function computeStandings(
  teamIds: ID[],
  results: FinalGameResult[],
): StandingRow[] {
  const rows = new Map<ID, StandingRow>()
  const outcomes = new Map<ID, ('W' | 'L' | 'T')[]>()

  for (const teamId of teamIds) {
    rows.set(teamId, {
      teamId,
      games: 0,
      wins: 0,
      losses: 0,
      ties: 0,
      pointsFor: 0,
      pointsAgainst: 0,
      diff: 0,
      winPct: 0,
      streak: '—',
    })
    outcomes.set(teamId, [])
  }

  const ordered = [...results].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))

  for (const game of ordered) {
    const home = rows.get(game.homeTeamId)
    const away = rows.get(game.awayTeamId)
    if (!home || !away) continue

    home.games += 1
    away.games += 1
    home.pointsFor += game.homeScore
    home.pointsAgainst += game.awayScore
    away.pointsFor += game.awayScore
    away.pointsAgainst += game.homeScore

    if (game.homeScore > game.awayScore) {
      home.wins += 1
      away.losses += 1
      outcomes.get(game.homeTeamId)?.push('W')
      outcomes.get(game.awayTeamId)?.push('L')
    } else if (game.awayScore > game.homeScore) {
      away.wins += 1
      home.losses += 1
      outcomes.get(game.homeTeamId)?.push('L')
      outcomes.get(game.awayTeamId)?.push('W')
    } else {
      home.ties += 1
      away.ties += 1
      outcomes.get(game.homeTeamId)?.push('T')
      outcomes.get(game.awayTeamId)?.push('T')
    }
  }

  for (const row of rows.values()) {
    row.diff = row.pointsFor - row.pointsAgainst
    row.winPct = row.games ? row.wins / row.games : 0
    row.streak = trailingStreak(outcomes.get(row.teamId) ?? [])
  }

  return [...rows.values()].sort(
    (a, b) =>
      b.winPct - a.winPct ||
      b.wins - a.wins ||
      b.diff - a.diff ||
      b.pointsFor - a.pointsFor,
  )
}

function trailingStreak(outcomes: ('W' | 'L' | 'T')[]): string {
  if (outcomes.length === 0) return '—'
  const last = outcomes[outcomes.length - 1]
  let count = 1
  for (let i = outcomes.length - 2; i >= 0; i -= 1) {
    if (outcomes[i] !== last) break
    count += 1
  }
  return `${last}${count}`
}
