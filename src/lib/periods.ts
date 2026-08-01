import type { Period } from '../db/types'

// Period helpers. The game has no clock — only the score and the current
// period (quarters, then overtime) are tracked. The number of regulation
// quarters is configurable (default 4).

const DEFAULT_REGULATION = 4

function quarterNum(p: Period): number | null {
  const m = /^Q(\d+)$/.exec(p)
  return m ? Number(m[1]) : null
}
function otNum(p: Period): number | null {
  const m = /^OT(\d+)$/.exec(p)
  return m ? Number(m[1]) : null
}

/** Advance a period: Q1→…→Q{regulation}→OT1→OT2→… */
export function nextPeriod(p: Period, regulation = DEFAULT_REGULATION): Period {
  const q = quarterNum(p)
  if (q !== null) return q < regulation ? (`Q${q + 1}` as Period) : 'OT1'
  const ot = otNum(p)
  if (ot !== null) return `OT${ot + 1}`
  return 'Q1'
}

/** Step back a period (never before Q1). */
export function prevPeriod(p: Period, regulation = DEFAULT_REGULATION): Period {
  const q = quarterNum(p)
  if (q !== null) return q > 1 ? (`Q${q - 1}` as Period) : 'Q1'
  const ot = otNum(p)
  if (ot !== null) return ot > 1 ? (`OT${ot - 1}` as Period) : (`Q${regulation}` as Period)
  return 'Q1'
}

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0])
}

/** Big scoreboard label: "1st", "2nd", … "OT", "2OT". */
export function periodLabel(p: Period): string {
  const q = quarterNum(p)
  if (q !== null) return ordinal(q)
  const ot = otNum(p)
  if (ot !== null) return ot === 1 ? 'OT' : `${ot}OT`
  return p
}
