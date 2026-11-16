import type { FitAnalysis } from '../types'

export type ValidationError = { field: string; message: string }

const V2_FIELD_VERSIONS = new Set(['v2'])

export function validateFitAnalysis(
  raw: unknown,
  promptVersion = 'v1',
): { ok: true; data: FitAnalysis } | { ok: false; errors: ValidationError[] } {
  const errors: ValidationError[] = []
  const d = raw as Record<string, unknown>

  const requireString = (key: string) => {
    if (typeof d[key] !== 'string' || !(d[key] as string).trim()) {
      errors.push({ field: key, message: `"${key}" must be a non-empty string` })
    }
  }

  const requireStringOrNull = (key: string) => {
    if (d[key] !== null && typeof d[key] !== 'string') {
      errors.push({ field: key, message: `"${key}" must be a string or null` })
    }
  }

  requireString('role_title')
  requireString('company')
  requireStringOrNull('location')

  if (!['remote', 'hybrid', 'onsite', 'unknown'].includes(d['work_arrangement'] as string)) {
    errors.push({ field: 'work_arrangement', message: 'must be remote | hybrid | onsite | unknown' })
  }

  requireStringOrNull('compensation')
  requireString('seniority')

  if (typeof d['fit_score'] !== 'number' || d['fit_score'] < 1 || d['fit_score'] > 10) {
    errors.push({ field: 'fit_score', message: 'must be a number between 1 and 10' })
  }

  if (!['apply', 'stretch', 'skip'].includes(d['recommendation'] as string)) {
    errors.push({ field: 'recommendation', message: 'must be apply | stretch | skip' })
  }

  requireString('summary')

  // Coerce missing array fields to [] — models sometimes omit empty arrays.
  if (!Array.isArray(d['requirements'])) d['requirements'] = []
  ;(d['requirements'] as unknown[]).forEach((req, i) => {
    const r = req as Record<string, unknown>
    if (typeof r['requirement'] !== 'string') errors.push({ field: `requirements[${i}].requirement`, message: 'must be a string' })
    if (!['required', 'preferred'].includes(r['priority'] as string)) errors.push({ field: `requirements[${i}].priority`, message: 'must be required | preferred' })
    if (!['strong_match', 'resume_gap', 'experience_gap'].includes(r['status'] as string)) errors.push({ field: `requirements[${i}].status`, message: 'must be strong_match | resume_gap | experience_gap' })
    if (typeof r['evidence'] !== 'string') errors.push({ field: `requirements[${i}].evidence`, message: 'must be a string' })
  })

  for (const key of ['overclaim_risks', 'tailoring_moves', 'red_flags', 'questions_to_ask']) {
    if (!Array.isArray(d[key])) {
      d[key] = []
    } else if (!(d[key] as unknown[]).every((v) => typeof v === 'string')) {
      errors.push({ field: key, message: 'must be an array of strings' })
    }
  }

  if (V2_FIELD_VERSIONS.has(promptVersion)) {
    if (d['yearsRequired'] === undefined) {
      d['yearsRequired'] = null
    } else if (d['yearsRequired'] !== null && (typeof d['yearsRequired'] !== 'number' || d['yearsRequired'] < 0)) {
      errors.push({ field: 'yearsRequired', message: 'must be a non-negative number or null' })
    }
    if (!Array.isArray(d['hardGates'])) {
      d['hardGates'] = []
    } else if (!(d['hardGates'] as unknown[]).every((v) => typeof v === 'string')) {
      errors.push({ field: 'hardGates', message: 'must be an array of strings' })
    }
  }

  if (errors.length > 0) return { ok: false, errors }
  return { ok: true, data: raw as FitAnalysis }
}
