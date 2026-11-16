import { useCallback, useState } from 'react'
import type { ExtractedListing } from '../types'

export type ExtractionState =
  | { phase: 'idle' }
  | { phase: 'extracting' }
  | { phase: 'permission-needed'; tabId: number; tabUrl: string }
  | { phase: 'preview'; listing: ExtractedListing }
  | { phase: 'paste'; tabUrl: string }
  | { phase: 'error'; message: string; tabId?: number; tabUrl?: string }

const RESTRICTED_PREFIXES = ['chrome://', 'chrome-extension://', 'edge://', 'about:']
const WEBSTORE = 'chrome.google.com/webstore'

function isRestricted(url: string) {
  return RESTRICTED_PREFIXES.some((p) => url.startsWith(p)) || url.includes(WEBSTORE)
}

function isPermissionError(msg: string) {
  return (
    msg.includes('Cannot access') ||
    msg.includes('Missing host permission') ||
    msg.includes('not have permission') ||
    msg.includes('permissions')
  )
}

async function doExtract(tabId: number): Promise<ExtractedListing> {
  // Step 1: inject the bundle — sets window.__llExtract on each frame.
  await chrome.scripting.executeScript({
    target: { tabId, allFrames: true },
    files: ['extract-bundle.js'],
  })

  // Step 2: call the extractor in every frame and collect results.
  // Chrome awaits Promise return values, so the polling inside __llExtract resolves correctly.
  const injectionResults = await chrome.scripting.executeScript({
    target: { tabId, allFrames: true },
    func: (): Promise<ExtractedListing | null> => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const fn = (window as any).__llExtract
      if (typeof fn === 'function') return (fn as () => Promise<ExtractedListing | null>)()
      return Promise.resolve(null)
    },
  })

  const listings = injectionResults
    .map((r) => r.result as ExtractedListing | null | undefined)
    .filter((r): r is ExtractedListing => !!r && r.descriptionText.length > 0)

  if (listings.length === 0) {
    throw new Error('No content extracted. Try "Paste instead".')
  }

  // Pick the frame with the most text.
  return listings.reduce((a, b) => (a.descriptionText.length >= b.descriptionText.length ? a : b))
}

export function useExtraction() {
  const [state, setState] = useState<ExtractionState>({ phase: 'idle' })

  const extract = useCallback(async () => {
    setState({ phase: 'extracting' })

    let tab: chrome.tabs.Tab | undefined
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true })
      tab = tabs[0]
    } catch (e) {
      setState({ phase: 'error', message: `Could not query active tab: ${(e as Error).message}` })
      return
    }

    if (!tab?.id) {
      setState({ phase: 'error', message: 'No active tab found.' })
      return
    }

    const tabId = tab.id
    const tabUrl = tab.url ?? ''

    if (isRestricted(tabUrl)) {
      setState({
        phase: 'error',
        message: "Can't extract from this page — navigate to a job listing first.",
        tabId,
        tabUrl,
      })
      return
    }

    try {
      const listing = await doExtract(tabId)
      setState({ phase: 'preview', listing })
    } catch (e) {
      const msg = (e as Error).message ?? String(e)
      if (isPermissionError(msg)) {
        setState({ phase: 'permission-needed', tabId, tabUrl })
      } else {
        setState({ phase: 'error', message: msg, tabId, tabUrl })
      }
    }
  }, [])

  // Called synchronously from a click handler — chrome.permissions.request must be first.
  const grantAndRetry = useCallback((tabId: number, tabUrl: string) => {
    chrome.permissions.request({ origins: ['<all_urls>'] }, async (granted) => {
      if (!granted) {
        setState({
          phase: 'error',
          message: 'Permission not granted. You can still use "Paste instead".',
          tabId,
          tabUrl,
        })
        return
      }
      setState({ phase: 'extracting' })
      try {
        const listing = await doExtract(tabId)
        setState({ phase: 'preview', listing })
      } catch (e) {
        setState({ phase: 'error', message: (e as Error).message, tabId, tabUrl })
      }
    })
  }, [])

  const startPaste = useCallback(async () => {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true })
    const tabUrl = tabs[0]?.url ?? ''
    setState({ phase: 'paste', tabUrl })
  }, [])

  const reset = useCallback(() => setState({ phase: 'idle' }), [])

  const setListing = useCallback((listing: ExtractedListing) => {
    setState({ phase: 'preview', listing })
  }, [])

  return { state, extract, grantAndRetry, startPaste, reset, setListing }
}
