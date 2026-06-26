// Single-elimination knockout. Entrants (individuals for singles, fixed pairs for doubles —
// mixed pairs respect the 1M+1F rule) are seeded into a power-of-two bracket; non-powers get byes
// distributed by standard seeding so top seeds meet late. Winners are recomputed from results, and
// byes auto-advance. Matches in a round are independent, so they can run in parallel across courts.

import { makeRng, shuffle } from './rng'
import type { MatchResult, Mode, Player } from './types'

export interface Entrant {
  id: string
  playerIds: string[]
  label: string
}

export interface BracketMatch {
  id: string
  round: number
  index: number
  /** entrant id, null = bye, undefined = not yet decided (awaiting a prior round). */
  aId?: string | null
  bId?: string | null
  winnerId?: string | null
  result?: MatchResult
}

export interface Knockout {
  entrants: Entrant[]
  size: number // power of two
  rounds: number
  matches: BracketMatch[]
}

function nextPow2(n: number): number {
  let p = 1
  while (p < n) p *= 2
  return Math.max(p, 1)
}

/** 1-indexed standard bracket seeding order for a bracket of `n` (power of two) slots. */
export function seedOrder(n: number): number[] {
  let pots = [1]
  while (pots.length < n) {
    const len = pots.length * 2
    const next: number[] = []
    for (const p of pots) {
      next.push(p)
      next.push(len + 1 - p)
    }
    pots = next
  }
  return pots
}

/** Form entrants from players. Doubles pairs are randomised; mixed pairs are 1 man + 1 woman. */
export function makeEntrants(players: Player[], mode: Mode, mixed: boolean, seed: number): Entrant[] {
  const rng = makeRng(seed + 7)
  if (mode === 'singles') {
    return players.map((p) => ({ id: `e-${p.id}`, playerIds: [p.id], label: p.name }))
  }
  const name = (id: string) => players.find((p) => p.id === id)?.name ?? '?'
  const entrants: Entrant[] = []
  if (mixed) {
    const men = shuffle(rng, players.filter((p) => p.gender === 'M').map((p) => p.id))
    const women = shuffle(rng, players.filter((p) => p.gender === 'F').map((p) => p.id))
    const pairs = Math.min(men.length, women.length)
    for (let i = 0; i < pairs; i++) {
      entrants.push({ id: `e${i}`, playerIds: [men[i], women[i]], label: `${name(men[i])} / ${name(women[i])}` })
    }
  } else {
    const ids = shuffle(rng, players.map((p) => p.id))
    for (let i = 0; i + 1 < ids.length; i += 2) {
      entrants.push({ id: `e${i}`, playerIds: [ids[i], ids[i + 1]], label: `${name(ids[i])} / ${name(ids[i + 1])}` })
    }
  }
  return entrants
}

/** Create a knockout from entrants. `randomSeed` shuffles seeding; otherwise entrant order is the seeding. */
export function createKnockout(entrants: Entrant[], randomSeed: boolean, seed: number): Knockout {
  const rng = makeRng(seed + 3)
  const seeded = randomSeed ? shuffle(rng, entrants) : entrants.slice()
  const size = nextPow2(seeded.length)
  const rounds = Math.max(1, Math.log2(size))
  const order = seedOrder(size) // 1-indexed seed at each slot

  // slot -> entrant id or null (bye)
  const slots: (string | null)[] = order.map((s) => (s <= seeded.length ? seeded[s - 1].id : null))

  const matches: BracketMatch[] = []
  // Round 0 from slot pairs.
  for (let i = 0; i < size / 2; i++) {
    matches.push({ id: `k0-${i}`, round: 0, index: i, aId: slots[2 * i], bId: slots[2 * i + 1] })
  }
  // Later rounds start undecided.
  for (let r = 1; r < rounds; r++) {
    const count = size / Math.pow(2, r + 1)
    for (let i = 0; i < count; i++) {
      matches.push({ id: `k${r}-${i}`, round: r, index: i, aId: undefined, bId: undefined })
    }
  }

  const ko: Knockout = { entrants: seeded, size, rounds, matches }
  recomputeKnockout(ko)
  return ko
}

function winnerOf(m: BracketMatch): string | null | undefined {
  // Bye: one side null and the other a real entrant -> the real side advances.
  if (m.aId === null && m.bId != null) return m.bId
  if (m.bId === null && m.aId != null) return m.aId
  if (m.aId == null || m.bId == null) return undefined // not ready
  if (m.result) return m.result.a > m.result.b ? m.aId : m.result.b > m.result.a ? m.bId : undefined
  return undefined
}

/** Recompute winners + propagate into later rounds. Call after any result change. */
export function recomputeKnockout(ko: Knockout): Knockout {
  const byRound: Record<number, BracketMatch[]> = {}
  for (const m of ko.matches) (byRound[m.round] ??= []).push(m)
  for (const r of Object.keys(byRound)) byRound[+r].sort((a, b) => a.index - b.index)

  for (let r = 0; r < ko.rounds; r++) {
    for (const m of byRound[r] ?? []) {
      m.winnerId = winnerOf(m) ?? null
      if (m.winnerId === undefined) m.winnerId = null
    }
    // Feed winners into next round.
    const next = byRound[r + 1]
    if (!next) continue
    const cur = byRound[r] ?? []
    for (const nm of next) {
      const feedA = cur[nm.index * 2]
      const feedB = cur[nm.index * 2 + 1]
      nm.aId = feedA ? readyWinner(feedA) : undefined
      nm.bId = feedB ? readyWinner(feedB) : undefined
    }
  }
  return ko
}

/** Winner if the match is genuinely decided (result or bye); otherwise undefined (TBD). */
function readyWinner(m: BracketMatch): string | null | undefined {
  const w = winnerOf(m)
  return w === undefined ? undefined : w
}

export function knockoutChampion(ko: Knockout): Entrant | null {
  const finals = ko.matches.filter((m) => m.round === ko.rounds - 1)
  const w = finals[0]?.winnerId
  return w ? ko.entrants.find((e) => e.id === w) ?? null : null
}
