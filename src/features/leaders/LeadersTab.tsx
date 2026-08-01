import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/schema'
import {
  leaderboard,
  seasonAggregate,
  type LeaderMetric,
} from '../../db/selectors'
import type { Player } from '../../db/types'

const METRICS: { key: LeaderMetric; label: string; unit: string }[] = [
  { key: 'eff', label: 'MVP', unit: 'EFF' },
  { key: 'pts', label: 'PTS', unit: 'pts' },
  { key: 'reb', label: 'REB', unit: 'reb' },
  { key: 'ast', label: 'AST', unit: 'ast' },
  { key: 'stl', label: 'STL', unit: 'stl' },
  { key: 'blk', label: 'BLK', unit: 'blk' },
  { key: 'threeM', label: '3PT', unit: '3PM' },
]

// Season leaders across all FINAL games (wireframe screen 8).
export function LeadersTab({ seasonId }: { seasonId: string }) {
  const [metric, setMetric] = useState<LeaderMetric>('eff')

  const data = useLiveQuery(async () => {
    const teams = await db.teams.where('seasonId').equals(seasonId).toArray()
    const teamName: Record<string, string> = Object.fromEntries(
      teams.map((t) => [t.id, t.name]),
    )
    const players: Player[] = teams.length
      ? await db.players.where('teamId').anyOf(teams.map((t) => t.id)).toArray()
      : []
    const playerMap = new Map(players.map((p) => [p.id, p]))

    const games = await db.games.where('seasonId').equals(seasonId).toArray()
    const finalGames = games.filter((g) => g.status === 'final')
    const nested = await Promise.all(
      finalGames.map((g) => db.events.where('gameId').equals(g.id).toArray()),
    )
    const rows = [...seasonAggregate(nested.flat()).values()]
    return { rows, playerMap, teamName, finalCount: finalGames.length }
  }, [seasonId])

  if (!data) {
    return <p className="text-sm text-[var(--color-muted)]">Loading leaders…</p>
  }

  if (data.finalCount === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--color-line)] px-4 py-10 text-center text-sm text-[var(--color-muted)]">
        No finished games yet. Play a game and tap <b>Finish Game</b> to start
        the leaderboards.
      </div>
    )
  }

  const ranked = leaderboard(data.rows, metric).slice(0, 15)
  const active = METRICS.find((m) => m.key === metric)!

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {METRICS.map((m) => (
          <button
            key={m.key}
            type="button"
            onClick={() => setMetric(m.key)}
            className={
              'flex-none rounded-full px-3.5 py-1.5 text-sm font-bold transition ' +
              (metric === m.key
                ? 'bg-[var(--color-court)] text-white'
                : 'border border-[var(--color-line)] text-[var(--color-muted)] hover:text-[var(--color-ink)]')
            }
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="text-xs text-[var(--color-muted)]">
        Across {data.finalCount} finished game{data.finalCount === 1 ? '' : 's'}
        {metric === 'eff'
          ? ' · MVP = PTS + REB + AST + STL + BLK − TO'
          : ''}
      </div>

      {ranked.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--color-line)] px-4 py-8 text-center text-sm text-[var(--color-muted)]">
          No stats recorded for this category yet.
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {ranked.map((row, i) => {
            const p = data.playerMap.get(row.playerId)
            const value = row[metric]
            return (
              <li
                key={row.playerId}
                className="flex items-center gap-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2.5 shadow-sm"
              >
                <span
                  className={
                    'tabular grid h-7 w-7 flex-none place-items-center rounded-full text-sm font-extrabold ' +
                    (i === 0
                      ? 'bg-[var(--color-court)] text-white'
                      : 'text-[var(--color-muted)]')
                  }
                >
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold">
                    {p ? (
                      <>
                        <span className="tabular text-[var(--color-muted)]">
                          {p.jersey ? `#${p.jersey} ` : ''}
                        </span>
                        {[p.surname, p.firstName].filter(Boolean).join(', ') ||
                          'Unnamed'}
                      </>
                    ) : (
                      'Unknown player'
                    )}
                  </div>
                  <div className="truncate text-xs text-[var(--color-muted)]">
                    {p ? data.teamName[p.teamId] ?? '' : ''} · {row.games} game
                    {row.games === 1 ? '' : 's'}
                  </div>
                </div>
                <div className="text-right">
                  <div className="tabular text-lg font-extrabold text-[var(--color-court)]">
                    {value}
                    <span className="ml-1 text-[10px] font-bold uppercase text-[var(--color-muted)]">
                      {active.unit}
                    </span>
                  </div>
                  <div className="tabular text-[11px] font-semibold text-[var(--color-muted)]">
                    {(row.games ? value / row.games : 0).toFixed(1)} / game
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
