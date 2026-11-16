// Usage: npm run analyze-one -- <posting.txt> <resume.txt> [--prompt v1] [--model id] [--instructions file.txt]
// Reads the API key from ANTHROPIC_API_KEY, else .env.local. Prints the analysis JSON to stdout, run info to stderr.
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { parseArgs } from 'node:util'
import Anthropic from '@anthropic-ai/sdk'
import { analyze, formatAnalyzeError } from '../src/core/analyze'
import { parseApiError } from '../src/core/errors'
import { DEFAULT_PROMPT_VERSION } from '../src/prompts'
import { DEFAULT_SETTINGS } from '../src/types'
import { loadApiKey } from './lib/load-env'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    prompt: { type: 'string', default: DEFAULT_PROMPT_VERSION },
    model: { type: 'string', default: DEFAULT_SETTINGS.model },
    instructions: { type: 'string' },
    'max-tokens': { type: 'string', default: String(DEFAULT_SETTINGS.maxTokensAnalysis) },
  },
})

const [postingPath, resumePath] = positionals
if (!postingPath || !resumePath) {
  console.error('Usage: npm run analyze-one -- <posting.txt> <resume.txt> [--prompt v1] [--model id] [--instructions file.txt]')
  process.exit(2)
}

const apiKey = loadApiKey()
if (!apiKey) {
  console.error('No API key: set ANTHROPIC_API_KEY or fill in .env.local at the repo root.')
  process.exit(2)
}

let started = 0
try {
  started = Date.now()
  const result = await analyze({
    client: new Anthropic({ apiKey }),
    listing: {
      url: `file:${basename(postingPath)}`,
      source: 'generic',
      title: null,
      company: null,
      location: null,
      descriptionText: readFileSync(postingPath, 'utf8').trim(),
      extractedAt: new Date().toISOString(),
    },
    resumeText: readFileSync(resumePath, 'utf8').trim(),
    instructions: values.instructions ? readFileSync(values.instructions, 'utf8') : '',
    promptVersion: values.prompt!,
    model: values.model!,
    maxTokens: Number(values['max-tokens']),
  })
  const u = result.usage
  const attempts = result.ok ? result.attempts : result.error.attempts
  console.error(
    [
      `prompt=${result.promptVersion}`,
      `model=${result.model}`,
      `attempts=${attempts}`,
      `latency_ms=${Date.now() - started}`,
      `input_tokens=${u.inputTokens}`,
      `output_tokens=${u.outputTokens}`,
      `cache_read_tokens=${u.cacheReadInputTokens}`,
      `cache_write_tokens=${u.cacheCreationInputTokens}`,
      `validation=${result.ok ? 'passed' : 'failed'}`,
    ].join(' '),
  )
  if (!result.ok) {
    console.error(formatAnalyzeError(result.error))
    process.exit(1)
  }
  console.log(JSON.stringify(result.analysis, null, 2))
} catch (err) {
  console.error(parseApiError(err))
  process.exit(1)
}
