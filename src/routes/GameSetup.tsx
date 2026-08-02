import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/schema'
import { createGame } from '../db/repo'
import { useSettings } from '../features/settings/settings'
import type { Player } from '../db/types'

const today = () => new Date().toISOString().slice(0, 10)

// Game setup (wireframe screen 5): pick Home vs Away, then check the players
// who actually play today. Absent players are simply left unchecked.
export function GameSetup() {
  const { seasonId = '' } = useParams()
  const navigate = useNavigate()
  const settings = useSettings()

  const teams = useLiveQuery(
    () => db.teams.where('seasonId').equals(seasonId).sortBy('name'),
    [seasonId],
  )

  const [homeId, setHomeId] = useState('')
  const [awayId, setAwayId] = useState('')
  const [date, setDate] = useState(today())
  const [venue, setVenue] = useState('')
  const [threshold, setThreshold] = useState(settings.defaultFoulThreshold)

  // Pick up the league's default bonus threshold once settings load.
  useEffect(() => {
    setThreshold(settings.defaultFoulThreshold)
  }, [settings.defaultFoulThreshold])

  // Prefill the first two teams once they load.
  useEffect(() => {
    if (teams && teams.length >= 1 && !homeId) setHomeId(teams[0].id)
    if (teams && teams.length >= 2 && !awayId) setAwayId(teams[1].id)
  }, [teams, homeId, awayId])

  const homePlayers = useLiveQuery(
    () => (homeId ? db.players.where('teamId').equals(homeId).sortBy('jersey') : []),
    [homeId],
  )
  const awayPlayers = useLiveQuery(
    () => (awayId ? db.players.where('teamId').equals(awayId).sortBy('jersey') : []),
    [awayId],
  )

  // Active-player selection, keyed by playerId (defaults to everyone checked).
  const [active, setActive] = useState<Record<string, boolean>>({})
  const isActive = (id: string) => active[id] !== false
  const toggle = (id: string) =>
    setActive((a) => ({ ...a, [id]: a[id] === false ? true : false }))

  const sameTeam = homeId !== '' && homeId === awayId
  const homeCount = (homePlayers ?? []).filter((p) => isActive(p.id)).length
  const awayCount = (awayPlayers ?? []).filter((p) => isActive(p.id)).length
  const canStart = !sameTeam && homeId && awayId && homeCount > 0 && awayCount > 0

  const teamOptions = useMemo(() => teams ?? [], [teams])

  async function start() {
    if (!canStart) return
    const activePlayers = [
      ...(homePlayers ?? [])
        .filter((p) => isActive(p.id))
        .map((p) => ({ teamId: homeId, playerId: p.id })),
      ...(awayPlayers ?? [])
        .filter((p) => isActive(p.id))
        .map((p) => ({ teamId: awayId, playerId: p.id })),
    ]
    const gameId = await createGame(
      {
        seasonId,
        homeTeamId: homeId,
        awayTeamId: awayId,
        date,
        venue,
        foulThreshold: threshold,
        timeoutsPerQuarter: settings.timeoutsPerQuarter,
        quarters: settings.quarters,
        maxFouls: settings.maxFoulsPerPlayer,
        substitutions: settings.enableSubstitutions,
      },
      activePlayers,
    )
    // Replace the setup page in history so Back from the live game returns to
    // the season (Games tab), not back into New Game.
    navigate(`/game/${gameId}`, { replace: true })
  }

  if (teams && teams.length < 2) {
    return (
      <section className="flex flex-col gap-3">
        <h1 className="text-xl font-extrabold tracking-tight">New game</h1>
        <div className="rounded-xl border border-dashed border-[var(--color-line)] px-4 py-10 text-center text-sm text-[var(--color-muted)]">
          You need at least two teams (with players) before starting a game. Add
          them from the season’s Teams tab.
        </div>
      </section>
    )
  }

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-xl font-extrabold tracking-tight">New game</h1>

      {/* Matchup */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <TeamSelect label="Home" value={homeId} onChange={setHomeId} options={teamOptions} />
        <span className="pb-1 text-sm font-bold text-[var(--color-muted)]">vs</span>
        <TeamSelect label="Away" value={awayId} onChange={setAwayId} options={teamOptions} />
      </div>
      {sameTeam && (
        <p className="text-xs font-semibold text-[var(--color-bad)]">
          Home and Away must be different teams.
        </p>
      )}

      {/* Game meta */}
      <div className="flex flex-wrap gap-2">
        <label className="flex flex-1 flex-col gap-1">
          <span className="text-xs font-bold text-[var(--color-muted)]">Date</span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-court)]"
          />
        </label>
        <label className="flex flex-[2] flex-col gap-1">
          <span className="text-xs font-bold text-[var(--color-muted)]">Venue (optional)</span>
          <input
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            placeholder="e.g. Barangay Court"
            className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-court)]"
          />
        </label>
        <label className="flex w-28 flex-col gap-1">
          <span className="text-xs font-bold text-[var(--color-muted)]">Bonus at</span>
          <input
            type="number"
            min={1}
            value={threshold}
            onChange={(e) => setThreshold(Math.max(1, Number(e.target.value) || 1))}
            className="tabular rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-court)]"
          />
        </label>
      </div>

      {/* Rosters */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <RosterPicker
          title="Home"
          count={homeCount}
          players={homePlayers}
          isActive={isActive}
          toggle={toggle}
        />
        <RosterPicker
          title="Away"
          count={awayCount}
          players={awayPlayers}
          isActive={isActive}
          toggle={toggle}
        />
      </div>

      <button
        type="button"
        disabled={!canStart}
        onClick={start}
        className="rounded-xl bg-[var(--color-court)] px-4 py-3 text-sm font-extrabold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
      >
        ▶ Start Game
      </button>
    </section>
  )
}

function TeamSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  options: { id: string; name: string }[]
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-bold text-[var(--color-muted)]">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-sm font-semibold outline-none focus:border-[var(--color-court)]"
      >
        {options.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
    </label>
  )
}

function RosterPicker({
  title,
  count,
  players,
  isActive,
  toggle,
}: {
  title: string
  count: number
  players: Player[] | undefined
  isActive: (id: string) => boolean
  toggle: (id: string) => void
}) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wide text-[var(--color-muted)]">
          {title}
        </span>
        <span className="tabular text-xs font-bold text-[var(--color-court)]">
          {count} playing
        </span>
      </div>
      {players?.length === 0 && (
        <p className="py-4 text-center text-xs text-[var(--color-muted)]">
          This team has no players.
        </p>
      )}
      <ul className="flex flex-col gap-1.5">
        {players?.map((p) => {
          const on = isActive(p.id)
          return (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => toggle(p.id)}
                className={
                  'flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-sm transition ' +
                  (on
                    ? 'border-[var(--color-court)] bg-[var(--color-court)]/5'
                    : 'border-[var(--color-line)] opacity-55')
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
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
