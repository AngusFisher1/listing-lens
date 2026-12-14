import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertTriangle, ArrowRight, CheckCircle2, Circle, ClipboardPaste, FileSearch, Lock, RotateCcw, Settings, Sparkles,
} from 'lucide-react'
import {
  AppSettings,
  ChatMessage,
  DEFAULT_SETTINGS,
  ExtractedListing,
  FitAnalysis,
  SavedSession,
} from '../types'
import { loadAllSessions, loadSettings, loadSession, saveSession } from '../lib/storage'
import { analyze, formatAnalyzeError } from '../core/analyze'
import { parseApiError } from '../core/errors'
import { makeClient } from '../lib/client'
import { DEFAULT_PROMPT_VERSION } from '../prompts'
import { normalizeUrl } from '../lib/normalize-url'
import { Logo, ScoreRing } from '../ui/components'
import { useExtraction } from './useExtraction'
import { PreviewPanel, PastePanel } from './PreviewPanel'
import { AnalysisView } from './AnalysisView'
import { ChatPanel } from './ChatPanel'
import { HistoryTab, SessionRow } from './HistoryTab'

type Tab = 'analyze' | 'history'
type SettingsState = 'loading' | 'setup' | 'ready'

export type AnalysisState =
  | { phase: 'none' }
  | { phase: 'analyzing'; listing: ExtractedListing }
  | {
      phase: 'done'
      listing: ExtractedListing
      analysis: FitAnalysis
      sessionId: string
      toolUseId: string
      promptVersion: string
      savedAt: string
      chatHistory: ChatMessage[]
    }
  | { phase: 'error'; listing: ExtractedListing; message: string }

const openSettings = () => chrome.runtime.openOptionsPage()

export default function App() {
  const [tab, setTab] = useState<Tab>('analyze')
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)
  const [settingsState, setSettingsState] = useState<SettingsState>('loading')
  const [analysisState, setAnalysisState] = useState<AnalysisState>({ phase: 'none' })
  const [sessions, setSessions] = useState<SavedSession[]>([])
  const bodyRef = useRef<HTMLDivElement>(null)

  const refreshSessions = useCallback(() => {
    loadAllSessions().then(setSessions)
  }, [])

  useEffect(() => {
    const check = (s: AppSettings) => {
      setSettings(s)
      setSettingsState(s.apiKey && s.resume ? 'ready' : 'setup')
    }
    loadSettings().then(check)
    refreshSessions()
    const listener = () => {
      loadSettings().then(check)
      refreshSessions()
    }
    chrome.storage.onChanged.addListener(listener)
    return () => chrome.storage.onChanged.removeListener(listener)
  }, [refreshSessions])

  // New screen, new scroll position: start at the top.
  const screenKey = `${tab}:${analysisState.phase}:${analysisState.phase === 'done' ? analysisState.sessionId : ''}`
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0, behavior: 'auto' })
  }, [screenKey])

  const handleOpenSession = (session: SavedSession) => {
    setAnalysisState({
      phase: 'done',
      listing: session.listing,
      analysis: session.analysis,
      sessionId: session.id,
      toolUseId: session.analysisToolUseId ?? '',
      promptVersion: session.promptVersion ?? 'v1',
      savedAt: session.savedAt,
      chatHistory: session.chatHistory,
    })
    setTab('analyze')
  }

  return (
    <div className="app">
      <header className="app-header">
        <Logo size={22} />
        <nav className="segmented" aria-label="Sections">
          <button className={tab === 'analyze' ? 'active' : ''} onClick={() => setTab('analyze')}>
            Analyze
          </button>
          <button className={tab === 'history' ? 'active' : ''} onClick={() => setTab('history')}>
            History{sessions.length > 0 && <span className="muted"> {sessions.length}</span>}
          </button>
        </nav>
        <button className="icon-btn" title="Settings" aria-label="Settings" onClick={openSettings}>
          <Settings size={17} />
        </button>
      </header>
      <div className="app-body" ref={bodyRef}>
        {settingsState === 'loading' ? null : tab === 'history' ? (
          <HistoryTab sessions={sessions} onOpenSession={handleOpenSession} onGoAnalyze={() => setTab('analyze')} />
        ) : settingsState === 'setup' ? (
          <SetupView settings={settings} />
        ) : (
          <AnalyzeTab
            settings={settings}
            analysisState={analysisState}
            setAnalysisState={setAnalysisState}
            recent={sessions.slice(0, 3)}
            onOpenSession={handleOpenSession}
            onShowHistory={() => setTab('history')}
          />
        )}
      </div>
    </div>
  )
}

