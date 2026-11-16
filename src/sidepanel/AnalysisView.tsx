import React from 'react'
import type { FitAnalysis, FitRequirement } from '../types'

interface Props {
  analysis: FitAnalysis
  onReanalyze: () => void
  onClearChat: () => void
}

export function AnalysisView({ analysis, onReanalyze, onClearChat }: Props) {
  return (
    <div className="analysis">
      <AnalysisHeader analysis={analysis} onReanalyze={onReanalyze} onClearChat={onClearChat} />
      <div className="analysis-summary">{analysis.summary}</div>
      <RequirementsSection requirements={analysis.requirements} />
      {analysis.hardGates && analysis.hardGates.length > 0 && (
        <CollapsibleSection title="Hard gates" items={analysis.hardGates} accent="danger" />
      )}
      {analysis.tailoring_moves.length > 0 && (
        <CollapsibleSection title="Tailoring moves" items={analysis.tailoring_moves} accent="accent" />
      )}
      {analysis.overclaim_risks.length > 0 && (
        <CollapsibleSection title="Overclaim risks" items={analysis.overclaim_risks} accent="warn" />
      )}
      {analysis.red_flags.length > 0 && (
        <CollapsibleSection title="Red flags" items={analysis.red_flags} accent="danger" />
      )}
      {analysis.questions_to_ask.length > 0 && (
        <CollapsibleSection title="Questions to ask" items={analysis.questions_to_ask} accent="muted" />
      )}
    </div>
  )
}

function AnalysisHeader({
  analysis,
  onReanalyze,
  onClearChat,
}: {
  analysis: FitAnalysis
  onReanalyze: () => void
  onClearChat: () => void
}) {
  return (
    <div className="analysis-header">
      <div className="analysis-title-row">
        <div className="analysis-role">
          <span className="analysis-role-title">{analysis.role_title}</span>
          <span className="analysis-company">{analysis.company}</span>
        </div>
        <div className="analysis-badges">
          <ScoreBadge score={analysis.fit_score} />
          <RecommendationBadge rec={analysis.recommendation} />
        </div>
      </div>
      <div className="analysis-meta">
        {analysis.location && <span>{analysis.location}</span>}
        <span className="meta-dot" />
        <span className="work-arrangement">{analysis.work_arrangement}</span>
        {analysis.compensation && (
          <>
            <span className="meta-dot" />
            <span>{analysis.compensation}</span>
          </>
        )}
        {analysis.seniority && (
          <>
            <span className="meta-dot" />
            <span>{analysis.seniority}</span>
          </>
        )}
        {typeof analysis.yearsRequired === 'number' && (
          <>
            <span className="meta-dot" />
            <span>{analysis.yearsRequired}+ yrs required</span>
          </>
        )}
      </div>
      <div className="analysis-actions">
        <button className="btn-ghost btn-sm" onClick={onReanalyze}>Re-analyze</button>
        <button className="btn-ghost btn-sm" onClick={onClearChat}>Clear chat</button>
      </div>
    </div>
  )
}

function ScoreBadge({ score }: { score: number }) {
  const cls =
    score >= 8 ? 'score-high' : score >= 5 ? 'score-mid' : 'score-low'
  return <span className={`score-badge ${cls}`}>{score}/10</span>
}

function RecommendationBadge({ rec }: { rec: FitAnalysis['recommendation'] }) {
  const labels = { apply: 'Apply', stretch: 'Stretch', skip: 'Skip' }
  const cls = { apply: 'rec-apply', stretch: 'rec-stretch', skip: 'rec-skip' }
  return <span className={`rec-badge ${cls[rec]}`}>{labels[rec]}</span>
}

function RequirementsSection({ requirements }: { requirements: FitRequirement[] }) {
  const byStatus = {
    strong_match: requirements.filter((r) => r.status === 'strong_match'),
    resume_gap: requirements.filter((r) => r.status === 'resume_gap'),
    experience_gap: requirements.filter((r) => r.status === 'experience_gap'),
  }

  const groups: Array<{ key: keyof typeof byStatus; label: string }> = [
    { key: 'strong_match', label: 'Strong match' },
    { key: 'resume_gap', label: 'Resume gap' },
    { key: 'experience_gap', label: 'Experience gap' },
  ]

  return (
    <details className="collapsible" open>
      <summary className="collapsible-summary">
        Requirements
        <span className="req-counts">
          <span className="req-count strong">{byStatus.strong_match.length}</span>
          <span className="req-count warn">{byStatus.resume_gap.length}</span>
          <span className="req-count danger">{byStatus.experience_gap.length}</span>
        </span>
      </summary>
      <div className="collapsible-body reqs">
        {groups.map(({ key, label }) =>
          byStatus[key].length > 0 ? (
            <div key={key} className={`req-group req-group-${key}`}>
              <div className="req-group-header">{label} ({byStatus[key].length})</div>
              {byStatus[key].map((req, i) => (
                <RequirementCard key={i} req={req} />
              ))}
            </div>
          ) : null,
        )}
      </div>
    </details>
  )
}

function RequirementCard({ req }: { req: FitRequirement }) {
  return (
    <div className={`req-card req-${req.status}`}>
      <div className="req-top">
        <span className="req-text">{req.requirement}</span>
        <span className={`priority-badge ${req.priority}`}>{req.priority}</span>
      </div>
      <div className="req-evidence">{req.evidence}</div>
    </div>
  )
}

function CollapsibleSection({
  title,
  items,
  accent,
}: {
  title: string
  items: string[]
  accent: 'accent' | 'warn' | 'danger' | 'muted'
}) {
  return (
    <details className="collapsible">
      <summary className={`collapsible-summary collapsible-accent-${accent}`}>
        {title}
        <span className="collapsible-count">{items.length}</span>
      </summary>
      <ul className="collapsible-body collapsible-list">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </details>
  )
}
