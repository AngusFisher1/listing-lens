import React, { useEffect, useRef, useState } from 'react'
import {
  AppSettings,
  ChatMessage,
  DEFAULT_SETTINGS,
  ExtractedListing,
  FitAnalysis,
  SavedSession,
} from '../types'
import { loadSettings, loadSession, saveSession } from '../lib/storage'
import { analyze, formatAnalyzeError } from '../core/analyze'
import { parseApiError } from '../core/errors'
import { makeClient } from '../lib/client'
import { DEFAULT_PROMPT_VERSION } from '../prompts'
import { normalizeUrl } from '../lib/normalize-url'
import { useExtraction } from './useExtraction'
import { PreviewPanel, PastePanel } from './PreviewPanel'
import { AnalysisView } from './AnalysisView'
import { ChatPanel } from './ChatPanel'
import { HistoryTab } from './HistoryTab'

type Tab = 'analyze' | 'history'
type SettingsState = 'loading' | 'missing-key' | 'missing-resume' | 'ready'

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

export default function App() {
  const [tab, setTab] = useState<Tab>('analyze')
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)
  const [settingsState, setSettingsState] = useState<SettingsState>('loading')
  const [analysisState, setAnalysisState] = useState<AnalysisState>({ phase: 'none' })

  useEffect(() => {
    const check = (s: AppSettings) => {
      setSettings(s)
      if (!s.apiKey) setSettingsState('missing-key')
      else if (!s.resume) setSettingsState('missing-resume')
      else setSettingsState('ready')
    }
    loadSettings().then(check)
    const listener = () => loadSettings().then(check)
    chrome.storage.onChanged.addListener(listener)
    return () => chrome.storage.onChanged.removeListener(listener)
  }, [])

  const openSettings = () => chrome.runtime.openOptionsPage()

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

  if (settingsState === 'loading') {
    return (
      <div className="app">
        <div className="loading" style={{ padding: 24 }}>
          <span className="spinner" /> Loading…
        </div>
      </div>
    )
  }

  if (settingsState === 'missing-key') {
    return (
      <div className="app">
        <AppHeader tab={tab} onTab={setTab} />
        <div className="app-body">
          <div className="empty-state">
            <h2>API key required</h2>
            <p>Add your Anthropic API key in Settings to get started.</p>
            <button className="btn-primary" onClick={openSettings}>
              Open Settings
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (settingsState === 'missing-resume') {
    return (
      <div className="app">
        <AppHeader tab={tab} onTab={setTab} />
        <div className="app-body">
          <div className="empty-state">
            <h2>Resume required</h2>
            <p>
              Paste your resume in Settings so Claude can assess fit against your background.
            </p>
            <button className="btn-primary" onClick={openSettings}>
              Open Settings
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="app">
      <AppHeader tab={tab} onTab={setTab} />
      <div className="app-body">
        {tab === 'analyze' && (
          <AnalyzeTab
            settings={settings}
            analysisState={analysisState}
            setAnalysisState={setAnalysisState}
          />
        )}
        {tab === 'history' && <HistoryTab onOpenSession={handleOpenSession} />}
      </div>
    </div>
  )
}

function AppHeader({ tab, onTab }: { tab: Tab; onTab: (t: Tab) => void }) {
  return (
    <header className="app-header">
      <button
        className={`tab-btn ${tab === 'analyze' ? 'active' : ''}`}
        onClick={() => onTab('analyze')}
      >
        Analyze
      </button>
      <button
        className={`tab-btn ${tab === 'history' ? 'active' : ''}`}
        onClick={() => onTab('history')}
      >
        History
      </button>
      <div className="header-actions">
        <button
          className="btn-ghost"
          title="Settings"
          onClick={() => chrome.runtime.openOptionsPage()}
        >
          ⚙
        </button>
      </div>
    </header>
  )
}

function AnalyzeTab({
  settings,
  analysisState,
  setAnalysisState,
}: {
  settings: AppSettings
  analysisState: AnalysisState
  setAnalysisState: React.Dispatch<React.SetStateAction<AnalysisState>>
}) {
  const { state: extractState, extract, grantAndRetry, startPaste, reset, setListing } =
    useExtraction()
  const [elapsed, setElapsed] = useState(0)
  const elapsedRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    if (analysisState.phase === 'analyzing') {
      setElapsed(0)
      elapsedRef.current = setInterval(() => setElapsed((s) => s + 1), 1000)
    } else {
      if (elapsedRef.current) clearInterval(elapsedRef.current)
    }
    return () => {
      if (elapsedRef.current) clearInterval(elapsedRef.current)
    }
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
      setAnalysisState({
        phase: 'done',
        listing,
        analysis,
        sessionId,
        toolUseId,
        promptVersion,
        savedAt,
        chatHistory: [],
      })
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

  const handleClearChat = async () => {
    if (analysisState.phase !== 'done') return
    setAnalysisState((prev) =>
      prev.phase === 'done' ? { ...prev, chatHistory: [] } : prev,
    )
    const existing = await loadSession(analysisState.sessionId)
    if (existing) await saveSession({ ...existing, chatHistory: [] })
  }

  const handleChatHistoryUpdate = async (history: ChatMessage[]) => {
    if (analysisState.phase !== 'done') return
    setAnalysisState((prev) =>
      prev.phase === 'done' ? { ...prev, chatHistory: history } : prev,
    )
    const existing = await loadSession(analysisState.sessionId)
    if (existing) await saveSession({ ...existing, chatHistory: history })
  }

  // --- Analysis phases ---

  if (analysisState.phase === 'analyzing') {
    return (
      <div className="analyze-tab">
        <div className="loading">
          <span className="spinner" />
          Analyzing…{elapsed > 0 && <span className="elapsed"> {elapsed}s</span>}
        </div>
      </div>
    )
  }

  if (analysisState.phase === 'error') {
    return (
      <div className="analyze-tab">
        <div className="banner banner-error" style={{ margin: '16px 0 12px' }}>
          {analysisState.message}
        </div>
        <div className="analyze-top">
          <button
            className="btn-primary analyze-btn"
            onClick={() => void handleConfirm(analysisState.listing)}
          >
            Retry analysis
          </button>
        </div>
        <div style={{ textAlign: 'center', marginTop: 8 }}>
          <button className="btn-ghost" onClick={handleReanalyze}>
            Back to preview
          </button>
        </div>
      </div>
    )
  }

  if (analysisState.phase === 'done') {
    return (
      <div className="analyze-tab no-pad">
        <AnalysisView
          analysis={analysisState.analysis}
          onReanalyze={handleReanalyze}
          onClearChat={() => void handleClearChat()}
        />
        <ChatPanel
          settings={settings}
          listing={analysisState.listing}
          analysis={analysisState.analysis}
          toolUseId={analysisState.toolUseId}
          promptVersion={analysisState.promptVersion}
          chatHistory={analysisState.chatHistory}
          onHistoryUpdate={(h) => void handleChatHistoryUpdate(h)}
          disabledReason={!analysisState.toolUseId ? 'Re-analyze to enable follow-up chat.' : undefined}
        />
      </div>
    )
  }

  // --- Extraction phases ---

  if (extractState.phase === 'extracting') {
    return (
      <div className="analyze-tab">
        <div className="loading">
          <span className="spinner" /> Extracting listing…
        </div>
      </div>
    )
  }

  if (extractState.phase === 'permission-needed') {
    return (
      <div className="analyze-tab">
        <div className="banner banner-warn" style={{ margin: '16px 0 12px' }}>
          Listing Lens doesn't have permission to read this site yet.
        </div>
        <div className="analyze-top">
          <button
            className="btn-primary analyze-btn"
            onClick={() => grantAndRetry(extractState.tabId, extractState.tabUrl)}
          >
            Grant access to this site
          </button>
        </div>
        <div style={{ textAlign: 'center', marginTop: 8 }}>
          <button className="btn-ghost" onClick={startPaste}>
            Paste instead
          </button>
          <span className="meta-sep" />
          <button className="btn-ghost" onClick={reset}>
            Cancel
          </button>
        </div>
      </div>
    )
  }

  if (extractState.phase === 'error') {
    return (
      <div className="analyze-tab">
        <div className="banner banner-error" style={{ margin: '16px 0 12px' }}>
          {extractState.message}
        </div>
        <div className="analyze-top">
          <button className="btn-primary analyze-btn" onClick={extract}>
            Try again
          </button>
        </div>
        <div style={{ textAlign: 'center', marginTop: 8 }}>
          <button className="btn-ghost" onClick={startPaste}>
            Paste instead
          </button>
          <span className="meta-sep" />
          <button className="btn-ghost" onClick={reset}>
            Cancel
          </button>
        </div>
      </div>
    )
  }

  if (extractState.phase === 'preview') {
    return (
      <div className="analyze-tab">
        <PreviewPanel
          listing={extractState.listing}
          onConfirm={handleConfirm}
          onReextract={extract}
          onPaste={startPaste}
        />
      </div>
    )
  }

  if (extractState.phase === 'paste') {
    return (
      <div className="analyze-tab">
        <PastePanel
          tabUrl={extractState.tabUrl}
          onConfirm={(listing) => setListing(listing)}
          onCancel={reset}
        />
      </div>
    )
  }

  // idle
  return (
    <div className="analyze-tab">
      <div className="analyze-top">
        <button className="btn-primary analyze-btn" onClick={extract}>
          Analyze this listing
        </button>
      </div>
      <div style={{ textAlign: 'center', marginTop: 4 }}>
        <button className="btn-ghost" style={{ fontSize: 12 }} onClick={startPaste}>
          Paste instead
        </button>
      </div>
      <div className="empty-state" style={{ minHeight: 160 }}>
        <p>
          Navigate to a job listing and click <strong>Analyze this listing</strong>.
        </p>
      </div>
    </div>
  )
}
