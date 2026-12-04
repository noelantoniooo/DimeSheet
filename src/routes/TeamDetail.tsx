import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/schema'
import {
  comparePlayers,
  createPlayer,
  deletePlayer,
  updatePlayer,
  type PlayerInput,
} from '../db/repo'
import {
  emptyLine,
  seasonAggregate,
  sumLines,
  type BoxLine,
  type LeaderRow,
} from '../db/selectors'
import type { Player } from '../db/types'
import { ProGate } from '../features/pro/ProGate'

const STAT_COLS: { key: Exclude<keyof BoxLine, 'playerId'>; label: string }[] = [
  { key: 'pts', label: 'PTS' },
  { key: 'reb', label: 'REB' },
  { key: 'ast', label: 'AST' },
  { key: 'stl', label: 'STL' },
  { key: 'blk', label: 'BLK' },
  { key: 'to', label: 'TO' },
  { key: 'pf', label: 'PF' },
  { key: 'threeM', label: '3PM' },
]

const EMPTY: PlayerInput = { surname: '', firstName: '', jersey: '' }

// Team detail (wireframe screens 3 & 4): roster + add/edit player form.
export function TeamDetail() {
  const { teamId = '' } = useParams()
  const team = useLiveQuery(() => db.teams.get(teamId), [teamId])
  const players = useLiveQuery(
    () =>
      db.players
        .where('teamId')
        .equals(teamId)
        .toArray()
        .then((ps) => ps.sort(comparePlayers)),
    [teamId],
  )

  // Season stats for this team across its FINAL games.
  const stats = useLiveQuery(async () => {
    if (!team) return undefined
    const games = await db.games.where('seasonId').equals(team.seasonId).toArray()
    const finalForTeam = games.filter(
      (g) =>
        g.status === 'final' &&
        (g.homeTeamId === teamId || g.awayTeamId === teamId),
    )
    const nested = await Promise.all(
      finalForTeam.map((g) => db.events.where('gameId').equals(g.id).toArray()),
    )
    const events = nested.flat().filter((e) => e.teamId === teamId)
    return {
      rows: seasonAggregate(events),
      teamGames: finalForTeam.length,
    }
  }, [team?.seasonId, teamId])

  const [form, setForm] = useState<PlayerInput>(EMPTY)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [playerError, setPlayerError] = useState('')

  function set<K extends keyof PlayerInput>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }))
    if (playerError) setPlayerError('')
  }

  function startEdit(p: Player) {
    setEditingId(p.id)
    setForm({ surname: p.surname, firstName: p.firstName, jersey: p.jersey })
    setPlayerError('')
  }

  function cancel() {
    setEditingId(null)
    setForm(EMPTY)
    setPlayerError('')
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.surname.trim() && !form.firstName.trim()) {
      setPlayerError('Please enter a surname or first name.')
      return
    }
    setPlayerError('')
    if (editingId) {
      await updatePlayer(editingId, form)
    } else {
      await createPlayer(teamId, form)
    }
    cancel()
  }

  async function removePlayer(p: Player) {
    const label =
      [p.surname, p.firstName].filter(Boolean).join(', ') || 'this player'
    if (
      confirm(
        `Delete ${p.jersey ? `#${p.jersey} ` : ''}${label}?\n\nTheir stats in every game will be removed too. This can't be undone.`,
      )
    ) {
      if (editingId === p.id) cancel()
      await deletePlayer(p.id)
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <div>
        <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--color-muted)]">
          Team
        </div>
        <h1 className="text-xl font-extrabold tracking-tight">
          {team?.name ?? '…'}
        </h1>
      </div>

      {/* Add / edit player form */}
      <form
        onSubmit={submit}
        className="flex flex-col gap-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-3 shadow-sm"
      >
        <div className="text-sm font-bold">
          {editingId ? 'Edit player' : 'Add player'}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            value={form.surname}
            onChange={(e) => set('surname', e.target.value)}
            placeholder="Surname"
            className="flex-1 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-court)]"
          />
          <input
            value={form.firstName}
            onChange={(e) => set('firstName', e.target.value)}
            placeholder="First name"
            className="flex-1 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-court)]"
          />
          <input
            value={form.jersey}
            onChange={(e) => set('jersey', e.target.value)}
            placeholder="#"
            inputMode="numeric"
            className="tabular w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-court)] sm:w-20"
          />
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            className="rounded-lg bg-[var(--color-good)] px-4 py-2 text-sm font-bold text-white transition hover:brightness-110"
          >
            {editingId ? 'Save' : 'Add'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={cancel}
              className="rounded-lg border border-[var(--color-line)] px-4 py-2 text-sm font-bold text-[var(--color-muted)] transition hover:text-[var(--color-ink)]"
            >
              Cancel
            </button>
          )}
        </div>
        {playerError && (
          <p className="text-xs font-semibold text-[var(--color-bad)]">
            {playerError}
          </p>
        )}
      </form>

      {/* Roster */}
      <ul className="flex flex-col gap-2">
        {players?.length === 0 && (
          <li className="rounded-lg border border-dashed border-[var(--color-line)] px-4 py-8 text-center text-sm text-[var(--color-muted)]">
            No players yet. Add players with the form above.
          </li>
        )}
        {players?.map((p) => (
          <li
            key={p.id}
            className={
              'flex items-center gap-3 rounded-xl border bg-[var(--color-surface)] px-3 py-2.5 shadow-sm ' +
              (editingId === p.id
                ? 'border-[var(--color-court)]'
                : 'border-[var(--color-line)]')
            }
          >
            <span className="tabular w-10 flex-none text-center text-sm font-bold text-[var(--color-muted)]">
              {p.jersey ? `#${p.jersey}` : '—'}
            </span>
            <span className="flex-1 font-semibold">
              {[p.surname, p.firstName].filter(Boolean).join(', ') ||
                'Unnamed player'}
            </span>
            <button
              type="button"
              onClick={() => startEdit(p)}
              className="rounded-lg px-2.5 py-1 text-xs font-bold text-[var(--color-muted)] transition hover:text-[var(--color-court)]"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => removePlayer(p)}
              aria-label={`Delete player`}
              className="grid h-8 w-8 flex-none place-items-center rounded-lg text-[var(--color-muted)] transition hover:bg-[var(--color-bad)]/10 hover:text-[var(--color-bad)]"
            >
              ✕
            </button>
          </li>
        ))}
      </ul>

      {/* Season stats (total + per game) */}
      {players && players.length > 0 && (
        <>
          <StatsTable
            players={players}
            rows={stats?.rows}
            teamGames={stats?.teamGames ?? 0}
          />
          <ProGate
            feature="advanced stats"
            title="Advanced stats"
            description="Per-game rates, assist-to-turnover ratio, three-point share, and efficiency for every player on this team."
          >
            <AdvancedStatsTable players={players} rows={stats?.rows} />
          </ProGate>
        </>
      )}
    </section>
  )
}

