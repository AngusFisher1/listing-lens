# Listing Lens

Chrome side-panel extension (Manifest V3). It extracts a job posting from the active tab, sends it with the user's resume to Claude, and returns a structured fit analysis (score, recommendation, requirement-by-requirement evidence, tailoring moves, red flags). Follow-up chat streams in the same panel. History and CSV/TSV export are local only.

Stack: TypeScript (strict), React, Vite (three configs: app, service worker, extract IIFE), `@anthropic-ai/sdk`, `@mozilla/readability`, Vitest + jsdom. No backend: the browser calls the Anthropic API with the user's own key.

## Current goal

1. Public release on the Chrome Web Store.
2. Offline eval harness that gates prompt and model changes.
3. Privacy-safe telemetry.
4. One A/B test, run through the telemetry pipeline.

## Rules

- Never log, store remotely, or transmit resume text, posting text, chat content, or the API key in telemetry. Telemetry carries only event names, enums, counts, durations, and model IDs.
- The API key must never reach a page context, a log line, or an error message.
- Every change to a prompt, tool schema, or default model must pass `npm run eval` before merge.
- `src/prompts/v1.ts` is frozen. If `tests/prompt-v1.snapshot.test.ts` fails, add a new version; never update its snapshots or fingerprint.
- No em dashes in any user-facing copy (UI strings, Store listing, README). Use a colon, comma, or period.
- US English everywhere.
- `src/core` must stay free of `chrome.*`, `window`, and `document` so it runs in plain Node.

## Layout

```
src/
  prompts/         # v1.ts (eval baseline, never edit), v2.ts, index.ts (registry + default)
  core/            # Node-safe, client injected: analyze, chat, prompt (schema helpers), validate, errors
  lib/             # extension-side: storage, client, export, normalize-url, markdown
  background/ sidepanel/ options/   # service worker and React UIs
  extract/         # in-page IIFE bundle, one pure extractor per site
  telemetry/       # (planned) event schema + sender; enforces the privacy rule above
eval/              # (planned) fixtures/, run.ts, baseline.json, runs/ (gitignored)
scripts/ samples/  # Node-only CLI, postbuild check, env loader; fictional sample posting + resume
tests/             # Vitest unit tests, including frozen v1 snapshots
```

## Eval scorecard (planned)

Shared metrics, reported per prompt version. v2 becomes the default only if it matches or beats v1. Log every comparison in `eval/EXPERIMENTS.md`.

- Valid tool call rate: share of analyses that return a `record_fit_analysis` call passing validation
- Recommendation agreement: apply/stretch/skip vs the fixture label
- Requirement priority agreement: share of requirements whose required/preferred matches the label
- Priority consistency: across 3 runs per case, share of requirements whose priority is stable
- Hard gate leakage (v2 only): any `red_flags` item restating a `hardGates` item is a defect
- Output tokens and latency per analysis

## Known constraints

- Claude Sonnet 5.5 and Opus 5.5 reject forced `tool_choice` (`tool` or `any`) with a 400. Analysis therefore relies on a prompt-steered `record_fit_analysis` call with `tool_choice` left at `auto`, and the eval tracks valid tool call rate as a metric.
- The eval and CLI key lives in `.env.local` at the repo root (gitignored; template in `.env.example`). It is separate from the key users enter in the extension, which lives only in `chrome.storage.local`. `src/` must never read `.env.local`: `tests/env-isolation.test.ts` and the postbuild `check-bundle` enforce this.

## Commands

- `npm run build`: build into `dist/` (load unpacked from there), then run the bundle check
- `npm test` / `npx tsc --noEmit`: unit tests / type-check
- `npm run analyze-one -- <posting.txt> <resume.txt> [--prompt v2]`: key from env or `.env.local`
- `npm run eval`: offline eval against `eval/fixtures` (planned)
