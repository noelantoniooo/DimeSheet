import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/schema'
import {
  compareByName,
  createTeam,
  deleteGame,
  deleteTeam,
  renameTeam,
} from '../db/repo'
import { LeadersTab } from '../features/leaders/LeadersTab'
import { ProGate } from '../features/pro/ProGate'
import { computeStandings } from '../features/standings/standings'
import { teamScore } from '../db/selectors'
import {
  downloadTemplate,
  importTeamsCsv,
  type ImportResult,
} from '../features/import/bulkImport'

type Tab = 'teams' | 'games' | 'leaders' | 'standings'

// Remember the last-used tab so returning to a season (e.g. via Back after a
// game) lands on the same tab instead of resetting to Teams.
let lastSeasonTab: Tab = 'teams'

// Season dashboard (wireframe screen 2). Teams tab is functional here (P2);
// Games (P3+) and Leaders (P6) land in later phases.
export function Season() {
  const { seasonId = '' } = useParams()
  const [tab, setTabState] = useState<Tab>(lastSeasonTab)
  const setTab = (t: Tab) => {
    lastSeasonTab = t
    setTabState(t)
  }

  const season = useLiveQuery(() => db.seasons.get(seasonId), [seasonId])

  return (
    <section className="flex flex-col gap-4">
      <div>
        <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--color-muted)]">
          Season
        </div>
        <h1 className="text-xl font-extrabold tracking-tight">
          {season?.name ?? '…'}
        </h1>
      </div>

      <div
        role="tablist"
        className="grid grid-cols-4 gap-1 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface2)] p-1"
      >
        {(['teams', 'games', 'leaders', 'standings'] as Tab[]).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={
              'rounded-lg px-3 py-2 text-sm font-bold capitalize transition ' +
              (tab === t
                ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-sm'
                : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]')
            }
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'teams' && <TeamsTab seasonId={seasonId} />}
      {tab === 'games' && <GamesTab seasonId={seasonId} />}
      {tab === 'leaders' && <LeadersTab seasonId={seasonId} />}
      {tab === 'standings' && (
        <ProGate
          feature="standings"
          title="League standings"
          description="Automatic win-loss records, points for/against, differential, and streaks from your finished games."
        >
          <StandingsTab seasonId={seasonId} />
        </ProGate>
      )}
    </section>
  )
}

