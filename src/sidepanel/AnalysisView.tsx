import React, { useState } from 'react'
import {
  AlertCircle, Briefcase, Check, ChevronRight, Clock, ExternalLink, Flag, Lock, MapPin, MessageCircleQuestion, Plus,
  RotateCcw, ShieldAlert, Wallet, Wand2, X,
} from 'lucide-react'
import type { ExtractedListing, FitAnalysis, FitRequirement } from '../types'
import { RecPill, ScoreRing, scoreBand } from '../ui/components'

interface Props {
  analysis: FitAnalysis
  listing: ExtractedListing
  savedAt: string
  onReanalyze: () => void
  onNew: () => void
}

const ARRANGEMENT: Record<FitAnalysis['work_arrangement'], string | null> = {
  remote: 'Remote',
  hybrid: 'Hybrid',
  onsite: 'On-site',
  unknown: null,
}

export function AnalysisView({ analysis, listing, savedAt, onReanalyze, onNew }: Props) {
  const a = analysis
  const arrangement = ARRANGEMENT[a.work_arrangement]
  return (
    <article className="report">
      <section className={`card verdict band-${scoreBand(a.fit_score)} rise`}>
        <div className="verdict-top">
          <ScoreRing score={a.fit_score} size={72} />
          <div className="verdict-text">
            <RecPill rec={a.recommendation} />
            <h1 className="role">{a.role_title}</h1>
            <div className="company">{a.company}</div>
          </div>
        </div>
        <div className="meta-chips">
          {a.location && <span className="chip"><MapPin size={12} />{a.location}</span>}
          {arrangement && <span className="chip"><Briefcase size={12} />{arrangement}</span>}
          {a.compensation && <span className="chip"><Wallet size={12} />{a.compensation}</span>}
          {a.seniority && <span className="chip">{a.seniority}</span>}
          {typeof a.yearsRequired === 'number' && <span className="chip"><Clock size={12} />{a.yearsRequired}+ years</span>}
        </div>
        <Summary text={a.summary} />
        <div className="verdict-actions">
          {listing.url.startsWith('http') && (
            <a className="btn btn-quiet btn-sm" href={listing.url} target="_blank" rel="noreferrer" title="Open the posting">
              <ExternalLink size={13} /> Posting
            </a>
          )}
          <button className="btn btn-quiet btn-sm" onClick={onReanalyze} title="Edit the posting text and run again">
            <RotateCcw size={13} /> Re-analyze
          </button>
          <button className="btn btn-quiet btn-sm" onClick={onNew} title="Analyze another posting">
            <Plus size={14} /> New
          </button>
        </div>
      </section>

      <RequirementsCard requirements={a.requirements} />

      <div className="rise" style={{ animationDelay: '120ms', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {a.hardGates && a.hardGates.length > 0 && (
          <Insight title="Hard gates" icon={<Lock size={15} />} tone="bad" items={a.hardGates} />
        )}
        <Insight title="Tailoring moves" icon={<Wand2 size={15} />} tone="accent" items={a.tailoring_moves} defaultOpen />
        <Insight title="Overclaim risks" icon={<ShieldAlert size={15} />} tone="warn" items={a.overclaim_risks} />
        <Insight title="Red flags" icon={<Flag size={15} />} tone="bad" items={a.red_flags} />
        <Insight title="Questions to ask" icon={<MessageCircleQuestion size={15} />} tone="neutral" items={a.questions_to_ask} />
      </div>
      <div className="hint" style={{ textAlign: 'center' }}>
        Analyzed {new Date(savedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
      </div>
    </article>
  )
}

function Summary({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  const long = text.length > 320
  return (
    <div className="summary-wrap">
      <p className={`summary${long && !open ? ' clamped' : ''}`}>{text}</p>
      {long && (
        <button className="link-btn" onClick={() => setOpen(!open)}>
          {open ? 'Show less' : 'Show more'}
        </button>
      )}
    </div>
  )
}

type Status = FitRequirement['status']
const STATUS: Record<Status, { label: string; seg: string; color: string; Icon: typeof Check }> = {
  experience_gap: { label: 'Experience gap', seg: 'seg-gap', color: 'var(--bad-mid)', Icon: X },
  resume_gap: { label: 'Not on resume', seg: 'seg-resume', color: 'var(--warn-mid)', Icon: AlertCircle },
  strong_match: { label: 'Strong match', seg: 'seg-strong', color: 'var(--good-mid)', Icon: Check },
}
// Gaps first: they are what the candidate can act on.
const ORDER: Status[] = ['experience_gap', 'resume_gap', 'strong_match']

function RequirementsCard({ requirements }: { requirements: FitRequirement[] }) {
  const [filter, setFilter] = useState<Status | null>(null)
  const counts = Object.fromEntries(ORDER.map((s) => [s, requirements.filter((r) => r.status === s).length])) as Record<Status, number>
  const sorted = [...requirements]
    .sort((x, y) => ORDER.indexOf(x.status) - ORDER.indexOf(y.status) || (x.priority === y.priority ? 0 : x.priority === 'required' ? -1 : 1))
    .filter((r) => !filter || r.status === filter)

  return (
    <section className="card rise" style={{ animationDelay: '60ms' }}>
      <div className="card-head">
        <h3>Requirements</h3>
        <span className="count">{counts.strong_match} of {requirements.length} matched</span>
      </div>
      <div className="match">
        <div className="match-bar" role="img" aria-label={ORDER.map((s) => `${counts[s]} ${STATUS[s].label}`).join(', ')}>
          {[...ORDER].reverse().map((s) =>
            counts[s] > 0 ? <span key={s} className={STATUS[s].seg} style={{ flex: counts[s] }} /> : null,
          )}
        </div>
        <div className="match-legend">
          {ORDER.map((s) => (
            <button
              key={s}
              className={`legend-btn${filter === s ? ' active' : ''}`}
              onClick={() => setFilter(filter === s ? null : s)}
              disabled={counts[s] === 0}
              aria-pressed={filter === s}
            >
              <i style={{ background: STATUS[s].color }} />
              {STATUS[s].label} <b>{counts[s]}</b>
            </button>
          ))}
        </div>
      </div>
      <ul className="req-list">
        {sorted.map((r, i) => {
          const { label, Icon } = STATUS[r.status]
          return (
            <li key={i} className={`req-item req-${r.status}`}>
              <span className="req-icon"><Icon size={13} strokeWidth={3} /></span>
              <div className="req-body">
                <div className="req-text">
                  {r.requirement}
                  {r.priority === 'preferred' && <span className="req-tag">Preferred</span>}
                </div>
                <div className="req-status">{label}</div>
                <div className="req-evidence">{r.evidence}</div>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function Insight({
  title,
  icon,
  tone,
  items,
  defaultOpen = false,
}: {
  title: string
  icon: React.ReactNode
  tone: 'accent' | 'warn' | 'bad' | 'neutral'
  items: string[]
  defaultOpen?: boolean
}) {
  if (items.length === 0) return null
  return (
    <details className={`card insight tone-${tone}`} open={defaultOpen}>
      <summary>
        <span className="insight-icon">{icon}</span>
        <span className="insight-title">{title}</span>
        <span className="insight-count">{items.length}</span>
        <ChevronRight className="chev" size={16} />
      </summary>
      <ol className="insight-list">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ol>
    </details>
  )
}
