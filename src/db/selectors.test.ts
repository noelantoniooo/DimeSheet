import { describe, it, expect } from 'vitest'
import type { Period, StatEvent, StatType } from './types'
import { POINTS_BY_TYPE } from './types'
import {
  aggregateBox,
  boxLineFor,
  efficiency,
  inBonus,
  leaderboard,
  playByPlay,
  seasonAggregate,
  teamFoulsInPeriod,
  teamScore,
} from './selectors'

// Tiny event factory to keep the tests readable.
let seq = 0
function ev(
  type: StatType,
  playerId: string,
  teamId: string,
  opts: { gameId?: string; period?: Period } = {},
): StatEvent {
  seq += 1
  return {
    id: `e${seq}`,
    gameId: opts.gameId ?? 'g1',
    teamId,
    playerId,
    period: opts.period ?? 'Q1',
    type,
    points: POINTS_BY_TYPE[type],
    ts: seq,
  }
}

describe('boxLineFor', () => {
  it('accumulates points, shooting splits, and counting stats', () => {
    const events = [
      ev('PT2', 'p1', 't1'),
      ev('PT3', 'p1', 't1'),
      ev('PT1', 'p1', 't1'),
      ev('REB', 'p1', 't1'),
      ev('AST', 'p1', 't1'),
      ev('STL', 'p1', 't1'),
      ev('BLK', 'p1', 't1'),
      ev('TO', 'p1', 't1'),
      ev('FOUL', 'p1', 't1'),
      ev('PT2', 'p2', 't1'), // different player, must be ignored
    ]
    const line = boxLineFor(events, 'p1')
    expect(line.pts).toBe(6) // 2 + 3 + 1
    expect(line.twoM).toBe(1)
    expect(line.threeM).toBe(1)
    expect(line.ftm).toBe(1)
    expect(line.fgm).toBe(2) // 2M + 3M, FT excluded
    expect(line.reb).toBe(1)
    expect(line.ast).toBe(1)
    expect(line.stl).toBe(1)
    expect(line.blk).toBe(1)
    expect(line.to).toBe(1)
    expect(line.pf).toBe(1)
  })
})

describe('aggregateBox', () => {
  it('produces one line per player', () => {
    const events = [
      ev('PT2', 'p1', 't1'),
      ev('PT2', 'p2', 't1'),
      ev('REB', 'p2', 't1'),
    ]
    const box = aggregateBox(events)
    expect(box.size).toBe(2)
    expect(box.get('p1')!.pts).toBe(2)
    expect(box.get('p2')!.pts).toBe(2)
    expect(box.get('p2')!.reb).toBe(1)
  })
})

describe('teamScore', () => {
  it('sums only the given team’s points', () => {
    const events = [
      ev('PT3', 'p1', 'home'),
      ev('PT2', 'p2', 'home'),
      ev('PT2', 'p3', 'away'),
      ev('REB', 'p1', 'home'), // no points
    ]
    expect(teamScore(events, 'home')).toBe(5)
    expect(teamScore(events, 'away')).toBe(2)
  })
})

describe('teamFoulsInPeriod + inBonus', () => {
  it('counts fouls per team per period and flags bonus', () => {
    const events = [
      ev('FOUL', 'p1', 'home', { period: 'Q1' }),
      ev('FOUL', 'p2', 'home', { period: 'Q1' }),
      ev('FOUL', 'p3', 'home', { period: 'Q2' }), // different period
      ev('FOUL', 'p9', 'away', { period: 'Q1' }),
      ev('PT2', 'p1', 'home', { period: 'Q1' }), // not a foul
    ]
    expect(teamFoulsInPeriod(events, 'home', 'Q1')).toBe(2)
    expect(teamFoulsInPeriod(events, 'home', 'Q2')).toBe(1)
    expect(teamFoulsInPeriod(events, 'away', 'Q1')).toBe(1)
    expect(inBonus(2, 5)).toBe(false)
    expect(inBonus(5, 5)).toBe(true)
    expect(inBonus(6, 5)).toBe(true)
  })
})

describe('efficiency', () => {
  it('is PTS + REB + AST + STL + BLK − TO', () => {
    const line = boxLineFor(
      [
        ev('PT2', 'p1', 't1'), // 2 pts
        ev('REB', 'p1', 't1'),
        ev('AST', 'p1', 't1'),
        ev('TO', 'p1', 't1'),
      ],
      'p1',
    )
    expect(efficiency(line)).toBe(2 + 1 + 1 - 1)
  })
})

describe('seasonAggregate + leaderboard', () => {
  it('totals across games, counts games played, and ranks', () => {
    const events = [
      // p1: two games
      ev('PT3', 'p1', 't1', { gameId: 'g1' }),
      ev('PT3', 'p1', 't1', { gameId: 'g2' }),
      ev('REB', 'p1', 't1', { gameId: 'g2' }),
      // p2: one game, more rebounds
      ev('REB', 'p2', 't1', { gameId: 'g1' }),
      ev('REB', 'p2', 't1', { gameId: 'g1' }),
      ev('REB', 'p2', 't1', { gameId: 'g1' }),
    ]
    const rows = seasonAggregate(events)
    const p1 = rows.get('p1')!
    expect(p1.pts).toBe(6)
    expect(p1.threeM).toBe(2)
    expect(p1.games).toBe(2)
    expect(p1.effPerGame).toBeCloseTo(p1.eff / 2)

    const rebLeaders = leaderboard(rows.values(), 'reb')
    expect(rebLeaders[0].playerId).toBe('p2') // 3 reb beats p1's 1
    const threeLeaders = leaderboard(rows.values(), 'threeM')
    expect(threeLeaders[0].playerId).toBe('p1')
  })
})

describe('playByPlay', () => {
  it('orders events newest-first', () => {
    const a = ev('PT2', 'p1', 't1')
    const b = ev('REB', 'p2', 't1')
    const c = ev('AST', 'p3', 't1')
    const feed = playByPlay([a, b, c])
    expect(feed.map((e) => e.id)).toEqual([c.id, b.id, a.id])
  })
})
