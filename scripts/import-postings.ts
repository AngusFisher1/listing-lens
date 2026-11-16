// Usage: npm run import-postings -- <folder> [--root eval/fixtures] [--dry-run]
// Creates an unlabeled posting stub per new .txt/.md file and one case stub per persona. Never overwrites.
// Files whose names start with "_" are skipped.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, extname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { cleanPosting, contentHash, slugify } from '../eval/lib/clean'
import { DEFAULT_FIXTURES_ROOT, loadFixtures } from '../eval/lib/load'
import { CaseFile, PostingFile, caseFileName } from '../eval/lib/schema'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    root: { type: 'string', default: DEFAULT_FIXTURES_ROOT },
    'dry-run': { type: 'boolean', default: false },
  },
})

const [folder] = positionals
if (!folder) {
  console.error('Usage: npm run import-postings -- <folder> [--root eval/fixtures] [--dry-run]')
  process.exit(2)
}

const root = resolve(values.root!)
const dryRun = values['dry-run']!
const fixtures = loadFixtures(root) // throws with every problem listed if existing fixtures are invalid

if (fixtures.personas.length === 0) {
  console.error(`No personas in ${join(root, 'personas')}; add them before importing.`)
  process.exit(1)
}

const takenIds = new Set(fixtures.postings.map((p) => p.id))
const seenHashes = new Map(fixtures.postings.map((p) => [contentHash(p.postingText), p.id]))
// Files starting with "_" (for example _MANIFEST.txt) are notes, not postings.
const sources = readdirSync(folder)
  .filter((f) => ['.txt', '.md'].includes(extname(f).toLowerCase()) && !f.startsWith('_'))
  .sort()

let created = 0
let caseStubs = 0
const skipped: string[] = []
const today = new Date().toISOString().slice(0, 10)

for (const file of sources) {
  const text = cleanPosting(readFileSync(join(folder, file), 'utf8'))
  if (!text) {
    skipped.push(`${file}: empty after cleanup`)
    continue
  }
  const hash = contentHash(text)
  const dupeOf = seenHashes.get(hash)
  if (dupeOf) {
    skipped.push(`${file}: duplicate of ${dupeOf}`)
    continue
  }

  let id = slugify(basename(file))
  for (let n = 2; takenIds.has(id); n++) id = `${slugify(basename(file))}-${n}`
  takenIds.add(id)
  seenHashes.set(hash, id)

  const posting = PostingFile.parse({ id, postingText: text, sourceNote: `Imported from ${file} on ${today}`, labels: null })
  const stubs = fixtures.personas.map((p) => CaseFile.parse({ postingId: id, personaId: p.id, labels: null }))

  if (!dryRun) {
    mkdirSync(join(root, 'postings'), { recursive: true })
    mkdirSync(join(root, 'cases'), { recursive: true })
    writeFileSync(join(root, 'postings', `${id}.json`), JSON.stringify(posting, null, 2) + '\n')
    for (const c of stubs) {
      const path = join(root, 'cases', caseFileName(c.postingId, c.personaId))
      if (!existsSync(path)) {
        writeFileSync(path, JSON.stringify(c, null, 2) + '\n')
        caseStubs++
      }
    }
  } else {
    caseStubs += stubs.length
  }
  created++
  console.log(`${dryRun ? '[dry run] ' : ''}${file} -> postings/${id}.json (${text.length} chars)`)
}

for (const s of skipped) console.log(`skipped ${s}`)
console.log(`${dryRun ? '[dry run] ' : ''}${created} posting stub(s), ${caseStubs} case stub(s), ${skipped.length} skipped`)
if (!dryRun && created > 0) loadFixtures(root) // re-validate everything just written
