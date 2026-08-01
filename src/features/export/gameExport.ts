import Papa from 'papaparse'
import type { Game, Player } from '../../db/types'
import { sumLines, type BoxLine } from '../../db/selectors'
import { playerLabel } from '../../db/repo'
import { saveFile } from '../../lib/download'

// Structured, presentation-ready view of a finished game, shared by the CSV
// and PDF exporters so both stay identical.
export interface ExportPlayer {
  player: Player
  line: BoxLine
}
export interface ExportSide {
  name: string
  players: ExportPlayer[]
  totals: BoxLine
  score: number
}
export interface ExportLeader {
  label: string
  player: string
  value: number
}
export interface GameExport {
  seasonName: string
  game: Game
  home: ExportSide
  away: ExportSide
  homeLeaders?: ExportLeader[]
  awayLeaders?: ExportLeader[]
  logoDataUrl?: string // league logo, embedded on the PDF header
}

export function buildSide(
  name: string,
  players: ExportPlayer[],
  score: number,
): ExportSide {
  return { name, players, totals: sumLines(players.map((p) => p.line)), score }
}

// Columns shared by CSV and PDF.
const COLUMNS = ['PTS', 'REB', 'AST', 'STL', 'BLK', 'TO', 'PF', '2PM', '3PM', 'FTM'] as const
const cells = (l: BoxLine): (string | number)[] => [
  l.pts, l.reb, l.ast, l.stl, l.blk, l.to, l.pf, l.twoM, l.threeM, l.ftm,
]

function baseName(g: GameExport): string {
  const clean = (s: string) => s.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '')
  return `${clean(g.seasonName)}_${clean(g.home.name)}-vs-${clean(g.away.name)}_${g.game.date}`
}

// ---------- CSV ----------

export async function exportGameCsv(g: GameExport): Promise<void> {
  const header = ['Team', '#', 'Player', ...COLUMNS]
  const sideRows = (s: ExportSide) => [
    ...s.players.map((p) => [
      s.name,
      p.player.jersey,
      playerLabel(p.player),
      ...cells(p.line),
    ]),
    [s.name, '', 'TEAM', ...cells(s.totals)],
  ]

  const leaderRows = (name: string, leaders?: ExportLeader[]) =>
    leaders && leaders.length
      ? [
          [`${name} leaders`],
          ...leaders.map((l) => [l.label, l.player, l.value]),
          [],
        ]
      : []

  const rows: (string | number)[][] = [
    [g.seasonName],
    [`${g.home.name} vs ${g.away.name}`],
    [`Date: ${g.game.date}${g.game.venue ? `  Venue: ${g.game.venue}` : ''}`],
    [`Final: ${g.home.name} ${g.home.score} - ${g.away.name} ${g.away.score}`],
    [],
    header,
    ...sideRows(g.home),
    [],
    ...sideRows(g.away),
    [],
    ['GAME LEADERS'],
    ...leaderRows(g.home.name, g.homeLeaders),
    ...leaderRows(g.away.name, g.awayLeaders),
  ]

  const csv = Papa.unparse(rows)
  await saveFile(`${baseName(g)}.csv`, csv, 'text/csv;charset=utf-8;')
}

// ---------- PDF ----------

// jsPDF (+ its html2canvas dependency) is ~400 kB, so we load it on demand —
// only when the user actually taps "Export PDF" — to keep the app's first load
// fast on mobile.
export async function exportGamePdf(g: GameExport): Promise<void> {
  const [{ jsPDF }, autoTableMod] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ])
  const autoTable = autoTableMod.default
  const doc = new jsPDF()
  const margin = 14

  if (g.logoDataUrl) {
    try {
      const pageWidth = doc.internal.pageSize.getWidth()
      doc.addImage(g.logoDataUrl, 'PNG', pageWidth - margin - 18, 10, 18, 18)
    } catch {
      // A bad/unsupported image shouldn't block the export.
    }
  }

  doc.setFontSize(15)
  doc.text(g.seasonName, margin, 18)
  doc.setFontSize(12)
  doc.text(
    `${g.home.name} ${g.home.score}  –  ${g.away.score} ${g.away.name}`,
    margin,
    26,
  )
  doc.setFontSize(9)
  doc.setTextColor(120)
  doc.text(
    `Final · ${g.game.date}${g.game.venue ? ` · ${g.game.venue}` : ''}`,
    margin,
    32,
  )
  doc.setTextColor(0)

  let y = 38
  for (const side of [g.home, g.away]) {
    doc.setFontSize(11)
    doc.text(`${side.name} — ${side.score}`, margin, y)
    autoTable(doc, {
      startY: y + 2,
      head: [['#', 'Player', ...COLUMNS]],
      body: [
        ...side.players.map((p) => [
          p.player.jersey,
          playerLabel(p.player),
          ...cells(p.line),
        ]),
        ['', 'TEAM', ...cells(side.totals)],
      ],
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [217, 85, 42] },
      columnStyles: { 1: { halign: 'left' } },
      theme: 'grid',
    })
    // jspdf-autotable stashes the final Y on the doc after each table.
    y =
      (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
        .finalY + 10
  }

  // Game leaders
  const leaderBlocks: [string, ExportLeader[] | undefined][] = [
    [g.home.name, g.homeLeaders],
    [g.away.name, g.awayLeaders],
  ]
  if (leaderBlocks.some(([, l]) => l && l.length)) {
    doc.setFontSize(12)
    doc.text('Game leaders', margin, y)
    y += 6
    doc.setFontSize(9)
    for (const [name, leaders] of leaderBlocks) {
      if (!leaders || !leaders.length) continue
      doc.setTextColor(120)
      doc.text(name, margin, y)
      doc.setTextColor(0)
      y += 5
      for (const l of leaders) {
        doc.text(`${l.label}: ${l.player} (${l.value})`, margin + 4, y)
        y += 5
      }
      y += 2
    }
  }

  await saveFile(`${baseName(g)}.pdf`, doc.output('blob'), 'application/pdf')
}
