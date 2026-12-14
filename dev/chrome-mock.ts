/// <reference types="vite/client" />
// Dev-only harness: fakes the chrome.* APIs and the Anthropic API so the side panel and settings
// page can run in a normal browser tab (`npm run dev`). Never imported by src/, never bundled.
import postingText from '../samples/posting.txt?raw'
import resumeText from '../samples/resume.txt?raw'
import exampleV1 from '../eval/examples/out-v1.json'
import exampleV2 from '../eval/examples/out-v2.json'

const STORE_KEY = 'll-dev-storage'
const params = new URLSearchParams(location.search)
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms))

// ?still turns off animations so screenshots capture final frames.
if (params.has('still')) {
  const style = document.createElement('style')
  style.textContent = '*,*::before,*::after{animation:none!important;transition:none!important} body{margin:0!important}'
  document.head.appendChild(style)
}
if (params.has('dark')) document.documentElement.style.colorScheme = 'dark'
{
}

// ---------- storage ----------

type Listener = (changes: Record<string, unknown>, area: string) => void
const listeners = new Set<Listener>()

function seed(): Record<string, unknown> {
  const listing = (title: string, company: string, url: string) => ({
    url, source: 'lever', title, company, location: 'Chicago, IL', descriptionText: postingText, extractedAt: '2026-11-16T15:00:00.000Z',
  })
  const s1 = {
    id: 'https://jobs.lever.co/northwind/payments', listing: listing('Senior Backend Engineer, Payments', 'Northwind Logistics', 'https://jobs.lever.co/northwind/payments'),
    analysis: exampleV2, analysisToolUseId: 'toolu_dev_1', promptVersion: 'v2', savedAt: '2026-12-12T15:00:00.000Z',
    chatHistory: [
      { role: 'user', content: 'What is the single biggest risk in my application?' },
      { role: 'assistant', content: 'The **event-sourced ledger migration**. It is a core duty and nothing on your resume shows event sourcing.\n\n- Lead with the double-entry audit table: it is the closest evidence you have.\n- Say plainly that you have not run Kafka in production, and describe how you would ramp up.' },
    ],
  }
  const s2 = {
    id: 'https://jobs.lever.co/northwind/payments-v1', listing: listing('Senior Backend Engineer, Payments', 'Northwind Logistics', 'https://jobs.lever.co/northwind/payments-v1'),
    analysis: { ...exampleV1, fit_score: 5, recommendation: 'stretch', company: 'Brightcart', role_title: 'Staff Engineer, Checkout' },
    analysisToolUseId: 'toolu_dev_2', promptVersion: 'v1', savedAt: '2026-12-01T15:00:00.000Z', chatHistory: [],
  }
  const s3 = {
    id: 'https://boards.greenhouse.io/acme/123', listing: listing('Principal Engineer, Platform', 'Acme Robotics', 'https://boards.greenhouse.io/acme/123'),
    analysis: { ...exampleV1, fit_score: 3, recommendation: 'skip', company: 'Acme Robotics', role_title: 'Principal Engineer, Platform', location: 'Boston, MA', work_arrangement: 'onsite' },
    analysisToolUseId: 'toolu_dev_3', promptVersion: 'v1', savedAt: '2026-11-20T15:00:00.000Z', chatHistory: [],
  }
  const empty = params.has('empty')
  return {
    settings: {
      apiKey: params.has('nokey') ? '' : 'sk-dev-mock-not-a-real-key',
      model: 'claude-sonnet-5-5', maxTokensChat: 2048, maxTokensAnalysis: 4096,
      resume: params.has('noresume') ? '' : resumeText, customInstructions: '',
    },
    sessions_index: empty ? [] : [s1.id, s2.id, s3.id],
    ...(empty ? {} : { [`session:${s1.id}`]: s1, [`session:${s2.id}`]: s2, [`session:${s3.id}`]: s3 }),
  }
}

let store: Record<string, unknown>
try {
  store = params.has('reset') ? seed() : (JSON.parse(localStorage.getItem(STORE_KEY) || 'null') ?? seed())
} catch {
  store = seed()
}
const persist = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(store)) } catch { /* private mode */ } }
persist()

const local = {
  async get(keys?: string | string[] | null) {
    if (keys == null) return { ...store }
    const list = Array.isArray(keys) ? keys : [keys]
    return Object.fromEntries(list.filter((k) => k in store).map((k) => [k, structuredClone(store[k])]))
  },
  async set(items: Record<string, unknown>) {
    const changes: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(items)) {
      changes[k] = { oldValue: store[k], newValue: v }
      store[k] = structuredClone(v)
    }
    persist()
    listeners.forEach((l) => l(changes, 'local'))
  },
  async remove(keys: string | string[]) {
    for (const k of Array.isArray(keys) ? keys : [keys]) delete store[k]
    persist()
    listeners.forEach((l) => l({}, 'local'))
  },
}

