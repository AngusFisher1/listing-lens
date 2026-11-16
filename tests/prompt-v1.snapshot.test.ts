// v1 is the frozen eval baseline. If any test here fails, do not update the snapshot:
// put the change in a new prompt version instead.
import { createHash } from 'node:crypto'
import { describe, it, expect } from 'vitest'
import * as v1 from '../src/prompts/v1'
import { buildSystemBlocks, buildUserMessage } from '../src/core/analyze'
import { buildChatMessages } from '../src/core/chat'
import type { ExtractedListing, FitAnalysis } from '../src/types'

const LISTING: ExtractedListing = {
  url: 'https://jobs.lever.co/acme/123',
  source: 'lever',
  title: 'Senior Engineer',
  company: 'Acme',
  location: 'Remote',
  descriptionText: 'Build payment systems.\nOwn on-call.',
  extractedAt: '2026-01-01T00:00:00.000Z',
}

const ANALYSIS = { role_title: 'Senior Engineer', fit_score: 7 } as unknown as FitAnalysis

// Changes only if v1's instruction or tool definition changes. `vitest -u` cannot update this.
const V1_SHA256 = '1d899a50fa7132235fff7b7a461fddffc000e321a94ccaebd781b0557b610bc6'

describe('prompt v1 (frozen)', () => {
  it('fingerprint of instruction + tool is unchanged', () => {
    const digest = createHash('sha256')
      .update(JSON.stringify({ id: v1.id, instruction: v1.instruction, tool: v1.tool }))
      .digest('hex')
    expect(digest).toBe(V1_SHA256)
  })

  it('instruction (BASE_INSTRUCTION)', () => {
    expect(v1.instruction).toMatchSnapshot()
  })

  it('record_fit_analysis tool schema', () => {
    expect(v1.tool).toMatchSnapshot()
  })

  it('user message', () => {
    expect(buildUserMessage(LISTING)).toMatchSnapshot()
    expect(buildUserMessage({ ...LISTING, title: null, company: null, location: null })).toMatchSnapshot()
  })

  it('system blocks with custom instructions', () => {
    expect(buildSystemBlocks(v1, 'Prefer remote roles.', 'RESUME TEXT')).toMatchSnapshot()
  })

  it('system blocks without custom instructions', () => {
    const blocks = buildSystemBlocks(v1, '   ', 'RESUME TEXT')
    expect(blocks).toMatchSnapshot()
    expect(blocks).toHaveLength(2)
    expect(blocks[1].cache_control).toEqual({ type: 'ephemeral' })
  })

  it('chat messages: first follow-up shares the tool_result turn', () => {
    expect(buildChatMessages(LISTING, ANALYSIS, 'tu_1', v1.tool.name, [], 'Why a 7?')).toMatchSnapshot()
  })

  it('chat messages: later follow-ups replay history', () => {
    const history = [
      { role: 'user' as const, content: 'Why a 7?' },
      { role: 'assistant' as const, content: 'Because of the Kafka gap.' },
    ]
    expect(buildChatMessages(LISTING, ANALYSIS, 'tu_1', v1.tool.name, history, 'How do I close it?')).toMatchSnapshot()
  })
})
