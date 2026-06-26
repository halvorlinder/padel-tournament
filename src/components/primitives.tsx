import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cx } from '../lib/util'

// Touch-first primitives: every interactive element is at least ~44px tall (Apple HIG).

export function Button({
  children,
  variant = 'primary',
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'ghost' | 'subtle' | 'danger'
}) {
  const base =
    'min-h-[48px] px-5 rounded-2xl font-semibold text-base flex items-center justify-center gap-2 active:scale-[0.97] transition disabled:opacity-40 disabled:active:scale-100 select-none'
  const variants = {
    primary: 'bg-[var(--color-ball)] text-court shadow-lg shadow-black/30',
    ghost: 'bg-white/10 text-line',
    subtle: 'bg-transparent text-line/70',
    danger: 'bg-red-500/90 text-white',
  }
  return (
    <button className={cx(base, variants[variant], className)} {...rest}>
      {children}
    </button>
  )
}

export function Card({
  children,
  selected,
  onClick,
  className,
}: {
  children: ReactNode
  selected?: boolean
  onClick?: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'text-left rounded-2xl p-4 transition active:scale-[0.98] border',
        selected
          ? 'bg-[var(--color-ball)]/15 border-[var(--color-ball)]'
          : 'bg-white/5 border-white/10',
        className,
      )}
    >
      {children}
    </button>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: Array<{ value: T; label: string; disabled?: boolean }>
  value: T
  onChange: (v: T) => void
  className?: string
}) {
  return (
    <div className={cx('flex p-1 rounded-2xl bg-white/10 gap-1', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
          className={cx(
            'flex-1 min-h-[44px] rounded-xl font-semibold text-sm transition disabled:opacity-30',
            value === o.value ? 'bg-[var(--color-ball)] text-court' : 'text-line/80',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Stepper({
  value,
  min = 0,
  max = 99,
  onChange,
  label,
  suffix,
}: {
  value: number
  min?: number
  max?: number
  onChange: (v: number) => void
  label?: string
  suffix?: string
}) {
  const clamp = (v: number) => Math.max(min, Math.min(max, v))
  return (
    <div className="flex items-center justify-between gap-3">
      {label && <span className="text-line/80 font-medium">{label}</span>}
      <div className="flex items-center gap-1 bg-white/10 rounded-2xl p-1">
        <button
          type="button"
          onClick={() => onChange(clamp(value - 1))}
          className="w-11 h-11 rounded-xl bg-white/10 text-2xl font-bold active:scale-90 transition"
          aria-label="decrease"
        >
          −
        </button>
        <span className="min-w-[3rem] text-center text-xl font-bold tabular-nums">
          {value}
          {suffix}
        </span>
        <button
          type="button"
          onClick={() => onChange(clamp(value + 1))}
          className="w-11 h-11 rounded-xl bg-white/10 text-2xl font-bold active:scale-90 transition"
          aria-label="increase"
        >
          +
        </button>
      </div>
    </div>
  )
}

export function SectionTitle({ children, step }: { children: ReactNode; step?: number }) {
  return (
    <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-line/50 mt-6 mb-2">
      {step != null && (
        <span className="w-5 h-5 rounded-full bg-white/10 text-line/70 text-xs flex items-center justify-center">
          {step}
        </span>
      )}
      {children}
    </h2>
  )
}
