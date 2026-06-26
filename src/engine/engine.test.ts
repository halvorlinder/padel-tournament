import { describe, it, expect } from 'vitest'
import { generateSchedule } from './scheduler'
import { computeFeasibility } from './feasible'
import { computeStandings } from './standings'
import { nextMexicanoRound } from './mexicano'
import { createKnockout, makeEntrants, knockoutChampion, recomputeKnockout } from './bracket'
import type { Gender, Player, Round, ScheduleConfig } from './types'

function makePlayers(n: number, genders?: Gender[]): Player[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `p${i}`,
    name: `P${i}`,
    gender: genders?.[i],
  }))
}

function baseConfig(players: Player[], over: Partial<ScheduleConfig> = {}): ScheduleConfig {
  return {
    format: 'americano',
    mode: 'doubles',
    mixed: false,
    players,
    courts: 1,
    targetMatches: 1,
    seed: 42,
    pointsPerMatch: 24,
    ...over,
  }
}

/** Assert no player appears twice within one round. */
function noDoubleBooking(rounds: Round[]) {
  for (const r of rounds) {
    const seen = new Set<string>()
    for (const m of r.matches) {
      for (const id of [...m.teamA, ...m.teamB]) {
        expect(seen.has(id), `double-booked ${id} in round ${r.index}`).toBe(false)
        seen.add(id)
      }
    }
  }
}

describe('feasibility', () => {
  it('singles round-robin full = C(n,2)', () => {
    const f = computeFeasibility(makePlayers(5), 'singles', false, 2)
    expect(f.perMatch).toBe(2)
    expect(f.matchesPerRound).toBe(2) // min(courts=2, floor(5/2)=2)
    expect(f.full).toBeGreaterThanOrEqual(10) // C(5,2)=10, rounded to whole rounds
  })

  it('mixed doubles needs 2M + 2F per match', () => {
    const f = computeFeasibility(
      makePlayers(6, ['M', 'M', 'M', 'F', 'F', 'F']),
      'doubles',
      true,
      3,
    )
    expect(f.matchesPerRound).toBe(1) // floor(3/2)=1
  })

  it('flags infeasible mixed', () => {
    const f = computeFeasibility(makePlayers(4, ['M', 'M', 'M', 'F']), 'doubles', true, 2)
    expect(f.problem).toBeTruthy()
  })
})

describe('americano doubles scheduling', () => {
  it('8 players, full schedule: everyone partners everyone ~once, balanced games', () => {
    const players = makePlayers(8)
    const f = computeFeasibility(players, 'doubles', false, 2)
    const { rounds, metrics } = generateSchedule(
      baseConfig(players, { courts: 2, targetMatches: f.full }),
    )
    noDoubleBooking(rounds)
    expect(metrics.matches).toBe(f.full)
    expect(metrics.gamesPerPlayer.spread).toBeLessThanOrEqual(1)
    // Whist-style: 8 players -> each of C(8,2)=28 pairs partners exactly once.
    expect(metrics.partnerSpread).toBeLessThanOrEqual(1)
  })

  it('respects court limit and target match count exactly', () => {
    const players = makePlayers(12)
    const { rounds, metrics } = generateSchedule(
      baseConfig(players, { courts: 2, targetMatches: 9 }),
    )
    expect(metrics.matches).toBe(9)
    for (const r of rounds) expect(r.matches.length).toBeLessThanOrEqual(2)
    noDoubleBooking(rounds)
  })

  it('odd player counts rest fairly', () => {
    const players = makePlayers(7)
    const f = computeFeasibility(players, 'doubles', false, 1)
    const { rounds, metrics } = generateSchedule(
      baseConfig(players, { courts: 1, targetMatches: f.full }),
    )
    noDoubleBooking(rounds)
    expect(metrics.restSpread).toBeLessThanOrEqual(2)
    expect(metrics.gamesPerPlayer.spread).toBeLessThanOrEqual(2)
  })
})

describe('mixed doubles constraint', () => {
  it('every team is exactly 1 man + 1 woman', () => {
    const genders: Gender[] = ['M', 'M', 'M', 'M', 'F', 'F', 'F', 'F']
    const players = makePlayers(8, genders)
    const gender = new Map(players.map((p) => [p.id, p.gender]))
    const f = computeFeasibility(players, 'doubles', true, 2)
    const { rounds } = generateSchedule(
      baseConfig(players, { mixed: true, courts: 2, targetMatches: f.full }),
    )
    noDoubleBooking(rounds)
    for (const r of rounds) {
      for (const m of r.matches) {
        for (const team of [m.teamA, m.teamB]) {
          const g = team.map((id) => gender.get(id))
          expect(g.sort().join('')).toBe('FM') // one M, one F
        }
      }
    }
  })

  it('unequal genders: surplus rests, never two same-gender on a team', () => {
    const genders: Gender[] = ['M', 'M', 'M', 'M', 'M', 'F', 'F', 'F'] // 5M 3F
    const players = makePlayers(8, genders)
    const gender = new Map(players.map((p) => [p.id, p.gender]))
    const { rounds } = generateSchedule(
      baseConfig(players, { mixed: true, courts: 1, targetMatches: 6 }),
    )
    for (const r of rounds) {
      for (const m of r.matches) {
        for (const team of [m.teamA, m.teamB]) {
          const g = team.map((id) => gender.get(id))
          expect(new Set(g).size).toBe(2) // never MM or FF
        }
      }
    }
  })
})

