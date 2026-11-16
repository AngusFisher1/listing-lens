import type { ExtractedListing } from '../types'
import { extractGeneric } from './generic'
import { poll } from './_poll'

export async function extractAshby(doc: Document): Promise<ExtractedListing> {
  await poll(() => !!doc.querySelector('[class*="jobPosting"], [class*="JobPosting"]'))

  const title =
    doc.querySelector<HTMLElement>('h1')?.innerText?.trim() ?? null

  const company =
    doc.querySelector<HTMLElement>('[class*="companyName"], [class*="CompanyName"]')?.innerText?.trim() ?? null

  const location =
    doc.querySelector<HTMLElement>('[class*="location"], [data-testid="location"]')?.innerText?.trim() ?? null

  const descEl = doc.querySelector<HTMLElement>('[class*="jobPostingDescription"], [class*="JobDescription"]')
  let descriptionText = descEl ? innerTextClean(descEl) : ''

  if (descriptionText.length < 300) return extractGeneric(doc)

  return {
    url: doc.location?.href ?? '',
    source: 'ashby',
    title,
    company,
    location,
    descriptionText,
    extractedAt: new Date().toISOString(),
  }
}

function innerTextClean(el: HTMLElement): string {
  return el.innerText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .join('\n')
}
