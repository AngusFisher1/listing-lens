import { createHash } from 'node:crypto'

// A paragraph matching any of these is EEO or legal boilerplate and is dropped.
const BOILERPLATE_PARAGRAPH = [
  /equal (employment )?opportunity/i,
  /without regard to (race|color|religion|sex|gender|age|national origin)/i,
  /reasonable accommodation/i,
  /\be-?verify\b/i,
  /affirmative action/i,
  /fair chance (ordinance|act)/i,
  /pay transparency (nondiscrimination|policy)/i,
  /\bprivacy (notice|policy)\b.*\b(applicant|candidate)s?\b/i,
]

// A heading matching this starts a benefits section, dropped up to the next heading.
const BENEFITS_HEADING =
  /^(benefits|perks|perks (and|&) benefits|benefits (and|&) perks|what we offer|our benefits|why you'?ll love (working )?(here|with us)|total rewards)\b/i

function stripHeadingMarkup(line: string): string {
  return line.replace(/^#+\s*/, '').replace(/^\*\*(.*)\*\*$/, '$1').replace(/:\s*$/, '').trim()
}

function isHeading(line: string): boolean {
  const t = line.trim()
  if (!t) return false
  if (/^#{1,6}\s/.test(t)) return true
  if (/^\*\*[^*]+\*\*:?$/.test(t)) return true
  // Short line ending in a colon, or short title-like line with no sentence punctuation.
  if (t.length <= 60 && /:$/.test(t)) return true
  return t.length <= 40 && !/[.,;!?]/.test(t) && !/^[-*•]/.test(t) && /^[A-Z]/.test(t)
}

/** Removes EEO/legal paragraphs and benefits sections, and normalizes blank lines. */
export function cleanPosting(raw: string): string {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n')
  const kept: string[] = []
  let inBenefits = false
  for (const line of lines) {
    if (isHeading(line)) {
      inBenefits = BENEFITS_HEADING.test(stripHeadingMarkup(line))
      if (inBenefits) continue
    }
    if (!inBenefits) kept.push(line)
  }

  const paragraphs = kept
    .join('\n')
    .split(/\n\s*\n/)
    .map((p) => p.replace(/[ \t]+$/gm, '').trim())
    .filter((p) => p && !BOILERPLATE_PARAGRAPH.some((re) => re.test(p)))

  return paragraphs.join('\n\n').trim()
}

/** Text used for duplicate detection: case, punctuation, and whitespace differences are ignored. */
export function normalizeForDedupe(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

export function contentHash(text: string): string {
  return createHash('sha256').update(normalizeForDedupe(text)).digest('hex')
}

export function slugify(name: string): string {
  const slug = name.toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return slug.slice(0, 60).replace(/-+$/, '') || 'posting'
}
