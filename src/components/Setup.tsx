import { useEffect, useMemo, useRef, useState } from 'react'
import { computeFeasibility, genderCounts } from '../engine/feasible'
import type { Format, Gender, Mode, Player } from '../engine/types'
import { buildTournament, type Draft } from '../lib/create'
import { importTournament } from '../lib/io'
import { makeId, parsePlayerList } from '../lib/util'
import { useStore } from '../store'
import { Button, Card, SectionTitle, Segmented, Stepper } from './primitives'

const FORMATS: Array<{ value: Format; name: string; desc: string; icon: string }> = [
  { value: 'americano', name: 'Americano', desc: 'Rotating partners · points · individual ranking', icon: '🔁' },
  { value: 'mexicano', name: 'Mexicano', desc: 'Like Americano, pairings follow the standings', icon: '📊' },
  { value: 'matches', name: 'Matches', desc: 'Round-robin · win / loss results', icon: '🎾' },
  { value: 'knockout', name: 'Knockout', desc: 'Single-elimination bracket', icon: '🏆' },
]

const POINT_PRESETS = [16, 21, 24, 32]

export function Setup({ onClose }: { onClose?: () => void }) {
  const startTournament = useStore((s) => s.startTournament)
  const rememberRoster = useStore((s) => s.rememberRoster)
  const savedPlayers = useStore((s) => s.savedPlayers)
  const loadTournament = useStore((s) => s.loadTournament)

  const [format, setFormat] = useState<Format>('americano')
  const [mode, setMode] = useState<Mode>('doubles')
  const [mixed, setMixed] = useState(false)
  const [players, setPlayers] = useState<Player[]>([])
  const [courts, setCourts] = useState(2)
  const [points, setPoints] = useState(24)
  const [rounds, setRounds] = useState(5)
  const [roundsTouched, setRoundsTouched] = useState(false)
  const [randomSeed, setRandomSeed] = useState(true)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [showPaste, setShowPaste] = useState(false)

  const effectiveMixed = mode === 'doubles' && mixed
  const feas = useMemo(
    () => computeFeasibility(players, mode, effectiveMixed, courts),
    [players, mode, effectiveMixed, courts],
  )
  const gc = genderCounts(players)

  const defaultRounds = feas.matchesPerRound > 0 ? Math.ceil(feas.full / feas.matchesPerRound) : 1
  const maxRounds = feas.matchesPerRound > 0 ? Math.ceil(feas.max / feas.matchesPerRound) : 1
  useEffect(() => {
    if (!roundsTouched) setRounds(Math.max(1, defaultRounds))
  }, [defaultRounds, roundsTouched])

  const matchesTotal = rounds * feas.matchesPerRound
  const gamesEach = players.length > 0 ? Math.round((matchesTotal * feas.perMatch) / players.length) : 0

  function addPlayer(rawName: string, gender?: Gender) {
    const nm = rawName.trim()
    if (!nm) return
    let g = gender
    if (effectiveMixed && !g) g = gc.men <= gc.women ? 'M' : 'F' // auto-alternate to balance
    setPlayers((ps) => [...ps, { id: makeId('p'), name: nm, gender: g }])
  }
  function removePlayer(id: string) {
    setPlayers((ps) => ps.filter((p) => p.id !== id))
  }
  function flipGender(id: string) {
    setPlayers((ps) =>
      ps.map((p) => (p.id === id ? { ...p, gender: p.gender === 'M' ? 'F' : 'M' } : p)),
    )
  }

  // Validation
  const needGenders = effectiveMixed && players.some((p) => !p.gender)
  const problem =
    players.length < (mode === 'singles' ? 2 : 4)
      ? `Add at least ${mode === 'singles' ? 2 : 4} players`
      : feas.problem ?? (needGenders ? 'Set M/F for every player' : undefined)
  const canStart = !problem && !busy

  async function start() {
    if (!canStart) return
    setBusy(true)
    const draft: Draft = {
      name,
      format,
      mode,
      mixed: effectiveMixed,
      players,
      courts,
      pointsPerMatch: points,
      rounds,
      randomSeed,
      seed: (Math.floor(Math.random() * 1e9) + 1) | 0,
    }
    rememberRoster(players)
    const t = await buildTournament(draft)
    startTournament(t)
    setBusy(false)
  }

  return (
    <div className="min-h-full flex flex-col">
      <header className="pt-safe px-safe pb-2">
        {onClose && (
          <button
            onClick={onClose}
            className="mt-1 -ml-1 min-h-[40px] pr-3 pl-1 rounded-xl text-line/70 font-semibold active:scale-95 flex items-center"
          >
            ‹ Tournaments
          </button>
        )}
        <h1 className="text-3xl font-extrabold tracking-tight mt-1">
          <span className="text-[var(--color-ball)]">Padel</span> Tournament
        </h1>
        <p className="text-line/60 text-sm">Set it up in a few taps.</p>
      </header>

      <main className="px-safe flex-1 pb-40">
        {/* 1. Format */}
        <SectionTitle step={1}>Format</SectionTitle>
        <div className="grid grid-cols-2 gap-2">
          {FORMATS.map((f) => (
            <Card key={f.value} selected={format === f.value} onClick={() => setFormat(f.value)}>
              <div className="text-2xl">{f.icon}</div>
              <div className="font-bold mt-1">{f.name}</div>
              <div className="text-xs text-line/60 leading-snug mt-0.5">{f.desc}</div>
            </Card>
          ))}
        </div>

        {/* 2. Type */}
        <SectionTitle step={2}>Type</SectionTitle>
        <Segmented<Mode>
          value={mode}
          onChange={setMode}
          options={[
            { value: 'doubles', label: 'Doubles' },
            { value: 'singles', label: 'Singles' },
          ]}
        />
        {mode === 'doubles' && (
          <button
            type="button"
            onClick={() => setMixed((m) => !m)}
            className={`mt-2 w-full min-h-[48px] rounded-2xl flex items-center justify-between px-4 border transition ${
              mixed ? 'bg-[var(--color-ball)]/15 border-[var(--color-ball)]' : 'bg-white/5 border-white/10'
            }`}
          >
            <span className="font-semibold">Mixed teams (1 man + 1 woman)</span>
            <span
              className={`w-12 h-7 rounded-full p-1 transition ${mixed ? 'bg-[var(--color-ball)]' : 'bg-white/20'}`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-court transition ${mixed ? 'translate-x-5' : ''}`}
              />
            </span>
          </button>
        )}

        {/* 3. Players */}
        <SectionTitle step={3}>
          Players
          <span className="ml-auto text-line/50 normal-case font-medium">
            {players.length}
            {effectiveMixed ? ` · ${gc.men}M ${gc.women}F` : ''}
          </span>
        </SectionTitle>
        <PlayerInput onAdd={addPlayer} />
        <div className="flex flex-wrap gap-2 mt-2">
          {players.map((p) => (
            <div
              key={p.id}
              className="flex items-center gap-1.5 bg-white/10 rounded-full pl-3 pr-1 py-1"
            >
              <span className="font-medium text-sm">{p.name}</span>
              {effectiveMixed && (
                <button
                  type="button"
                  onClick={() => flipGender(p.id)}
                  className={`w-6 h-6 rounded-full text-xs font-bold ${
                    p.gender === 'M'
                      ? 'bg-sky-400 text-court'
                      : p.gender === 'F'
                        ? 'bg-pink-400 text-court'
                        : 'bg-red-500 text-white'
                  }`}
                >
                  {p.gender ?? '?'}
                </button>
              )}
              <button
                type="button"
                onClick={() => removePlayer(p.id)}
                className="w-6 h-6 rounded-full bg-white/10 text-line/60 text-sm"
                aria-label={`remove ${p.name}`}
              >
                ×
              </button>
            </div>
          ))}
        </div>
        <div className="flex gap-2 mt-3 flex-wrap">
          <button
            type="button"
            onClick={() => setShowPaste((s) => !s)}
            className="text-sm text-[var(--color-ball)] font-semibold"
          >
            {showPaste ? 'Hide paste' : '+ Paste a list'}
          </button>
          {savedPlayers.length > 0 && (
            <button
              type="button"
              onClick={() => setPlayers(savedPlayers.map((p) => ({ ...p, id: makeId('p') })))}
              className="text-sm text-line/60 font-semibold"
            >
              Load last roster ({savedPlayers.length})
            </button>
          )}
          {players.length > 0 && (
            <button
              type="button"
              onClick={() => setPlayers([])}
              className="text-sm text-line/40 font-semibold ml-auto"
            >
              Clear
            </button>
          )}
        </div>
        {showPaste && (
          <PasteBox
            onImport={(text) => {
              setPlayers((ps) => [...ps, ...parsePlayerList(text)])
              setShowPaste(false)
            }}
          />
        )}

        {/* 4. Courts */}
        <SectionTitle step={4}>Courts</SectionTitle>
        <Stepper value={courts} min={1} max={12} onChange={setCourts} label="Courts available" />
        {feas.matchesPerRound > 0 && (
          <p className="text-xs text-line/50 mt-1">
            {feas.matchesPerRound} match{feas.matchesPerRound > 1 ? 'es' : ''} run at once.
          </p>
        )}

        {/* 5. Format-specific */}
        {(format === 'americano' || format === 'mexicano') && (
          <>
            <SectionTitle step={5}>Points per match</SectionTitle>
            <div className="flex gap-2">
              {POINT_PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPoints(p)}
                  className={`flex-1 min-h-[48px] rounded-2xl font-bold transition ${
                    points === p ? 'bg-[var(--color-ball)] text-court' : 'bg-white/10 text-line/80'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </>
        )}

        {format !== 'knockout' && (
          <>
            <SectionTitle step={format === 'americano' || format === 'mexicano' ? 6 : 5}>
              {format === 'mexicano' ? 'Rounds (target)' : 'Length'}
            </SectionTitle>
            <Stepper
              value={rounds}
              min={1}
              max={Math.max(maxRounds, 1)}
              onChange={(v) => {
                setRounds(v)
                setRoundsTouched(true)
              }}
              label={`${rounds} round${rounds > 1 ? 's' : ''}`}
            />
            <div className="flex items-center justify-between mt-2">
              <p className="text-xs text-line/50">
                ≈ {matchesTotal} matches · ~{gamesEach} games each
              </p>
              <button
                type="button"
                onClick={() => {
                  setRounds(Math.max(1, defaultRounds))
                  setRoundsTouched(true)
                }}
                className="text-xs font-semibold text-[var(--color-ball)]"
              >
                Full round-robin
              </button>
            </div>
            {format !== 'mexicano' && rounds >= defaultRounds && feas.matchesPerRound > 0 && (
              <p className="text-xs text-line/40 mt-1">Everyone plays with &amp; against everyone possible.</p>
            )}
          </>
        )}

        {format === 'knockout' && (
          <>
            <SectionTitle step={5}>Seeding</SectionTitle>
            <Segmented<'random' | 'order'>
              value={randomSeed ? 'random' : 'order'}
              onChange={(v) => setRandomSeed(v === 'random')}
              options={[
                { value: 'random', label: 'Random draw' },
                { value: 'order', label: 'By entry order' },
              ]}
            />
            {mode === 'doubles' && (
              <p className="text-xs text-line/50 mt-2">
                {effectiveMixed ? 'Mixed pairs (1M+1F)' : 'Pairs'} are formed automatically from your players.
              </p>
            )}
          </>
        )}

        {/* Name */}
        <SectionTitle>Name (optional)</SectionTitle>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Auto-named by date"
          className="w-full min-h-[48px] rounded-2xl bg-white/10 px-4 text-line placeholder:text-line/40 outline-none focus:ring-2 ring-[var(--color-ball)]"
        />

        <label className="block mt-6 text-center text-sm text-line/50 font-semibold">
          <input
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              if (!file) return
              try {
                loadTournament(await importTournament(file))
              } catch {
                alert('Could not read that file.')
              }
            }}
          />
          <span className="underline cursor-pointer">Import a saved tournament</span>
        </label>
      </main>

      {/* Sticky generate. pointer-events-none on the wrapper lets taps in the transparent
          gradient zone fall through to the content behind it; the bar itself re-enables them. */}
      <div className="fixed bottom-0 left-0 right-0 px-safe pb-safe pt-8 pointer-events-none bg-gradient-to-t from-court from-60% to-transparent">
        <div className="pointer-events-auto max-w-2xl mx-auto">
          {problem ? (
            <div className="text-center text-sm text-line/60 mb-2">{problem}</div>
          ) : (
            <div className="text-center text-sm text-line/50 mb-2">
              {format === 'knockout'
                ? `${players.length} players ready`
                : `${matchesTotal} matches · balanced schedule`}
            </div>
          )}
          <Button onClick={start} disabled={!canStart} className="w-full text-lg">
            {busy ? 'Generating…' : format === 'knockout' ? 'Create bracket' : 'Generate & start'}
          </Button>
        </div>
      </div>
    </div>
  )
}

