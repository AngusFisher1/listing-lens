import React, { useCallback, useEffect, useState } from 'react'
import type { SavedSession } from '../types'
import { deleteSession, loadAllSessions } from '../lib/storage'
import { sessionToTsvRow, sessionsToCsv } from '../lib/export'

interface Props {
  onOpenSession: (session: SavedSession) => void
}

export function HistoryTab({ onOpenSession }: Props) {
  const [sessions, setSessions] = useState<SavedSession[]>([])
  const [loading, setLoading] = useState(true)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [exportMsg, setExportMsg] = useState('')

  const reload = useCallback(async () => {
    const all = await loadAllSessions()
    setSessions(all)
    setLoading(false)
  }, [])

  useEffect(() => {
    void reload()
    const listener = () => void reload()
    chrome.storage.onChanged.addListener(listener)
    return () => chrome.storage.onChanged.removeListener(listener)
  }, [reload])

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    await deleteSession(id)
    setSessions((prev) => prev.filter((s) => s.id !== id))
  }

  const handleCopyRow = async (e: React.MouseEvent, session: SavedSession) => {
    e.stopPropagation()
    const tsv = sessionToTsvRow(session)
    await navigator.clipboard.writeText(tsv)
    setCopiedId(session.id)
    setTimeout(() => setCopiedId(null), 1500)
  }

  const handleExportCsv = () => {
    if (sessions.length === 0) return
    const csv = sessionsToCsv(sessions)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `listing-lens-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
    setExportMsg(`Exported ${sessions.length} row${sessions.length === 1 ? '' : 's'}`)
    setTimeout(() => setExportMsg(''), 2000)
  }

  if (loading) {
    return (
      <div className="loading" style={{ padding: 24 }}>
        <span className="spinner" /> Loading…
      </div>
    )
  }

  if (sessions.length === 0) {
    return (
      <div className="empty-state">
        <h2>No analyses yet</h2>
        <p>Analyzed listings will appear here.</p>
      </div>
    )
  }

  return (
    <div className="history-tab">
      <div className="history-toolbar">
        <span className="history-count">{sessions.length} saved</span>
        <div className="history-toolbar-actions">
          {exportMsg ? (
            <span className="history-export-msg">{exportMsg}</span>
          ) : (
            <button className="btn-ghost btn-sm" onClick={handleExportCsv}>
              Export CSV
            </button>
          )}
        </div>
      </div>
      <ul className="history-list">
        {sessions.map((session) => (
          <HistoryRow
            key={session.id}
            session={session}
            copied={copiedId === session.id}
            onOpen={() => onOpenSession(session)}
            onCopyRow={(e) => void handleCopyRow(e, session)}
            onDelete={(e) => void handleDelete(e, session.id)}
          />
        ))}
      </ul>
    </div>
  )
}

function HistoryRow({
  session,
  copied,
  onOpen,
  onCopyRow,
  onDelete,
}: {
  session: SavedSession
  copied: boolean
  onOpen: () => void
  onCopyRow: (e: React.MouseEvent) => void
  onDelete: (e: React.MouseEvent) => void
}) {
  const { analysis } = session
  const score = analysis.fit_score
  const scoreCls = score >= 8 ? 'score-high' : score >= 5 ? 'score-mid' : 'score-low'
  const recCls = { apply: 'rec-apply', stretch: 'rec-stretch', skip: 'rec-skip' }[
    analysis.recommendation
  ]
  const date = session.savedAt.slice(0, 10)

  return (
    <li className="history-row" onClick={onOpen} role="button" tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onOpen()}>
      <div className="history-row-main">
        <div className="history-row-title">{analysis.role_title}</div>
        <div className="history-row-meta">
          <span>{analysis.company}</span>
          {analysis.location && (
            <>
              <span className="meta-dot" />
              <span>{analysis.location}</span>
            </>
          )}
          <span className="meta-dot" />
          <span className="history-date">{date}</span>
        </div>
      </div>
      <div className="history-row-badges">
        <span className={`score-badge ${scoreCls}`}>{score}/10</span>
        <span className={`rec-badge ${recCls}`}>{analysis.recommendation}</span>
      </div>
      <div className="history-row-actions" onClick={(e) => e.stopPropagation()}>
        <button
          className="btn-ghost btn-sm history-action-btn"
          title="Copy row as TSV"
          onClick={onCopyRow}
        >
          {copied ? '✓' : 'Copy row'}
        </button>
        <button
          className="btn-ghost btn-sm history-action-btn history-delete-btn"
          title="Delete"
          onClick={onDelete}
        >
          ✕
        </button>
      </div>
    </li>
  )
}
