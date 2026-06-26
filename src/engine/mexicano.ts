// Mexicano: each new round's pairings come from the *current* standings rather than a fixed
// rotation. Classic shape per court of 4 (ranked p1..p4): (p1 + p4) vs (p2 + p3) — strongest with
// weakest — which keeps matches competitive. Players who've played fewest games are picked first so
// rest stays fair, then ranked within the playing set to seed the pairings.

import { computeFeasibility } from './feasible'
import { makeRng, shuffle } from './rng'
import { computeStandings, type StandingRow } from './standings'
import type { Match, Player, Round } from './types'

export interface MexicanoConfig {
  players: Player[]
  mode: 'singles' | 'doubles'
  mixed: boolean
  courts: number
  seed: number
}

function gamesPlayedMap(players: Player[], rounds: Round[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const p of players) m.set(p.id, 0)
  for (const r of rounds) {
    for (const match of r.matches) {
      for (const id of [...match.teamA, ...match.teamB]) m.set(id, (m.get(id) ?? 0) + 1)
    }
  }
  return m
}

/** Build the next mexicano round from results so far. Returns null if no match can be fielded. */
export function nextMexicanoRound(
  cfg: MexicanoConfig,
  priorRounds: Round[],
): Round | null {
  const { players, mode, mixed, courts, seed } = cfg
  const feas = computeFeasibility(players, mode, mixed, courts)
  if (feas.matchesPerRound < 1) return null

  const roundIdx = priorRounds.length
  const rng = makeRng(seed + roundIdx + 1)
  const standings = computeStandings(players, priorRounds.flatMap((r) => r.matches), 'mexicano')
  const rankIndex = new Map(standings.map((s, i) => [s.playerId, i]))
  const games = gamesPlayedMap(players, priorRounds)

  // Lowest games first (rest fairness), ties by best rank, then random.
  const byPriority = (a: string, b: string) =>
    (games.get(a) ?? 0) - (games.get(b) ?? 0) ||
    (rankIndex.get(a) ?? 0) - (rankIndex.get(b) ?? 0)

  const k = feas.matchesPerRound
  const matches: Match[] = []
  const playing = new Set<string>()

  if (mode === 'doubles' && mixed) {
    const men = players.filter((p) => p.gender === 'M').map((p) => p.id)
    const women = players.filter((p) => p.gender === 'F').map((p) => p.id)
    const playMen = shuffle(rng, men).sort(byPriority).slice(0, 2 * k)
    const playWomen = shuffle(rng, women).sort(byPriority).slice(0, 2 * k)
    // Rank within the playing set.
    playMen.sort((a, b) => (rankIndex.get(a) ?? 0) - (rankIndex.get(b) ?? 0))
    playWomen.sort((a, b) => (rankIndex.get(a) ?? 0) - (rankIndex.get(b) ?? 0))
    for (let court = 0; court < k; court++) {
      const m1 = playMen[2 * court]
      const m2 = playMen[2 * court + 1]
      const w1 = playWomen[2 * court]
      const w2 = playWomen[2 * court + 1]
      // strongest man with weakest woman of the group, and vice-versa
      matches.push(mk(roundIdx, court, [m1, w2], [m2, w1]))
      ;[m1, m2, w1, w2].forEach((id) => playing.add(id))
    }
  } else {
    const per = mode === 'singles' ? 2 : 4
    const pool = shuffle(rng, players.map((p) => p.id)).sort(byPriority).slice(0, k * per)
    pool.sort((a, b) => (rankIndex.get(a) ?? 0) - (rankIndex.get(b) ?? 0))
    for (let court = 0; court < k; court++) {
      if (mode === 'singles') {
        const p1 = pool[2 * court]
        const p2 = pool[2 * court + 1]
        matches.push(mk(roundIdx, court, [p1], [p2]))
        playing.add(p1)
        playing.add(p2)
      } else {
        const g = pool.slice(4 * court, 4 * court + 4) // ranked p1..p4
        matches.push(mk(roundIdx, court, [g[0], g[3]], [g[1], g[2]]))
        g.forEach((id) => playing.add(id))
      }
    }
  }

  const resting = players.map((p) => p.id).filter((id) => !playing.has(id))
  return { index: roundIdx, matches, resting }
}

function mk(round: number, court: number, teamA: string[], teamB: string[]): Match {
  return { id: `m${round}-${court}`, round, court, teamA, teamB }
}

export type { StandingRow }
