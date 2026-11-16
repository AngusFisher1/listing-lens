import { describe, it, expect, vi } from 'vitest'
import type Anthropic from '@anthropic-ai/sdk'
import { analyze, formatAnalyzeError } from '../src/core/analyze'
import * as v1 from '../src/prompts/v1'
import * as v2 from '../src/prompts/v2'
import type { ExtractedListing } from '../src/types'

const LISTING: ExtractedListing = {
  url: 'https://jobs.lever.co/acme/123',
  source: 'lever',
  title: 'Senior Engineer',
  company: 'Acme',
  location: null,
  descriptionText: 'Build things.',
  extractedAt: '2026-01-01T00:00:00.000Z',
}

const GOOD = {
  role_title: 'Senior Engineer', company: 'Acme', location: null, work_arrangement: 'remote',
  compensation: null, seniority: 'Senior', fit_score: 7, recommendation: 'stretch', summary: 'Decent fit.',
  requirements: [], overclaim_risks: [], tailoring_moves: [], red_flags: [], questions_to_ask: [],
}

function toolResponse(input: unknown, id = 'tu_1') {
  return { content: [{ type: 'tool_use', id, name: 'record_fit_analysis', input }] }
}

function fakeClient(...responses: unknown[]) {
  const create = vi.fn()
  for (const r of responses) create.mockResolvedValueOnce(r)
  return { client: { messages: { create } } as unknown as Anthropic, create }
}

const base = { listing: LISTING, resumeText: 'My resume', instructions: '', model: 'test-model', maxTokens: 4096 }

describe('analyze', () => {
  it('sends the v1 prompt, tool, and no tool_choice', async () => {
    const { client, create } = fakeClient(toolResponse(GOOD))
    await analyze({ ...base, client, promptVersion: 'v1' })
    const params = create.mock.calls[0][0]
    expect(params.model).toBe('test-model')
    expect(params.max_tokens).toBe(4096)
    expect(params.tools).toEqual([v1.tool])
    expect(params.tool_choice).toBeUndefined()
    expect(params.system[0].text).toBe(v1.instruction)
    expect(params.system).toHaveLength(2)
    expect(params.system[1].cache_control).toEqual({ type: 'ephemeral' })
  })

  it('includes custom instructions as a middle system block when set', async () => {
    const { client, create } = fakeClient(toolResponse(GOOD))
    await analyze({ ...base, client, promptVersion: 'v1', instructions: 'Be blunt.' })
    expect(create.mock.calls[0][0].system.map((b: { text: string }) => b.text)).toEqual([
      v1.instruction, 'Be blunt.', '<resume>\nMy resume\n</resume>',
    ])
  })

  it('returns the analysis on the first valid response', async () => {
    const { client, create } = fakeClient(toolResponse(GOOD, 'tu_9'))
    const result = await analyze({ ...base, client, promptVersion: 'v1' })
    expect(create).toHaveBeenCalledTimes(1)
    expect(result).toMatchObject({ ok: true, toolUseId: 'tu_9', promptVersion: 'v1', attempts: 1 })
  })

  it('retries once after invalid output, then succeeds', async () => {
    const { client, create } = fakeClient(toolResponse({ ...GOOD, fit_score: 42 }), toolResponse(GOOD))
    const result = await analyze({ ...base, client, promptVersion: 'v1' })
    expect(create).toHaveBeenCalledTimes(2)
    expect(result).toMatchObject({ ok: true, attempts: 2 })
  })

  it('returns a typed invalid_output error after two bad responses', async () => {
    const bad = toolResponse({ ...GOOD, recommendation: 'maybe' })
    const { client, create } = fakeClient(bad, bad)
    const result = await analyze({ ...base, client, promptVersion: 'v1' })
    expect(create).toHaveBeenCalledTimes(2)
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe('invalid_output')
      expect(formatAnalyzeError(result.error)).toMatch(/^Invalid analysis response: recommendation/)
    }
  })

  it('returns a typed no_tool_call error when Claude answers in text twice', async () => {
    const text = { content: [{ type: 'text', text: 'Here is my analysis...' }] }
    const { client } = fakeClient(text, text)
    const result = await analyze({ ...base, client, promptVersion: 'v1' })
    expect(result).toMatchObject({ ok: false, error: { kind: 'no_tool_call', attempts: 2 } })
  })

  it('lets API errors throw without retrying', async () => {
    const create = vi.fn().mockRejectedValue(new Error('network down'))
    const client = { messages: { create } } as unknown as Anthropic
    await expect(analyze({ ...base, client, promptVersion: 'v1' })).rejects.toThrow('network down')
    expect(create).toHaveBeenCalledTimes(1)
  })

  it('v2 sends the extended tool and validates the new fields', async () => {
    const { client, create } = fakeClient(toolResponse({ ...GOOD, yearsRequired: 5, hardGates: ['Clearance'] }))
    const result = await analyze({ ...base, client, promptVersion: 'v2' })
    expect(create.mock.calls[0][0].tools).toEqual([v2.tool])
    expect(result).toMatchObject({ ok: true, promptVersion: 'v2', analysis: { yearsRequired: 5, hardGates: ['Clearance'] } })
  })

  it('rejects an unknown prompt version', async () => {
    const { client } = fakeClient()
    await expect(analyze({ ...base, client, promptVersion: 'v99' })).rejects.toThrow('Unknown prompt version: v99')
  })
})

