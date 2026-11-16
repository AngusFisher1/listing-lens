// Injected into tab pages via chrome.scripting.executeScript({ files: ['extract-bundle.js'] }).
// Sets window.__llExtract so a second executeScript({ func }) can call and return the result.
// Each site extractor is a pure function taking a Document, making jsdom tests straightforward.

import type { ExtractedListing, ExtractSource } from '../types'
import { extractLinkedIn } from './linkedin'
import { extractGreenhouse } from './greenhouse'
import { extractLever } from './lever'
import { extractAshby } from './ashby'
import { extractWorkday } from './workday'
import { extractIndeed } from './indeed'
import { extractGeneric } from './generic'

declare global {
  interface Window {
    __llExtract?: () => Promise<ExtractedListing>
  }
}

type AsyncExtractor = (doc: Document) => Promise<ExtractedListing>

function pickExtractor(hostname: string): AsyncExtractor | null {
  if (hostname.includes('linkedin.com')) return extractLinkedIn
  if (hostname.includes('greenhouse.io')) return extractGreenhouse
  if (hostname.includes('lever.co')) return extractLever
  if (hostname.includes('ashbyhq.com')) return extractAshby
  if (hostname.endsWith('myworkdayjobs.com')) return extractWorkday
  if (hostname.includes('indeed.com')) return extractIndeed
  return null
}

window.__llExtract = async function (): Promise<ExtractedListing> {
  const hostname = window.location.hostname
  const extractor = pickExtractor(hostname)

  if (extractor) {
    try {
      const result = await extractor(document)
      if (result.descriptionText.length >= 300) return result
    } catch {
      // fall through to generic
    }
  }

  return extractGeneric(document)
}
