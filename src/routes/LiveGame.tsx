import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/schema'
import {
  deleteEvent,
  deleteTimeout,
  finishGame,
  playerShort,
  recordEvent,
  returnTimeout,
  setGamePeriod,
  setLineup,
  useTimeout,
} from '../db/repo'
import { useSettings } from '../features/settings/settings'
import {
  boxLineFor,
  describeEvent,
  inBonus,
  playerFouls,
  teamFoulsInPeriod,
  teamScore,
} from '../db/selectors'
import { nextPeriod, periodLabel, prevPeriod } from '../lib/periods'
import { useLiveGame } from '../store/liveGame'
import { LiveShareControl } from '../features/share/LiveShareControl'
import type {
  Period,
  Player,
  StatEvent,
  StatType,
  TimeoutEntry,
} from '../db/types'

interface RosterItem {
  player: Player
  teamId: string
  onCourt: boolean
}

// One row in the merged play-by-play feed (stats + timeouts).
interface FeedRow {
  kind: 'stat' | 'timeout'
  id: string
  ts: number
  period: Period
  text: string
}

const STAT_BUTTONS: { type: StatType; label: string; kind: 'score' | 'normal' }[] = [
  { type: 'PT2', label: '2 PT', kind: 'score' },
  { type: 'PT3', label: '3 PT', kind: 'score' },
  { type: 'PT1', label: 'FT', kind: 'score' },
  { type: 'REB', label: 'REB', kind: 'normal' },
  { type: 'AST', label: 'AST', kind: 'normal' },
  { type: 'STL', label: 'STL', kind: 'normal' },
  { type: 'BLK', label: 'BLK', kind: 'normal' },
  { type: 'TO', label: 'TO', kind: 'normal' },
]

