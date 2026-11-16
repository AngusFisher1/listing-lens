import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  CaseFile, ID_PATTERN, PostingFile, caseFileName, formatIssues,
  type Persona,
} from './schema'

export const DEFAULT_FIXTURES_ROOT = resolve(fileURLToPath(new URL('../fixtures', import.meta.url)))

export interface Fixtures {
  root: string
  postings: PostingFile[]
  personas: Persona[]
  cases: CaseFile[]
}

export class FixtureError extends Error {
  constructor(public problems: string[]) {
    super(`Invalid eval fixtures (${problems.length} problem${problems.length === 1 ? '' : 's'}):\n` +
      problems.map((p) => `  - ${p}`).join('\n'))
    this.name = 'FixtureError'
  }
}

function listFiles(dir: string, ext: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter((f) => f.endsWith(ext)).sort()
}

/** Loads and validates every fixture. Collects all problems, then throws one FixtureError listing them. */
export function loadFixtures(root = DEFAULT_FIXTURES_ROOT): Fixtures {
  const problems: string[] = []
  const postings: PostingFile[] = []
  const personas: Persona[] = []
  const cases: CaseFile[] = []

  const readJson = (path: string, label: string): unknown => {
    try {
      return JSON.parse(readFileSync(path, 'utf8'))
    } catch (err) {
      problems.push(`${label}: not valid JSON (${(err as Error).message})`)
      return undefined
    }
  }

  for (const file of listFiles(join(root, 'postings'), '.json')) {
    const label = `postings/${file}`
    const raw = readJson(join(root, 'postings', file), label)
    if (raw === undefined) continue
    const parsed = PostingFile.safeParse(raw)
    if (!parsed.success) {
      for (const issue of formatIssues(parsed.error)) problems.push(`${label}: ${issue}`)
      continue
    }
    if (parsed.data.id !== basename(file, '.json')) {
      problems.push(`${label}: id "${parsed.data.id}" does not match the filename`)
      continue
    }
    postings.push(parsed.data)
  }

  for (const file of listFiles(join(root, 'personas'), '.md')) {
    const id = basename(file, '.md')
    if (!ID_PATTERN.test(id)) {
      problems.push(`personas/${file}: filename must be a lowercase slug`)
      continue
    }
    const text = readFileSync(join(root, 'personas', file), 'utf8').trim()
    if (!text) {
      problems.push(`personas/${file}: empty`)
      continue
    }
    personas.push({ id, text })
  }

  const postingIds = new Set(postings.map((p) => p.id))
  const personaIds = new Set(personas.map((p) => p.id))

  for (const file of listFiles(join(root, 'cases'), '.json')) {
    const label = `cases/${file}`
    const raw = readJson(join(root, 'cases', file), label)
    if (raw === undefined) continue
    const parsed = CaseFile.safeParse(raw)
    if (!parsed.success) {
      for (const issue of formatIssues(parsed.error)) problems.push(`${label}: ${issue}`)
      continue
    }
    const c = parsed.data
    if (file !== caseFileName(c.postingId, c.personaId)) {
      problems.push(`${label}: filename should be ${caseFileName(c.postingId, c.personaId)}`)
    }
    if (!postingIds.has(c.postingId)) problems.push(`${label}: unknown postingId "${c.postingId}"`)
    if (!personaIds.has(c.personaId)) problems.push(`${label}: unknown personaId "${c.personaId}"`)
    cases.push(c)
  }

  if (problems.length > 0) throw new FixtureError(problems)
  return { root, postings, personas, cases }
}

export function fixtureStats(f: Fixtures) {
  return {
    postings: f.postings.length,
    postingsLabeled: f.postings.filter((p) => p.labels).length,
    personas: f.personas.length,
    cases: f.cases.length,
    casesLabeled: f.cases.filter((c) => c.labels).length,
  }
}
