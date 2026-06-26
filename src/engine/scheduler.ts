// Unified balanced scheduler for round-robin-style formats (americano, matches, and the
// initial round of mexicano). Builds the schedule round by round; within each round it tries
// many randomized team formations and keeps the one that best avoids repeat partnerships and
// oppositions. Player selection always favours those who've played fewest games, so games-played
// and rest are kept balanced. Greedy "pick the least-used pairing" converges toward the exact
// round-robin / Whist designs when they exist, and degrades gracefully when they don't.

import { computeFeasibility } from './feasible'
import { makeRng, shuffle, type Rng } from './rng'
import type { GeneratedSchedule, Match, Round, ScheduleConfig, ScheduleMetrics } from './types'

const PARTNER_W = 5 // strongly avoid repeating a partnership before all are used
const OPPONENT_W = 1

function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`
}

interface Counters {
  games: Map<string, number>
  rest: Map<string, number>
  partner: Map<string, number>
  opponent: Map<string, number>
}

function inc(m: Map<string, number>, k: string, by = 1): void {
  m.set(k, (m.get(k) ?? 0) + by)
}
function get(m: Map<string, number>, k: string): number {
  return m.get(k) ?? 0
}

/** Pick the n players (from `pool`) who've played fewest games; ties broken by most rest, then rng. */
function pickFewestGames(pool: string[], n: number, c: Counters, rng: Rng): string[] {
  return shuffle(rng, pool)
    .sort((x, y) => get(c.games, x) - get(c.games, y) || get(c.rest, y) - get(c.rest, x))
    .slice(0, n)
}

interface Formation {
  teams: Array<{ a: string[]; b: string[] }>
  cost: number
}

function opponentCost(teamA: string[], teamB: string[], c: Counters): number {
  let cost = 0
  for (const x of teamA) for (const y of teamB) cost += get(c.opponent, pairKey(x, y))
  return cost
}

/** Singles: pair the playing set into 1-v-1 matches minimising repeat oppositions. */
function formSingles(playing: string[], c: Counters, rng: Rng, attempts: number): Formation {
  let best: Formation | null = null
  for (let t = 0; t < attempts; t++) {
    const order = shuffle(rng, playing)
    const teams: Formation['teams'] = []
    let cost = 0
    for (let i = 0; i < order.length; i += 2) {
      const a = [order[i]]
      const b = [order[i + 1]]
      cost += OPPONENT_W * opponentCost(a, b, c)
      teams.push({ a, b })
    }
    if (!best || cost < best.cost) best = { teams, cost }
    if (cost === 0) break
  }
  return best!
}

/** Doubles (open): partition into groups of 4, choose the 2-v-2 split with the lowest cost. */
function formDoubles(playing: string[], c: Counters, rng: Rng, attempts: number): Formation {
  let best: Formation | null = null
  for (let t = 0; t < attempts; t++) {
    const order = shuffle(rng, playing)
    const teams: Formation['teams'] = []
    let cost = 0
    for (let i = 0; i < order.length; i += 4) {
      const g = order.slice(i, i + 4)
      // 3 ways to split 4 players into two pairs.
      const splits: Array<[string[], string[]]> = [
        [[g[0], g[1]], [g[2], g[3]]],
        [[g[0], g[2]], [g[1], g[3]]],
        [[g[0], g[3]], [g[1], g[2]]],
      ]
      let bestSplit = splits[0]
      let bestC = Infinity
      for (const [a, b] of splits) {
        const sc =
          PARTNER_W * (get(c.partner, pairKey(a[0], a[1])) + get(c.partner, pairKey(b[0], b[1]))) +
          OPPONENT_W * opponentCost(a, b, c)
        if (sc < bestC) {
          bestC = sc
          bestSplit = [a, b]
        }
      }
      cost += bestC
      teams.push({ a: bestSplit[0], b: bestSplit[1] })
    }
    if (!best || cost < best.cost) best = { teams, cost }
    if (cost === 0) break
  }
  return best!
}

/** Mixed doubles: each team is 1 man + 1 woman; minimise repeat partnerships and oppositions. */
function formMixed(men: string[], women: string[], c: Counters, rng: Rng, attempts: number): Formation {
  let best: Formation | null = null
  for (let t = 0; t < attempts; t++) {
    const ms = shuffle(rng, men)
    const ws = shuffle(rng, women)
    const teams2: string[][] = [] // [man, woman]
    for (let i = 0; i < ms.length; i++) teams2.push([ms[i], ws[i]])
    const teams: Formation['teams'] = []
    let cost = 0
    for (let i = 0; i < teams2.length; i += 2) {
      const a = teams2[i]
      const b = teams2[i + 1]
      cost +=
        PARTNER_W * (get(c.partner, pairKey(a[0], a[1])) + get(c.partner, pairKey(b[0], b[1]))) +
        OPPONENT_W * opponentCost(a, b, c)
      teams.push({ a, b })
    }
    if (!best || cost < best.cost) best = { teams, cost }
    if (cost === 0) break
  }
  return best!
}

function commit(round: number, formation: Formation, c: Counters): Match[] {
  const matches: Match[] = []
  formation.teams.forEach((tm, court) => {
    matches.push({ id: `m${round}-${court}`, round, court, teamA: tm.a, teamB: tm.b })
    if (tm.a.length === 2) inc(c.partner, pairKey(tm.a[0], tm.a[1]))
    if (tm.b.length === 2) inc(c.partner, pairKey(tm.b[0], tm.b[1]))
    for (const x of tm.a) {
      inc(c.games, x)
      for (const y of tm.b) inc(c.opponent, pairKey(x, y))
    }
    for (const y of tm.b) inc(c.games, y)
  })
  return matches
}

export function generateSchedule(config: ScheduleConfig): GeneratedSchedule {
  const { players, mode, mixed, courts, targetMatches, seed } = config
  const rng = makeRng(seed || 1)
  const feas = computeFeasibility(players, mode, mixed, courts)
  const ids = players.map((p) => p.id)
  const men = players.filter((p) => p.gender === 'M').map((p) => p.id)
  const women = players.filter((p) => p.gender === 'F').map((p) => p.id)

  const c: Counters = { games: new Map(), rest: new Map(), partner: new Map(), opponent: new Map() }
  const rounds: Round[] = []

  if (feas.matchesPerRound < 1 || targetMatches < 1) {
    return { rounds, metrics: emptyMetrics(players.length) }
  }

  // More attempts for smaller fields (cheap) — scaled so the worker stays snappy.
  const attempts = Math.min(2000, Math.max(200, 4000 / Math.max(1, feas.matchesPerRound)))

  let created = 0
  let roundIdx = 0
  let guard = 0
  while (created < targetMatches && guard++ < 10000) {
    const k = Math.min(feas.matchesPerRound, targetMatches - created)
    let formation: Formation
    let playingSet: string[]

    if (mode === 'doubles' && mixed) {
      const playMen = pickFewestGames(men, 2 * k, c, rng)
      const playWomen = pickFewestGames(women, 2 * k, c, rng)
      playingSet = [...playMen, ...playWomen]
      formation = formMixed(playMen, playWomen, c, rng, attempts)
    } else if (mode === 'doubles') {
      playingSet = pickFewestGames(ids, 4 * k, c, rng)
      formation = formDoubles(playingSet, c, rng, attempts)
    } else {
      playingSet = pickFewestGames(ids, 2 * k, c, rng)
      formation = formSingles(playingSet, c, rng, attempts)
    }

    const matches = commit(roundIdx, formation, c)
    const playing = new Set(playingSet)
    const resting = ids.filter((id) => !playing.has(id))
    for (const r of resting) inc(c.rest, r)
    rounds.push({ index: roundIdx, matches, resting })
    created += matches.length
    roundIdx++
  }

  return { rounds, metrics: computeMetrics(players, rounds, c, mode) }
}

function emptyMetrics(n: number): ScheduleMetrics {
  return {
    matches: 0,
    rounds: 0,
    gamesPerPlayer: { min: 0, max: 0, spread: 0 },
    partnerSpread: 0,
    opponentSpread: 0,
    restSpread: 0,
    uniquePartnerPairs: 0,
    totalPartnerPairs: (n * (n - 1)) / 2,
    score: 0,
  }
}

function spread(values: number[]): { min: number; max: number; spread: number } {
  if (values.length === 0) return { min: 0, max: 0, spread: 0 }
  const min = Math.min(...values)
  const max = Math.max(...values)
  return { min, max, spread: max - min }
}

export function computeMetrics(
  players: { id: string; gender?: 'M' | 'F' }[],
  rounds: Round[],
  c: Counters,
  mode: 'singles' | 'doubles',
): ScheduleMetrics {
  const ids = players.map((p) => p.id)
  const games = spread(ids.map((id) => get(c.games, id)))
  const rest = spread(ids.map((id) => get(c.rest, id)))
  const matches = rounds.reduce((s, r) => s + r.matches.length, 0)

  const partnerVals = [...c.partner.values()].filter((v) => v > 0)
  const opponentVals = [...c.opponent.values()].filter((v) => v > 0)
  const partnerSpread = partnerVals.length ? Math.max(...partnerVals) - Math.min(...partnerVals) : 0
  const opponentSpread = opponentVals.length ? Math.max(...opponentVals) - Math.min(...opponentVals) : 0

  // "everyone partners everyone" reference depends on whether teams are constrained, but C(n,2)
  // is the right denominator for the open/mixed cases we report on.
  const totalPartnerPairs = (ids.length * (ids.length - 1)) / 2
  const uniquePartnerPairs = mode === 'doubles' ? partnerVals.length : 0

  // Heuristic 0..100 balance score: start at 100, subtract for every kind of unevenness.
  let score = 100
  score -= games.spread * 12
  score -= rest.spread * 8
  score -= Math.max(0, partnerSpread - 1) * 10
  score -= Math.max(0, opponentSpread - 1) * 4
  score = Math.max(0, Math.min(100, Math.round(score)))

  return {
    matches,
    rounds: rounds.length,
    gamesPerPlayer: games,
    partnerSpread,
    opponentSpread,
    restSpread: rest.spread,
    uniquePartnerPairs,
    totalPartnerPairs,
    score,
  }
}