function PlayerInput({ onAdd }: { onAdd: (name: string) => void }) {
  const [val, setVal] = useState('')
  const ref = useRef<HTMLInputElement>(null)
  function submit() {
    onAdd(val)
    setVal('')
    ref.current?.focus()
  }
  return (
    <div className="flex gap-2">
      <input
        ref={ref}
        value={val}
        onChange={(e) => setVal(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            submit()
          }
        }}
        placeholder="Type a name, press Enter"
        enterKeyHint="done"
        autoCapitalize="words"
        className="flex-1 min-h-[48px] rounded-2xl bg-white/10 px-4 text-line placeholder:text-line/40 outline-none focus:ring-2 ring-[var(--color-ball)]"
      />
      <Button variant="ghost" onClick={submit} className="px-5">
        Add
      </Button>
    </div>
  )
}

function PasteBox({ onImport }: { onImport: (text: string) => void }) {
  const [text, setText] = useState('')
  return (
    <div className="mt-2">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={4}
        placeholder={'One name per line.\nOptional gender: "Alice F", "Bob M"'}
        className="w-full rounded-2xl bg-white/10 p-3 text-base text-line placeholder:text-line/40 outline-none focus:ring-2 ring-[var(--color-ball)]"
      />
      <Button variant="ghost" onClick={() => onImport(text)} className="w-full mt-1">
        Add these players
      </Button>
    </div>
  )
}
