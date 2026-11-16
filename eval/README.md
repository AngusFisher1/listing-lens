# Eval

Offline evaluation for prompt and model changes. A prompt or model change merges only if `npm run eval` shows it matches or beats the current default on the shared metrics. Log every comparison in [EXPERIMENTS.md](EXPERIMENTS.md).

## Layout

- `fixtures/postings/<id>.json`: posting text plus posting-level labels
- `fixtures/personas/<id>.md`: fictional resumes
- `fixtures/cases/<postingId>__<personaId>.json`: pair-level labels
- `lib/`: fixture schemas, loader, posting cleanup
- `label/`: the local labeling page (`npm run label`)
- `examples/`: committed outputs from fictional samples
- `runs/`: local run outputs (gitignored)

How to label: [LABELING.md](LABELING.md).

Stored fixture text is canonical. It has boilerplate (EEO, benefits, hiring notices) stripped, while the extension sends full page text, so eval input is slightly cleaner than production input.

## Scorecard (planned)

Shared metrics, reported per prompt version. v2 becomes the default only if it matches or beats v1.

1. Recommendation agreement: apply/stretch/skip vs the case label
2. Valid tool call rate: share of analyses that return a `record_fit_analysis` call passing validation
3. Requirement priority agreement: share of requirements whose required/preferred matches the label
4. Priority consistency: across 3 runs per case, share of requirements whose priority is stable
5. Hard gate leakage (v2 only): any `red_flags` item restating a `hardGates` item is a defect
6. Output tokens and latency per analysis

## TODO

- Gate lint: flag any `apply` or `stretch` case where the persona plausibly fails one of the posting's `hardGates` (location, work authorization, clearance, license, degree). LABELING.md says a failed gate is always `skip`, but the loader cannot check it because it means comparing persona text with gate text.
