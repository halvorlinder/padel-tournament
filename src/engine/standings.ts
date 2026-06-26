// Derive standings from match results. Points formats rank by total points scored; binary-match
// formats rank by wins (tie-broken on point difference). Standings are never stored — always
// recomputed from results so they can't drift out of sync.

import type { Format, Match, Player } from './types'

export interface StandingRow {
  playerId: string
  name: string
  played: number
  wins: number
  losses: number
  pointsFor: number
  pointsAgainst: number
  diff: number
  /** The value rows are ranked by (points for americano/mexicano, wins for matches). */
  rank: number
}

export function computeStandings(players: Player[], matches: Match[], format: Format): StandingRow[] {
  const rows = new Map<string, StandingRow>()
  for (const p of players) {
    rows.set(p.id, {
      playerId: p.id,
      name: p.name,
      played: 0,
      wins: 0,
      losses: 0,
      pointsFor: 0,
      pointsAgainst: 0,
      diff: 0,
      rank: 0,
    })
  }

  for (const m of matches) {
    if (!m.result) continue
    const { a, b } = m.result
    for (const id of m.teamA) applyResult(rows.get(id), a, b)
    for (const id of m.teamB) applyResult(rows.get(id), b, a)
  }

  const pointsBased = format === 'americano' || format === 'mexicano'
  const list = [...rows.values()]
  for (const r of list) {
    r.diff = r.pointsFor - r.pointsAgainst
    r.rank = pointsBased ? r.pointsFor : r.wins
  }

  list.sort(
    (x, y) =>
      y.rank - x.rank ||
      y.diff - x.diff ||
      y.wins - x.wins ||
      x.name.localeCompare(y.name),
  )
  return list
}

function applyResult(row: StandingRow | undefined, scoreFor: number, scoreAgainst: number): void {
  if (!row) return
  row.played++
  row.pointsFor += scoreFor
  row.pointsAgainst += scoreAgainst
  if (scoreFor > scoreAgainst) row.wins++
  else if (scoreFor < scoreAgainst) row.losses++
}
