import Anthropic from '@anthropic-ai/sdk'

export function parseApiError(err: unknown): string {
  if (err instanceof Anthropic.APIError) {
    if (err.status === 401) return 'Invalid API key (401). Check your key in Settings.'
    if (err.status === 429) {
      const retryAfter = (err.headers as Record<string, string>)?.['retry-after']
      return retryAfter
        ? `Rate limited (429) — retry after ${retryAfter}s.`
        : 'Rate limited (429). Wait a moment and try again.'
    }
    if (err.status === 529) return 'Anthropic API is overloaded (529). Try again in a moment.'
    return `API error ${err.status}: ${err.message}`
  }
  const msg = (err as Error)?.message ?? String(err)
  if (msg.toLowerCase().includes('fetch') || msg.toLowerCase().includes('network')) {
    return `Network error: ${msg}`
  }
  return msg
}
