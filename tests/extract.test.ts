import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { JSDOM } from 'jsdom'

// jsdom doesn't implement innerText, but our extractors rely on it.
// Patch HTMLElement.prototype.innerText to fall back to textContent.
function patchInnerText(dom: JSDOM) {
  const win = dom.window as unknown as { HTMLElement: typeof HTMLElement }
  Object.defineProperty(win.HTMLElement.prototype, 'innerText', {
    get() {
      return (this as HTMLElement).textContent ?? ''
    },
    configurable: true,
  })
  // window.location is set automatically from the url passed to new JSDOM(html, { url }).
}

function loadFixture(name: string, url: string): Document {
  const html = readFileSync(resolve(__dirname, `fixtures/${name}.html`), 'utf8')
  const dom = new JSDOM(html, { url })
  patchInnerText(dom)
  return dom.window.document
}

// The extractors call poll() which uses setInterval. Stub it out so tests are synchronous.
vi.mock('../src/extract/_poll', () => ({
  poll: () => Promise.resolve(),
}))

// Readability tries to do complex parsing; mock it for the generic extractor test.
vi.mock('@mozilla/readability', () => ({
  Readability: class {
    parse() { return null }
  },
}))

import {
  extractLinkedIn,
  extractGreenhouse,
  extractLever,
  extractAshby,
  extractWorkday,
  extractIndeed,
} from '../src/extract/index'

describe('LinkedIn extractor', () => {
  it('extracts title, company, location, and description', async () => {
    const doc = loadFixture('linkedin', 'https://www.linkedin.com/jobs/view/123')
    const result = await extractLinkedIn(doc)
    expect(result.source).toBe('linkedin')
    expect(result.title).toContain('Senior Software Engineer')
    expect(result.company).toContain('Acme Corp')
    expect(result.location).toBeTruthy()
    expect(result.descriptionText.length).toBeGreaterThan(300)
  })
})

describe('Greenhouse extractor', () => {
  it('extracts title, location, and description', async () => {
    const doc = loadFixture('greenhouse', 'https://boards.greenhouse.io/acme/jobs/123')
    const result = await extractGreenhouse(doc)
    expect(result.source).toBe('greenhouse')
    expect(result.title).toContain('Product Manager')
    expect(result.location).toBeTruthy()
    expect(result.descriptionText.length).toBeGreaterThan(300)
  })
})

describe('Lever extractor', () => {
  it('extracts title, location, and description', async () => {
    const doc = loadFixture('lever', 'https://jobs.lever.co/acme/abc123')
    const result = await extractLever(doc)
    expect(result.source).toBe('lever')
    expect(result.title).toContain('Staff Engineer')
    expect(result.location).toContain('Austin')
    expect(result.descriptionText.length).toBeGreaterThan(300)
  })
})

describe('Ashby extractor', () => {
  it('extracts title, location, and description', async () => {
    const doc = loadFixture('ashby', 'https://jobs.ashbyhq.com/acme/abc')
    const result = await extractAshby(doc)
    expect(result.source).toBe('ashby')
    expect(result.title).toContain('Data Scientist')
    expect(result.descriptionText.length).toBeGreaterThan(300)
  })
})

describe('Workday extractor', () => {
  it('extracts title, company, location, and description via data-automation-id', async () => {
    const doc = loadFixture('workday', 'https://globalco.wd5.myworkdayjobs.com/careers/job/123')
    const result = await extractWorkday(doc)
    expect(result.source).toBe('workday')
    expect(result.title).toContain('Software Engineer II')
    expect(result.company).toBe('GlobalCo')
    expect(result.location).toBe('Seattle, WA')
    expect(result.descriptionText.length).toBeGreaterThan(300)
  })
})

describe('Indeed extractor', () => {
  it('extracts title, company, location, and description', async () => {
    const doc = loadFixture('indeed', 'https://www.indeed.com/viewjob?jk=abc123')
    const result = await extractIndeed(doc)
    expect(result.source).toBe('indeed')
    expect(result.title).toContain('Frontend Engineer')
    expect(result.company).toContain('StartupXYZ')
    expect(result.location).toBe('Remote')
    expect(result.descriptionText.length).toBeGreaterThan(300)
  })
})
