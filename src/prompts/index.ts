import type Anthropic from '@anthropic-ai/sdk'
import * as v1 from './v1'
import * as v2 from './v2'

export interface PromptVersion {
  id: string
  instruction: string
  tool: Anthropic.Messages.Tool
}

export const PROMPTS: Record<string, PromptVersion> = { v1, v2 }

export const DEFAULT_PROMPT_VERSION = 'v1'

export function getPrompt(id: string): PromptVersion {
  const prompt = PROMPTS[id]
  if (!prompt) throw new Error(`Unknown prompt version: ${id}`)
  return prompt
}
