import { z } from 'zod'

// Lowercase slug: used in filenames, so it must be safe as a path segment.
export const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const Id = z.string().regex(ID_PATTERN, 'must be a lowercase slug (a-z, 0-9, single hyphens)')

const NonEmpty = z.string().trim().min(1, 'must not be empty')

export const Priority = z.enum(['required', 'preferred'])
export const Recommendation = z.enum(['apply', 'stretch', 'skip'])

export const PostingLabels = z.object({
  yearsRequired: z.number().int().min(0).max(40).nullable(),
  hardGates: z.array(NonEmpty),
  keyRequirements: z
    .array(z.object({ text: NonEmpty, priority: Priority }).strict())
    .min(3, 'needs 3 to 6 key requirements')
    .max(6, 'needs 3 to 6 key requirements'),
}).strict()

/** `labels: null` marks an unlabeled stub. */
export const PostingFile = z.object({
  id: Id,
  postingText: NonEmpty,
  sourceNote: z.string(),
  labels: PostingLabels.nullable(),
}).strict()

const Score = z.number().int().min(1).max(10)

// LABELING.md: ranges span at most 3 values and may not cross into the band two away
// (apply 7-10, stretch 4-7, skip 1-4).
const MAX_RANGE_SPAN = 2
const APPLY_MIN_LOW = 5
const SKIP_MAX_HIGH = 6

export const CaseLabels = z.object({
  recommendation: Recommendation,
  scoreRange: z.tuple([Score, Score]).refine(([lo, hi]) => lo <= hi, 'low must be <= high'),
  topGap: NonEmpty.nullable(),
  notes: z.string(),
}).strict().superRefine((l, ctx) => {
  const [lo, hi] = l.scoreRange
  if (hi - lo > MAX_RANGE_SPAN) {
    ctx.addIssue({ code: 'custom', path: ['scoreRange'], message: `spans more than 3 values (max width e.g. [6, 8])` })
  }
  if (l.recommendation === 'apply' && lo < APPLY_MIN_LOW) {
    ctx.addIssue({ code: 'custom', path: ['scoreRange'], message: `apply range reaches the skip band (low must be ${APPLY_MIN_LOW} or more)` })
  }
  if (l.recommendation === 'skip' && hi > SKIP_MAX_HIGH) {
    ctx.addIssue({ code: 'custom', path: ['scoreRange'], message: `skip range reaches the apply band (high must be ${SKIP_MAX_HIGH} or less)` })
  }
})

/** `labels: null` marks an unlabeled stub. */
export const CaseFile = z.object({
  postingId: Id,
  personaId: Id,
  labels: CaseLabels.nullable(),
}).strict()

export type PostingLabels = z.infer<typeof PostingLabels>
export type PostingFile = z.infer<typeof PostingFile>
export type CaseLabels = z.infer<typeof CaseLabels>
export type CaseFile = z.infer<typeof CaseFile>

export interface Persona {
  id: string
  text: string
}

export const caseFileName = (postingId: string, personaId: string) => `${postingId}__${personaId}.json`

export function formatIssues(error: z.ZodError): string[] {
  return error.issues.map((i) => `${i.path.length ? i.path.join('.') : '(root)'}: ${i.message}`)
}
