import { describe, expect, it } from 'vitest'
import {
  buildLiveSnapshot,
  hashPin,
  makeRoomCode,
  normalizeCode,
  validPin,
  type SnapshotInput,
} from './liveShare'

function input(overrides: Partial<SnapshotInput> = {}): SnapshotInput {
  return {
    leagueName: 'Barangay League',
    status: 'live',
    period: 'Q3',
    showNames: false,
    home: { name: 'Tigers', score: 58, fouls: 4, timeouts: 2 },
    away: { name: 'Eagles', score: 54, fouls: 7, timeouts: 1 },
    leaders: [
      { side: 'home', jersey: '23', name: 'Santos, Miguel', pts: 18 },
      { side: 'home', jersey: '11', name: 'Cruz, Ana', pts: 14 },
      { side: 'home', jersey: '7', name: 'Reyes, Jo', pts: 11 },
      { side: 'home', jersey: '4', name: 'Lim, Kai', pts: 9 },
      { side: 'away', jersey: '9', name: 'Diaz, Sam', pts: 16 },
      { side: 'away', jersey: '2', name: 'Tan, Bea', pts: 0 },
      { side: 'away', jersey: '5', name: 'Go, Luis', pts: 12 },
      { side: 'away', jersey: '8', name: 'Yu, Pat', pts: 10 },
    ],
    now: 1_700_000_000_000,
    ...overrides,
  }
}

describe('room codes', () => {
  it('creates six characters from the unambiguous alphabet', () => {
    for (let i = 0; i < 100; i += 1) {
      expect(makeRoomCode()).toMatch(/^[2-9A-HJKMNP-TV-Z]{6}$/)
    }
  })

  it('is deterministic with a supplied random source', () => {
    expect(makeRoomCode(() => 0)).toBe('222222')
    expect(makeRoomCode(() => 0.999999)).toBe('ZZZZZZ')
  })

  it('normalizes user input', () => {
    expect(normalizeCode(' 7kq-2m9 ')).toBe('7KQ2M9')
    expect(normalizeCode('abcd')).toBe('ABCD')
  })
})

describe('buildLiveSnapshot', () => {
  it('omits player names by default and caps leaders at three per team', () => {
    const snapshot = buildLiveSnapshot(input())
    expect(snapshot.schema).toBe(1)
    expect(snapshot.game.home.name).toBe('Tigers')
    expect(snapshot.game.home.score).toBe(58)
    expect(snapshot.game.updatedAt).toBe(1_700_000_000_000)
    expect(snapshot.leaders).toHaveLength(6)
    expect(snapshot.leaders.every((l) => l.name === undefined)).toBe(true)
    expect(snapshot.leaders.filter((l) => l.side === 'home')).toHaveLength(3)
    expect(snapshot.leaders[0].pts).toBeGreaterThanOrEqual(snapshot.leaders[2].pts)
    expect(snapshot.leaders.some((l) => l.jersey === '4')).toBe(false)
    expect(snapshot.leaders.some((l) => l.jersey === '2')).toBe(false)
  })

  it('includes names only when explicitly enabled', () => {
    const snapshot = buildLiveSnapshot(input({ showNames: true }))
    expect(snapshot.leaders[0].name).toBe('Santos, Miguel')
  })

  it('sanitizes numbers, whitespace, and missing values', () => {
    const snapshot = buildLiveSnapshot(
      input({
        leagueName: '   ',
        period: '',
        home: { name: '  ', score: -4, fouls: 2.6, timeouts: Number.NaN },
        away: { name: 'Eagles', score: 54, fouls: 7, timeouts: 1 },
        leaders: [{ side: 'home', jersey: ' 23 ', name: '  A   B ', pts: 0 }],
      }),
    )
    expect(snapshot.league.name).toBe('DimeSheet')
    expect(snapshot.game.home.name).toBe('Home')
    expect(snapshot.game.home.score).toBe(0)
    expect(snapshot.game.home.fouls).toBe(3)
    expect(snapshot.game.home.timeouts).toBe(0)
    expect(snapshot.game.period).toBe('Q1')
    expect(snapshot.leaders).toEqual([])
  })
})

describe('PIN', () => {
  it('accepts only four digits', () => {
    expect(validPin('1234')).toBe(true)
    expect(validPin('123')).toBe(false)
    expect(validPin('12a4')).toBe(false)
  })

  it('hashes deterministically without storing the PIN', async () => {
    const a = await hashPin('1234')
    const b = await hashPin('1234')
    expect(a).toBe(b)
    expect(a).toMatch(/^[0-9a-f]{64}$/)
    expect(a).not.toContain('1234')
    expect(await hashPin('4321')).not.toBe(a)
  })
})