describe('singles scheduling', () => {
  it('round-robin: everyone plays everyone once', () => {
    const players = makePlayers(6)
    const f = computeFeasibility(players, 'singles', false, 3)
    const { rounds } = generateSchedule(
      baseConfig(players, { mode: 'singles', courts: 3, targetMatches: f.full }),
    )
    noDoubleBooking(rounds)
    // Count distinct opponent pairs.
    const seen = new Set<string>()
    for (const r of rounds)
      for (const m of r.matches) {
        const a = m.teamA[0]
        const b = m.teamB[0]
        seen.add(a < b ? `${a}|${b}` : `${b}|${a}`)
      }
    expect(seen.size).toBe(15) // C(6,2)
  })
})

describe('standings', () => {
  it('sums points for americano and ranks by total', () => {
    const players = makePlayers(4)
    const matches = [
      { id: 'm', round: 0, court: 0, teamA: ['p0', 'p1'], teamB: ['p2', 'p3'], result: { a: 24, b: 10 } },
      { id: 'm2', round: 1, court: 0, teamA: ['p0', 'p2'], teamB: ['p1', 'p3'], result: { a: 20, b: 14 } },
    ]
    const rows = computeStandings(players, matches, 'americano')
    expect(rows[0].playerId).toBe('p0') // 24 + 20 = 44, top
    expect(rows[0].pointsFor).toBe(44)
  })

  it('ranks by wins for binary matches', () => {
    const players = makePlayers(2)
    const matches = [
      { id: 'm', round: 0, court: 0, teamA: ['p0'], teamB: ['p1'], result: { a: 6, b: 3 } },
    ]
    const rows = computeStandings(players, matches, 'matches')
    expect(rows[0].playerId).toBe('p0')
    expect(rows[0].wins).toBe(1)
  })
})

describe('mexicano', () => {
  it('first round is valid and competitive seeding holds after results', () => {
    const players = makePlayers(8)
    const cfg = { players, mode: 'doubles' as const, mixed: false, courts: 2, seed: 1 }
    const r0 = nextMexicanoRound(cfg, [])
    expect(r0).not.toBeNull()
    noDoubleBooking([r0!])
    // enter results, generate next round
    for (const m of r0!.matches) m.result = { a: 24, b: 16 }
    const r1 = nextMexicanoRound(cfg, [r0!])
    expect(r1).not.toBeNull()
    noDoubleBooking([r1!])
  })
})

describe('knockout', () => {
  it('champion emerges after filling all results (power of two)', () => {
    const players = makePlayers(4)
    const entrants = makeEntrants(players, 'singles', false, 1)
    const ko = createKnockout(entrants, false, 1)
    expect(ko.size).toBe(4)
    for (const m of ko.matches.filter((x) => x.round === 0)) m.result = { a: 6, b: 0 }
    recomputeKnockout(ko)
    const final = ko.matches.find((m) => m.round === 1)!
    final.result = { a: 6, b: 2 }
    recomputeKnockout(ko)
    expect(knockoutChampion(ko)).not.toBeNull()
  })

  it('byes auto-advance for non-power-of-two', () => {
    const players = makePlayers(3)
    const entrants = makeEntrants(players, 'singles', false, 1)
    const ko = createKnockout(entrants, false, 1)
    expect(ko.size).toBe(4)
    // Two first-round matches; one is a real match, byes already advanced into round 1 slots.
    recomputeKnockout(ko)
    const round1 = ko.matches.find((m) => m.round === 1)!
    // At least one finalist is known from a bye.
    expect(round1.aId !== undefined || round1.bId !== undefined).toBe(true)
  })

  it('mixed knockout pairs are 1M + 1F', () => {
    const genders: Gender[] = ['M', 'M', 'F', 'F']
    const players = makePlayers(4, genders)
    const gender = new Map(players.map((p) => [p.id, p.gender]))
    const entrants = makeEntrants(players, 'doubles', true, 1)
    for (const e of entrants) {
      const g = e.playerIds.map((id) => gender.get(id)).sort()
      expect(g.join('')).toBe('FM')
    }
  })
})
