// Core domain types for the padel tournament engine.

export type Gender = 'M' | 'F'

export interface Player {
  id: string
  name: string
  gender?: Gender
}

export type Format = 'americano' | 'mexicano' | 'matches' | 'knockout'
export type Mode = 'singles' | 'doubles'

/** Points for points-based formats, or games/sets for binary matches (winner derived from a vs b). */
export interface MatchResult {
  a: number
  b: number
}

export interface Match {
  id: string
  round: number
  court: number
  teamA: string[] // 1 id (singles) or 2 ids (doubles)
  teamB: string[]
  result?: MatchResult
}

export interface Round {
  index: number
  matches: Match[]
  resting: string[] // player ids sitting out this round
}

export interface ScheduleConfig {
  format: Format
  mode: Mode
  mixed: boolean
  players: Player[]
  courts: number
  /** Target total number of matches (round-robin-style formats). */
  targetMatches: number
  /** Points each match is played to (americano/mexicano). */
  pointsPerMatch?: number
  seed: number
}

/** Quality metrics for a generated schedule — lower spreads are better. */
export interface ScheduleMetrics {
  matches: number
  rounds: number
  gamesPerPlayer: { min: number; max: number; spread: number }
  partnerSpread: number // max - min over realized partnerships (doubles)
  opponentSpread: number // max - min over realized oppositions
  restSpread: number
  uniquePartnerPairs: number
  totalPartnerPairs: number // C(n,2) reference for "everyone partners everyone"
  /** 0..100, higher is better balanced. */
  score: number
}

export interface GeneratedSchedule {
  rounds: Round[]
  metrics: ScheduleMetrics
}
