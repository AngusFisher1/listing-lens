import type { ExtractedListing } from '../types'
import { extractGeneric } from './generic'
import { poll } from './_poll'

export async function extractGreenhouse(doc: Document): Promise<ExtractedListing> {
  await poll(() => !!doc.querySelector('#app_body, .app-body, #content'))

  const title =
    doc.querySelector<HTMLElement>('.app-title, h1.job-title, h1')?.innerText?.trim() ?? null

  const company =
    doc.querySelector<HTMLElement>('.company-name, .employer-name')?.innerText?.trim() ?? null

  const location =
    doc.querySelector<HTMLElement>('.location, .job-location')?.innerText?.trim() ?? null

  const descEl = doc.querySelector<HTMLElement>('#content, .job-post-content, .job__description')
  let descriptionText = descEl ? innerTextClean(descEl) : ''

  if (descriptionText.length < 300) return extractGeneric(doc)

  return {
    url: doc.location?.href ?? '',
    source: 'greenhouse',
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
