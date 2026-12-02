// Integration tests for the delete cascades. Dexie needs an IndexedDB
// implementation in Node, so fake-indexeddb/auto is imported first.
import 'fake-indexeddb/auto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { db } from './schema'
import {
  deleteGame,
  deletePlayer,
  deleteSeason,
  deleteTeam,
} from './repo'
import type {
  Game,
  GameRosterEntry,
  Player,
  Season,
  StatEvent,
  Team,
  TimeoutEntry,
} from './types'

const seasonA: Season = { id: 'sA', name: 'Season A', createdAt: 1 }
const seasonB: Season = { id: 'sB', name: 'Season B', createdAt: 2 }

const teamA1: Team = { id: 'tA1', seasonId: 'sA', name: 'Alpha', createdAt: 1 }
const teamA2: Team = { id: 'tA2', seasonId: 'sA', name: 'Beta', createdAt: 2 }
const teamB1: Team = { id: 'tB1', seasonId: 'sB', name: 'Gamma', createdAt: 3 }

const playerA1: Player = {
  id: 'pA1',
  teamId: 'tA1',
  surname: 'One',
  firstName: 'Alpha',
  jersey: '1',
  createdAt: 1,
}
const playerA2: Player = {
  id: 'pA2',
  teamId: 'tA2',
  surname: 'Two',
  firstName: 'Beta',
  jersey: '2',
  createdAt: 2,
}
const playerB1: Player = {
  id: 'pB1',
  teamId: 'tB1',
  surname: 'Three',
  firstName: 'Gamma',
  jersey: '3',
  createdAt: 3,
}

function game(
  id: string,
  seasonId: string,
  homeTeamId: string,
  awayTeamId: string,
): Game {
  return {
    id,
    seasonId,
    homeTeamId,
    awayTeamId,
    date: '2026-01-01',
    status: 'final',
    currentPeriod: 'Q4',
    foulThreshold: 5,
    createdAt: Number(id.replace(/\D/g, '')) || 1,
    finishedAt: 1,
  }
}

function event(
  id: string,
  gameId: string,
  teamId: string,
  playerId: string,
  points = 2,
): StatEvent {
  return {
    id,
    gameId,
    teamId,
    playerId,
    period: 'Q1',
    type: points === 3 ? 'PT3' : points === 1 ? 'PT1' : 'PT2',
    points,
    ts: Number(id.replace(/\D/g, '')) || 1,
  }
}

async function seed() {
  await db.seasons.bulkAdd([seasonA, seasonB])
  await db.teams.bulkAdd([teamA1, teamA2, teamB1])
  await db.players.bulkAdd([playerA1, playerA2, playerB1])

  const g1 = game('g1', 'sA', 'tA1', 'tA2')
  const g2 = game('g2', 'sA', 'tA2', 'tA1')
  const g3 = game('g3', 'sB', 'tB1', 'tB1')
  await db.games.bulkAdd([g1, g2, g3])

  const roster: GameRosterEntry[] = [
    { id: 'r1', gameId: 'g1', teamId: 'tA1', playerId: 'pA1', onCourt: true },
    { id: 'r2', gameId: 'g1', teamId: 'tA2', playerId: 'pA2', onCourt: true },
    { id: 'r3', gameId: 'g3', teamId: 'tB1', playerId: 'pB1', onCourt: true },
  ]
  await db.gameRoster.bulkAdd(roster)

  await db.events.bulkAdd([
    event('e1', 'g1', 'tA1', 'pA1', 2),
    event('e2', 'g1', 'tA2', 'pA2', 3),
    event('e3', 'g2', 'tA1', 'pA1', 1),
    event('e4', 'g3', 'tB1', 'pB1', 2),
  ])

  const timeouts: TimeoutEntry[] = [
    { id: 'to1', gameId: 'g1', teamId: 'tA1', period: 'Q1', ts: 1 },
    { id: 'to2', gameId: 'g3', teamId: 'tB1', period: 'Q1', ts: 2 },
  ]
  await db.timeouts.bulkAdd(timeouts)
}

beforeEach(async () => {
  await db.delete()
  await db.open()
  await seed()
})

afterAll(async () => {
  await db.delete()
  db.close()
})

describe('deleteGame', () => {
  it('removes the game, roster, events, and timeouts for that game only', async () => {
    await deleteGame('g1')

    expect(await db.games.get('g1')).toBeUndefined()
    expect(await db.events.where('gameId').equals('g1').count()).toBe(0)
    expect(await db.gameRoster.where('gameId').equals('g1').count()).toBe(0)
    expect(await db.timeouts.where('gameId').equals('g1').count()).toBe(0)

    // Other games and their stats are untouched.
    expect(await db.games.get('g2')).toBeDefined()
    expect(await db.events.where('gameId').equals('g2').count()).toBe(1)

    // Player season totals are derived from events, so the deleted game's
    // points disappear when the events do.
    const remaining = await db.events.toArray()
    expect(remaining.reduce((sum, e) => sum + e.points, 0)).toBe(3)
  })
})

describe('deletePlayer', () => {
  it('removes the player, their roster entries, and their stat events', async () => {
    await deletePlayer('pA1')

    expect(await db.players.get('pA1')).toBeUndefined()
    expect(await db.gameRoster.where('playerId').equals('pA1').count()).toBe(0)
    expect(await db.events.where('playerId').equals('pA1').count()).toBe(0)

    // Other players' data stays intact.
    expect(await db.players.get('pA2')).toBeDefined()
    expect(await db.events.where('playerId').equals('pA2').count()).toBe(1)
  })
})

describe('deleteTeam', () => {
  it('removes the team, its players, and games it played in', async () => {
    await deleteTeam('tA1')

    expect(await db.teams.get('tA1')).toBeUndefined()
    expect(await db.players.where('teamId').equals('tA1').count()).toBe(0)
    expect(await db.games.get('g1')).toBeUndefined()
    expect(await db.games.get('g2')).toBeUndefined()
    expect(await db.events.where('teamId').equals('tA1').count()).toBe(0)

    // The unrelated season/game/team are untouched.
    expect(await db.teams.get('tB1')).toBeDefined()
    expect(await db.games.get('g3')).toBeDefined()
    expect(await db.events.where('gameId').equals('g3').count()).toBe(1)
  })
})

describe('deleteSeason', () => {
  it('removes only the selected season and everything under it', async () => {
    await deleteSeason('sA')

    expect(await db.seasons.get('sA')).toBeUndefined()
    expect(await db.teams.where('seasonId').equals('sA').count()).toBe(0)
    expect(await db.players.where('teamId').equals('tA1').count()).toBe(0)
    expect(await db.players.where('teamId').equals('tA2').count()).toBe(0)
    expect(await db.games.where('seasonId').equals('sA').count()).toBe(0)
    expect(await db.events.where('gameId').equals('g1').count()).toBe(0)
    expect(await db.events.where('gameId').equals('g2').count()).toBe(0)
    expect(await db.timeouts.where('gameId').equals('g1').count()).toBe(0)

    // Another season is not affected.
    expect(await db.seasons.get('sB')).toBeDefined()
    expect(await db.teams.get('tB1')).toBeDefined()
    expect(await db.players.get('pB1')).toBeDefined()
    expect(await db.games.get('g3')).toBeDefined()
    expect(await db.events.where('gameId').equals('g3').count()).toBe(1)
  })
})
