import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/schema'
import { deleteGame, playerShort } from '../db/repo'
import {
  aggregateBox,
  emptyLine,
  gameLeaders,
  sumLines,
  teamScore,
  type BoxLine,
} from '../db/selectors'
import type { Player } from '../db/types'
import {
  buildSide,
  exportGameCsv,
  exportGamePdf,
  type ExportLeader,
  type ExportPlayer,
  type GameExport,
} from '../features/export/gameExport'
import { useSettings } from '../features/settings/settings'

interface Side {
  teamId: string
  name: string
  players: Player[]
  score: number
}

// Box score / game summary (wireframe screen 7). CSV & PDF export land in P5.
export function BoxScore() {
  const { gameId = '' } = useParams()
  const navigate = useNavigate()
  const settings = useSettings()

  const game = useLiveQuery(() => db.games.get(gameId), [gameId])
  const events =
    useLiveQuery(() => db.events.where('gameId').equals(gameId).toArray(), [gameId]) ?? []
  const data = useLiveQuery(async () => {
    if (!game) return undefined
    const [home, away, season] = await Promise.all([
      db.teams.get(game.homeTeamId),
      db.teams.get(game.awayTeamId),
      db.seasons.get(game.seasonId),
    ])
    const entries = await db.gameRoster.where('gameId').equals(gameId).toArray()
    const players = await db.players.bulkGet(entries.map((e) => e.playerId))
    const byTeam = (teamId: string): Player[] =>
      entries
        .map((e, i) => ({ e, p: players[i] }))
        .filter((x) => x.e.teamId === teamId && x.p)
        .map((x) => x.p as Player)
    return {
      seasonName: season?.name ?? 'DimeSheet',
      home: { team: home, players: byTeam(game.homeTeamId) },
      away: { team: away, players: byTeam(game.awayTeamId) },
    }
  }, [game?.id])

  if (!game || !data) {
    return <p className="text-sm text-[var(--color-muted)]">Loading box score…</p>
  }

  const box = aggregateBox(events)
  const homeScore = teamScore(events, game.homeTeamId)
  const awayScore = teamScore(events, game.awayTeamId)

  const home: Side = {
    teamId: game.homeTeamId,
    name: data.home.team?.name ?? 'Home',
    players: data.home.players,
    score: homeScore,
  }
  const away: Side = {
    teamId: game.awayTeamId,
    name: data.away.team?.name ?? 'Away',
    players: data.away.players,
    score: awayScore,
  }
  const homeWon = homeScore > awayScore
  const awayWon = awayScore > homeScore
  const currentGame = game

  async function onDeleteGame() {
    if (
      confirm(
        `Delete ${home.name} vs ${away.name} (${currentGame.date})?\n\nEvery stat recorded in this game will be removed, and season totals will update automatically. This can't be undone.`,
      )
    ) {
      await deleteGame(currentGame.id)
      navigate(`/season/${currentGame.seasonId}`)
    }
  }

  // Build the export payload from the same derived box lines shown on screen.
  const toExportPlayers = (players: Player[]): ExportPlayer[] =>
    players.map((p) => ({ player: p, line: box.get(p.id) ?? emptyLine(p.id) }))

  // Top player per category, for this game, per team.
  const leadersFor = (players: Player[]): ExportLeader[] => {
    const pm = new Map(players.map((p) => [p.id, p]))
    const lines = players.map((p) => box.get(p.id) ?? emptyLine(p.id))
    return gameLeaders(lines).map((c) => {
      const p = pm.get(c.playerId)
      return { label: c.label, player: p ? playerShort(p) : 'Player', value: c.value }
    })
  }
  const homeLeaders = leadersFor(home.players)
  const awayLeaders = leadersFor(away.players)

  const exportData: GameExport = {
    seasonName: data.seasonName,
    game,
    home: buildSide(home.name, toExportPlayers(home.players), homeScore),
    away: buildSide(away.name, toExportPlayers(away.players), awayScore),
    homeLeaders,
    awayLeaders,
    logoDataUrl: settings.logoDataUrl,
  }

  return (
    <section className="flex flex-col gap-4">
      <div>
        <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--color-muted)]">
          {game.status === 'final' ? 'Final' : 'Box score'} · {game.date}
          {game.venue ? ` · ${game.venue}` : ''}
        </div>
        <div className="mt-1 flex items-center justify-center gap-4 rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] py-4">
          <ScoreBadge name={home.name} score={home.score} win={homeWon} />
          <span className="text-sm font-bold text-[var(--color-muted)]">–</span>
          <ScoreBadge name={away.name} score={away.score} win={awayWon} right />
        </div>
      </div>

      <TeamTable side={home} box={box} />
      <TeamTable side={away} box={box} />

      {(homeLeaders.length > 0 || awayLeaders.length > 0) && (
        <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-3">
          <div className="mb-2 text-sm font-extrabold">Game leaders</div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <LeaderList name={home.name} leaders={homeLeaders} />
            <LeaderList name={away.name} leaders={awayLeaders} />
          </div>
        </div>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => void exportGameCsv(exportData)}
          className="flex-1 rounded-xl bg-[var(--color-court)] py-3 text-sm font-extrabold text-white transition hover:brightness-110"
        >
          ⬇ Export CSV
        </button>
        <button
          type="button"
          onClick={() => void exportGamePdf(exportData)}
          className="flex-1 rounded-xl bg-[var(--color-bad)] py-3 text-sm font-extrabold text-white transition hover:brightness-110"
        >
          ⬇ Export PDF
        </button>
      </div>

      {game.status === 'final' && (
        <p className="text-center text-xs text-[var(--color-muted)]">
          🔒 This game is final. Stats are locked, but you can re-export or
          delete it anytime.
        </p>
      )}

      <Link
        to={`/season/${game.seasonId}`}
        className="rounded-xl border border-[var(--color-line)] py-3 text-center text-sm font-bold text-[var(--color-muted)] transition hover:text-[var(--color-ink)]"
      >
        ← Back to season
      </Link>

      <button
        type="button"
        onClick={() => void onDeleteGame()}
        className="rounded-xl border border-[var(--color-bad)]/40 py-3 text-center text-sm font-bold text-[var(--color-bad)] transition hover:bg-[var(--color-bad)]/10"
      >
        Delete game
      </button>
    </section>
  )
}

