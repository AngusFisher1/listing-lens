// Usage: npm run label [-- --port 5178 --root eval/fixtures]
// Local labeling tool. Binds to 127.0.0.1 only; makes no outbound network calls; no model pre-filling.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { DEFAULT_FIXTURES_ROOT, FixtureError, fixtureStats, loadFixtures } from '../eval/lib/load'
import { CaseFile, CaseLabels, ID_PATTERN, PostingFile, PostingLabels, caseFileName, formatIssues } from '../eval/lib/schema'

const { values } = parseArgs({
  options: {
    port: { type: 'string', default: '5178' },
    root: { type: 'string', default: DEFAULT_FIXTURES_ROOT },
  },
})

const root = resolve(values.root!)
const port = Number(values.port)
const PAGE = fileURLToPath(new URL('../eval/label/index.html', import.meta.url))
const FONT = fileURLToPath(new URL('../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2', import.meta.url))
const MAX_BODY = 1_000_000

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  res.end(JSON.stringify(body))
}

function readBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((ok, fail) => {
    let data = ''
    req.on('data', (chunk) => {
      data += chunk
      if (data.length > MAX_BODY) {
        fail(new Error('body too large'))
        req.destroy()
      }
    })
    req.on('end', () => {
      try { ok(JSON.parse(data)) } catch { fail(new Error('body is not JSON')) }
    })
    req.on('error', fail)
  })
}

function load() {
  try {
    const f = loadFixtures(root)
    return { ok: true as const, data: { root, stats: fixtureStats(f), postings: f.postings, personas: f.personas, cases: f.cases } }
  } catch (err) {
    if (err instanceof FixtureError) return { ok: false as const, problems: err.problems }
    throw err
  }
}

function writeJson(path: string, value: unknown) {
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n')
}

async function savePosting(id: string, body: unknown) {
  const posting = loadFixtures(root).postings.find((p) => p.id === id)
  if (!posting) return { status: 404, body: { problems: [`unknown posting "${id}"`] } }
  const labels = PostingLabels.safeParse((body as { labels?: unknown })?.labels)
  if (!labels.success) return { status: 400, body: { problems: formatIssues(labels.error) } }
  const next = PostingFile.parse({ ...posting, labels: labels.data })
  writeJson(join(root, 'postings', `${id}.json`), next)
  return { status: 200, body: next }
}

async function saveCase(postingId: string, personaId: string, body: unknown) {
  const f = loadFixtures(root)
  if (!f.postings.some((p) => p.id === postingId)) return { status: 404, body: { problems: [`unknown posting "${postingId}"`] } }
  if (!f.personas.some((p) => p.id === personaId)) return { status: 404, body: { problems: [`unknown persona "${personaId}"`] } }
  const labels = CaseLabels.safeParse((body as { labels?: unknown })?.labels)
  if (!labels.success) return { status: 400, body: { problems: formatIssues(labels.error) } }
  const next = CaseFile.parse({ postingId, personaId, labels: labels.data })
  writeJson(join(root, 'cases', caseFileName(postingId, personaId)), next)
  return { status: 200, body: next }
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`)
    const parts = url.pathname.split('/').filter(Boolean)

    if (req.method === 'GET' && url.pathname === '/') {
      res.writeHead(200, {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
        // The page may only talk to this server.
        'content-security-policy': "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'",
      })
      res.end(readFileSync(PAGE, 'utf8'))
      return
    }
    if (req.method === 'GET' && url.pathname === '/fonts/inter.woff2') {
      if (!existsSync(FONT)) return send(res, 404, { problems: ['font not installed'] })
      res.writeHead(200, { 'content-type': 'font/woff2', 'cache-control': 'max-age=86400' })
      res.end(readFileSync(FONT))
      return
    }
    if (req.method === 'GET' && url.pathname === '/api/data') {
      const r = load()
      return r.ok ? send(res, 200, r.data) : send(res, 500, { problems: r.problems })
    }
    if (req.method === 'PUT' && parts[0] === 'api' && parts[1] === 'postings' && parts.length === 3) {
      if (!ID_PATTERN.test(parts[2])) return send(res, 400, { problems: ['bad id'] })
      const r = await savePosting(parts[2], await readBody(req))
      return send(res, r.status, r.body)
    }
    if (req.method === 'PUT' && parts[0] === 'api' && parts[1] === 'cases' && parts.length === 4) {
      if (!ID_PATTERN.test(parts[2]) || !ID_PATTERN.test(parts[3])) return send(res, 400, { problems: ['bad id'] })
      const r = await saveCase(parts[2], parts[3], await readBody(req))
      return send(res, r.status, r.body)
    }
    send(res, 404, { problems: ['not found'] })
  } catch (err) {
    if (err instanceof FixtureError) return send(res, 500, { problems: err.problems })
    send(res, 500, { problems: [(err as Error).message] })
  }
})

if (!existsSync(join(root, 'personas'))) {
  console.error(`No fixtures at ${root}`)
  process.exit(1)
}

server.listen(port, '127.0.0.1', () => {
  const r = load()
  if (r.ok) {
    const s = r.data.stats
    console.log(`Fixtures: ${s.postingsLabeled}/${s.postings} postings labeled, ${s.casesLabeled}/${s.cases} cases labeled, ${s.personas} personas`)
  } else {
    console.log('Fixtures have problems; the page will list them.')
  }
  console.log(`Labeling tool: http://127.0.0.1:${port}  (Ctrl+C to stop)`)
})
