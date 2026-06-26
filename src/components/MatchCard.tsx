import { useState } from 'react'
import type { Match, MatchResult, Player } from '../engine/types'
import { cx, teamLabel } from '../lib/util'

interface Props {
  match: Match
  players: Player[]
  pointsBased: boolean
  pointsTotal: number
  court?: number
  onResult: (result: MatchResult | undefined) => void
}

export function MatchCard({ match, players, pointsBased, pointsTotal, onResult }: Props) {
  const [open, setOpen] = useState(false)
  const a = teamLabel(match.teamA, players)
  const b = teamLabel(match.teamB, players)
  const r = match.result
  const aWon = r ? r.a > r.b : false
  const bWon = r ? r.b > r.a : false

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full text-left rounded-2xl bg-white/5 border border-white/10 p-3 active:scale-[0.99] transition"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-line/40">
            Court {match.court + 1}
          </span>
          {!r && <span className="text-[11px] font-bold text-[var(--color-ball)]">TAP TO SCORE</span>}
        </div>
        <TeamRow name={a} score={r?.a} won={aWon} pointsBased={pointsBased} dim={!!r && !aWon} />
        <div className="my-1 border-t border-white/5" />
        <TeamRow name={b} score={r?.b} won={bWon} pointsBased={pointsBased} dim={!!r && !bWon} />
      </button>

      {open && (
        <ScoreSheet
          teamA={a}
          teamB={b}
          pointsBased={pointsBased}
          pointsTotal={pointsTotal}
          initial={r}
          onClose={() => setOpen(false)}
          onSave={(res) => {
            onResult(res)
            setOpen(false)
          }}
          onClear={() => {
            onResult(undefined)
            setOpen(false)
          }}
        />
      )}
    </>
  )
}

function TeamRow({
  name,
  score,
  won,
  pointsBased,
  dim,
}: {
  name: string
  score?: number
  won: boolean
  pointsBased: boolean
  dim: boolean
}) {
  return (
    <div className={cx('flex items-center justify-between gap-2', dim && 'opacity-50')}>
      <span className={cx('font-semibold truncate', won && 'text-[var(--color-ball)]')}>
        {won && !pointsBased && '✓ '}
        {name}
      </span>
      <span className="text-xl font-bold tabular-nums min-w-[2ch] text-right">
        {score ?? '–'}
      </span>
    </div>
  )
}

function ScoreSheet({
  teamA,
  teamB,
  pointsBased,
  pointsTotal,
  initial,
  onSave,
  onClear,
  onClose,
}: {
  teamA: string
  teamB: string
  pointsBased: boolean
  pointsTotal: number
  initial?: MatchResult
  onSave: (r: MatchResult) => void
  onClear: () => void
  onClose: () => void
}) {
  const [a, setA] = useState(initial?.a ?? (pointsBased ? Math.round(pointsTotal / 2) : 0))
  const [b, setB] = useState(initial?.b ?? (pointsBased ? Math.round(pointsTotal / 2) : 0))
  const [free, setFree] = useState(false)

  // Points mode with a fixed total: one slider determines both sides.
  function setAFixed(v: number) {
    const va = Math.max(0, Math.min(pointsTotal, v))
    setA(va)
    setB(pointsTotal - va)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end" role="dialog">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative w-full rounded-t-3xl bg-court border-t border-white/10 px-safe pb-safe pt-3 max-h-[85vh] overflow-y-auto">
        <div className="w-10 h-1.5 rounded-full bg-white/20 mx-auto mb-3" />

        {pointsBased ? (
          <div className="px-1">
            <ScoreTeam name={teamA} value={a} accent />
            <div className="my-2">
              <input
                type="range"
                min={0}
                max={pointsTotal}
                value={a}
                onChange={(e) => (free ? setA(+e.target.value) : setAFixed(+e.target.value))}
                className="w-full accent-[var(--color-ball)] h-2"
              />
              <div className="flex items-center justify-between gap-2 mt-2">
                <StepBtns value={a} set={(v) => (free ? setA(v) : setAFixed(v))} max={pointsTotal} />
                <span className="text-line/40 text-sm">vs</span>
                <StepBtns
                  value={b}
                  set={(v) => (free ? setB(v) : setAFixed(pointsTotal - v))}
                  max={pointsTotal}
                />
              </div>
            </div>
            <ScoreTeam name={teamB} value={b} />
            <label className="flex items-center gap-2 justify-center mt-3 text-sm text-line/50">
              <input
                type="checkbox"
                checked={free}
                onChange={(e) => setFree(e.target.checked)}
                className="accent-[var(--color-ball)]"
              />
              Independent scores (not fixed to {pointsTotal})
            </label>
          </div>
        ) : (
          <div className="px-1">
            <p className="text-center text-line/60 text-sm mb-3">Who won?</p>
            <div className="grid grid-cols-2 gap-2">
              <WinnerBtn name={teamA} onClick={() => onSave({ a: 1, b: 0 })} />
              <WinnerBtn name={teamB} onClick={() => onSave({ a: 0, b: 1 })} />
            </div>
          </div>
        )}

        <div className="flex gap-2 mt-4 pb-2">
          {initial && (
            <button onClick={onClear} className="min-h-[48px] px-4 rounded-2xl text-line/60 font-semibold">
              Clear
            </button>
          )}
          <button onClick={onClose} className="flex-1 min-h-[48px] rounded-2xl bg-white/10 font-semibold">
            Cancel
          </button>
          {pointsBased && (
            <button
              onClick={() => onSave({ a, b })}
              className="flex-1 min-h-[48px] rounded-2xl bg-[var(--color-ball)] text-court font-bold"
            >
              Save
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function ScoreTeam({ name, value, accent }: { name: string; value: number; accent?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1">
      <span className="font-bold text-lg truncate">{name}</span>
      <span
        className={cx(
          'text-4xl font-extrabold tabular-nums',
          accent ? 'text-[var(--color-ball)]' : 'text-line',
        )}
      >
        {value}
      </span>
    </div>
  )
}

function StepBtns({ value, set, max }: { value: number; set: (v: number) => void; max: number }) {
  return (
    <div className="flex items-center gap-1">
      <button
        onClick={() => set(Math.max(0, value - 1))}
        aria-label="decrease score"
        className="w-11 h-11 rounded-xl bg-white/10 text-2xl font-bold active:scale-90"
      >
        −
      </button>
      <button
        onClick={() => set(Math.min(max, value + 1))}
        aria-label="increase score"
        className="w-11 h-11 rounded-xl bg-white/10 text-2xl font-bold active:scale-90"
      >
        +
      </button>
    </div>
  )
}

function WinnerBtn({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="min-h-[88px] rounded-2xl bg-white/10 active:bg-[var(--color-ball)] active:text-court font-bold p-3 transition flex items-center justify-center text-center"
    >
      {name}
    </button>
  )
}