// Live Stat screen (wireframe screen 6) — the heart of the app.
export function LiveGame() {
  const { gameId = '' } = useParams()
  const navigate = useNavigate()
  const { selectedPlayerId, selectPlayer, reset } = useLiveGame()
  const [confirmFinish, setConfirmFinish] = useState(false)
  const [subTeamId, setSubTeamId] = useState<string | null>(null)
  const [undoItem, setUndoItem] = useState<{
    kind: 'stat' | 'timeout'
    record: StatEvent | TimeoutEntry
    label: string
  } | null>(null)
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const settings = useSettings()

  const game = useLiveQuery(() => db.games.get(gameId), [gameId])
  const events =
    useLiveQuery(() => db.events.where('gameId').equals(gameId).toArray(), [gameId]) ?? []
  const timeouts =
    useLiveQuery(() => db.timeouts.where('gameId').equals(gameId).toArray(), [gameId]) ?? []
  const roster = useLiveQuery<RosterItem[]>(async () => {
    const entries = await db.gameRoster.where('gameId').equals(gameId).toArray()
    const players = await db.players.bulkGet(entries.map((e) => e.playerId))
    return entries
      .map((e, i) => ({
        player: players[i],
        teamId: e.teamId,
        onCourt: e.onCourt !== false, // legacy entries (undefined) count as on court
      }))
      .filter((x): x is RosterItem => Boolean(x.player))
  }, [gameId])

  const teams = useLiveQuery(async () => {
    if (!game) return undefined
    const [home, away] = await Promise.all([
      db.teams.get(game.homeTeamId),
      db.teams.get(game.awayTeamId),
    ])
    return { home, away }
  }, [game?.homeTeamId, game?.awayTeamId])

  // Clear the armed player whenever we open a different game.
  useEffect(() => reset(), [gameId, reset])

  // A finished game is read-only — send to the box score.
  useEffect(() => {
    if (game?.status === 'final') navigate(`/game/${gameId}/box`, { replace: true })
  }, [game?.status, gameId, navigate])

  // Clear any pending undo timer on unmount.
  useEffect(() => () => {
    if (undoTimer.current) clearTimeout(undoTimer.current)
  }, [])

  if (!game || !roster || !teams) {
    return <p className="text-sm text-[var(--color-muted)]">Loading game…</p>
  }

  const subsMode = !!game.substitutions
  const homeRoster = roster.filter((r) => r.teamId === game.homeTeamId)
  const awayRoster = roster.filter((r) => r.teamId === game.awayTeamId)
  // In substitutions mode only the on-court players are shown for tallying.
  const shown = (list: RosterItem[]) =>
    subsMode ? list.filter((r) => r.onCourt) : list
  const selected = roster.find((r) => r.player.id === selectedPlayerId)

  const homeScore = teamScore(events, game.homeTeamId)
  const awayScore = teamScore(events, game.awayTeamId)
  const homeFouls = teamFoulsInPeriod(events, game.homeTeamId, game.currentPeriod)
  const awayFouls = teamFoulsInPeriod(events, game.awayTeamId, game.currentPeriod)

  const regulation = game.quarters ?? settings.quarters
  const toPerQuarter = game.timeoutsPerQuarter ?? settings.timeoutsPerQuarter
  const maxFouls = game.maxFouls ?? settings.maxFoulsPerPlayer
  const timeoutsUsed = (teamId: string) =>
    timeouts.filter((t) => t.teamId === teamId && t.period === game.currentPeriod)
      .length
  const foulsOf = (playerId: string) => playerFouls(events, playerId)

  // Compact, public snapshot for the Pro live-share page. Remaining timeouts
  // are derived per period; player names are only sent if the scorer opts in.
  const shareLeaders = [...homeRoster, ...awayRoster].map((r) => ({
    side: (r.teamId === game.homeTeamId ? 'home' : 'away') as 'home' | 'away',
    jersey: r.player.jersey,
    name: `${r.player.firstName} ${r.player.surname}`.trim(),
    pts: boxLineFor(events, r.player.id).pts,
  }))
  const shareInput = {
    leagueName: settings.leagueName,
    status: (game.status === 'final' ? 'final' : 'live') as 'live' | 'final',
    period: periodLabel(game.currentPeriod),
    home: {
      name: teams.home?.name ?? 'Home',
      score: homeScore,
      fouls: homeFouls,
      timeouts: Math.max(0, toPerQuarter - timeoutsUsed(game.homeTeamId)),
    },
    away: {
      name: teams.away?.name ?? 'Away',
      score: awayScore,
      fouls: awayFouls,
      timeouts: Math.max(0, toPerQuarter - timeoutsUsed(game.awayTeamId)),
    },
    leaders: shareLeaders,
  }

  const playerMap = new Map(roster.map((r) => [r.player.id, r.player]))
  const teamName = (id: string) =>
    (id === game.homeTeamId ? teams.home?.name : teams.away?.name) ?? 'Team'

  // Merge stat events and timeouts into one newest-first feed.
  const feed: FeedRow[] = [
    ...events.map((e): FeedRow => {
      const p = playerMap.get(e.playerId)
      return {
        kind: 'stat',
        id: e.id,
        ts: e.ts,
        period: e.period,
        text: describeEvent(e, p ? playerShort(p) : 'Player'),
      }
    }),
    ...timeouts.map(
      (t): FeedRow => ({
        kind: 'timeout',
        id: t.id,
        ts: t.ts,
        period: t.period,
        text: `${teamName(t.teamId)} timeout`,
      }),
    ),
  ].sort((a, b) => b.ts - a.ts)

  async function tapStat(type: StatType) {
    if (!selected || !game) return
    await recordEvent(gameId, selected.teamId, selected.player.id, game.currentPeriod, type)
  }

  // Deletions go through an undo toast: we delete now, but keep the exact
  // record so "Undo" can re-insert it (same id + ts) in its original position.
  function showUndo(item: NonNullable<typeof undoItem>) {
    if (undoTimer.current) clearTimeout(undoTimer.current)
    setUndoItem(item)
    undoTimer.current = setTimeout(() => setUndoItem(null), 6000)
  }
  async function removeStat(rec: StatEvent) {
    await deleteEvent(rec.id)
    const p = playerMap.get(rec.playerId)
    showUndo({
      kind: 'stat',
      record: rec,
      label: describeEvent(rec, p ? playerShort(p) : 'Player'),
    })
  }
  async function removeTimeout(rec: TimeoutEntry) {
    await deleteTimeout(rec.id)
    showUndo({ kind: 'timeout', record: rec, label: `${teamName(rec.teamId)} timeout` })
  }
  function undoLast() {
    const last = [...events].sort((a, b) => a.ts - b.ts).pop()
    if (last) removeStat(last)
  }
  async function restoreDeleted() {
    const item = undoItem
    if (!item) return
    if (undoTimer.current) clearTimeout(undoTimer.current)
    setUndoItem(null)
    if (item.kind === 'stat') await db.events.add(item.record as StatEvent)
    else await db.timeouts.add(item.record as TimeoutEntry)
  }

  async function onFinish() {
    await finishGame(gameId)
  }

  return (
    <section className="flex flex-col gap-4">
      {/* Scoreboard */}
      <div className="rounded-2xl border border-[#23262e] bg-[#101216] px-3 py-3 text-white">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <ScoreSide
            name={teams.home?.name ?? 'Home'}
            score={homeScore}
            fouls={homeFouls}
            threshold={game.foulThreshold}
          />
          <div className="flex flex-col items-center gap-1">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  setGamePeriod(gameId, prevPeriod(game.currentPeriod, regulation))
                }
                aria-label="Previous period"
                className="grid h-7 w-7 place-items-center rounded-md bg-white/10 text-sm hover:bg-white/20"
              >
                ‹
              </button>
              <div className="tabular min-w-14 text-center text-2xl font-extrabold">
                {periodLabel(game.currentPeriod)}
              </div>
              <button
                type="button"
                onClick={() =>
                  setGamePeriod(gameId, nextPeriod(game.currentPeriod, regulation))
                }
                aria-label="Next period"
                className="grid h-7 w-7 place-items-center rounded-md bg-white/10 text-sm hover:bg-white/20"
              >
                ›
              </button>
            </div>
            <div className="text-[9px] uppercase tracking-[0.15em] text-white/40">
              Period
            </div>
          </div>
          <ScoreSide
            name={teams.away?.name ?? 'Away'}
            score={awayScore}
            fouls={awayFouls}
            threshold={game.foulThreshold}
            align="right"
          />
        </div>
      </div>

      {/* Timeouts — big tap targets for mobile */}
      {toPerQuarter > 0 && (
        <div className="grid grid-cols-2 gap-2">
          <TimeoutControl
            name={teams.home?.name ?? 'Home'}
            total={toPerQuarter}
            used={timeoutsUsed(game.homeTeamId)}
            onUse={() => useTimeout(gameId, game.homeTeamId, game.currentPeriod)}
            onReturn={() => returnTimeout(gameId, game.homeTeamId, game.currentPeriod)}
          />
          <TimeoutControl
            name={teams.away?.name ?? 'Away'}
            total={toPerQuarter}
            used={timeoutsUsed(game.awayTeamId)}
            onUse={() => useTimeout(gameId, game.awayTeamId, game.currentPeriod)}
            onReturn={() => returnTimeout(gameId, game.awayTeamId, game.currentPeriod)}
          />
        </div>
      )}

      {/* Selected-player hint */}
      <div className="text-center text-xs font-semibold text-[var(--color-muted)]">
        {selected ? (
          <span>
            Armed:{' '}
            <span className="text-[var(--color-court)]">
              {playerShort(selected.player)}
            </span>{' '}
            — tap a stat, or pick another player.
          </span>
        ) : (
          'Tap a player to arm them, then tap a stat.'
        )}
      </div>

      {/* Rosters */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <RosterColumn
          title={teams.home?.name ?? 'Home'}
          items={shown(homeRoster)}
          selectedId={selectedPlayerId}
          onPick={selectPlayer}
          onSub={subsMode ? () => setSubTeamId(game.homeTeamId) : undefined}
          foulsOf={foulsOf}
          maxFouls={maxFouls}
        />
        <RosterColumn
          title={teams.away?.name ?? 'Away'}
          items={shown(awayRoster)}
          selectedId={selectedPlayerId}
          onPick={selectPlayer}
          onSub={subsMode ? () => setSubTeamId(game.awayTeamId) : undefined}
          foulsOf={foulsOf}
          maxFouls={maxFouls}
        />
      </div>

      {/* Stat pad */}
      <div
        className={
          'flex flex-col gap-2 transition ' +
          (selected ? '' : 'pointer-events-none opacity-40')
        }
      >
        <div className="grid grid-cols-3 gap-2">
          {STAT_BUTTONS.map((b) => (
            <button
              key={b.type}
              type="button"
              onClick={() => tapStat(b.type)}
              className={
                'rounded-xl py-4 text-sm font-extrabold transition active:scale-95 ' +
                (b.kind === 'score'
                  ? 'bg-[var(--color-court)] text-white hover:brightness-110'
                  : 'border border-[var(--color-line)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:border-[var(--color-court)]')
              }
            >
              {b.label}
            </button>
          ))}
        </div>
        {/* Fouls: common + technical (technical also counts as a common foul) */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => tapStat('FOUL')}
            className="rounded-xl border border-[var(--color-bad)] py-4 text-sm font-extrabold text-[var(--color-bad)] transition active:scale-95 hover:bg-[var(--color-bad)]/10"
          >
            FOUL
          </button>
          <button
            type="button"
            onClick={() => tapStat('TECH')}
            className="rounded-xl bg-[var(--color-bad)] py-4 text-sm font-extrabold text-white transition active:scale-95 hover:brightness-110"
          >
            TECHNICAL
          </button>
        </div>
      </div>

      {/* Actions */}
      {confirmFinish ? (
        <div className="flex items-center gap-2 rounded-xl border border-[var(--color-good)] bg-[var(--color-good)]/10 p-2">
          <span className="flex-1 px-2 text-sm font-semibold">
            Finish and lock this game?
          </span>
          <button
            type="button"
            onClick={() => setConfirmFinish(false)}
            className="rounded-lg px-3 py-2 text-sm font-bold text-[var(--color-muted)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onFinish}
            className="rounded-lg bg-[var(--color-good)] px-4 py-2 text-sm font-extrabold text-white"
          >
            Yes, finish
          </button>
        </div>
      ) : (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={undoLast}
            disabled={events.length === 0}
            className="flex-1 rounded-xl border border-[var(--color-line)] py-3 text-sm font-bold text-[var(--color-muted)] transition hover:text-[var(--color-ink)] disabled:opacity-40"
          >
            ↶ Undo
          </button>
          <button
            type="button"
            onClick={() => setConfirmFinish(true)}
            className="flex-1 rounded-xl bg-[var(--color-good)] py-3 text-sm font-extrabold text-white transition hover:brightness-110"
          >
            ✔ Finish Game
          </button>
        </div>
      )}

      <LiveShareControl gameId={gameId} input={shareInput} />

      {/* Play-by-play — stats + timeouts. Tap ✕ on any line to remove it. */}
      <details className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)]" open>
        <summary className="cursor-pointer px-4 py-2.5 text-sm font-bold">
          Play-by-play{' '}
          <span className="text-[var(--color-muted)]">({feed.length})</span>
          <span className="ml-1 font-normal text-[var(--color-muted)]">
            — tap ✕ to fix a wrong tap
          </span>
        </summary>
        <ul className="tabular max-h-72 overflow-y-auto border-t border-[var(--color-line)] px-2 py-1 text-xs">
          {feed.length === 0 && (
            <li className="py-3 text-center text-[var(--color-muted)]">
              No plays yet.
            </li>
          )}
          {feed.map((row) => (
            <li
              key={row.id}
              className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-[var(--color-surface2)]"
            >
              <span className="w-8 flex-none font-bold text-[var(--color-court)]">
                {periodLabel(row.period)}
              </span>
              <span
                className={
                  'flex-1 ' +
                  (row.kind === 'timeout'
                    ? 'font-semibold text-[var(--color-ink)]'
                    : 'text-[var(--color-muted)]')
                }
              >
                {row.kind === 'timeout' ? '⏱ ' : ''}
                {row.text}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (row.kind === 'timeout') {
                    const rec = timeouts.find((t) => t.id === row.id)
                    if (rec) removeTimeout(rec)
                  } else {
                    const rec = events.find((e) => e.id === row.id)
                    if (rec) removeStat(rec)
                  }
                }}
                aria-label="Remove this entry"
                className="grid h-6 w-6 flex-none place-items-center rounded text-[var(--color-muted)] transition hover:bg-[var(--color-bad)]/10 hover:text-[var(--color-bad)]"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      </details>

      {subTeamId && (
        <SubModal
          teamName={teamName(subTeamId)}
          roster={roster.filter((r) => r.teamId === subTeamId)}
          onClose={() => setSubTeamId(null)}
          onSave={async (ids) => {
            await setLineup(gameId, subTeamId, ids)
            setSubTeamId(null)
          }}
        />
      )}

      {undoItem && (
        <div
          className="fixed inset-x-0 z-30 flex justify-center px-3"
          style={{ bottom: 'max(1rem, env(safe-area-inset-bottom))' }}
        >
          <div className="flex max-w-md items-center gap-4 rounded-full bg-[#101216] px-5 py-3 text-sm text-white shadow-xl">
            <span className="truncate">
              Removed <b>{undoItem.label}</b>
            </span>
            <button
              type="button"
              onClick={restoreDeleted}
              className="flex-none font-extrabold uppercase tracking-wide text-[var(--color-amber)]"
            >
              Undo
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

function ScoreSide({
  name,
  score,
  fouls,
  threshold,
  align = 'left',
}: {
  name: string
  score: number
  fouls: number
  threshold: number
  align?: 'left' | 'right'
}) {
  const bonus = inBonus(fouls, threshold)
  return (
    <div className={align === 'right' ? 'text-right' : 'text-left'}>
      <div className="truncate text-[10px] font-bold uppercase tracking-[0.12em] text-white/50">
        {name}
      </div>
      <div className="tabular text-4xl font-extrabold leading-none text-[var(--color-amber)]">
        {score}
      </div>
      <div className={'mt-1 text-[10px] ' + (align === 'right' ? 'text-right' : '')}>
        {bonus ? (
          <span className="font-bold text-[var(--color-bad)]">
            BONUS · {fouls} fouls
          </span>
        ) : (
          <span className="text-white/40">{fouls} team fouls</span>
        )}
      </div>
    </div>
  )
}

// Big, mobile-friendly per-team timeout control.
function TimeoutControl({
  name,
  total,
  used,
  onUse,
  onReturn,
}: {
  name: string
  total: number
  used: number
  onUse: () => void
  onReturn: () => void
}) {
  const remaining = Math.max(0, total - used)
  return (
    <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-2">
      <button
        type="button"
        onClick={onUse}
        disabled={remaining === 0}
        className="w-full rounded-lg bg-[var(--color-court)] py-3 text-sm font-extrabold text-white transition active:scale-95 hover:brightness-110 disabled:opacity-40"
      >
        ⏱ Timeout
      </button>
      <div className="mt-1.5 flex items-center justify-between gap-1 px-0.5">
        <span className="truncate text-[11px] font-bold uppercase tracking-wide text-[var(--color-muted)]">
          {name}
        </span>
        <span className="tabular flex items-center gap-1.5 text-[11px] font-bold">
          <span className={remaining === 0 ? 'text-[var(--color-bad)]' : ''}>
            {remaining}/{total} left
          </span>
          {used > 0 && (
            <button
              type="button"
              onClick={onReturn}
              aria-label="Give a timeout back"
              className="rounded px-1 text-[var(--color-muted)] hover:text-[var(--color-court)]"
            >
              ↩
            </button>
          )}
        </span>
      </div>
    </div>
  )
}

function RosterColumn({
  title,
  items,
  selectedId,
  onPick,
  onSub,
  foulsOf,
  maxFouls,
}: {
  title: string
  items: RosterItem[]
  selectedId: string | null
  onPick: (id: string) => void
  onSub?: () => void
  foulsOf: (playerId: string) => number
  maxFouls: number
}) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-2">
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-bold uppercase tracking-wide text-[var(--color-muted)]">
          {title}
          {onSub ? ` · ${items.length} on court` : ''}
        </span>
        {onSub && (
          <button
            type="button"
            onClick={onSub}
            className="rounded-md border border-[var(--color-line)] px-2 py-1 text-[11px] font-bold text-[var(--color-court)] transition hover:bg-[var(--color-court)]/10"
          >
            ⇄ Sub
          </button>
        )}
      </div>
      {items.length === 0 && (
        <p className="px-1 py-3 text-center text-xs text-[var(--color-muted)]">
          No players on court. Tap <b>Sub</b> to set the lineup.
        </p>
      )}
      <ul className="flex flex-col gap-1.5">
        {items.map(({ player: p }) => {
          const on = selectedId === p.id
          const pf = foulsOf(p.id)
          const fouledOut = pf >= maxFouls
          return (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onPick(p.id)}
                className={
                  'flex w-full items-center gap-2 rounded-lg border px-2.5 py-2.5 text-left transition ' +
                  (on
                    ? 'border-[var(--color-court)] bg-[var(--color-court)]/10 shadow-[inset_3px_0_0_var(--color-court)]'
                    : fouledOut
                      ? 'border-[var(--color-bad)]/40 bg-[var(--color-bad)]/5'
                      : 'border-[var(--color-line)] hover:border-[var(--color-court)]/50')
                }
              >
                <span className="tabular w-8 flex-none text-center text-sm font-bold text-[var(--color-muted)]">
                  {p.jersey ? `#${p.jersey}` : '—'}
                </span>
                <span className="flex-1 truncate text-sm font-semibold">
                  {p.surname || p.firstName || 'Unnamed'}
                </span>
                {fouledOut ? (
                  <span className="rounded-full bg-[var(--color-bad)] px-2 py-0.5 text-[10px] font-bold text-white">
                    OUT
                  </span>
                ) : (
                  pf > 0 && (
                    <span
                      className={
                        'tabular rounded px-1.5 text-[11px] font-bold ' +
                        (pf === maxFouls - 1
                          ? 'text-[var(--color-bad)]'
                          : 'text-[var(--color-muted)]')
                      }
                    >
                      {pf}F
                    </span>
                  )
                )}
                {on && (
                  <span className="rounded-full bg-[var(--color-court)] px-2 py-0.5 text-[10px] font-bold text-white">
                    armed
                  </span>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

// Lineup editor for substitutions mode: pick exactly who is on court (max 5).
function SubModal({
  teamName,
  roster,
  onClose,
  onSave,
}: {
  teamName: string
  roster: RosterItem[]
  onClose: () => void
  onSave: (onCourtPlayerIds: string[]) => void
}) {
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(roster.filter((r) => r.onCourt).map((r) => r.player.id)),
  )
  const MAX = 5

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else if (next.size < MAX) next.add(id)
      return next
    })
  }

  const sorted = [...roster].sort(
    (a, b) => Number(a.player.jersey) - Number(b.player.jersey),
  )

  return (
    <div
      className="fixed inset-0 z-20 flex items-end justify-center bg-black/50 p-3 sm:items-center"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--color-line)] px-4 py-3">
          <div>
            <div className="text-sm font-extrabold">{teamName} — on court</div>
            <div className="text-xs text-[var(--color-muted)]">
              Tap to toggle. {selected.size}/{MAX} selected.
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid h-8 w-8 place-items-center rounded-lg text-[var(--color-muted)] hover:text-[var(--color-ink)]"
          >
            ✕
          </button>
        </div>

        <ul className="flex flex-col gap-1.5 overflow-y-auto p-3">
          {sorted.map(({ player: p }) => {
            const on = selected.has(p.id)
            const full = !on && selected.size >= MAX
            return (
              <li key={p.id}>
                <button
                  type="button"
                  disabled={full}
                  onClick={() => toggle(p.id)}
                  className={
                    'flex w-full items-center gap-2 rounded-lg border px-3 py-2.5 text-left transition ' +
                    (on
                      ? 'border-[var(--color-good)] bg-[var(--color-good)]/10'
                      : full
                        ? 'border-[var(--color-line)] opacity-40'
                        : 'border-[var(--color-line)] hover:border-[var(--color-court)]/50')
                  }
                >
                  <span
                    className={
                      'grid h-5 w-5 flex-none place-items-center rounded text-[11px] text-white ' +
                      (on ? 'bg-[var(--color-good)]' : 'bg-[var(--color-line)]')
                    }
                  >
                    {on ? '✓' : ''}
                  </span>
                  <span className="tabular w-8 flex-none font-bold text-[var(--color-muted)]">
                    {p.jersey ? `#${p.jersey}` : '—'}
                  </span>
                  <span className="flex-1 font-semibold">
                    {[p.surname, p.firstName].filter(Boolean).join(', ') || 'Unnamed'}
                  </span>
                  {on && (
                    <span className="text-[10px] font-bold uppercase text-[var(--color-good)]">
                      on court
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>

        <div className="flex gap-2 border-t border-[var(--color-line)] p-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-[var(--color-line)] py-2.5 text-sm font-bold text-[var(--color-muted)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onSave([...selected])}
            className="flex-1 rounded-xl bg-[var(--color-court)] py-2.5 text-sm font-extrabold text-white"
          >
            Save lineup
          </button>
        </div>
      </div>
    </div>
  )
}
