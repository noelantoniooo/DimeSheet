import { describe, expect, it } from 'vitest'
import { computeStandings } from './standings'

const teamIds = ['a', 'b', 'c']

describe('computeStandings', () => {
  it('returns zeroed rows when no games have been played', () => {
    const rows = computeStandings(teamIds, [])
    expect(rows).toHaveLength(3)
    expect(rows[0]).toMatchObject({
      teamId: 'a',
      games: 0,
      wins: 0,
      losses: 0,
      diff: 0,
      winPct: 0,
      streak: '—',
    })
  })

  it('accumulates wins, points, differential, and streaks', () => {
    const rows = computeStandings(teamIds, [
      { homeTeamId: 'a', awayTeamId: 'b', homeScore: 80, awayScore: 70, order: 1 },
      { homeTeamId: 'b', awayTeamId: 'c', homeScore: 60, awayScore: 75, order: 2 },
      { homeTeamId: 'a', awayTeamId: 'c', homeScore: 90, awayScore: 85, order: 3 },
    ])

    expect(rows.map((r) => r.teamId)).toEqual(['a', 'c', 'b'])

    const a = rows.find((r) => r.teamId === 'a')!
    expect(a).toMatchObject({
      games: 2,
      wins: 2,
      losses: 0,
      pointsFor: 170,
      pointsAgainst: 155,
      diff: 15,
      winPct: 1,
      streak: 'W2',
    })

    const b = rows.find((r) => r.teamId === 'b')!
    expect(b).toMatchObject({ games: 2, wins: 0, losses: 2, diff: -25, streak: 'L2' })

    const c = rows.find((r) => r.teamId === 'c')!
    expect(c).toMatchObject({ games: 2, wins: 1, losses: 1, streak: 'L1' })
  })

  it('ignores games involving unknown teams', () => {
    const rows = computeStandings(teamIds, [
      { homeTeamId: 'a', awayTeamId: 'x', homeScore: 10, awayScore: 2 },
    ])
    expect(rows.every((r) => r.games === 0)).toBe(true)
  })
})
