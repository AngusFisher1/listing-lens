// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { FixtureError, fixtureStats, loadFixtures } from '../eval/lib/load'
import { cleanPosting, contentHash, slugify } from '../eval/lib/clean'

const GOOD_POSTING = {
  id: 'acme-pm',
  postingText: 'Product Manager. 5+ years required.',
  sourceNote: 'test',
  labels: {
    yearsRequired: 5,
    hardGates: ['US work authorization'],
    keyRequirements: [
      { text: 'B2B SaaS', priority: 'required' },
      { text: 'Shipped AI features', priority: 'required' },
      { text: 'SQL', priority: 'preferred' },
    ],
  },
}
const GOOD_CASE = {
  postingId: 'acme-pm',
  personaId: 'persona-a',
  labels: { recommendation: 'stretch', scoreRange: [5, 7], topGap: 'No AI shipping', notes: '' },
}

let root: string
const write = (rel: string, value: unknown) =>
  writeFileSync(join(root, rel), typeof value === 'string' ? value : JSON.stringify(value))

function expectProblems(...fragments: string[]) {
  try {
    loadFixtures(root)
  } catch (err) {
    expect(err).toBeInstanceOf(FixtureError)
    const all = (err as FixtureError).problems.join('\n')
    for (const f of fragments) expect(all).toContain(f)
    return (err as FixtureError).problems
  }
  throw new Error('expected loadFixtures to throw')
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'll-fixtures-'))
  for (const d of ['postings', 'personas', 'cases']) mkdirSync(join(root, d))
  write('personas/persona-a.md', '# Persona A\nFictional.')
  write('postings/acme-pm.json', GOOD_POSTING)
  write('cases/acme-pm__persona-a.json', GOOD_CASE)
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

describe('loadFixtures', () => {
  it('loads the committed fixtures without problems', () => {
    const f = loadFixtures()
    expect(f.personas.map((p) => p.id).sort()).toEqual(['persona-analyst', 'persona-new-grad', 'persona-pm', 'persona-senior-pm'])
  })

  it('loads a valid set and reports stats', () => {
    const f = loadFixtures(root)
    expect(fixtureStats(f)).toEqual({ postings: 1, postingsLabeled: 1, personas: 1, cases: 1, casesLabeled: 1 })
  })

  it('accepts unlabeled stubs (labels: null)', () => {
    write('postings/acme-pm.json', { ...GOOD_POSTING, labels: null })
    write('cases/acme-pm__persona-a.json', { ...GOOD_CASE, labels: null })
    expect(fixtureStats(loadFixtures(root))).toMatchObject({ postingsLabeled: 0, casesLabeled: 0 })
  })

  it('rejects invalid JSON and names the file', () => {
    write('postings/acme-pm.json', '{ not json')
    expectProblems('postings/acme-pm.json: not valid JSON')
  })

  it('rejects fewer than 3 or more than 6 key requirements', () => {
    const two = GOOD_POSTING.labels.keyRequirements.slice(0, 2)
    write('postings/acme-pm.json', { ...GOOD_POSTING, labels: { ...GOOD_POSTING.labels, keyRequirements: two } })
    expectProblems('labels.keyRequirements: needs 3 to 6 key requirements')
  })

  it('rejects a bad priority, a negative yearsRequired, and an empty hard gate', () => {
    const labels = {
      yearsRequired: -1,
      hardGates: [' '],
      keyRequirements: [...GOOD_POSTING.labels.keyRequirements.slice(0, 2), { text: 'x', priority: 'must' }],
    }
    write('postings/acme-pm.json', { ...GOOD_POSTING, labels })
    expectProblems('labels.yearsRequired', 'labels.hardGates.0', 'labels.keyRequirements.2.priority')
  })

  it('rejects unknown fields so typos are caught', () => {
    write('postings/acme-pm.json', { ...GOOD_POSTING, lables: null })
    expectProblems('postings/acme-pm.json')
  })

  it('rejects an id that does not match the filename', () => {
    write('postings/acme-pm.json', { ...GOOD_POSTING, id: 'other' })
    expectProblems('does not match the filename')
  })

  it('rejects a reversed score range and an unknown recommendation', () => {
    write('cases/acme-pm__persona-a.json', { ...GOOD_CASE, labels: { ...GOOD_CASE.labels, recommendation: 'maybe', scoreRange: [8, 4] } })
    expectProblems('labels.recommendation', 'low must be <= high')
  })

  it('rejects a score range wider than 3 values', () => {
    write('cases/acme-pm__persona-a.json', { ...GOOD_CASE, labels: { ...GOOD_CASE.labels, scoreRange: [4, 7] } })
    expectProblems('spans more than 3 values')
  })

  it('accepts ranges that touch the adjacent band', () => {
    write('cases/acme-pm__persona-a.json', { ...GOOD_CASE, labels: { ...GOOD_CASE.labels, recommendation: 'apply', scoreRange: [5, 7] } })
    expect(() => loadFixtures(root)).not.toThrow()
    write('cases/acme-pm__persona-a.json', { ...GOOD_CASE, labels: { ...GOOD_CASE.labels, recommendation: 'skip', scoreRange: [4, 6] } })
    expect(() => loadFixtures(root)).not.toThrow()
  })

  it('rejects ranges that cross into the band two away', () => {
    write('cases/acme-pm__persona-a.json', { ...GOOD_CASE, labels: { ...GOOD_CASE.labels, recommendation: 'apply', scoreRange: [4, 6] } })
    expectProblems('apply range reaches the skip band')
    write('cases/acme-pm__persona-a.json', { ...GOOD_CASE, labels: { ...GOOD_CASE.labels, recommendation: 'skip', scoreRange: [5, 7] } })
    expectProblems('skip range reaches the apply band')
  })

  it('rejects a score outside 1 to 10', () => {
    write('cases/acme-pm__persona-a.json', { ...GOOD_CASE, labels: { ...GOOD_CASE.labels, scoreRange: [0, 11] } })
    expectProblems('labels.scoreRange.0', 'labels.scoreRange.1')
  })

  it('rejects cases that point at a missing posting or persona, or have the wrong filename', () => {
    write('cases/ghost__persona-z.json', { postingId: 'ghost', personaId: 'persona-z', labels: null })
    write('cases/misnamed.json', { ...GOOD_CASE, labels: null })
    expectProblems('unknown postingId "ghost"', 'unknown personaId "persona-z"', 'filename should be acme-pm__persona-a.json')
  })

  it('collects every problem before failing', () => {
    write('postings/acme-pm.json', '{ not json')
    write('personas/Bad Name.md', 'x')
    const problems = expectProblems('not valid JSON', 'lowercase slug')
    // The case now points at a posting that failed to load, so that is reported too.
    expect(problems.length).toBeGreaterThanOrEqual(3)
  })
})

