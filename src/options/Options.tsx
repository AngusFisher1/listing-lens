import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Check, ChevronRight, Cpu, Eye, EyeOff, FileText, KeyRound, Loader2, ShieldCheck, SlidersHorizontal, Upload, X,
} from 'lucide-react'
import { AppSettings, DEFAULT_SETTINGS } from '../types'
import { loadSettings, saveSettings } from '../lib/storage'
import { Logo } from '../ui/components'

const MODELS = [
  { value: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5', note: 'Balanced speed and depth. Recommended.' },
  { value: 'claude-opus-5-5', name: 'Claude Opus 5.5', note: 'Most thorough. Slower and costs more.' },
  { value: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', note: 'Fastest and cheapest.' },
]

type KeyStatus = { state: 'idle' } | { state: 'testing' } | { state: 'ok' } | { state: 'error'; msg: string }

export default function Options() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)
  const [saved, setSaved] = useState<AppSettings>(DEFAULT_SETTINGS)
  const [loaded, setLoaded] = useState(false)
  const [showKey, setShowKey] = useState(false)
  const [keyStatus, setKeyStatus] = useState<KeyStatus>({ state: 'idle' })
  const [justSaved, setJustSaved] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    loadSettings().then((s) => {
      setSettings(s)
      setSaved(s)
      setLoaded(true)
    })
  }, [])

  const dirty = useMemo(() => JSON.stringify(settings) !== JSON.stringify(saved), [settings, saved])
  const isCustomModel = !MODELS.some((m) => m.value === settings.model)
  const set = <K extends keyof AppSettings>(key: K, val: AppSettings[K]) => setSettings((prev) => ({ ...prev, [key]: val }))

  const handleSave = async () => {
    await saveSettings(settings)
    setSaved(settings)
    setJustSaved(true)
    setTimeout(() => setJustSaved(false), 2000)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        if (dirty) void handleSave()
      }
    }
    const onUnload = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('beforeunload', onUnload)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('beforeunload', onUnload)
    }
  })

  const testKey = async () => {
    if (!settings.apiKey) return setKeyStatus({ state: 'error', msg: 'Enter a key first.' })
    setKeyStatus({ state: 'testing' })
    try {
      const res = await fetch('https://api.anthropic.com/v1/models', {
        headers: {
          'x-api-key': settings.apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
      })
      if (res.ok) setKeyStatus({ state: 'ok' })
      else if (res.status === 401) setKeyStatus({ state: 'error', msg: 'Anthropic rejected this key (401).' })
      else setKeyStatus({ state: 'error', msg: `Unexpected response (${res.status}).` })
    } catch (err) {
      setKeyStatus({ state: 'error', msg: `Network error: ${(err as Error).message}` })
    }
  }

  const loadResumeFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => set('resume', (ev.target?.result as string) ?? '')
    reader.readAsText(file)
    e.target.value = ''
  }

  const resumeTokens = Math.round(settings.resume.length / 4)
  const promptTokens = Math.round((settings.resume.length + settings.customInstructions.length) / 4)

  if (!loaded) return null

  return (
    <div className="settings">
      <header className="settings-hero">
        <Logo size={28} />
        <h1>Settings</h1>
        <p>
          <ShieldCheck size={15} /> Everything here stays in this browser. Listing Lens only sends requests to Anthropic's API.
        </p>
      </header>

      <Section icon={<KeyRound size={18} />} title="Anthropic API key" desc="Requests go directly from this browser to Anthropic, using this key.">
        <div className="key-row">
          <div className="input-affix">
            <input
              id="api-key"
              className="input mono"
              type={showKey ? 'text' : 'password'}
              value={settings.apiKey}
              autoComplete="off"
              spellCheck={false}
              placeholder="sk-ant-..."
              onChange={(e) => {
                set('apiKey', e.target.value)
                setKeyStatus({ state: 'idle' })
              }}
              aria-label="Anthropic API key"
            />
            <button className="icon-btn sm" onClick={() => setShowKey((v) => !v)} title={showKey ? 'Hide key' : 'Show key'} aria-label={showKey ? 'Hide key' : 'Show key'}>
              {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
          <button className="btn btn-secondary" onClick={testKey} disabled={keyStatus.state === 'testing'}>
            {keyStatus.state === 'testing' ? <Loader2 size={15} className="spin" /> : null} Test key
          </button>
        </div>
        {keyStatus.state === 'ok' && <div className="status ok"><Check size={14} /> Key works.</div>}
        {keyStatus.state === 'error' && <div className="status bad"><X size={14} /> {keyStatus.msg}</div>}
      </Section>

      <Section icon={<Cpu size={18} />} title="Model" desc="Used for both the analysis and follow-up chat.">
        <div className="model-grid" role="radiogroup" aria-label="Model">
          {MODELS.map((m) => (
            <label key={m.value} className={`model-card${settings.model === m.value ? ' selected' : ''}`}>
              <input type="radio" name="model" checked={settings.model === m.value} onChange={() => set('model', m.value)} />
              <span className="model-name">{m.name}</span>
              <span className="model-note">{m.note}</span>
            </label>
          ))}
          <label className={`model-card${isCustomModel ? ' selected' : ''}`}>
            <input type="radio" name="model" checked={isCustomModel} onChange={() => set('model', '')} />
            <span className="model-name">Custom model ID</span>
            {isCustomModel ? (
              <input
                className="input mono"
                autoFocus
                value={settings.model}
                placeholder="claude-..."
                onChange={(e) => set('model', e.target.value)}
                onClick={(e) => e.stopPropagation()}
              />
            ) : (
              <span className="model-note">Any model your key can use.</span>
            )}
          </label>
        </div>
      </Section>

      <Section
        icon={<FileText size={18} />}
        title="Resume"
        desc="Plain text or markdown. Claude compares every posting against this."
        aside={
          <>
            <input ref={fileRef} type="file" accept=".txt,.md" hidden onChange={loadResumeFile} />
            <button className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}>
              <Upload size={14} /> Load file
            </button>
          </>
        }
      >
        <textarea
          className="textarea"
          style={{ minHeight: 260 }}
          value={settings.resume}
          onChange={(e) => set('resume', e.target.value)}
          placeholder="Paste your resume here"
          aria-label="Resume"
        />
        <div className="field-foot">
          <span>{settings.resume.length.toLocaleString()} characters</span>
          <span>about {resumeTokens.toLocaleString()} tokens</span>
        </div>
      </Section>

      <Section
        icon={<SlidersHorizontal size={18} />}
        title="Analysis instructions"
        desc="Optional. How you want fit judged, for example the roles you are targeting or deal-breakers."
      >
        <textarea
          className="textarea"
          style={{ minHeight: 130 }}
          value={settings.customInstructions}
          onChange={(e) => set('customInstructions', e.target.value)}
          placeholder="For example: I only want remote roles. Treat people management as a hard requirement I don't meet."
          aria-label="Analysis instructions"
        />
        <div className="field-foot">
          <span>Resume and instructions together: about {promptTokens.toLocaleString()} tokens per request.</span>
        </div>
      </Section>

      <details className="card advanced">
        <summary>
          <span>Advanced</span>
          <ChevronRight size={16} className="chev" />
        </summary>
        <div className="advanced-grid">
          <label>
            <span>Max tokens, analysis</span>
            <input className="input" type="number" min={512} max={32768} value={settings.maxTokensAnalysis} onChange={(e) => set('maxTokensAnalysis', Number(e.target.value))} />
          </label>
          <label>
            <span>Max tokens, chat</span>
            <input className="input" type="number" min={256} max={32768} value={settings.maxTokensChat} onChange={(e) => set('maxTokensChat', Number(e.target.value))} />
          </label>
        </div>
      </details>

      <div className="save-bar">
        <span className={`save-state${dirty ? ' dirty' : ''}`}>
          {justSaved ? (
            <><Check size={14} /> Saved</>
          ) : dirty ? (
            <><i /> Unsaved changes</>
          ) : (
            'All changes saved'
          )}
        </span>
        {dirty && (
          <button className="btn btn-quiet" onClick={() => setSettings(saved)}>Discard</button>
        )}
        <button className="btn btn-primary" onClick={() => void handleSave()} disabled={!dirty}>
          Save <span className="kbd-inline">Ctrl S</span>
        </button>
      </div>
    </div>
  )
}

function Section({
  icon,
  title,
  desc,
  aside,
  children,
}: {
  icon: React.ReactNode
  title: string
  desc: string
  aside?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="card section">
      <div className="section-head">
        <span className="section-icon">{icon}</span>
        <div className="section-text">
          <h2>{title}</h2>
          <p>{desc}</p>
        </div>
        {aside && <div className="section-aside">{aside}</div>}
      </div>
      <div className="section-body">{children}</div>
    </section>
  )
}
