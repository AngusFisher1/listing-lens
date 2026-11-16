import type { ExtractedListing } from '../types'
import { extractGeneric } from './generic'
import { poll } from './_poll'

// Workday uses data-automation-id attributes throughout.
// These selectors are correct as of late 2024 but may drift — update here when they do.
export async function extractWorkday(doc: Document): Promise<ExtractedListing> {
  await poll(
    () => !!doc.querySelector('[data-automation-id="jobPostingHeader"], [data-automation-id="job-posting-header"]'),
  )

  const title =
    doc.querySelector<HTMLElement>('[data-automation-id="jobPostingHeader"] h2, [data-automation-id="jobPostingHeader"] h1')
      ?.innerText?.trim() ?? null

  const company =
    doc.querySelector<HTMLElement>('[data-automation-id="org-name"]')?.innerText?.trim() ?? null

  const location =
    doc.querySelector<HTMLElement>('[data-automation-id="locations"]')?.innerText?.trim() ?? null

  const descEl = doc.querySelector<HTMLElement>('[data-automation-id="jobPostingDescription"]')
  let descriptionText = descEl ? innerTextClean(descEl) : ''

  if (descriptionText.length < 300) return extractGeneric(doc)

  return {
    url: doc.location?.href ?? '',
    source: 'workday',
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
