import type { SavedSession } from '../types'
import { EXPORT_COLUMNS } from '../types'

function tsvEscape(val: string): string {
  // Tabs and newlines in a field are replaced with spaces; no quoting needed for TSV paste.
  return String(val).replace(/[\t\n\r]/g, ' ')
}

function csvEscape(val: string): string {
  const s = String(val)
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return `"${s.replace(/"/g, '""')}"`
  }
  return s
}

function sessionToRow(s: SavedSession): Record<string, string> {
  return {
    date: s.savedAt.slice(0, 10),
    company: s.analysis.company,
    role: s.analysis.role_title,
    location: s.analysis.location ?? '',
    work_arrangement: s.analysis.work_arrangement,
    compensation: s.analysis.compensation ?? '',
    fit_score: String(s.analysis.fit_score),
    recommendation: s.analysis.recommendation,
    url: s.listing.url,
    summary: s.analysis.summary,
  }
}

export function sessionToTsvRow(s: SavedSession): string {
  const row = sessionToRow(s)
  return EXPORT_COLUMNS.map((col) => tsvEscape(row[col] ?? '')).join('\t')
}

export function sessionsToCsv(sessions: SavedSession[]): string {
  const header = EXPORT_COLUMNS.join(',')
  const rows = sessions.map((s) => {
    const row = sessionToRow(s)
    return EXPORT_COLUMNS.map((col) => csvEscape(row[col] ?? '')).join(',')
  })
  return [header, ...rows].join('\r\n')
}

export { EXPORT_COLUMNS }
