import React, { useEffect, useRef, useState } from 'react'
import { AppSettings, DEFAULT_SETTINGS } from '../types'
import { loadSettings, saveSettings } from '../lib/storage'

const MODELS = [
  { value: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5 (default)' },
  { value: 'claude-opus-5-5', label: 'Claude Opus 5.5' },
  { value: 'claude-haiku-5-5', label: 'Claude Haiku 5.5' },
]

export default function Options() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)
  const [showKey, setShowKey] = useState(false)
  const [customModel, setCustomModel] = useState('')
  const [testStatus, setTestStatus] = useState<{ ok: boolean; msg: string } | null>(null)
  const [saveStatus, setSaveStatus] = useState<string | null>(null)
  const [testing, setTesting] = useState(false)
  const resumeInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    loadSettings().then((s) => {
      setSettings(s)
      if (!MODELS.some((m) => m.value === s.model)) {
        setCustomModel(s.model)
      }
    })
  }, [])

  const set = <K extends keyof AppSettings>(key: K, val: AppSettings[K]) =>
    setSettings((prev) => ({ ...prev, [key]: val }))

  const handleModelChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const v = e.target.value
    if (v === '__custom__') return
    set('model', v)
    setCustomModel('')
  }

  const handleCustomModel = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCustomModel(e.target.value)
    set('model', e.target.value)
  }

  const handleResumeFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => set('resume', (ev.target?.result as string) ?? '')
    reader.readAsText(file)
  }

  const handleTestKey = async () => {
    if (!settings.apiKey) {
      setTestStatus({ ok: false, msg: 'No API key entered.' })
      return
    }
    setTesting(true)
    setTestStatus(null)
    try {
      // Minimal call: list models endpoint; we just check for 200/auth error.
      const res = await fetch('https://api.anthropic.com/v1/models', {
        headers: {
          'x-api-key': settings.apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
      })
      if (res.ok) {
        setTestStatus({ ok: true, msg: 'API key is valid.' })
      } else if (res.status === 401) {
        setTestStatus({ ok: false, msg: 'Invalid API key (401).' })
      } else {
        setTestStatus({ ok: false, msg: `Unexpected status: ${res.status}` })
      }
    } catch (err) {
      setTestStatus({ ok: false, msg: `Network error: ${(err as Error).message}` })
    } finally {
      setTesting(false)
    }
  }

  const handleSave = async () => {
    await saveSettings(settings)
    setSaveStatus('Saved.')
    setTimeout(() => setSaveStatus(null), 2000)
  }

  const tokenEst = Math.round(
    (settings.resume.length + settings.customInstructions.length) / 4,
  )

  const isCustomModel = !MODELS.some((m) => m.value === settings.model)

  return (
    <div className="page">
      <h1>Listing Lens — Settings</h1>

      <div className="section">
        <h2>API</h2>
        <div className="field">
          <label htmlFor="api-key">Anthropic API key</label>
          <div className="input-row">
            <input
              id="api-key"
              type={showKey ? 'text' : 'password'}
              value={settings.apiKey}
              autoComplete="off"
              onChange={(e) => set('apiKey', e.target.value)}
              placeholder="sk-ant-..."
            />
            <button className="btn-secondary" onClick={() => setShowKey((v) => !v)}>
              {showKey ? 'Hide' : 'Show'}
            </button>
            <button className="btn-secondary" onClick={handleTestKey} disabled={testing}>
              {testing ? 'Testing…' : 'Test key'}
            </button>
          </div>
          {testStatus && (
            <p className={`status-msg ${testStatus.ok ? 'status-ok' : 'status-err'}`}>
              {testStatus.msg}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="model">Model</label>
          <select
            id="model"
            value={isCustomModel ? '__custom__' : settings.model}
            onChange={handleModelChange}
          >
            {MODELS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
            <option value="__custom__">Custom model ID…</option>
          </select>
          {isCustomModel && (
            <input
              style={{ marginTop: 6 }}
              type="text"
              value={customModel}
              onChange={handleCustomModel}
              placeholder="e.g. claude-opus-5-5"
            />
          )}
        </div>

        <div className="field">
          <label htmlFor="max-analysis">Max tokens — analysis</label>
          <input
            id="max-analysis"
            type="number"
            min={512}
            max={32768}
            value={settings.maxTokensAnalysis}
            onChange={(e) => set('maxTokensAnalysis', Number(e.target.value))}
          />
        </div>

        <div className="field">
          <label htmlFor="max-chat">Max tokens — chat</label>
          <input
            id="max-chat"
            type="number"
            min={256}
            max={32768}
            value={settings.maxTokensChat}
            onChange={(e) => set('maxTokensChat', Number(e.target.value))}
          />
        </div>
      </div>

      <div className="section">
        <h2>Resume</h2>
        <div className="field">
          <label htmlFor="resume">Resume (plain text or markdown)</label>
          <textarea
            id="resume"
            style={{ minHeight: 200 }}
            value={settings.resume}
            onChange={(e) => set('resume', e.target.value)}
            placeholder="Paste your resume here…"
          />
          <div className="field-hint">
            <input
              ref={resumeInputRef}
              type="file"
              accept=".txt,.md"
              style={{ display: 'none' }}
              onChange={handleResumeFile}
            />
            <button className="btn-secondary" onClick={() => resumeInputRef.current?.click()}>
              Load from file (.txt / .md)
            </button>
          </div>
        </div>
      </div>

      <div className="section">
        <h2>Custom instructions</h2>
        <div className="field">
          <label htmlFor="instructions">
            Analysis methodology (added to system prompt before your resume)
          </label>
          <textarea
            id="instructions"
            style={{ minHeight: 160 }}
            value={settings.customInstructions}
            onChange={(e) => set('customInstructions', e.target.value)}
            placeholder="Describe how you want the fit analysis to work…"
          />
          <p className="field-hint">
            Estimated cached prompt size: ~{tokenEst.toLocaleString()} tokens (resume + instructions)
          </p>
        </div>
      </div>

      <div className="save-bar">
        <button className="btn-primary" onClick={handleSave}>
          Save settings
        </button>
        {saveStatus && <span className="status-ok status-msg">{saveStatus}</span>}
      </div>
    </div>
  )
}
