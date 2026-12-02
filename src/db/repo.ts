// Write helpers (create/update/delete) for the local database. Keeping these
// here means components never touch Dexie internals directly and cascades
// (e.g. deleting a team removes its players) live in one place.

import { db, newId } from './schema'
import { POINTS_BY_TYPE, type ID, type Period, type Player, type StatType } from './types'

// ---------- Seasons ----------

export async function createSeason(name: string): Promise<ID> {
  const id = newId()
  await db.seasons.add({ id, name: name.trim(), createdAt: Date.now() })
  return id
}

export async function renameSeason(id: ID, name: string): Promise<void> {
  await db.seasons.update(id, { name: name.trim() })
}

/** Delete a season/tournament and everything that belongs to it. */
export async function deleteSeason(id: ID): Promise<void> {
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
    ],
    async () => {
      const teams = await db.teams.where('seasonId').equals(id).toArray()
      const games = await db.games.where('seasonId').equals(id).toArray()

      // Remove each game's derived data first so season leaders, box scores,
      // and play-by-play all drop the deleted games.
      for (const game of games) {
        await db.events.where('gameId').equals(game.id).delete()
        await db.gameRoster.where('gameId').equals(game.id).delete()
        await db.timeouts.where('gameId').equals(game.id).delete()
      }

      // Cascade to teams and their players (plus any stray references).
      for (const team of teams) {
        await db.players.where('teamId').equals(team.id).delete()
        await db.gameRoster.where('teamId').equals(team.id).delete()
        await db.events.where('teamId').equals(team.id).delete()
      }

      await db.games.where('seasonId').equals(id).delete()
      await db.teams.where('seasonId').equals(id).delete()
      await db.seasons.delete(id)
    },
  )
}

// ---------- Teams ----------

export async function createTeam(seasonId: ID, name: string): Promise<ID> {
  const id = newId()
  await db.teams.add({ id, seasonId, name: name.trim(), createdAt: Date.now() })
  return id
}

export async function renameTeam(id: ID, name: string): Promise<void> {
  await db.teams.update(id, { name: name.trim() })
}

/** Delete a team, its players, and every game it played in. */
export async function deleteTeam(id: ID): Promise<void> {
  const team = await db.teams.get(id)
  if (!team) return

  const seasonGames = await db.games
    .where('seasonId')
    .equals(team.seasonId)
    .toArray()
  const gameIds = seasonGames
    .filter((g) => g.homeTeamId === id || g.awayTeamId === id)
    .map((g) => g.id)

  await db.transaction(
    'rw',
    [db.teams, db.players, db.games, db.gameRoster, db.events, db.timeouts],
    async () => {
      // Delete games involving this team, along with their derived stats.
      for (const gameId of gameIds) {
        await db.events.where('gameId').equals(gameId).delete()
        await db.gameRoster.where('gameId').equals(gameId).delete()
        await db.timeouts.where('gameId').equals(gameId).delete()
        await db.games.delete(gameId)
      }

      await db.players.where('teamId').equals(id).delete()
      await db.gameRoster.where('teamId').equals(id).delete()
      await db.events.where('teamId').equals(id).delete()
      await db.teams.delete(id)
    },
  )
}

// ---------- Players ----------

export interface PlayerInput {
  surname: string
  firstName: string
  jersey: string
}

export async function createPlayer(
  teamId: ID,
  input: PlayerInput,
): Promise<ID> {
  const id = newId()
  await db.players.add({
    id,
    teamId,
    surname: input.surname.trim(),
    firstName: input.firstName.trim(),
    jersey: input.jersey.trim(),
    createdAt: Date.now(),
  })
  return id
}

export async function updatePlayer(
  id: ID,
  input: PlayerInput,
): Promise<void> {
  await db.players.update(id, {
    surname: input.surname.trim(),
    firstName: input.firstName.trim(),
    jersey: input.jersey.trim(),
  })
}

/** Delete a player, their roster spots, and their recorded stat events. */
export async function deletePlayer(id: ID): Promise<void> {
  await db.transaction(
    'rw',
    db.players,
    db.gameRoster,
    db.events,
    async () => {
      await db.events.where('playerId').equals(id).delete()
      await db.gameRoster.where('playerId').equals(id).delete()
      await db.players.delete(id)
    },
  )
}

// ---------- Games ----------

export interface NewGameInput {
  seasonId: ID
  homeTeamId: ID
  awayTeamId: ID
  date: string
  venue?: string
  foulThreshold: number
  timeoutsPerQuarter: number
  quarters: number
  maxFouls: number
  substitutions: boolean
}

/** Create a game (status 'live', Q1) plus its active-roster entries.
 *  In substitutions mode, the first 5 players per team start on court. */