function SetupView({ settings }: { settings: AppSettings }) {
  const steps = [
    { done: !!settings.apiKey, title: 'Add your Anthropic API key', body: 'Requests go straight from this browser to Anthropic.' },
    { done: !!settings.resume, title: 'Paste your resume', body: 'Plain text works best. It stays in this browser.' },
  ]
  return (
    <div className="page">
      <div className="welcome rise" style={{ paddingBottom: 0 }}>
        <WelcomeArt />
        <h1>Two quick steps first</h1>
        <p>Listing Lens compares job postings with your resume, using your own API key.</p>
      </div>
      <ul className="checklist rise">
        {steps.map((s) => (
          <li key={s.title} className={s.done ? 'done' : ''}>
            {s.done ? <CheckCircle2 className="check" size={18} /> : <Circle className="check" size={18} />}
            <div>
              <strong>{s.title}</strong>
              <span>{s.body}</span>
            </div>
          </li>
        ))}
      </ul>
      <button className="btn btn-primary btn-lg btn-block rise" onClick={openSettings}>
        Open settings <ArrowRight size={16} />
      </button>
    </div>
  )
}

const SUPPORTED = ['LinkedIn', 'Greenhouse', 'Lever', 'Ashby', 'Workday', 'Indeed']

function AnalyzeTab({
  settings,
  analysisState,
  setAnalysisState,
  recent,
  onOpenSession,
  onShowHistory,
}: {
  settings: AppSettings
  analysisState: AnalysisState
  setAnalysisState: React.Dispatch<React.SetStateAction<AnalysisState>>
  recent: SavedSession[]
  onOpenSession: (s: SavedSession) => void
  onShowHistory: () => void
}) {
  const { state: extractState, extract, grantAndRetry, startPaste, reset, setListing } = useExtraction()
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    if (analysisState.phase !== 'analyzing') return
    setElapsed(0)
    const id = setInterval(() => setElapsed((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [analysisState.phase])

  const handleConfirm = async (listing: ExtractedListing) => {
    setAnalysisState({ phase: 'analyzing', listing })
    try {
      const result = await analyze({
        client: makeClient(settings.apiKey),
        listing,
        resumeText: settings.resume,
        instructions: settings.customInstructions,
        promptVersion: DEFAULT_PROMPT_VERSION,
        model: settings.model,
        maxTokens: settings.maxTokensAnalysis,
      })
      if (!result.ok) {
        setAnalysisState({ phase: 'error', listing, message: formatAnalyzeError(result.error) })
        return
      }
      const { analysis, toolUseId, promptVersion } = result
      const sessionId = normalizeUrl(listing.url)
      const savedAt = new Date().toISOString()
      const session: SavedSession = {
        id: sessionId,
        listing,
        analysis,
        analysisToolUseId: toolUseId,
        promptVersion,
        chatHistory: [],
        savedAt,
      }
      await saveSession(session)
      setAnalysisState({ phase: 'done', listing, analysis, sessionId, toolUseId, promptVersion, savedAt, chatHistory: [] })
    } catch (err) {
      setAnalysisState({ phase: 'error', listing, message: parseApiError(err) })
    }
  }

  const handleReanalyze = () => {
    if (analysisState.phase === 'done' || analysisState.phase === 'error') {
      setListing(analysisState.listing)
    } else {
      reset()
    }
    setAnalysisState({ phase: 'none' })
  }

  const handleNew = () => {
    reset()
    setAnalysisState({ phase: 'none' })
  }

  const persistChat = async (sessionId: string, history: ChatMessage[]) => {
    const existing = await loadSession(sessionId)
    if (existing) await saveSession({ ...existing, chatHistory: history })
  }

  const handleClearChat = () => {
    if (analysisState.phase !== 'done') return
    setAnalysisState((prev) => (prev.phase === 'done' ? { ...prev, chatHistory: [] } : prev))
    void persistChat(analysisState.sessionId, [])
  }

  const handleChatHistoryUpdate = (history: ChatMessage[]) => {
    if (analysisState.phase !== 'done') return
    setAnalysisState((prev) => (prev.phase === 'done' ? { ...prev, chatHistory: history } : prev))
    void persistChat(analysisState.sessionId, history)
  }

  // ---------- Analysis phases ----------

  if (analysisState.phase === 'analyzing') {
    const l = analysisState.listing
    return (
      <div className="page">
        <div className="analyzing rise">
          <ScoreRing size={76} spinning />
          <h2>Comparing with your resume</h2>
          <div className="target">
            {l.title ?? 'This posting'}
            {l.company ? ` at ${l.company}` : ''}
          </div>
          <div className="progress" aria-hidden="true"><span /></div>
          <div className="muted tnum">{elapsed}s · usually 15 to 30 seconds</div>
        </div>
        <SkeletonReport />
      </div>
    )
  }

  if (analysisState.phase === 'error') {
    return (
      <div className="page">
        <StatusCard tone="bad" icon={<AlertTriangle size={20} />} title="The analysis didn't finish">
          <div className="detail">{analysisState.message}</div>
          <div className="status-actions">
            <button className="btn btn-primary" onClick={() => void handleConfirm(analysisState.listing)}>
              <RotateCcw size={15} /> Try again
            </button>
            <button className="btn btn-secondary" onClick={handleReanalyze}>Edit posting text</button>
          </div>
        </StatusCard>
      </div>
    )
  }

  if (analysisState.phase === 'done') {
    return (
      <div className="page">
        <AnalysisView
          analysis={analysisState.analysis}
          listing={analysisState.listing}
          savedAt={analysisState.savedAt}
          onReanalyze={handleReanalyze}
          onNew={handleNew}
        />
        <ChatPanel
          key={analysisState.sessionId}
          settings={settings}
          listing={analysisState.listing}
          analysis={analysisState.analysis}
          toolUseId={analysisState.toolUseId}
          promptVersion={analysisState.promptVersion}
          chatHistory={analysisState.chatHistory}
          onHistoryUpdate={handleChatHistoryUpdate}
          onClear={handleClearChat}
          disabledReason={!analysisState.toolUseId ? 'Re-analyze this posting to ask follow-up questions.' : undefined}
        />
      </div>
    )
  }

  // ---------- Extraction phases ----------

  if (extractState.phase === 'extracting') {
    return (
      <div className="page">
        <StatusCard icon={<FileSearch size={20} />} title="Reading the page">
          <p>Pulling the job description out of this tab.</p>
        </StatusCard>
        <div className="card skeleton-card">
          <div className="skeleton" style={{ height: 14, width: '40%' }} />
          <div className="skeleton" style={{ height: 20, width: '85%' }} />
          <div className="skeleton" style={{ height: 160 }} />
        </div>
      </div>
    )
  }

  if (extractState.phase === 'permission-needed') {
    return (
      <div className="page">
        <StatusCard tone="warn" icon={<Lock size={20} />} title="Allow Listing Lens to read this site">
          <p>
            Chrome will ask to let Listing Lens read pages on the sites you visit. It only reads a page when you click
            Analyze, and nothing leaves your browser except the request to Anthropic.
          </p>
          <div className="status-actions">
            <button className="btn btn-primary" onClick={() => grantAndRetry(extractState.tabId, extractState.tabUrl)}>
              Allow access
            </button>
            <button className="btn btn-secondary" onClick={startPaste}>
              <ClipboardPaste size={15} /> Paste instead
            </button>
            <button className="btn btn-quiet" onClick={reset}>Cancel</button>
          </div>
        </StatusCard>
      </div>
    )
  }

  if (extractState.phase === 'error') {
    return (
      <div className="page">
        <StatusCard tone="bad" icon={<AlertTriangle size={20} />} title="Couldn't read this page">
          <div className="detail">{extractState.message}</div>
          <div className="status-actions">
            <button className="btn btn-primary" onClick={extract}>
              <RotateCcw size={15} /> Try again
            </button>
            <button className="btn btn-secondary" onClick={startPaste}>
              <ClipboardPaste size={15} /> Paste instead
            </button>
            <button className="btn btn-quiet" onClick={reset}>Cancel</button>
          </div>
        </StatusCard>
      </div>
    )
  }

  if (extractState.phase === 'preview') {
    return (
      <PreviewPanel listing={extractState.listing} onConfirm={handleConfirm} onReextract={extract} onPaste={startPaste} onCancel={reset} />
    )
  }

  if (extractState.phase === 'paste') {
    return <PastePanel tabUrl={extractState.tabUrl} onConfirm={(listing) => setListing(listing)} onCancel={reset} />
  }

  // ---------- Idle ----------

  return (
    <div className="page">
      <div className="welcome rise">
        <WelcomeArt />
        <h1>See how you fit before you apply</h1>
        <p>Open a job posting in this tab. Listing Lens reads it and checks it against your resume.</p>
        <button className="btn btn-primary btn-lg" onClick={extract}>
          <Sparkles size={17} /> Analyze this page
        </button>
        <button className="btn btn-quiet" onClick={startPaste}>
          <ClipboardPaste size={15} /> Paste a posting instead
        </button>
        <div className="supported">
          <div className="supported-label">Reads these job sites best</div>
          {SUPPORTED.map((s) => (
            <span key={s} className="chip">{s}</span>
          ))}
        </div>
      </div>
      {recent.length > 0 && (
        <section className="rise" style={{ animationDelay: '80ms' }}>
          <div className="section-title">
            <span>Recent</span>
            <button className="btn btn-quiet btn-sm" onClick={onShowHistory}>
              See all <ArrowRight size={13} />
            </button>
          </div>
          <div className="recent-list">
            {recent.map((s) => (
              <SessionRow key={s.id} session={s} onOpen={() => onOpenSession(s)} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function StatusCard({
  tone = 'accent',
  icon,
  title,
  children,
}: {
  tone?: 'accent' | 'warn' | 'bad'
  icon: React.ReactNode
  title: string
  children: React.ReactNode
}) {
  return (
    <div className={`card status-card tone-${tone} rise`}>
      <div className="status-icon">{icon}</div>
      <h2>{title}</h2>
      {children}
    </div>
  )
}

function SkeletonReport() {
  return (
    <>
      <div className="card skeleton-card">
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <div className="skeleton" style={{ width: 56, height: 56, borderRadius: '50%' }} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="skeleton" style={{ height: 12, width: '30%' }} />
            <div className="skeleton" style={{ height: 16, width: '80%' }} />
          </div>
        </div>
        <div className="skeleton" style={{ height: 10, width: '95%' }} />
        <div className="skeleton" style={{ height: 10, width: '88%' }} />
        <div className="skeleton" style={{ height: 10, width: '60%' }} />
      </div>
      <div className="card skeleton-card">
        <div className="skeleton" style={{ height: 8 }} />
        <div className="skeleton" style={{ height: 12, width: '70%' }} />
        <div className="skeleton" style={{ height: 12, width: '76%' }} />
      </div>
    </>
  )
}

function WelcomeArt() {
  return (
    <svg className="welcome-art" viewBox="0 0 168 128" aria-hidden="true">
      <defs>
        <linearGradient id="wa-lens" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--brand-a)" />
          <stop offset="1" stopColor="var(--brand-b)" />
        </linearGradient>
      </defs>
      <rect x="22" y="10" width="96" height="112" rx="12" fill="var(--surface)" stroke="var(--border-strong)" />
      <rect x="36" y="26" width="44" height="8" rx="4" fill="var(--text)" opacity="0.85" />
      <rect x="36" y="40" width="64" height="5" rx="2.5" fill="var(--surface-3)" />
      <rect x="36" y="52" width="58" height="5" rx="2.5" fill="var(--surface-3)" />
      <rect x="36" y="64" width="66" height="5" rx="2.5" fill="var(--surface-3)" />
      <rect x="36" y="80" width="40" height="5" rx="2.5" fill="var(--surface-3)" />
      <rect x="36" y="92" width="54" height="5" rx="2.5" fill="var(--surface-3)" />
      <circle cx="110" cy="70" r="28" fill="var(--accent-soft)" stroke="url(#wa-lens)" strokeWidth="6" />
      <path d="M130 90l16 16" stroke="url(#wa-lens)" strokeWidth="9" strokeLinecap="round" />
      <path d="M98 70l8 8 15-16" fill="none" stroke="var(--good-mid)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