function TeamsTab({ seasonId }: { seasonId: string }) {
  const [name, setName] = useState('')
  const teams = useLiveQuery(
    () =>
      db.teams
        .where('seasonId')
        .equals(seasonId)
        .toArray()
        .then((ts) => ts.sort(compareByName)),
    [seasonId],
  )

  // Player counts per team (for the little "N players" pill).
  const counts = useLiveQuery(async () => {
    const map: Record<string, number> = {}
    const list = await db.teams.where('seasonId').equals(seasonId).toArray()
    await Promise.all(
      list.map(async (t) => {
        map[t.id] = await db.players.where('teamId').equals(t.id).count()
      }),
    )
    return map
  }, [seasonId])

  const [importResult, setImportResult] = useState<ImportResult | null>(null)
  const [importError, setImportError] = useState('')
  const [teamError, setTeamError] = useState('')
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null)
  const [editTeamName, setEditTeamName] = useState('')

  async function addTeam(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      setTeamError('Please enter a team name.')
      return
    }
    setTeamError('')
    await createTeam(seasonId, name)
    setName('')
  }

  function startEditTeam(id: string, currentName: string) {
    setEditingTeamId(id)
    setEditTeamName(currentName)
    setTeamError('')
  }

  function cancelEditTeam() {
    setEditingTeamId(null)
    setEditTeamName('')
  }

  async function saveEditTeam(e: React.FormEvent) {
    e.preventDefault()
    if (!editingTeamId || !editTeamName.trim()) {
      setTeamError('Please enter a team name.')
      return
    }
    setTeamError('')
    await renameTeam(editingTeamId, editTeamName)
    cancelEditTeam()
  }

  async function onImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setImportError('')
    setImportResult(null)
    try {
      setImportResult(await importTeamsCsv(seasonId, await file.text()))
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Could not import that file.')
    }
  }

  async function onDelete(id: string, teamName: string) {
    if (
      confirm(
        `Delete team "${teamName}"?\n\nThis removes its players and every game it played in, along with those games' stats. This can't be undone.`,
      )
    ) {
      await deleteTeam(id)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={addTeam} className="flex gap-2">
        <input
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            if (teamError) setTeamError('')
          }}
          placeholder="Team name"
          className="flex-1 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-court)]"
        />
        <button
          type="submit"
          className="rounded-lg bg-[var(--color-court)] px-4 py-2 text-sm font-bold text-white transition hover:brightness-110"
        >
          + Team
        </button>
      </form>
      {teamError && (
        <p className="-mt-1 text-xs font-semibold text-[var(--color-bad)]">
          {teamError}
        </p>
      )}

      {/* Bulk import from a filled-in template */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-[var(--color-line)] px-3 py-2 text-xs">
        <span className="font-semibold text-[var(--color-muted)]">
          Bulk add:
        </span>
        <button
          type="button"
          onClick={() => void downloadTemplate()}
          className="rounded-md border border-[var(--color-line)] px-2.5 py-1 font-bold text-[var(--color-muted)] transition hover:text-[var(--color-ink)]"
        >
          ⬇ Template
        </button>
        <label className="cursor-pointer rounded-md bg-[var(--color-court)] px-2.5 py-1 font-bold text-white transition hover:brightness-110">
          ⬆ Import CSV
          <input type="file" accept=".csv,text/csv" onChange={onImport} className="hidden" />
        </label>
        <span className="text-[var(--color-muted)]">
          Columns: Team · Surname · First Name · Jersey
        </span>
      </div>

      {importResult && (
        <p className="rounded-lg bg-[var(--color-good)]/10 px-3 py-2 text-xs font-semibold text-[var(--color-good)]">
          Imported {importResult.teamsCreated} team(s) and{' '}
          {importResult.playersAdded} player(s).
          {importResult.playersSkipped > 0 &&
            ` Skipped ${importResult.playersSkipped} duplicate(s).`}
          {importResult.rowsIgnored > 0 &&
            ` Ignored ${importResult.rowsIgnored} empty row(s).`}
        </p>
      )}
      {importError && (
        <p className="rounded-lg bg-[var(--color-bad)]/10 px-3 py-2 text-xs font-semibold text-[var(--color-bad)]">
          {importError}
        </p>
      )}

      <ul className="flex flex-col gap-2">
        {teams?.length === 0 && (
          <li className="rounded-lg border border-dashed border-[var(--color-line)] px-4 py-8 text-center text-sm text-[var(--color-muted)]">
            No teams yet. Add your first team above.
          </li>
        )}
        {teams?.map((t) => (
          <li
            key={t.id}
            className={
              'rounded-xl border bg-[var(--color-surface)] shadow-sm transition ' +
              (editingTeamId === t.id
                ? 'border-[var(--color-court)]'
                : 'border-[var(--color-line)]')
            }
          >
            {editingTeamId === t.id ? (
              <form
                onSubmit={saveEditTeam}
                className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center"
              >
                <input
                  autoFocus
                  value={editTeamName}
                  onChange={(e) => {
                    setEditTeamName(e.target.value)
                    if (teamError) setTeamError('')
                  }}
                  placeholder="Team name"
                  className="flex-1 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-court)]"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 rounded-lg bg-[var(--color-good)] px-3 py-2 text-sm font-bold text-white transition hover:brightness-110 sm:flex-none"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={cancelEditTeam}
                    className="flex-1 rounded-lg border border-[var(--color-line)] px-3 py-2 text-sm font-bold text-[var(--color-muted)] transition hover:text-[var(--color-ink)] sm:flex-none"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex items-center gap-1 py-1.5 pr-2">
                <Link
                  to={`/season/${seasonId}/team/${t.id}`}
                  className="flex flex-1 items-center justify-between px-3 py-1.5"
                >
                  <span className="font-bold">{t.name}</span>
                  <span className="rounded-full bg-[var(--color-surface2)] px-2.5 py-0.5 text-xs text-[var(--color-muted)]">
                    {counts?.[t.id] ?? 0} players
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => startEditTeam(t.id, t.name)}
                  aria-label={`Edit ${t.name}`}
                  className="rounded-lg px-2.5 py-1 text-xs font-bold text-[var(--color-muted)] transition hover:text-[var(--color-court)]"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(t.id, t.name)}
                  aria-label={`Delete ${t.name}`}
                  className="grid h-8 w-8 flex-none place-items-center rounded-lg text-[var(--color-muted)] transition hover:bg-[var(--color-bad)]/10 hover:text-[var(--color-bad)]"
                >
                  ✕
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

function GamesTab({ seasonId }: { seasonId: string }) {
  const games = useLiveQuery(
    () =>
      db.games
        .where('seasonId')
        .equals(seasonId)
        .reverse()
        .sortBy('createdAt'),
    [seasonId],
  )
  // A quick teamId → name lookup for the matchup labels.
  const teamNames = useLiveQuery(async () => {
    const list = await db.teams.where('seasonId').equals(seasonId).toArray()
    return Object.fromEntries(list.map((t) => [t.id, t.name])) as Record<
      string,
      string
    >
  }, [seasonId])

  const name = (id: string) => teamNames?.[id] ?? '…'

  async function onDeleteGame(gameId: string, label: string) {
    if (
      confirm(
        `Delete game ${label}?\n\nEvery stat recorded in this game will be removed, and season totals will update automatically. This can't be undone.`,
      )
    ) {
      await deleteGame(gameId)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <Link
        to={`/season/${seasonId}/game/new`}
        className="rounded-xl bg-[var(--color-court)] px-4 py-3 text-center text-sm font-extrabold text-white transition hover:brightness-110"
      >
        ▶ New Game
      </Link>

      <ul className="flex flex-col gap-2">
        {games?.length === 0 && (
          <li className="rounded-lg border border-dashed border-[var(--color-line)] px-4 py-8 text-center text-sm text-[var(--color-muted)]">
            No games yet. Start one with the button above.
          </li>
        )}
        {games?.map((g) => {
          const live = g.status === 'live'
          const to = live ? `/game/${g.id}` : `/game/${g.id}/box`
          const label = `${name(g.homeTeamId)} vs ${name(g.awayTeamId)} (${g.date})`
          return (
            <li
              key={g.id}
              className="flex items-center gap-1 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] pr-2 shadow-sm transition hover:border-[var(--color-court)]"
            >
              <Link
                to={to}
                className="flex flex-1 items-center justify-between px-4 py-3"
              >
                <div>
                  <div className="font-bold">
                    {name(g.homeTeamId)}{' '}
                    <span className="text-[var(--color-muted)]">vs</span>{' '}
                    {name(g.awayTeamId)}
                  </div>
                  <div className="text-xs text-[var(--color-muted)]">{g.date}</div>
                </div>
                <span
                  className={
                    'rounded-full px-3 py-1 text-xs font-bold ' +
                    (live
                      ? 'bg-[var(--color-court)]/10 text-[var(--color-court)]'
                      : 'bg-[var(--color-good)]/10 text-[var(--color-good)]')
                  }
                >
                  {live ? 'Live →' : 'Final'}
                </span>
              </Link>
              <button
                type="button"
                onClick={() => onDeleteGame(g.id, label)}
                aria-label={`Delete game ${label}`}
                className="grid h-8 w-8 flex-none place-items-center rounded-lg text-[var(--color-muted)] transition hover:bg-[var(--color-bad)]/10 hover:text-[var(--color-bad)]"
              >
                ✕
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function StandingsTab({ seasonId }: { seasonId: string }) {
  const data = useLiveQuery(async () => {
    const teams = await db.teams.where('seasonId').equals(seasonId).toArray()
    const games = await db.games.where('seasonId').equals(seasonId).toArray()
    const finalGames = games
      .filter((g) => g.status === 'final')
      .sort((a, b) => (a.finishedAt ?? a.createdAt) - (b.finishedAt ?? b.createdAt))

    const withScores = await Promise.all(
      finalGames.map(async (game) => {
        const events = await db.events.where('gameId').equals(game.id).toArray()
        return {
          homeTeamId: game.homeTeamId,
          awayTeamId: game.awayTeamId,
          homeScore: teamScore(events, game.homeTeamId),
          awayScore: teamScore(events, game.awayTeamId),
          order: game.finishedAt ?? game.createdAt,
        }
      }),
    )

    return {
      finalCount: finalGames.length,
      teamName: Object.fromEntries(teams.map((t) => [t.id, t.name])) as Record<
        string,
        string
      >,
      standings: computeStandings(
        teams.map((t) => t.id),
        withScores,
      ),
    }
  }, [seasonId])

  if (!data) {
    return <p className="text-sm text-[var(--color-muted)]">Loading standings…</p>
  }

  if (data.finalCount === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--color-line)] px-4 py-10 text-center text-sm text-[var(--color-muted)]">
        No finished games yet. Play a game and tap <b>Finish Game</b> to build the
        standings.
      </div>
    )
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)]">
      <table className="tabular w-full border-collapse text-sm">
        <thead>
          <tr className="text-[11px] text-[var(--color-muted)]">
            <th className="px-3 py-2 text-left font-bold">#</th>
            <th className="px-2 py-2 text-left font-bold">Team</th>
            <th className="px-2 py-2 text-right font-bold">W-L</th>
            <th className="px-2 py-2 text-right font-bold">PCT</th>
            <th className="px-2 py-2 text-right font-bold">PF</th>
            <th className="px-2 py-2 text-right font-bold">PA</th>
            <th className="px-2 py-2 text-right font-bold">DIFF</th>
            <th className="px-3 py-2 text-right font-bold">STRK</th>
          </tr>
        </thead>
        <tbody>
          {data.standings.map((row, i) => (
            <tr key={row.teamId} className="border-t border-[var(--color-line)]">
              <td className="px-3 py-2 font-bold text-[var(--color-muted)]">{i + 1}</td>
              <td className="px-2 py-2 font-semibold">
                {data.teamName[row.teamId] ?? 'Unknown team'}
              </td>
              <td className="px-2 py-2 text-right">
                {row.wins}-{row.losses}
                {row.ties > 0 ? `-${row.ties}` : ''}
              </td>
              <td className="px-2 py-2 text-right">
                {row.winPct.toFixed(3).replace(/^0/, '')}
              </td>
              <td className="px-2 py-2 text-right">{row.pointsFor}</td>
              <td className="px-2 py-2 text-right">{row.pointsAgainst}</td>
              <td
                className={
                  'px-2 py-2 text-right font-semibold ' +
                  (row.diff > 0
                    ? 'text-[var(--color-good)]'
                    : row.diff < 0
                      ? 'text-[var(--color-bad)]'
                      : 'text-[var(--color-muted)]')
                }
              >
                {row.diff > 0 ? '+' : ''}
                {row.diff}
              </td>
              <td className="px-3 py-2 text-right text-[var(--color-muted)]">
                {row.streak}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="px-3 py-2 text-[11px] text-[var(--color-muted)]">
        From {data.finalCount} finished game{data.finalCount === 1 ? '' : 's'}.
      </p>
    </div>
  )
}

