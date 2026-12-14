import React, { useState } from 'react'
import { AlertTriangle, ArrowLeft, Building2, ClipboardPaste, MapPin, RotateCcw, Sparkles } from 'lucide-react'
import type { ExtractedListing, ExtractSource } from '../types'
import { normalizeUrl } from '../lib/normalize-url'

const SOURCE_LABELS: Record<ExtractSource, string> = {
  linkedin: 'LinkedIn',
  greenhouse: 'Greenhouse',
  lever: 'Lever',
  ashby: 'Ashby',
  workday: 'Workday',
  indeed: 'Indeed',
  generic: 'Web page',
}

const MIN_CHARS = 500

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

interface PreviewPanelProps {
  listing: ExtractedListing
  onConfirm: (listing: ExtractedListing) => void
  onReextract: () => void
  onPaste: () => void
  onCancel: () => void
}

export function PreviewPanel({ listing, onConfirm, onReextract, onPaste, onCancel }: PreviewPanelProps) {
  const [text, setText] = useState(listing.descriptionText)
  const chars = text.trim().length
  const tooShort = chars < MIN_CHARS

  return (
    <div className="page">
      <div className="card posting-card rise">
        <div className="posting-top">
          <span className="chip source-chip">{SOURCE_LABELS[listing.source]}</span>
          <span className="host" title={normalizeUrl(listing.url)}>{hostOf(listing.url)}</span>
          <button className="icon-btn sm" style={{ marginLeft: 'auto' }} title="Start over" aria-label="Start over" onClick={onCancel}>
            <ArrowLeft size={14} />
          </button>
        </div>
        <h2>{listing.title ?? 'Untitled posting'}</h2>
        {(listing.company || listing.location) && (
          <div className="meta-chips">
            {listing.company && <span className="chip"><Building2 size={12} />{listing.company}</span>}
            {listing.location && <span className="chip"><MapPin size={12} />{listing.location}</span>}
          </div>
        )}
      </div>

      {tooShort && (
        <div className="callout warn rise">
          <AlertTriangle size={15} />
          <span>
            Only {chars.toLocaleString()} characters came through, so the description may be cut off. Edit it below, or paste
            the posting instead.
          </span>
        </div>
      )}

      <div className="field-head">
        <label htmlFor="preview-text">Posting text</label>
        <span className={`count tnum${tooShort ? ' low' : ''}`}>{chars.toLocaleString()} characters</span>
      </div>
      <textarea id="preview-text" className="textarea doc-textarea" value={text} onChange={(e) => setText(e.target.value)} />
      <div className="hint">This is exactly what Claude will read. Trim anything that isn't part of the job, like other listings or ads.</div>

      <div className="action-bar">
        <button className="btn btn-primary btn-lg" onClick={() => onConfirm({ ...listing, descriptionText: text })} disabled={!text.trim()}>
          <Sparkles size={16} /> Analyze fit
        </button>
        <button className="icon-btn" title="Read the page again" aria-label="Read the page again" onClick={onReextract}>
          <RotateCcw size={17} />
        </button>
        <button className="icon-btn" title="Paste text instead" aria-label="Paste text instead" onClick={onPaste}>
          <ClipboardPaste size={17} />
        </button>
      </div>
    </div>
  )
}

interface PastePanelProps {
  tabUrl: string
  onConfirm: (listing: ExtractedListing) => void
  onCancel: () => void
}

export function PastePanel({ tabUrl, onConfirm, onCancel }: PastePanelProps) {
  const [text, setText] = useState('')
  const [title, setTitle] = useState('')
  const [company, setCompany] = useState('')
  const chars = text.trim().length
  const tooShort = chars > 0 && chars < MIN_CHARS

  const handleUse = () => {
    onConfirm({
      url: normalizeUrl(tabUrl),
      source: 'generic',
      title: title.trim() || null,
      company: company.trim() || null,
      location: null,
      descriptionText: text.trim(),
      extractedAt: new Date().toISOString(),
    })
  }

  return (
    <div className="page">
      <div className="card posting-card rise">
        <div className="posting-top">
          <span className="chip source-chip"><ClipboardPaste size={12} /> Pasted</span>
          <button className="icon-btn sm" style={{ marginLeft: 'auto' }} title="Back" aria-label="Back" onClick={onCancel}>
            <ArrowLeft size={14} />
          </button>
        </div>
        <h2>Paste a job posting</h2>
        <p className="muted">Copy the full description from any site. Title and company are optional but make history easier to scan.</p>
        <div className="paste-fields">
          <input className="input" placeholder="Job title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <input className="input" placeholder="Company" value={company} onChange={(e) => setCompany(e.target.value)} />
        </div>
      </div>

      <div className="field-head">
        <label htmlFor="paste-text">Posting text</label>
        <span className={`count tnum${tooShort ? ' low' : ''}`}>{chars.toLocaleString()} characters</span>
      </div>
      <textarea
        id="paste-text"
        className="textarea doc-textarea"
        placeholder="Paste the full job description here"
        value={text}
        onChange={(e) => setText(e.target.value)}
        autoFocus
      />
      {tooShort && <div className="hint" style={{ color: 'var(--warn)' }}>That looks short. A fuller posting gives a better analysis.</div>}

      <div className="action-bar">
        <button className="btn btn-primary btn-lg" onClick={handleUse} disabled={!text.trim()}>
          Continue
        </button>
        <button className="btn btn-quiet" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  )
}
