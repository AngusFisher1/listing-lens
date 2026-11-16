import React, { useEffect, useRef, useState } from 'react'
import type { AppSettings, ChatMessage, ExtractedListing, FitAnalysis } from '../types'
import { streamChat } from '../core/chat'
import { parseApiError } from '../core/errors'
import { makeClient } from '../lib/client'
import { renderMarkdown } from '../lib/markdown'

interface Props {
  settings: AppSettings
  listing: ExtractedListing
  analysis: FitAnalysis
  toolUseId: string
  promptVersion: string
  chatHistory: ChatMessage[]
  onHistoryUpdate: (history: ChatMessage[]) => void
  disabledReason?: string
}

export function ChatPanel({
  settings,
  listing,
  analysis,
  toolUseId,
  promptVersion,
  chatHistory,
  onHistoryUpdate,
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

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatHistory.length, streamingContent])

  const handleSubmit = async () => {
    const text = input.trim()
    if (!text || isStreaming) return

    setInput('')
    resetTextareaHeight()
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
      onHistoryUpdate([
        ...baseHistory,
        { role: 'user', content: text },
        { role: 'assistant', content: accRef.current },
      ])
    } catch (err: unknown) {
      const isAbort = (err as { name?: string })?.name === 'AbortError'
      if (accRef.current) {
        onHistoryUpdate([
          ...baseHistory,
          { role: 'user', content: text },
          {
            role: 'assistant',
            content: isAbort ? accRef.current + ' *(stopped)*' : accRef.current,
          },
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

  const handleStop = () => abortRef.current?.abort()

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void handleSubmit()
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value)
    e.target.style.height = 'auto'
    e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`
  }

  const resetTextareaHeight = () => {
    if (textareaRef.current) textareaRef.current.style.height = 'auto'
  }

  if (disabledReason) {
    return (
      <div className="chat-panel">
        {chatHistory.length > 0 && (
          <div className="chat-messages">
            {chatHistory.map((msg, i) => <MsgBubble key={i} message={msg} />)}
          </div>
        )}
        <div className="chat-empty">{disabledReason}</div>
      </div>
    )
  }

  return (
    <div className="chat-panel">
      {chatHistory.length === 0 && !isStreaming && (
        <div className="chat-empty">Ask a follow-up question about this role.</div>
      )}
      <div className="chat-messages">
        {chatHistory.map((msg, i) => (
          <MsgBubble key={i} message={msg} />
        ))}
        {pendingUserMsg !== null && (
          <MsgBubble message={{ role: 'user', content: pendingUserMsg }} />
        )}
        {isStreaming && (
          <div className="chat-message assistant streaming">
            {streamingContent ? (
              <div
                className="chat-content"
                dangerouslySetInnerHTML={{ __html: renderMarkdown(streamingContent) }}
              />
            ) : (
              <div className="chat-content chat-typing">
                <span className="spinner" style={{ width: 12, height: 12 }} />
              </div>
            )}
          </div>
        )}
        {error && (
          <div className="banner banner-error" style={{ margin: '4px 0 0' }}>
            {error}
          </div>
        )}
        <div ref={bottomRef} />
      </div>
      <div className="chat-input-area">
        <textarea
          ref={textareaRef}
          className="chat-input"
          value={input}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder="Ask a follow-up… (Enter to send, Shift+Enter for newline)"
          rows={1}
          disabled={isStreaming}
        />
        {isStreaming ? (
          <button className="btn-secondary btn-sm chat-send-btn" onClick={handleStop}>
            Stop
          </button>
        ) : (
          <button
            className="btn-primary btn-sm chat-send-btn"
            onClick={() => void handleSubmit()}
            disabled={!input.trim()}
          >
            Send
          </button>
        )}
      </div>
    </div>
  )
}

function MsgBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user'
  return (
    <div className={`chat-message ${isUser ? 'user' : 'assistant'}`}>
      {isUser ? (
        <div className="chat-content">{message.content}</div>
      ) : (
        <div
          className="chat-content"
          dangerouslySetInnerHTML={{ __html: renderMarkdown(message.content) }}
        />
      )}
    </div>
  )
}
