import { describe, it, expect } from 'vitest'
import { sessionToTsvRow, sessionsToCsv } from '../src/lib/export'
import type { SavedSession } from '../src/types'

function makeSession(overrides: Partial<SavedSession['analysis']> = {}): SavedSession {
  return {
    id: 'https://example.com/jobs/123',
    listing: {
      url: 'https://example.com/jobs/123',
      source: 'generic',
      title: 'Senior Engineer',
      company: 'Acme',
      location: 'Remote',
      descriptionText: 'Some description',
      extractedAt: '2024-01-15T10:00:00.000Z',
    },
    analysis: {
      role_title: 'Senior Engineer',
      company: 'Acme Corp',
      location: 'Remote',
      work_arrangement: 'remote',
      compensation: '$150k–$180k',
      seniority: 'Senior',
      fit_score: 8,
      recommendation: 'apply',
      summary: 'Strong match across the board.',
      requirements: [],
      overclaim_risks: [],
      tailoring_moves: [],
      red_flags: [],
      questions_to_ask: [],
      ...overrides,
    },
    chatHistory: [],
    savedAt: '2024-01-15T10:00:00.000Z',
  }
}

describe('sessionToTsvRow', () => {
  it('produces tab-separated values in EXPORT_COLUMNS order', () => {
    const row = sessionToTsvRow(makeSession())
    const cols = row.split('\t')
    expect(cols).toHaveLength(10)
    expect(cols[0]).toBe('2024-01-15')          // date
    expect(cols[1]).toBe('Acme Corp')            // company
    expect(cols[2]).toBe('Senior Engineer')      // role
    expect(cols[6]).toBe('8')                    // fit_score
    expect(cols[7]).toBe('apply')                // recommendation
  })

  it('replaces tabs inside field values with spaces', () => {
    const session = makeSession({ summary: 'Good\ttab\there' })
    const row = sessionToTsvRow(session)
    // Each column is separated by a tab; internal tabs become spaces
    const cols = row.split('\t')
    expect(cols[9]).toBe('Good tab here')        // summary column (index 9)
  })

  it('replaces newlines inside field values with spaces', () => {
    const session = makeSession({ summary: 'Line one\nLine two' })
    const row = sessionToTsvRow(session)
    const cols = row.split('\t')
    expect(cols[9]).toBe('Line one Line two')
  })

  it('leaves null optional fields as empty string', () => {
    const session = makeSession({ compensation: null, location: null })
    const row = sessionToTsvRow(session)
    const cols = row.split('\t')
    expect(cols[3]).toBe('')   // location
    expect(cols[5]).toBe('')   // compensation
  })
})

describe('sessionsToCsv', () => {
  it('produces a header row followed by one data row', () => {
    const csv = sessionsToCsv([makeSession()])
    const lines = csv.split('\r\n')
    expect(lines).toHaveLength(2)
    expect(lines[0]).toMatch(/^date,company,role/)
  })

  it('wraps fields containing commas in double-quotes', () => {
    const session = makeSession({ company: 'Acme, Inc.' })
    const csv = sessionsToCsv([session])
    expect(csv).toContain('"Acme, Inc."')
  })

  it('escapes double-quotes inside fields', () => {
    const session = makeSession({ summary: 'She said "hello".' })
    const csv = sessionsToCsv([session])
    expect(csv).toContain('"She said ""hello""."')
  })

  it('wraps fields containing newlines in double-quotes', () => {
    const session = makeSession({ summary: 'First\nSecond' })
    const csv = sessionsToCsv([session])
    expect(csv).toContain('"First\nSecond"')
  })

  it('handles multiple sessions', () => {
    const csv = sessionsToCsv([makeSession(), makeSession({ fit_score: 3 })])
    const lines = csv.split('\r\n')
    expect(lines).toHaveLength(3) // header + 2 rows
  })

  it('returns just a header for an empty array', () => {
    const csv = sessionsToCsv([])
    expect(csv.trim()).toBe('date,company,role,location,work_arrangement,compensation,fit_score,recommendation,url,summary')
  })
})