export async function createGame(
  input: NewGameInput,
  activePlayers: { teamId: ID; playerId: ID }[],
): Promise<ID> {
  const id = newId()
  const perTeamCount: Record<string, number> = {}
  await db.transaction('rw', db.games, db.gameRoster, async () => {
    await db.games.add({
      id,
      seasonId: input.seasonId,
      homeTeamId: input.homeTeamId,
      awayTeamId: input.awayTeamId,
      date: input.date,
      venue: input.venue?.trim() || undefined,
      status: 'live',
      currentPeriod: 'Q1',
      foulThreshold: input.foulThreshold,
      timeoutsPerQuarter: input.timeoutsPerQuarter,
      quarters: input.quarters,
      maxFouls: input.maxFouls,
      substitutions: input.substitutions,
      createdAt: Date.now(),
    })
    await db.gameRoster.bulkAdd(
      activePlayers.map((p) => {
        const n = (perTeamCount[p.teamId] = (perTeamCount[p.teamId] ?? 0) + 1)
        return {
          id: newId(),
          gameId: id,
          teamId: p.teamId,
          playerId: p.playerId,
          onCourt: input.substitutions ? n <= 5 : true,
        }
      }),
    )
  })
  return id
}

/** Set exactly which players are on court for a team (substitutions mode). */
export async function setLineup(
  gameId: ID,
  teamId: ID,
  onCourtPlayerIds: ID[],
): Promise<void> {
  const onCourt = new Set(onCourtPlayerIds)
  const entries = await db.gameRoster
    .where('[gameId+teamId]')
    .equals([gameId, teamId])
    .toArray()
  await db.transaction('rw', db.gameRoster, async () => {
    for (const e of entries) {
      await db.gameRoster.update(e.id, { onCourt: onCourt.has(e.playerId) })
    }
  })
}

export async function setGamePeriod(
  gameId: ID,
  period: Period,
): Promise<void> {
  await db.games.update(gameId, { currentPeriod: period })
}

export async function finishGame(gameId: ID): Promise<void> {
  await db.games.update(gameId, { status: 'final', finishedAt: Date.now() })
}

/** Delete a game and everything belonging to it (roster + events + timeouts). */
export async function deleteGame(gameId: ID): Promise<void> {
  await db.transaction(
    'rw',
    db.games,
    db.gameRoster,
    db.events,
    db.timeouts,
    async () => {
      await db.events.where('gameId').equals(gameId).delete()
      await db.gameRoster.where('gameId').equals(gameId).delete()
      await db.timeouts.where('gameId').equals(gameId).delete()
      await db.games.delete(gameId)
    },
  )
}

// ---------- Timeouts ----------

export async function useTimeout(
  gameId: ID,
  teamId: ID,
  period: Period,
): Promise<void> {
  await db.timeouts.add({ id: newId(), gameId, teamId, period, ts: Date.now() })
}

/** Give a timeout back (undo the last one charged to a team this period). */
export async function returnTimeout(
  gameId: ID,
  teamId: ID,
  period: Period,
): Promise<void> {
  const rows = await db.timeouts
    .where('[gameId+teamId+period]')
    .equals([gameId, teamId, period])
    .sortBy('ts')
  const last = rows[rows.length - 1]
  if (last) await db.timeouts.delete(last.id)
}

/** Remove one specific timeout (used from the play-by-play ✕). */
export async function deleteTimeout(id: ID): Promise<void> {
  await db.timeouts.delete(id)
}

// ---------- Stat events ----------

/** Record one stat tap for a player. Points are derived from the stat type. */
export async function recordEvent(
  gameId: ID,
  teamId: ID,
  playerId: ID,
  period: Period,
  type: StatType,
): Promise<void> {
  await db.events.add({
    id: newId(),
    gameId,
    teamId,
    playerId,
    period,
    type,
    points: POINTS_BY_TYPE[type],
    ts: Date.now(),
  })
}

/** Undo: remove the most recently recorded event in a game. */
export async function undoLastEvent(gameId: ID): Promise<void> {
  const events = await db.events.where('gameId').equals(gameId).sortBy('ts')
  const last = events[events.length - 1]
  if (last) await db.events.delete(last.id)
}

/** Remove one specific event (used to fix a wrong tap from the play-by-play). */
export async function deleteEvent(eventId: ID): Promise<void> {
  await db.events.delete(eventId)
}

/** "#23 Santos, Juan" — used across rosters and box scores. */
export function playerLabel(p: Player): string {
  const num = p.jersey ? `#${p.jersey} ` : ''
  const name = [p.surname, p.firstName].filter(Boolean).join(', ')
  return `${num}${name}`.trim()
}

/** Short form for tight UI like the live roster: "#23 Santos". */
export function playerShort(p: Player): string {
  const num = p.jersey ? `#${p.jersey} ` : ''
  return `${num}${p.surname || p.firstName}`.trim()
}

/** Alphabetical order by surname then first name (case-insensitive). */
export function comparePlayers(a: Player, b: Player): number {
  return `${a.surname} ${a.firstName}`
    .trim()
    .localeCompare(`${b.surname} ${b.firstName}`.trim(), undefined, {
      sensitivity: 'base',
      numeric: true,
    })
}

/** Case-insensitive alphabetical order by name. */
export function compareByName(a: { name: string }, b: { name: string }): number {
  return a.name.localeCompare(b.name, undefined, {
    sensitivity: 'base',
    numeric: true,
  })
}
