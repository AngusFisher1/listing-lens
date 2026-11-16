import type Anthropic from '@anthropic-ai/sdk'
import { extendToolSchema } from '../core/prompt'
import * as v1 from './v1'

// v1 plus yearsRequired and hardGates. Not the default until `npm run eval` shows it matches or beats v1.
export const id = 'v2'

export const instruction = v1.instruction

export const tool: Anthropic.Messages.Tool = extendToolSchema(v1.tool, {
  yearsRequired: {
    type: ['number', 'null'],
    description: 'Minimum years of experience the listing states as required; null if not stated.',
  },
  hardGates: {
    type: 'array',
    items: { type: 'string' },
    description:
      'Non-negotiable requirements that disqualify a candidate who lacks them, such as work authorization, security clearance, a license, or a mandatory degree. Empty if none.',
  },
})
