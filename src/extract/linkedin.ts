import type { ExtractedListing } from '../types'
import { extractGeneric } from './generic'
import { poll } from './_poll'

export async function extractLinkedIn(doc: Document): Promise<ExtractedListing> {
  // Wait for the job detail pane to render (LinkedIn is JS-heavy).
  await poll(() => !!doc.querySelector('.job-view-layout, .jobs-unified-top-card'))

  const title =
    doc.querySelector<HTMLElement>('.job-details-jobs-unified-top-card__job-title, .jobs-unified-top-card__job-title')?.innerText?.trim() ??
    doc.querySelector<HTMLElement>('h1')?.innerText?.trim() ??
    null

  const company =
    doc.querySelector<HTMLElement>(
      '.job-details-jobs-unified-top-card__company-name, .jobs-unified-top-card__company-name a, .jobs-unified-top-card__company-name',
    )?.innerText?.trim() ?? null

  const location =
    doc.querySelector<HTMLElement>('.job-details-jobs-unified-top-card__bullet, .jobs-unified-top-card__bullet')?.innerText?.trim() ??
    null

  const descEl = doc.querySelector<HTMLElement>(
    '.jobs-description__content .jobs-box__html-content, .jobs-description-content__text',
  )
  let descriptionText = descEl ? innerTextClean(descEl) : ''

  if (descriptionText.length < 300) {
    return extractGeneric(doc)
  }

  return {
    url: doc.location?.href ?? '',
    source: 'linkedin',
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