// ---------- tabs, scripting, permissions ----------

const demoListing = {
  url: 'https://jobs.lever.co/northwind/payments?utm_source=linkedin',
  source: 'lever', title: 'Senior Backend Engineer, Payments', company: 'Northwind Logistics', location: 'Chicago, IL (hybrid)',
  descriptionText: postingText, extractedAt: new Date().toISOString(),
}

const chromeMock = {
  storage: { local, onChanged: { addListener: (l: Listener) => listeners.add(l), removeListener: (l: Listener) => listeners.delete(l) } },
  runtime: { openOptionsPage: () => window.open('/dev/options.html', '_blank') },
  tabs: { query: async () => [{ id: 1, url: demoListing.url }] },
  scripting: {
    executeScript: async (opts: { files?: string[] }) => {
      if (opts.files) return [{ result: undefined }]
      await delay(1200)
      if (params.has('noperm')) throw new Error('Cannot access contents of the page. Extension manifest must request permission to access the respective host.')
      return [{ result: demoListing }]
    },
  },
  permissions: { request: (_o: unknown, cb: (granted: boolean) => void) => setTimeout(() => cb(true), 300) },
}
;(globalThis as unknown as { chrome: unknown }).chrome = chromeMock

// ---------- Anthropic API ----------

const CHAT_REPLY = `Your strongest angle is **money-movement correctness**. The refunds service already shows the habits this team screens for.

- Lead with idempotency keys and the double-entry audit table.
- Put the 900M-row migration second, with the cutover and rollback plan.
- Be direct about Kafka: you have not run it, but you have shipped the patterns it supports.

Want me to draft the first two resume bullets?`

const realFetch = window.fetch.bind(window)
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  if (!url.startsWith('https://api.anthropic.com/')) return realFetch(input, init)

  if (url.includes('/v1/models')) return new Response(JSON.stringify({ data: [] }), { status: 200, headers: { 'content-type': 'application/json' } })

  const body = JSON.parse(String(init?.body ?? '{}'))
  if (params.has('fail')) {
    await delay(800)
    return new Response(JSON.stringify({ type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } }), { status: 529, headers: { 'content-type': 'application/json' } })
  }

  if (!body.stream) {
    await delay(Number(params.get('slow') ?? 3500))
    const message = {
      id: 'msg_dev', type: 'message', role: 'assistant', model: body.model, stop_reason: 'tool_use', stop_sequence: null,
      content: [{ type: 'tool_use', id: 'toolu_dev_live', name: 'record_fit_analysis', input: exampleV2 }],
      usage: { input_tokens: 512, output_tokens: 2400, cache_read_input_tokens: 0, cache_creation_input_tokens: 1400 },
    }
    return new Response(JSON.stringify(message), { status: 200, headers: { 'content-type': 'application/json', 'request-id': 'req_dev' } })
  }

  const signal = init?.signal
  const enc = new TextEncoder()
  const sse = (event: string, data: unknown) => enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
  const stream = new ReadableStream({
    async start(controller) {
      const abort = () => { try { controller.error(new DOMException('Aborted', 'AbortError')) } catch { /* closed */ } }
      signal?.addEventListener('abort', abort)
      controller.enqueue(sse('message_start', { type: 'message_start', message: { id: 'msg_dev_s', type: 'message', role: 'assistant', model: body.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 600, output_tokens: 1 } } }))
      controller.enqueue(sse('content_block_start', { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }))
      await delay(700)
      for (const chunk of CHAT_REPLY.match(/.{1,6}/gs) ?? []) {
        if (signal?.aborted) return
        controller.enqueue(sse('content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: chunk } }))
        await delay(18)
      }
      controller.enqueue(sse('content_block_stop', { type: 'content_block_stop', index: 0 }))
      controller.enqueue(sse('message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 120 } }))
      controller.enqueue(sse('message_stop', { type: 'message_stop' }))
      controller.close()
    },
  })
  return new Response(stream, { status: 200, headers: { 'content-type': 'text/event-stream', 'request-id': 'req_dev_s' } })
}

console.info('[listing-lens dev] chrome.* and api.anthropic.com are mocked. Flags: ?reset ?empty ?nokey ?noresume ?noperm ?fail ?slow=ms')
