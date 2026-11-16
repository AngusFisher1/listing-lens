import type { ExtractedListing } from '../types'
import { extractGeneric } from './generic'
import { poll } from './_poll'

export async function extractLever(doc: Document): Promise<ExtractedListing> {
  await poll(() => !!doc.querySelector('.posting-headline, .section-wrapper'))

  const title =
    doc.querySelector<HTMLElement>('.posting-headline h2, h2')?.innerText?.trim() ?? null

  const company =
    doc.querySelector<HTMLElement>('.posting-headline .posting-categories .sort-by-team')?.innerText?.trim() ?? null

  const location =
    doc.querySelector<HTMLElement>('.posting-headline .posting-categories .sort-by-location')?.innerText?.trim() ?? null

  const descEl = doc.querySelector<HTMLElement>('.posting-content, .section-wrapper')
  let descriptionText = descEl ? innerTextClean(descEl) : ''

  if (descriptionText.length < 300) return extractGeneric(doc)

  return {
    url: doc.location?.href ?? '',
    source: 'lever',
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
