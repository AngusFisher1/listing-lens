import { describe, it, expect } from 'vitest'
import { normalizeUrl } from '../src/lib/normalize-url'

describe('normalizeUrl', () => {
  it('strips utm params', () => {
    const raw = 'https://jobs.lever.co/acme/123?utm_source=linkedin&utm_medium=social'
    expect(normalizeUrl(raw)).toBe('https://jobs.lever.co/acme/123')
  })

  it('strips refId', () => {
    const raw = 'https://www.linkedin.com/jobs/view/12345?refId=abc&trackingId=xyz'
    expect(normalizeUrl(raw)).toBe('https://www.linkedin.com/jobs/view/12345')
  })

  it('leaves unrelated params alone', () => {
    const raw = 'https://jobs.ashbyhq.com/acme/abc?current_tab=job_description'
    expect(normalizeUrl(raw)).toBe('https://jobs.ashbyhq.com/acme/abc?current_tab=job_description')
  })

  it('strips hash', () => {
    const raw = 'https://boards.greenhouse.io/acme/jobs/123#section'
    expect(normalizeUrl(raw)).toBe('https://boards.greenhouse.io/acme/jobs/123')
  })

  it('returns raw string on invalid URL', () => {
    expect(normalizeUrl('not-a-url')).toBe('not-a-url')
  })
})