describe('posting cleanup for import', () => {
  const RAW = [
    '# Senior Product Manager',
    '',
    'We build tools for finance teams.',
    '',
    '## Requirements',
    '- 5+ years of product management',
    '- Must be authorized to work in the US',
    '',
    '## Benefits',
    '- Unlimited PTO',
    '- 401(k) match',
    '',
    '## How to apply',
    'Send your resume.',
    '',
    'Acme is an equal opportunity employer. We consider all applicants without regard to race, color, religion, or sex.',
    '',
    'We provide reasonable accommodation to applicants with disabilities.',
  ].join('\n')

  it('drops the benefits section and EEO paragraphs, keeps the rest', () => {
    const out = cleanPosting(RAW)
    expect(out).toContain('5+ years of product management')
    expect(out).toContain('Must be authorized to work in the US')
    expect(out).toContain('## How to apply')
    expect(out).not.toMatch(/Unlimited PTO|401\(k\)|## Benefits/)
    expect(out).not.toMatch(/equal opportunity|reasonable accommodation/i)
  })

  it('handles "Perks & Benefits:" style headings and CRLF input', () => {
    const out = cleanPosting('Role\r\n\r\nPerks & Benefits:\r\n- Gym\r\n\r\nResponsibilities:\r\n- Own the roadmap')
    expect(out).not.toContain('Gym')
    expect(out).toContain('Own the roadmap')
  })

  it('drops hiring-tool notices, fraud notices, and emoji or prefixed benefits headings, but keeps pay', () => {
    const raw = [
      'Requirements',
      '- 5+ years of product management',
      '',
      'Compensation',
      '$160,000 - $210,000',
      '',
      'Notice Regarding Use of AI and Automated Tools: To streamline our hiring process, we use an automated recruitment tool.',
      '',
      'How it works: the tool does not replace human review, and no AI-enabled tool is used to discriminate.',
      '',
      '💸 Benefits and Perks:',
      '- 💻 Remote-first culture',
      '',
      'The Engine Edge: Perks & Compensation',
      '- Benefits: see our site',
      '',
      'Location',
      'Remote, US',
      '',
      'Fraudulent Employment Offers',
      'We are aware of scams involving fake job interviews.',
      '',
      'We offer a 401(k) plan with employer matching and 16 weeks of paid parental leave.',
    ].join('\n')
    const out = cleanPosting(raw)
    expect(out).toContain('5+ years of product management')
    expect(out).toContain('$160,000 - $210,000')
    expect(out).toContain('Remote, US')
    expect(out).not.toMatch(/automated|AI-enabled|Remote-first culture|see our site|scams|401\(k\)/)
  })

  it('treats case, punctuation, and whitespace differences as duplicates', () => {
    expect(contentHash('Senior PM,  5+ years!')).toBe(contentHash('senior pm 5 years'))
    expect(contentHash('Senior PM')).not.toBe(contentHash('Junior PM'))
  })

  it('slugifies filenames into valid ids', () => {
    expect(slugify('Acme Corp - Senior PM (Remote).md')).toBe('acme-corp-senior-pm-remote')
    expect(slugify('!!!.txt')).toBe('posting')
  })
})
