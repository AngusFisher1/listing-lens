import React, { useState } from 'react'
import type { ExtractedListing, ExtractSource } from '../types'
import { normalizeUrl } from '../lib/normalize-url'

const SOURCE_LABELS: Record<ExtractSource, string> = {
  linkedin: 'LinkedIn',
  greenhouse: 'Greenhouse',
  lever: 'Lever',
  ashby: 'Ashby',
  workday: 'Workday',
  indeed: 'Indeed',
  generic: 'Generic',
}

interface PreviewPanelProps {
  listing: ExtractedListing
  onConfirm: (listing: ExtractedListing) => void
  onReextract: () => void
  onPaste: () => void
}

export function PreviewPanel({ listing, onConfirm, onReextract, onPaste }: PreviewPanelProps) {
  const [text, setText] = useState(listing.descriptionText)
  const charCount = text.length
  const tooShort = charCount < 500

  const handleConfirm = () => {
    onConfirm({ ...listing, descriptionText: text })
  }

  return (
    <div className="preview-panel">
      <div className="preview-meta">
        <span className="source-badge">{SOURCE_LABELS[listing.source]}</span>
        {listing.title && <span className="meta-title">{listing.title}</span>}
        {listing.company && <span className="meta-item">{listing.company}</span>}
        {listing.location && <span className="meta-item meta-location">{listing.location}</span>}
        <span className="meta-chars">{charCount.toLocaleString()} chars</span>
      </div>

      {tooShort && (
        <div className="banner banner-warn">
          Short extraction ({charCount} chars). The description may be incomplete — edit the text
          below or use "Paste instead".
        </div>
      )}

      <label className="preview-label" htmlFor="preview-text">
        Extracted description — edit to trim or fix before analyzing:
      </label>
      <textarea
        id="preview-text"
        className="preview-textarea"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />

      <div className="preview-actions">
        <button className="btn-primary" onClick={handleConfirm} disabled={!text.trim()}>
          Analyze
        </button>
        <button className="btn-secondary" onClick={onReextract}>
          Re-extract
        </button>
        <button className="btn-ghost" onClick={onPaste}>
          Paste instead
        </button>
      </div>

      <div className="preview-url">{normalizeUrl(listing.url)}</div>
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
  const charCount = text.length
  const tooShort = charCount > 0 && charCount < 500

  const handleUse = () => {
    const listing: ExtractedListing = {
      url: normalizeUrl(tabUrl),
      source: 'generic',
      title: title.trim() || null,
      company: company.trim() || null,
      location: null,
      descriptionText: text.trim(),
      extractedAt: new Date().toISOString(),
    }
    onConfirm(listing)
  }

  return (
    <div className="preview-panel">
      <div className="paste-header">
        <h3>Paste listing text</h3>
        <button className="btn-ghost" onClick={onCancel}>← Back</button>
      </div>

      <div className="paste-fields">
        <input
          type="text"
          placeholder="Job title (optional)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="paste-field-input"
        />
        <input
          type="text"
          placeholder="Company (optional)"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          className="paste-field-input"
        />
      </div>

      <label className="preview-label" htmlFor="paste-text">
        Paste the job description:
      </label>
      <textarea
        id="paste-text"
        className="preview-textarea"
        placeholder="Paste the full job listing here…"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />

      {tooShort && (
        <div className="banner banner-warn">
          Only {charCount} chars — consider pasting more of the listing for a better analysis.
        </div>
      )}

      <div className="preview-actions">
        <button className="btn-primary" onClick={handleUse} disabled={!text.trim()}>
          Use this text
        </button>
        <button className="btn-ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  )
}
