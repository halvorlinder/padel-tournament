import { knockoutChampion, type BracketMatch, type Knockout } from '../engine/bracket'
import { cx } from '../lib/util'

export function Bracket({
  knockout,
  onResult,
}: {
  knockout: Knockout
  onResult: (matchId: string, winnerSide: 'A' | 'B') => void
}) {
  const labelOf = (id?: string | null): { text: string; bye: boolean; tbd: boolean } => {
    if (id === null) return { text: 'Bye', bye: true, tbd: false }
    if (id === undefined) return { text: 'TBD', bye: false, tbd: true }
    const e = knockout.entrants.find((x) => x.id === id)
    return { text: e?.label ?? '?', bye: false, tbd: false }
  }
  const roundName = (r: number) => {
    const fromEnd = knockout.rounds - r
    if (fromEnd === 1) return 'Final'
    if (fromEnd === 2) return 'Semifinals'
    if (fromEnd === 3) return 'Quarterfinals'
    return `Round ${r + 1}`
  }
  const champ = knockoutChampion(knockout)
  const rounds = Array.from({ length: knockout.rounds }, (_, r) =>
    knockout.matches.filter((m) => m.round === r).sort((a, b) => a.index - b.index),
  )

  return (
    <div className="px-safe pb-4">
      {champ && (
        <div className="rounded-2xl bg-[var(--color-ball)] text-court p-4 mb-4 text-center">
          <div className="text-3xl">🏆</div>
          <div className="font-extrabold text-lg mt-1">{champ.label}</div>
          <div className="text-court/70 text-sm font-semibold">Champion</div>
        </div>
      )}
      <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1">
        {rounds.map((matches, r) => (
          <div key={r} className="flex-shrink-0 w-60">
            <h3 className="text-xs font-bold uppercase tracking-wider text-line/40 mb-2 sticky top-0">
              {roundName(r)}
            </h3>
            <div className="flex flex-col gap-2 justify-around h-full">
              {matches.map((m) => (
                <BracketCard key={m.id} m={m} labelOf={labelOf} onResult={onResult} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function BracketCard({
  m,
  labelOf,
  onResult,
}: {
  m: BracketMatch
  labelOf: (id?: string | null) => { text: string; bye: boolean; tbd: boolean }
  onResult: (matchId: string, side: 'A' | 'B') => void
}) {
  const a = labelOf(m.aId)
  const b = labelOf(m.bId)
  const ready = !a.tbd && !b.tbd && !a.bye && !b.bye
  const Side = ({ side, info }: { side: 'A' | 'B'; info: ReturnType<typeof labelOf> }) => {
    const won = m.winnerId && (side === 'A' ? m.aId : m.bId) === m.winnerId
    return (
      <button
        type="button"
        disabled={!ready}
        onClick={() => onResult(m.id, side)}
        className={cx(
          'w-full text-left px-3 py-2.5 flex items-center justify-between gap-2 transition',
          won ? 'bg-[var(--color-ball)]/20' : 'bg-transparent',
          ready && 'active:bg-white/10',
        )}
      >
        <span
          className={cx(
            'font-semibold truncate text-sm',
            info.tbd || info.bye ? 'text-line/30 italic' : won ? 'text-[var(--color-ball)]' : 'text-line',
          )}
        >
          {info.text}
        </span>
        {won && <span className="text-[var(--color-ball)]">✓</span>}
      </button>
    )
  }
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden divide-y divide-white/5">
      <Side side="A" info={a} />
      <Side side="B" info={b} />
    </div>
  )
}
