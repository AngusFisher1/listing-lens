import React, { useEffect, useMemo, useState } from 'react'
import { Check, Copy, Download, History, Search, Sparkles, Trash2 } from 'lucide-react'
import type { FitAnalysis, SavedSession } from '../types'
import { deleteSession } from '../lib/storage'
import { sessionToTsvRow, sessionsToCsv } from '../lib/export'
import { RecPill, ScoreRing } from '../ui/components'

type Filter = 'all' | FitAnalysis['recommendation']

interface Props {
  sessions: SavedSession[]
  onOpenSession: (session: SavedSession) => void
  onGoAnalyze: () => void
}

export function HistoryTab({ sessions, onOpenSession, onGoAnalyze }: Props) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 1800)
    return () => clearTimeout(id)
  }, [toast])

  const counts = useMemo(() => {
    const c = { all: sessions.length, apply: 0, stretch: 0, skip: 0 }
    for (const s of sessions) c[s.analysis.recommendation]++
    return c
  }, [sessions])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return sessions.filter((s) => {
      if (filter !== 'all' && s.analysis.recommendation !== filter) return false
      if (!q) return true
      return [s.analysis.role_title, s.analysis.company, s.analysis.location ?? ''].join(' ').toLowerCase().includes(q)
    })
  }, [sessions, query, filter])

  const exportCsv = () => {
    const blob = new Blob([sessionsToCsv(sessions)], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `listing-lens-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
    setToast(`Exported ${sessions.length} row${sessions.length === 1 ? '' : 's'}`)
  }

  if (sessions.length === 0) {
    return (
      <div className="page">
        <div className="empty rise">
          <div className="empty-icon"><History size={22} /></div>
          <h2>No analyses yet</h2>
          <p>Every posting you analyze is saved here, with its chat, so you can compare roles later.</p>
          <button className="btn btn-primary" style={{ marginTop: 8 }} onClick={onGoAnalyze}>
            <Sparkles size={15} /> Analyze a posting
          </button>
        </div>
      </div>
    )
  }

  const FILTERS: Array<{ key: Filter; label: string; color?: string }> = [
    { key: 'all', label: 'All' },
    { key: 'apply', label: 'Apply', color: 'var(--good-mid)' },
    { key: 'stretch', label: 'Stretch', color: 'var(--warn-mid)' },
    { key: 'skip', label: 'Skip', color: 'var(--bad-mid)' },
  ]

  return (
    <div className="page">
      <div className="history-tools rise">
        <label className="search">
          <Search size={15} />
          <input className="input" placeholder="Search roles or companies" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <button className="btn btn-secondary" onClick={exportCsv} title="Export all as CSV">
          <Download size={15} /> CSV
        </button>
      </div>
      <div className="filters rise">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            className={`legend-btn${filter === f.key ? ' active' : ''}`}
            onClick={() => setFilter(f.key)}
            aria-pressed={filter === f.key}
          >
            {f.color && <i style={{ background: f.color }} />}
            {f.label} <b>{counts[f.key]}</b>
          </button>
        ))}
      </div>
      <div className="recent-list">
        {visible.map((s, i) => (
          <SessionRow
            key={s.id}
            session={s}
            onOpen={() => onOpenSession(s)}
            onCopied={() => setToast('Row copied. Paste it into a spreadsheet.')}
            style={{ animationDelay: `${Math.min(i, 8) * 30}ms` }}
          />
        ))}
        {visible.length === 0 && <div className="empty"><p>No analyses match.</p></div>}
      </div>
      {toast && (
        <div className="toast" role="status">
          <Check size={15} /> {toast}
        </div>
      )}
    </div>
  )
}

export function relativeDate(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function SessionRow({
  session,
  onOpen,
  onCopied,
  style,
}: {
  session: SavedSession
  onOpen: () => void
  onCopied?: () => void
  style?: React.CSSProperties
}) {
  const [confirming, setConfirming] = useState(false)
  const a = session.analysis
  const manage = !!onCopied

  const copy = async (e: React.MouseEvent) => {
    e.stopPropagation()
    await navigator.clipboard.writeText(sessionToTsvRow(session))
    onCopied?.()
  }

  const del = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (!confirming) {
      setConfirming(true)
      setTimeout(() => setConfirming(false), 3000)
      return
    }
    await deleteSession(session.id)
  }

  return (
    <div
      className="session-row rise"
      style={style}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onOpen())}
    >
      <ScoreRing score={a.fit_score} size={40} />
      <div className="session-main">
        <div className="session-title">{a.role_title}</div>
        <div className="session-sub">
          <span className="company">{a.company}</span>
          <span className="dot" />
          <span>{relativeDate(session.savedAt)}</span>
        </div>
      </div>
      {manage ? (
        <div className="session-actions" onClick={(e) => e.stopPropagation()}>
          {confirming ? (
            <button className="confirm-delete" onClick={del}>Delete?</button>
          ) : (
            <>
              <button className="icon-btn sm" title="Copy as spreadsheet row" aria-label="Copy as spreadsheet row" onClick={copy}>
                <Copy size={14} />
              </button>
              <button className="icon-btn sm danger" title="Delete" aria-label="Delete" onClick={del}>
                <Trash2 size={14} />
              </button>
            </>
          )}
        </div>
      ) : null}
      {!confirming && <RecPill rec={a.recommendation} small />}
    </div>
  )
}
