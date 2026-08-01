import Papa from 'papaparse'
import { db, newId } from '../../db/schema'
import { saveFile } from '../../lib/download'
import type { ID } from '../../db/types'

// Bulk-add teams and players from a filled-in CSV template. Teams are matched
// by name (created if new); duplicate players (same team + name + jersey) are
// skipped so re-importing the same sheet is safe.

export const TEMPLATE_CSV = `Team,Surname,First Name,Jersey
Warriors,Santos,Juan,7
Warriors,Reyes,Paolo,11
Warriors,Dela Cruz,Ben,4
Lakers,Lim,Chris,9
Lakers,Tan,Aldrin,10
`

export interface ImportResult {
  teamsCreated: number
  playersAdded: number
  playersSkipped: number
  rowsIgnored: number
}

type Row = Record<string, string>

// Pull a value by any of several possible header spellings.
function pick(row: Row, keys: string[]): string {
  for (const k of keys) {
    const v = row[k]
    if (v != null && String(v).trim() !== '') return String(v).trim()
  }
  return ''
}

export async function downloadTemplate(): Promise<void> {
  await saveFile(
    'dimesheet-teams-template.csv',
    TEMPLATE_CSV,
    'text/csv;charset=utf-8;',
  )
}

export async function importTeamsCsv(
  seasonId: ID,
  text: string,
): Promise<ImportResult> {
  const parsed = Papa.parse<Row>(text, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim().toLowerCase(),
  })
  const rows = parsed.data

  const result: ImportResult = {
    teamsCreated: 0,
    playersAdded: 0,
    playersSkipped: 0,
    rowsIgnored: 0,
  }

  await db.transaction('rw', db.teams, db.players, async () => {
    // Existing teams for this season, keyed by lowercase name.
    const teams = await db.teams.where('seasonId').equals(seasonId).toArray()
    const teamByName = new Map(teams.map((t) => [t.name.trim().toLowerCase(), t]))

    // Existing players, keyed for dedup within a team.
    const dedup = new Set<string>()
    for (const t of teams) {
      const players = await db.players.where('teamId').equals(t.id).toArray()
      for (const p of players) {
        dedup.add(playerKey(t.id, p.surname, p.firstName, p.jersey))
      }
    }

    for (const row of rows) {
      const teamName = pick(row, ['team', 'team name'])
      const surname = pick(row, ['surname', 'last name', 'lastname'])
      const firstName = pick(row, ['first name', 'firstname', 'first'])
      const jersey = pick(row, ['jersey', 'number', 'no', '#', 'jersey #'])

      if (!teamName || (!surname && !firstName)) {
        result.rowsIgnored += 1
        continue
      }

      let team = teamByName.get(teamName.toLowerCase())
      if (!team) {
        const id = newId()
        team = { id, seasonId, name: teamName, createdAt: Date.now() }
        await db.teams.add(team)
        teamByName.set(teamName.toLowerCase(), team)
        result.teamsCreated += 1
      }

      const key = playerKey(team.id, surname, firstName, jersey)
      if (dedup.has(key)) {
        result.playersSkipped += 1
        continue
      }
      dedup.add(key)
      await db.players.add({
        id: newId(),
        teamId: team.id,
        surname,
        firstName,
        jersey,
        createdAt: Date.now(),
      })
      result.playersAdded += 1
    }
  })

  return result
}

function playerKey(teamId: ID, surname: string, first: string, jersey: string) {
  return `${teamId}|${surname.toLowerCase()}|${first.toLowerCase()}|${jersey}`
}
