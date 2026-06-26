import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { nextMexicanoRound } from '../engine/mexicano'
import type { MatchResult, Player, Round } from '../engine/types'
import type { Tournament } from '../store'
import { exportTournament } from '../lib/io'
import { cx } from '../lib/util'
import { useActiveTournament, useStore } from '../store'
import { Bracket } from './Bracket'
import { MatchCard } from './MatchCard'
import { Standings } from './Standings'

export function Live() {
  const t = useActiveTournament()
  if (!t) return null
  return <LiveInner t={t} />
}

function LiveInner({ t }: { t: Tournament }) {
  const setResult = useStore((s) => s.setResult)
  const setKnockoutResult = useStore((s) => s.setKnockoutResult)
  const appendRound = useStore((s) => s.appendRound)
  const closeActive = useStore((s) => s.closeActive)
  const deleteTournament = useStore((s) => s.deleteTournament)
  const undo = useStore((s) => s.undo)
  const undoStack = useStore((s) => s.undoStack)

  const isKnockout = t.format === 'knockout'
  const isMexicano = t.format === 'mexicano'
  const pointsBased = t.format === 'americano' || t.format === 'mexicano'

  const [tab, setTab] = useState<'play' | 'standings'>('play')
  const [menu, setMenu] = useState(false)

  const allMatches = useMemo(() => t.rounds.flatMap((r) => r.matches), [t.rounds])

  // Current round = first round with an unscored match (else the last round).
  const currentRoundIdx = useMemo(() => {
    const idx = t.rounds.findIndex((r) => r.matches.some((m) => !m.result))
    return idx === -1 ? Math.max(0, t.rounds.length - 1) : idx
  }, [t.rounds])
  const [viewRound, setViewRound] = useState<number | null>(null)
  const shownRound = viewRound ?? currentRoundIdx
  const round: Round | undefined = t.rounds[shownRound]

  const lastRoundComplete =
    t.rounds.length > 0 && t.rounds[t.rounds.length - 1].matches.every((m) => m.result)

  function addMexicanoRound() {
    const next = nextMexicanoRound(
      { players: t.players, mode: t.mode, mixed: t.mixed, courts: t.courts, seed: t.seed },
      t.rounds,
    )
    if (next) {
      appendRound(next)
      setViewRound(null)
    }
  }

  return (
    <div className="min-h-full flex flex-col">
      <header className="pt-safe px-safe pb-2 sticky top-0 z-20 bg-court/95 backdrop-blur">
        <div className="flex items-center gap-2 mt-1">
          <button
            onClick={closeActive}
            className="w-10 h-10 -ml-1 rounded-xl bg-white/10 text-xl font-bold active:scale-95 flex items-center justify-center flex-shrink-0"
            aria-label="back to tournaments"
          >
            ‹
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-extrabold truncate">{t.name}</h1>
            <p className="text-line/50 text-xs capitalize">
              {t.format} · {t.mixed ? 'mixed ' : ''}
              {t.mode} · {t.players.length} players
            </p>
          </div>
          {undoStack.length > 0 && (
            <button
              onClick={undo}
              className="min-h-[40px] px-3 rounded-xl bg-white/10 text-sm font-semibold active:scale-95"
            >
              ↶ Undo
            </button>
          )}
          <div className="relative">
            <button
              onClick={() => setMenu((m) => !m)}
              className="w-10 h-10 rounded-xl bg-white/10 text-xl font-bold active:scale-95"
              aria-label="menu"
            >
              ⋯
            </button>
            {menu && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />
                <div className="absolute right-0 mt-1 z-20 w-44 rounded-2xl bg-court border border-white/15 shadow-xl overflow-hidden">
                  <MenuItem
                    onClick={() => {
                      closeActive()
                    }}
                  >
                    ‹ All tournaments
                  </MenuItem>
                  <MenuItem
                    onClick={() => {
                      exportTournament(t)
                      setMenu(false)
                    }}
                  >
                    ⬇ Export / backup
                  </MenuItem>
                  <MenuItem
                    danger
                    onClick={() => {
                      setMenu(false)
                      deleteTournament(t.id)
                    }}
                  >
                    🗑 Delete tournament
                  </MenuItem>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex p-1 rounded-2xl bg-white/10 gap-1 mt-2">
          {(
            [
              ['play', isKnockout ? 'Bracket' : 'Matches'],
              ['standings', isKnockout ? 'Players' : 'Standings'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={cx(
                'flex-1 min-h-[40px] rounded-xl font-semibold text-sm transition',
                tab === key ? 'bg-[var(--color-ball)] text-court' : 'text-line/70',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 pb-28 pt-3">
        {tab === 'standings' ? (
          isKnockout ? (
            <KnockoutPlayers t={t} />
          ) : (
            <Standings players={t.players} matches={allMatches} format={t.format} />
          )
        ) : isKnockout ? (
          <Bracket
            knockout={t.knockout!}
            onResult={(matchId, side) =>
              setKnockoutResult(matchId, side === 'A' ? { a: 1, b: 0 } : { a: 0, b: 1 })
            }
          />
        ) : (
          <RoundsPlay
            rounds={t.rounds}
            shownRound={shownRound}
            currentRoundIdx={currentRoundIdx}
            onPick={(i) => setViewRound(i)}
            round={round}
            players={t.players}
            pointsBased={pointsBased}
            pointsTotal={t.pointsPerMatch}
            onResult={setResult}
            isMexicano={isMexicano}
            lastRoundComplete={lastRoundComplete}
            targetRounds={t.targetRounds}
            onAddRound={addMexicanoRound}
          />
        )}
      </main>
    </div>
  )
}

function RoundsPlay({
  rounds,
  shownRound,
  currentRoundIdx,
  onPick,
  round,
  players,
  pointsBased,
  pointsTotal,
  onResult,
  isMexicano,
  lastRoundComplete,
  targetRounds,
  onAddRound,
}: {
  rounds: Round[]
  shownRound: number
  currentRoundIdx: number
  onPick: (i: number) => void
  round: Round | undefined
  players: Player[]
  pointsBased: boolean
  pointsTotal: number
  onResult: (matchId: string, result: MatchResult | undefined) => void
  isMexicano: boolean
  lastRoundComplete: boolean
  targetRounds?: number
  onAddRound: () => void
}) {
  const restNames = round
    ? round.resting.map((id) => players.find((p) => p.id === id)?.name).filter(Boolean)
    : []
  const showNext = isMexicano && lastRoundComplete && shownRound === rounds.length - 1

  return (
    <div>
      {/* Round selector */}
      <div className="flex gap-2 overflow-x-auto px-safe pb-2 -mx-0">
        {rounds.map((r, i) => {
          const done = r.matches.every((m) => m.result)
          return (
            <button
              key={i}
              onClick={() => onPick(i)}
              className={cx(
                'flex-shrink-0 min-w-[3.5rem] h-12 rounded-2xl font-bold text-sm flex flex-col items-center justify-center transition',
                i === shownRound
                  ? 'bg-[var(--color-ball)] text-court'
                  : done
                    ? 'bg-white/10 text-line/50'
                    : 'bg-white/10 text-line',
                i === currentRoundIdx && i !== shownRound && 'ring-2 ring-[var(--color-ball)]',
              )}
            >
              <span className="text-[10px] uppercase opacity-70 leading-none">Rd</span>
              <span className="leading-none">{i + 1}</span>
            </button>
          )
        })}
      </div>

      <div className="px-safe flex flex-col gap-2 mt-2">
        {round?.matches.map((m) => (
          <MatchCard
            key={m.id}
            match={m}
            players={players}
            pointsBased={pointsBased}
            pointsTotal={pointsTotal}
            onResult={(res) => onResult(m.id, res)}
          />
        ))}
        {restNames.length > 0 && (
          <p className="text-center text-xs text-line/40 mt-1">Resting: {restNames.join(', ')}</p>
        )}
      </div>

      {showNext && (
        <div className="px-safe mt-4">
          <button
            onClick={onAddRound}
            className="w-full min-h-[52px] rounded-2xl bg-[var(--color-ball)] text-court font-bold text-lg active:scale-[0.98]"
          >
            Generate round {rounds.length + 1}
            {targetRounds ? ` of ${targetRounds}` : ''} →
          </button>
        </div>
      )}
    </div>
  )
}

function KnockoutPlayers({ t }: { t: Tournament }) {
  const ko = t.knockout!
  return (
    <div className="px-safe">
      <h3 className="text-xs font-bold uppercase tracking-wider text-line/40 mb-2">
        Entrants ({ko.entrants.length})
      </h3>
      <div className="flex flex-col gap-1">
        {ko.entrants.map((e, i) => (
          <div key={e.id} className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-white/5">
            <span className="text-line/40 font-bold w-6">{i + 1}</span>
            <span className="font-semibold">{e.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function MenuItem({
  children,
  onClick,
  danger,
}: {
  children: ReactNode
  onClick: () => void
  danger?: boolean
}) {
  return (
    <button
      onClick={onClick}
      className={cx(
        'w-full text-left px-4 py-3 text-sm font-semibold active:bg-white/10',
        danger ? 'text-red-300' : 'text-line',
      )}
    >
      {children}
    </button>
  )
}