function ScoreBadge({
  name,
  score,
  win,
  right,
}: {
  name: string
  score: number
  win: boolean
  right?: boolean
}) {
  return (
    <div className={right ? 'text-right' : 'text-left'}>
      <div className="text-xs font-bold text-[var(--color-muted)]">{name}</div>
      <div
        className={
          'tabular text-3xl font-extrabold ' +
          (win ? 'text-[var(--color-good)]' : 'text-[var(--color-ink)]')
        }
      >
        {score}
      </div>
    </div>
  )
}

function LeaderList({ name, leaders }: { name: string; leaders: ExportLeader[] }) {
  return (
    <div>
      <div className="mb-1 text-xs font-bold uppercase tracking-wide text-[var(--color-muted)]">
        {name}
      </div>
      {leaders.length === 0 ? (
        <div className="text-xs text-[var(--color-muted)]">No stats recorded.</div>
      ) : (
        <ul className="flex flex-col gap-1">
          {leaders.map((l) => (
            <li key={l.label} className="flex items-baseline justify-between gap-2 text-sm">
              <span className="text-[var(--color-muted)]">{l.label}</span>
              <span className="truncate text-right font-semibold">
                {l.player}{' '}
                <span className="tabular text-[var(--color-court)]">({l.value})</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// Only the numeric stat columns (exclude the string playerId).
type StatKey = Exclude<keyof BoxLine, 'playerId'>

const COLS: { key: StatKey; label: string }[] = [
  { key: 'pts', label: 'PTS' },
  { key: 'reb', label: 'REB' },
  { key: 'ast', label: 'AST' },
  { key: 'stl', label: 'STL' },
  { key: 'blk', label: 'BLK' },
  { key: 'to', label: 'TO' },
  { key: 'pf', label: 'PF' },
  { key: 'threeM', label: '3PM' },
]

function TeamTable({ side, box }: { side: Side; box: Map<string, BoxLine> }) {
  const lines = side.players.map((p) => box.get(p.id) ?? emptyLine(p.id))
  const totals = sumLines(lines)

  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)]">
      <div className="px-3 py-2 text-sm font-extrabold">{side.name}</div>
      <table className="tabular w-full border-collapse text-sm">
        <thead>
          <tr className="border-t border-[var(--color-line)] text-[11px] text-[var(--color-muted)]">
            <th className="px-3 py-2 text-left font-bold">Player</th>
            {COLS.map((c) => (
              <th key={c.key} className="px-2 py-2 text-right font-bold">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {side.players.map((p, i) => {
            const l = lines[i]
            return (
              <tr key={p.id} className="border-t border-[var(--color-line)]">
                <td className="px-3 py-2 text-left font-semibold">
                  <span className="text-[var(--color-muted)]">
                    {p.jersey ? `#${p.jersey} ` : ''}
                  </span>
                  {p.surname || p.firstName || 'Unnamed'}
                </td>
                {COLS.map((c) => (
                  <td key={c.key} className="px-2 py-2 text-right text-[var(--color-muted)]">
                    {l[c.key]}
                  </td>
                ))}
              </tr>
            )
          })}
          <tr className="border-t-2 border-[var(--color-line)] font-extrabold">
            <td className="px-3 py-2 text-left">Team</td>
            {COLS.map((c) => (
              <td key={c.key} className="px-2 py-2 text-right">
                {totals[c.key]}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  )
}
