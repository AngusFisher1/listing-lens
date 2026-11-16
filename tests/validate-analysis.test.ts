import { describe, it, expect } from 'vitest'
import { validateFitAnalysis } from '../src/core/validate'

const GOOD: Record<string, unknown> = {
  role_title: 'Senior Engineer',
  company: 'Acme',
  location: 'Remote',
  work_arrangement: 'remote',
  compensation: '$150k',
  seniority: 'Senior',
  fit_score: 8,
  recommendation: 'apply',
  summary: 'Great fit.',
  requirements: [
    { requirement: 'TypeScript', priority: 'required', status: 'strong_match', evidence: 'Used at current job.' },
  ],
  overclaim_risks: [],
  tailoring_moves: ['Highlight React experience.'],
  red_flags: [],
  questions_to_ask: ['What does the team look like?'],
}

describe('validateFitAnalysis — valid input', () => {
  it('returns ok for a complete valid object', () => {
    const result = validateFitAnalysis(GOOD)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data.role_title).toBe('Senior Engineer')
      expect(result.data.fit_score).toBe(8)
    }
  })

  it('accepts null for optional location', () => {
    const result = validateFitAnalysis({ ...GOOD, location: null })
    expect(result.ok).toBe(true)
  })

  it('accepts null for optional compensation', () => {
    const result = validateFitAnalysis({ ...GOOD, compensation: null })
    expect(result.ok).toBe(true)
  })

  it('accepts all work_arrangement values', () => {
    for (const val of ['remote', 'hybrid', 'onsite', 'unknown']) {
      const result = validateFitAnalysis({ ...GOOD, work_arrangement: val })
      expect(result.ok).toBe(true)
    }
  })

  it('accepts all recommendation values', () => {
    for (const val of ['apply', 'stretch', 'skip']) {
      const result = validateFitAnalysis({ ...GOOD, recommendation: val })
      expect(result.ok).toBe(true)
    }
  })

  it('accepts empty arrays for optional list fields', () => {
    const result = validateFitAnalysis({ ...GOOD, requirements: [], tailoring_moves: [], questions_to_ask: [] })
    expect(result.ok).toBe(true)
  })
})

describe('validateFitAnalysis — invalid input', () => {
  it('rejects missing role_title', () => {
    const result = validateFitAnalysis({ ...GOOD, role_title: '' })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.some((e) => e.field === 'role_title')).toBe(true)
  })

  it('rejects fit_score below 1', () => {
    const result = validateFitAnalysis({ ...GOOD, fit_score: 0 })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.some((e) => e.field === 'fit_score')).toBe(true)
  })

  it('rejects fit_score above 10', () => {
    const result = validateFitAnalysis({ ...GOOD, fit_score: 11 })
    expect(result.ok).toBe(false)
  })

  it('rejects fit_score as a string', () => {
    const result = validateFitAnalysis({ ...GOOD, fit_score: '8' })
    expect(result.ok).toBe(false)
  })

  it('rejects unknown work_arrangement', () => {
    const result = validateFitAnalysis({ ...GOOD, work_arrangement: 'flexible' })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.some((e) => e.field === 'work_arrangement')).toBe(true)
  })

  it('rejects unknown recommendation', () => {
    const result = validateFitAnalysis({ ...GOOD, recommendation: 'maybe' })
    expect(result.ok).toBe(false)
  })

  it('coerces missing/non-array requirements to empty array', () => {
    const result = validateFitAnalysis({ ...GOOD, requirements: undefined })
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.data.requirements).toEqual([])
  })

  it('rejects a requirement with invalid priority', () => {
    const req = { requirement: 'Go', priority: 'optional', status: 'strong_match', evidence: '...' }
    const result = validateFitAnalysis({ ...GOOD, requirements: [req] })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.some((e) => e.field.includes('priority'))).toBe(true)
  })

  it('rejects a requirement with invalid status', () => {
    const req = { requirement: 'Go', priority: 'required', status: 'partial_match', evidence: '...' }
    const result = validateFitAnalysis({ ...GOOD, requirements: [req] })
    expect(result.ok).toBe(false)
  })

  it('rejects tailoring_moves containing a non-string', () => {
    const result = validateFitAnalysis({ ...GOOD, tailoring_moves: [42] })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.some((e) => e.field === 'tailoring_moves')).toBe(true)
  })

  it('accumulates multiple errors', () => {
    const result = validateFitAnalysis({ ...GOOD, role_title: '', fit_score: 0, recommendation: 'bad' })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.length).toBeGreaterThanOrEqual(3)
  })
})

describe('validateFitAnalysis — v2 fields', () => {
  it('v1 ignores yearsRequired and hardGates', () => {
    const result = validateFitAnalysis({ ...GOOD, yearsRequired: 'lots', hardGates: 'x' }, 'v1')
    expect(result.ok).toBe(true)
  })

  it('v2 accepts a number and a string array', () => {
    const result = validateFitAnalysis({ ...GOOD, yearsRequired: 5, hardGates: ['US work authorization'] }, 'v2')
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.data.hardGates).toEqual(['US work authorization'])
  })

  it('v2 coerces missing fields to null and []', () => {
    const result = validateFitAnalysis({ ...GOOD }, 'v2')
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data.yearsRequired).toBeNull()
      expect(result.data.hardGates).toEqual([])
    }
  })

  it('v2 rejects a non-numeric yearsRequired', () => {
    const result = validateFitAnalysis({ ...GOOD, yearsRequired: '5', hardGates: [] }, 'v2')
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors.some((e) => e.field === 'yearsRequired')).toBe(true)
  })

  it('v2 rejects non-string hard gates', () => {
    const result = validateFitAnalysis({ ...GOOD, yearsRequired: null, hardGates: [1] }, 'v2')
    expect(result.ok).toBe(false)
  })
})
