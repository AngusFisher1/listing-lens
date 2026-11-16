import type { ExtractedListing } from '../types'
import { extractGeneric } from './generic'
import { poll } from './_poll'

export async function extractIndeed(doc: Document): Promise<ExtractedListing> {
  await poll(() => !!doc.querySelector('[data-testid="jobsearch-JobInfoHeader-title"], .jobsearch-JobInfoHeader'))

  const title =
    doc.querySelector<HTMLElement>('[data-testid="jobsearch-JobInfoHeader-title"], .jobsearch-JobInfoHeader h1')
      ?.innerText?.trim() ?? null

  const company =
    doc.querySelector<HTMLElement>('[data-testid="inlineHeader-companyName"], .jobsearch-InlineCompanyRating')
      ?.innerText?.trim() ?? null

  const location =
    doc.querySelector<HTMLElement>('[data-testid="job-location"], .jobsearch-JobInfoHeader-subtitle')
      ?.innerText?.trim() ?? null

  const descEl = doc.querySelector<HTMLElement>('[id="jobDescriptionText"], .jobsearch-jobDescriptionText')
  let descriptionText = descEl ? innerTextClean(descEl) : ''

  if (descriptionText.length < 300) return extractGeneric(doc)

  return {
    url: doc.location?.href ?? '',
    source: 'indeed',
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
