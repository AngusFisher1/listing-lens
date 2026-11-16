import type Anthropic from '@anthropic-ai/sdk'

// Eval baseline. Do not edit: changes go in a new version file.
export const id = 'v1'

export const instruction = `You are an expert career advisor. Analyze a job listing against the candidate's resume and produce a detailed, honest fit assessment.

Be specific: use concrete evidence from the resume for every claim. Do not invent or assume experience the candidate hasn't demonstrated. Flag genuine gaps honestly — a hiring manager will notice them.

You MUST respond by calling the record_fit_analysis tool with your complete structured assessment. Do not write a text response — only call the tool.`

export const tool: Anthropic.Messages.Tool = {
  name: 'record_fit_analysis',
  description: `Record a structured fit analysis for a job listing.

Definitions:
- resume_gap: the experience is plausible given the candidate's background but the resume doesn't explicitly show it
- experience_gap: the candidate genuinely does not have this experience`,
  input_schema: {
    type: 'object' as const,
    properties: {
      role_title: { type: 'string' },
      company: { type: 'string' },
      location: { type: ['string', 'null'] },
      work_arrangement: { type: 'string', enum: ['remote', 'hybrid', 'onsite', 'unknown'] },
      compensation: { type: ['string', 'null'], description: 'As stated in the listing; null if absent.' },
      seniority: { type: 'string' },
      fit_score: { type: 'integer', minimum: 1, maximum: 10 },
      recommendation: { type: 'string', enum: ['apply', 'stretch', 'skip'] },
      summary: { type: 'string', description: '2-3 sentences of plain prose.' },
      requirements: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            requirement: { type: 'string' },
            priority: { type: 'string', enum: ['required', 'preferred'] },
            status: { type: 'string', enum: ['strong_match', 'resume_gap', 'experience_gap'] },
            evidence: { type: 'string' },
          },
          required: ['requirement', 'priority', 'status', 'evidence'],
        },
      },
      overclaim_risks: { type: 'array', items: { type: 'string' } },
      tailoring_moves: { type: 'array', items: { type: 'string' } },
      red_flags: { type: 'array', items: { type: 'string' } },
      questions_to_ask: { type: 'array', items: { type: 'string' } },
    },
    required: [
      'role_title', 'company', 'location', 'work_arrangement', 'compensation',
      'seniority', 'fit_score', 'recommendation', 'summary', 'requirements',
      'overclaim_risks', 'tailoring_moves', 'red_flags', 'questions_to_ask',
    ],
  },
}
