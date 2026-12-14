import React, { type CSSProperties } from 'react'
import { CheckCircle2, TrendingUp, XCircle } from 'lucide-react'
import type { FitAnalysis } from '../types'

export function scoreBand(score: number): 'good' | 'warn' | 'bad' {
  return score >= 8 ? 'good' : score >= 5 ? 'warn' : 'bad'
}

export function ScoreRing({
  score,
  size = 64,
  spinning = false,
}: {
  score?: number
  size?: number
  spinning?: boolean
}) {
  const sw = Math.max(4, Math.round(size / 10))
  const r = (size - sw) / 2
  const c = 2 * Math.PI * r
  const pct = score != null ? score / 10 : 0.28
  const band = score != null ? scoreBand(score) : 'neutral'
  const mid = size / 2
  return (
    <div
      className={`score-ring band-${band}${spinning ? ' spinning' : ''}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={score != null ? `Fit score ${score} out of 10` : 'Working'}
    >
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
        <circle className="track" cx={mid} cy={mid} r={r} strokeWidth={sw} fill="none" />
        <circle
          className="value"
          cx={mid}
          cy={mid}
          r={r}
          strokeWidth={sw}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          transform={`rotate(-90 ${mid} ${mid})`}
          style={{ '--c': c } as CSSProperties}
        />
      </svg>
      {score != null && (
        <span className="score-num" style={{ fontSize: Math.round(size * 0.36) }}>
          {score}
          {size >= 56 && <small>/10</small>}
        </span>
      )}
    </div>
  )
}

const REC = {
  apply: { label: 'Apply', Icon: CheckCircle2 },
  stretch: { label: 'Stretch', Icon: TrendingUp },
  skip: { label: 'Skip', Icon: XCircle },
} as const

export function RecPill({ rec, small = false }: { rec: FitAnalysis['recommendation']; small?: boolean }) {
  const { label, Icon } = REC[rec]
  return (
    <span className={`rec-pill rec-${rec}${small ? ' sm' : ''}`}>
      <Icon size={small ? 12 : 14} strokeWidth={2.4} />
      {label}
    </span>
  )
}

export function LogoMark({ size = 22 }: { size?: number }) {
  const id = 'll-grad'
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--brand-a)" />
          <stop offset="1" stopColor="var(--brand-b)" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="24" height="24" rx="7" fill={`url(#${id})`} />
      <circle cx="10.5" cy="10.5" r="4.6" fill="none" stroke="#fff" strokeWidth="2.2" />
      <path d="M14 14l4 4" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M8.4 10.6l1.5 1.5 2.7-2.9" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function Logo({ size = 22 }: { size?: number }) {
  return (
    <span className="logo">
      <LogoMark size={size} />
      <span>Listing Lens</span>
    </span>
  )
}
