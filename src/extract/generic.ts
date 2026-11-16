import type { ExtractedListing } from '../types'
// Readability import only used in tests/Node — in-page context uses bundled version.
// The bundle includes readability via the import below; it's fine since this is bundled.
import { Readability } from '@mozilla/readability'

export function extractGeneric(doc: Document): ExtractedListing {
  const url = doc.location?.href ?? ''
  const title = doc.querySelector<HTMLElement>('h1')?.innerText?.trim() ?? null

  // Try Readability first
  let descriptionText = ''
  try {
    const docClone = doc.cloneNode(true) as Document
    const article = new Readability(docClone).parse()
    if (article?.textContent && article.textContent.length >= 300) {
      descriptionText = cleanText(article.textContent)
    }
  } catch {
    // fall through
  }

  // Fallback to body.innerText
  if (!descriptionText) {
    descriptionText = cleanText(doc.body?.innerText ?? '')
  }

  return {
    url,
    source: 'generic',
    title,
    company: null,
    location: null,
    descriptionText,
    extractedAt: new Date().toISOString(),
  }
}

function cleanText(raw: string): string {
  return raw
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .join('\n')
}
