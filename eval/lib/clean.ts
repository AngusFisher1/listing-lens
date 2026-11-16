import { createHash } from 'node:crypto'

// A paragraph matching any of these is legal, hiring-process, or benefits boilerplate and is dropped.
// Compensation is kept: the analysis reports it.
const BOILERPLATE_PARAGRAPH = [
  // EEO and fair-chance language
  /equal (employment )?opportunity/i,
  /without (regard|attention) to (race|color|religion|sex|gender|age|national origin)/i,
  /regardless of (race|color|religion|sex|gender)/i,
  /reasonable accommodation|need (any )?accommodations?\b/i,
  /\be-?verify\b/i,
  /affirmative action/i,
  /fair chance (ordinance|act|initiative)/i,
  /arrest and conviction records/i,
  /statement of non-?discrimination/i,
  /lie detector/i,
  /pay transparency (nondiscrimination|policy)/i,
  /\bprivacy (notice|policy)\b.*\b(applicant|candidate)s?\b/i,
  // AI and automated tools in hiring
  /automated (recruitment|employment decision) tool|AI-enabled tool|\bAEDT\b|local law 144|bias audit/i,
  /notice to applicants for jobs/i,
  /\bcovey\b/i,
  // Recruiter and fraud notices, trademark footnotes
  /unsolicited resumes/i,
  /fraud(ulent)? (detection|employment offers)|fake job (interviews|offers)/i,
  /registered trademark/i,
  // Benefits details
  /learn more about our benefits|401\s?\(k\)|medical, dental|dental (and|&) vision|parental leave|paid sick (time|leave)|paid time off|\bPTO\b|benefits package|life insurance|wellness (benefit|stipend)/i,
]

// A heading matching this starts a section that is dropped up to the next heading.
const SKIP_SECTION_HEADING = new RegExp(
  [
    'benefits', 'perks', 'what we offer', 'total rewards', 'how gitlab supports',
    'diversity', 'inclusion', 'equal opportunity', '\\beeo\\b', 'belonging at', 'bring your whole self',
    'accommodations?$', 'fraudulent employment', 'commitment to authenticity', 'privacy policy',
    'interviewing with', 'ai in its hiring', 'additional information', 'secret ingredient',
    "relax, we've got you covered", 'grow with us', 'join our winning team', 'love what you do',
  ].join('|'),
  'i',
)

function stripHeadingMarkup(line: string): string {
  return line
    .replace(/^#+\s*/, '')
    .replace(/^\*\*(.*)\*\*$/, '$1')
    .replace(/^[^A-Za-z0-9]+/, '') // leading emoji or bullets
    .replace(/:\s*$/, '')
    .trim()
}

function isHeading(line: string): boolean {
  const t = line.trim()
  if (!t) return false
  if (/^#{1,6}\s/.test(t)) return true
  if (/^\*\*[^*]+\*\*:?$/.test(t)) return true
  // Short line ending in a colon, or short title-like line with no sentence punctuation.
  if (t.length <= 60 && /:$/.test(t)) return true
  return t.length <= 60 && !/[.,;!?]/.test(t) && !/^[-*•]/.test(t) && /^[A-Z]/.test(t)
}

/** Removes EEO, legal, hiring-process, and benefits boilerplate, and normalizes blank lines. */
export function cleanPosting(raw: string): string {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n')
  const kept: string[] = []
  let skipping = false
  for (const line of lines) {
    if (isHeading(line)) {
      skipping = SKIP_SECTION_HEADING.test(stripHeadingMarkup(line))
      if (skipping) continue
    }
    if (!skipping) kept.push(line)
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