function StatsTable({
  players,
  rows,
  teamGames,
}: {
  players: Player[]
  rows: Map<string, LeaderRow> | undefined
  teamGames: number
}) {
  const lines = players.map((p) => rows?.get(p.id) ?? { ...emptyLine(p.id), games: 0 })
  const totals = sumLines(lines as BoxLine[])

  // total on top, per-game (over the player's own games) below
  const cell = (total: number, games: number) => (
    <div>
      <div className="font-semibold">{total}</div>
      <div className="text-[10px] text-[var(--color-muted)]">
        {(games ? total / games : 0).toFixed(1)}
      </div>
    </div>
  )

  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)]">
      <div className="flex items-center justify-between px-3 py-2">
        <span className="text-sm font-extrabold">Season stats</span>
        <span className="text-[11px] text-[var(--color-muted)]">
          total · per game · {teamGames} game{teamGames === 1 ? '' : 's'}
        </span>
      </div>
      <table className="tabular w-full border-collapse text-sm">
        <thead>
          <tr className="border-t border-[var(--color-line)] text-[11px] text-[var(--color-muted)]">
            <th className="px-3 py-2 text-left font-bold">Player</th>
            <th className="px-2 py-2 text-right font-bold">G</th>
            {STAT_COLS.map((c) => (
              <th key={c.key} className="px-2 py-2 text-right font-bold">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {players.map((p, i) => {
            const l = lines[i]
            return (
              <tr key={p.id} className="border-t border-[var(--color-line)] align-top">
                <td className="px-3 py-2 text-left font-semibold">
                  <span className="text-[var(--color-muted)]">
                    {p.jersey ? `#${p.jersey} ` : ''}
                  </span>
                  {p.surname || p.firstName || 'Unnamed'}
                </td>
                <td className="px-2 py-2 text-right text-[var(--color-muted)]">
                  {l.games}
                </td>
                {STAT_COLS.map((c) => (
                  <td key={c.key} className="px-2 py-2 text-right">
                    {cell(l[c.key], l.games)}
                  </td>
                ))}
              </tr>
            )
          })}
          <tr className="border-t-2 border-[var(--color-line)] align-top font-extrabold">
            <td className="px-3 py-2 text-left">Team</td>
            <td className="px-2 py-2 text-right">{teamGames}</td>
            {STAT_COLS.map((c) => (
              <td key={c.key} className="px-2 py-2 text-right">
                {cell(totals[c.key], teamGames)}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  )
}

function AdvancedStatsTable({
  players,
  rows,
}: {
  players: Player[]
  rows: Map<string, LeaderRow> | undefined
}) {
  const lines = players
    .map((p) => ({ player: p, row: rows?.get(p.id) }))
    .filter((x): x is { player: Player; row: LeaderRow } => Boolean(x.row?.games))
    .sort((a, b) => b.row.effPerGame - a.row.effPerGame)

  if (lines.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-[var(--color-line)] px-3 py-4 text-center text-xs text-[var(--color-muted)]">
        Advanced stats appear after this team plays a finished game.
      </p>
    )
  }

  const per = (value: number, games: number) => (games ? value / games : 0)
  const ratio = (row: LeaderRow) => (row.to ? (row.ast / row.to).toFixed(2) : '—')
  const share = (row: LeaderRow) =>
    row.fgm ? `${Math.round((row.threeM / row.fgm) * 100)}%` : '—'

  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)]">
      <div className="px-3 py-2 text-sm font-extrabold">Advanced stats</div>
      <table className="tabular w-full border-collapse text-sm">
        <thead>
          <tr className="border-t border-[var(--color-line)] text-[11px] text-[var(--color-muted)]">
            <th className="px-3 py-2 text-left font-bold">Player</th>
            <th className="px-2 py-2 text-right font-bold">PTS/G</th>
            <th className="px-2 py-2 text-right font-bold">REB/G</th>
            <th className="px-2 py-2 text-right font-bold">AST/G</th>
            <th className="px-2 py-2 text-right font-bold">AST/TO</th>
            <th className="px-2 py-2 text-right font-bold">3PM/G</th>
            <th className="px-2 py-2 text-right font-bold">3P%FGM</th>
            <th className="px-3 py-2 text-right font-bold">EFF/G</th>
          </tr>
        </thead>
        <tbody>
          {lines.map(({ player, row }) => (
            <tr key={player.id} className="border-t border-[var(--color-line)]">
              <td className="px-3 py-2 text-left font-semibold">
                <span className="text-[var(--color-muted)]">
                  {player.jersey ? `#${player.jersey} ` : ''}
                </span>
                {player.surname || player.firstName || 'Unnamed'}
              </td>
              <td className="px-2 py-2 text-right">{per(row.pts, row.games).toFixed(1)}</td>
              <td className="px-2 py-2 text-right">{per(row.reb, row.games).toFixed(1)}</td>
              <td className="px-2 py-2 text-right">{per(row.ast, row.games).toFixed(1)}</td>
              <td className="px-2 py-2 text-right">{ratio(row)}</td>
              <td className="px-2 py-2 text-right">{per(row.threeM, row.games).toFixed(1)}</td>
              <td className="px-2 py-2 text-right">{share(row)}</td>
              <td className="px-3 py-2 text-right font-semibold">{row.effPerGame.toFixed(1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="px-3 py-2 text-[11px] text-[var(--color-muted)]">
        3P%FGM = share of made field goals that were threes. Made shots only —
        misses are not tracked yet.
      </p>
    </div>
  )
}
