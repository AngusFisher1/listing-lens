import type Anthropic from '@anthropic-ai/sdk'
import type { ExtractedListing, FitAnalysis } from '../types'
import { getPrompt, type PromptVersion } from '../prompts'
import { validateFitAnalysis, type ValidationError } from './validate'

export interface AnalyzeInput {
  client: Anthropic
  listing: ExtractedListing
  resumeText: string
  instructions: string
  promptVersion: string
  model: string
  maxTokens: number
}

export type AnalyzeError =
  | { kind: 'no_tool_call'; attempts: number }
  | { kind: 'invalid_output'; attempts: number; errors: ValidationError[] }

/** Summed across all attempts. */
export interface AnalyzeUsage {
  inputTokens: number
  outputTokens: number
  cacheReadInputTokens: number
  cacheCreationInputTokens: number
}

interface RunInfo {
  promptVersion: string
  /** Model that served the last attempt, as reported by the API. */
  model: string
  usage: AnalyzeUsage
}

export type AnalysisResult =
  | (RunInfo & { ok: true; analysis: FitAnalysis; toolUseId: string; attempts: number })
  | (RunInfo & { ok: false; error: AnalyzeError })

const MAX_ATTEMPTS = 2

export function buildUserMessage(listing: ExtractedListing): string {
  const meta = [
    listing.title ? `Title: ${listing.title}` : null,
    listing.company ? `Company: ${listing.company}` : null,
    listing.location ? `Location: ${listing.location}` : null,
    `Source: ${listing.source}`,
    `URL: ${listing.url}`,
  ]
    .filter(Boolean)
    .join('\n')

  return `<job_listing>\n${meta}\n\n---\n\n${listing.descriptionText}\n</job_listing>`
}

export function buildSystemBlocks(
  prompt: PromptVersion,
  instructions: string,
  resumeText: string,
): Anthropic.Messages.TextBlockParam[] {
  return [
    { type: 'text', text: prompt.instruction },
    ...(instructions.trim() ? [{ type: 'text' as const, text: instructions }] : []),
    {
      type: 'text',
      text: `<resume>\n${resumeText}\n</resume>`,
      cache_control: { type: 'ephemeral' },
    },
  ]
}

/** API and network errors throw; a missing or invalid tool call is retried once, then returned as a typed error. */
export async function analyze(input: AnalyzeInput): Promise<AnalysisResult> {
  const prompt = getPrompt(input.promptVersion)
  const params: Anthropic.Messages.MessageCreateParamsNonStreaming = {
    model: input.model,
    max_tokens: input.maxTokens,
    system: buildSystemBlocks(prompt, input.instructions, input.resumeText),
    tools: [prompt.tool],
    messages: [{ role: 'user', content: buildUserMessage(input.listing) }],
  }

  const run: RunInfo = {
    promptVersion: prompt.id,
    model: input.model,
    usage: { inputTokens: 0, outputTokens: 0, cacheReadInputTokens: 0, cacheCreationInputTokens: 0 },
  }
  let error: AnalyzeError = { kind: 'no_tool_call', attempts: 0 }
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const response = await input.client.messages.create(params)
    if (response.model) run.model = response.model
    addUsage(run.usage, response.usage)
    const toolUse = response.content.find(
      (b): b is Anthropic.Messages.ToolUseBlock => b.type === 'tool_use',
    )
    if (!toolUse) {
      error = { kind: 'no_tool_call', attempts: attempt }
      continue
    }
    const validated = validateFitAnalysis(toolUse.input, prompt.id)
    if (validated.ok) {
      return { ...run, ok: true, analysis: validated.data, toolUseId: toolUse.id, attempts: attempt }
    }
    error = { kind: 'invalid_output', attempts: attempt, errors: validated.errors }
  }
  return { ...run, ok: false, error }
}

function addUsage(total: AnalyzeUsage, usage: Anthropic.Messages.Usage | undefined) {
  if (!usage) return
  total.inputTokens += usage.input_tokens ?? 0
  total.outputTokens += usage.output_tokens ?? 0
  total.cacheReadInputTokens += usage.cache_read_input_tokens ?? 0
  total.cacheCreationInputTokens += usage.cache_creation_input_tokens ?? 0
}

export function formatAnalyzeError(error: AnalyzeError): string {
  if (error.kind === 'no_tool_call') return 'No tool_use block in response.'
  const details = error.errors.map((e) => `${e.field}: ${e.message}`).join('; ')
  return `Invalid analysis response: ${details}`
}