describe('wire format and runtime validation', () => {
  // Round-trip through JSON so we check what the SDK would serialize, not the TS object.
  const sentTool = (create: ReturnType<typeof vi.fn>) =>
    JSON.parse(JSON.stringify(create.mock.calls[0][0])).tools[0]

  it('v2 request JSON declares yearsRequired as number|null and hardGates as string[], both required', async () => {
    const { client, create } = fakeClient(toolResponse({ ...GOOD, yearsRequired: null, hardGates: [] }))
    await analyze({ ...base, client, promptVersion: 'v2' })
    const schema = sentTool(create).input_schema
    expect(schema.properties.yearsRequired.type).toEqual(['number', 'null'])
    expect(schema.properties.hardGates).toMatchObject({ type: 'array', items: { type: 'string' } })
    expect(schema.required).toEqual(expect.arrayContaining(['yearsRequired', 'hardGates']))
  })

  it('v1 request JSON does not declare the v2 fields', async () => {
    const { client, create } = fakeClient(toolResponse(GOOD))
    await analyze({ ...base, client, promptVersion: 'v1' })
    const schema = sentTool(create).input_schema
    expect(schema.properties.yearsRequired).toBeUndefined()
    expect(schema.properties.hardGates).toBeUndefined()
  })

  it('v1 validates the returned tool input at runtime', async () => {
    const bad = toolResponse({ ...GOOD, work_arrangement: 'anywhere' })
    const { client } = fakeClient(bad, bad)
    const result = await analyze({ ...base, client, promptVersion: 'v1' })
    expect(result.ok).toBe(false)
    if (!result.ok && result.error.kind === 'invalid_output') {
      expect(result.error.errors.map((e) => e.field)).toContain('work_arrangement')
    }
  })

  it('v2 validates yearsRequired and hardGates in the returned tool input at runtime', async () => {
    const bad = toolResponse({ ...GOOD, yearsRequired: 'five', hardGates: ['ok', 3] })
    const { client } = fakeClient(bad, bad)
    const result = await analyze({ ...base, client, promptVersion: 'v2' })
    expect(result.ok).toBe(false)
    if (!result.ok && result.error.kind === 'invalid_output') {
      expect(result.error.errors.map((e) => e.field)).toEqual(['yearsRequired', 'hardGates'])
    }
  })

  it('sums usage across attempts and reports the served model', async () => {
    const usage = { input_tokens: 100, output_tokens: 50, cache_read_input_tokens: 10, cache_creation_input_tokens: 5 }
    const first = { ...toolResponse({ ...GOOD, fit_score: 0 }), model: 'served-model', usage }
    const second = { ...toolResponse(GOOD), model: 'served-model', usage }
    const { client } = fakeClient(first, second)
    const result = await analyze({ ...base, client, promptVersion: 'v1' })
    expect(result).toMatchObject({
      ok: true,
      attempts: 2,
      model: 'served-model',
      usage: { inputTokens: 200, outputTokens: 100, cacheReadInputTokens: 20, cacheCreationInputTokens: 10 },
    })
  })
})

describe('prompt versions', () => {
  it('v2 keeps every v1 property and requirement, plus two new ones', () => {
    const p1 = v1.tool.input_schema.properties as Record<string, unknown>
    const p2 = v2.tool.input_schema.properties as Record<string, unknown>
    for (const key of Object.keys(p1)) expect(p2[key]).toEqual(p1[key])
    expect(Object.keys(p2).filter((k) => !(k in p1))).toEqual(['yearsRequired', 'hardGates'])
    expect(v2.tool.input_schema.required).toEqual([...(v1.tool.input_schema.required ?? []), 'yearsRequired', 'hardGates'])
    expect(v2.instruction).toBe(v1.instruction)
  })
})
