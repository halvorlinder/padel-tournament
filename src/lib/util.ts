import type { Gender, Player } from '../engine/types'

let counter = 0
/** Short unique-enough id (no crypto dependency needed for local single-device use). */
export function makeId(prefix = 'id'): string {
  counter = (counter + 1) % 100000
  return `${prefix}-${Date.now().toString(36)}-${counter.toString(36)}`
}

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

/**
 * Parse a pasted/typed list of players. One per line. Optional trailing gender marker:
 *   "Alice M", "Bob (f)", "Chris - female", "Dana, w"
 */
export function parsePlayerList(text: string): Player[] {
  const out: Player[] = []
  for (const raw of text.split(/[\n,;]+/)) {
    const line = raw.trim()
    if (!line) continue
    let name = line
    let gender: Gender | undefined
    const m = line.match(/^(.*?)[\s,\-(]+(m|male|man|f|female|woman|w)\)?\.?$/i)
    if (m && m[1].trim()) {
      name = m[1].trim()
      const g = m[2].toLowerCase()
      gender = g.startsWith('m') ? 'M' : 'F'
    }
    out.push({ id: makeId('p'), name, gender })
  }
  return out
}

export function teamLabel(ids: string[], players: Player[]): string {
  const byId = new Map(players.map((p) => [p.id, p.name]))
  return ids.map((id) => byId.get(id) ?? '?').join(' / ')
}
