import React, { useEffect, useRef, useState } from 'react'
import { ArrowUp, MessageSquareText, Sparkles, Square, Trash2 } from 'lucide-react'
import type { AppSettings, ChatMessage, ExtractedListing, FitAnalysis } from '../types'
import { streamChat } from '../core/chat'
import { parseApiError } from '../core/errors'
import { makeClient } from '../lib/client'
import { renderMarkdown } from '../lib/markdown'
import { LogoMark } from '../ui/components'

interface Props {
  settings: AppSettings
  listing: ExtractedListing
  analysis: FitAnalysis
  toolUseId: string
  promptVersion: string
  chatHistory: ChatMessage[]
  onHistoryUpdate: (history: ChatMessage[]) => void
  onClear: () => void
  disabledReason?: string
}

const SUGGESTIONS = [
  'What is my biggest gap, and how do I address it?',
  'Rewrite my three most relevant resume bullets for this role',
  'Draft a short cover letter opening',
  'What should I ask the recruiter first?',
]

export function ChatPanel({
  settings,
  listing,
  analysis,
  toolUseId,
  promptVersion,
  chatHistory,
  onHistoryUpdate,
  onClear,
  disabledReason,
}: Props) {
  const [input, setInput] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const [streamingContent, setStreamingContent] = useState('')
  const [pendingUserMsg, setPendingUserMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const accRef = useRef('')
  const bottomRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const mounted = useRef(false)

  // Follow new messages, but never on first render: opening a saved analysis must land on the verdict.
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true
      return
    }
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [chatHistory.length, pendingUserMsg, streamingContent])

  useEffect(() => () => abortRef.current?.abort(), [])

  const autosize = () => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`
  }

  const send = async (raw: string) => {
    const text = raw.trim()
    if (!text || isStreaming) return

    setInput('')
    requestAnimationFrame(autosize)
    setError(null)
    setPendingUserMsg(text)

    const controller = new AbortController()
    abortRef.current = controller
    accRef.current = ''
    setIsStreaming(true)
    setStreamingContent('')
    const baseHistory = chatHistory

    try {
      for await (const chunk of streamChat({
        client: makeClient(settings.apiKey),
        listing,
        analysis,
        toolUseId,
        chatHistory: baseHistory,
        userMessage: text,
        resumeText: settings.resume,
        instructions: settings.customInstructions,
        promptVersion,
        model: settings.model,
        maxTokens: settings.maxTokensChat,
        signal: controller.signal,
      })) {
        accRef.current += chunk
        setStreamingContent(accRef.current)
      }
      onHistoryUpdate([...baseHistory, { role: 'user', content: text }, { role: 'assistant', content: accRef.current }])
    } catch (err: unknown) {
      const isAbort = (err as { name?: string })?.name === 'AbortError' || controller.signal.aborted
      if (accRef.current) {
        onHistoryUpdate([
          ...baseHistory,
          { role: 'user', content: text },
          { role: 'assistant', content: isAbort ? `${accRef.current} *(stopped)*` : accRef.current },
        ])
      }
      if (!isAbort) setError(parseApiError(err))
    } finally {
      setIsStreaming(false)
      setStreamingContent('')
      setPendingUserMsg(null)
      abortRef.current = null
    }
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void send(input)
    }
  }

  const empty = chatHistory.length === 0 && pendingUserMsg === null

  return (
    <>
      <section className="card chat rise" style={{ animationDelay: '160ms' }}>
        <div className="card-head">
          <MessageSquareText size={16} className="muted" />
          <h3>Ask about this role</h3>
          {chatHistory.length > 0 && !isStreaming && (
            <button className="icon-btn sm danger" title="Clear conversation" aria-label="Clear conversation" onClick={onClear}>
              <Trash2 size={14} />
            </button>
          )}
        </div>

        {disabledReason ? (
          <>
            {chatHistory.length > 0 && <Messages history={chatHistory} />}
            <p className="chat-intro">{disabledReason}</p>
          </>
        ) : empty ? (
          <>
            <p className="chat-intro">Claude has this posting, your resume, and the analysis above.</p>
            <div className="suggestions">
              {SUGGESTIONS.map((s) => (
                <button key={s} className="suggestion" onClick={() => void send(s)}>
                  <Sparkles size={14} />
                  {s}
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="messages" aria-live="polite">
            <Messages history={chatHistory} />
            {pendingUserMsg !== null && <div className="msg-user">{pendingUserMsg}</div>}
            {isStreaming && (
              <div className="msg-assistant">
                <span className="msg-avatar"><LogoMark size={20} /></span>
                {streamingContent ? (
                  <div className="msg-body caret" dangerouslySetInnerHTML={{ __html: renderMarkdown(streamingContent) }} />
                ) : (
                  <div className="typing" aria-label="Claude is writing"><i /><i /><i /></div>
                )}
              </div>
            )}
            {error && <div className="callout bad">{error}</div>}
            {/* Clears the sticky composer when scrolled into view. */}
            <div ref={bottomRef} style={{ scrollMarginBottom: 96 }} />
          </div>
        )}
      </section>

      {!disabledReason && (
        <div className="composer-wrap">
          <div className="composer">
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              placeholder="Ask a follow-up question"
              onChange={(e) => {
                setInput(e.target.value)
                autosize()
              }}
              onKeyDown={onKeyDown}
              disabled={isStreaming}
              aria-label="Ask a follow-up question"
            />
            {isStreaming ? (
              <button className="send-btn stop" title="Stop" aria-label="Stop" onClick={() => abortRef.current?.abort()}>
                <Square size={12} fill="currentColor" />
              </button>
            ) : (
              <button className="send-btn" title="Send" aria-label="Send" disabled={!input.trim()} onClick={() => void send(input)}>
                <ArrowUp size={17} strokeWidth={2.5} />
              </button>
            )}
          </div>
          <div className="composer-hint">Enter to send · Shift+Enter for a new line</div>
        </div>
      )}
    </>
  )
}

function Messages({ history }: { history: ChatMessage[] }) {
  return (
    <>
      {history.map((m, i) =>
        m.role === 'user' ? (
          <div key={i} className="msg-user">{m.content}</div>
        ) : (
          <div key={i} className="msg-assistant">
            <span className="msg-avatar"><LogoMark size={20} /></span>
            <div className="msg-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(m.content) }} />
          </div>
        ),
      )}
    </>
  )
}
