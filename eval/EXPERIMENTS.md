# Experiments

Newest first. Each entry: date, what was compared, setup, results, observations, decision.

## 2026-11-16: v1 vs v2, first live run

- **Compared:** prompt v1 (baseline) vs v2 (adds `yearsRequired`, `hardGates`)
- **Model:** `claude-sonnet-5-5`
- **Setup:** one run per prompt on `samples/posting.txt` and `samples/resume.txt` (fictional), via `npm run analyze-one`
- **Artifacts:** `eval/examples/` (committed); `eval/runs/2026-11-16-first-live/` (local)

| | v1 | v2 |
|---|---|---|
| Model | `claude-sonnet-5-5` | `claude-sonnet-5-5` |
| Attempts | 1 | 1 |
| Validation | passed | passed |
| Latency | 15.9 s | 19.9 s |
| Input tokens, uncached | 512 | 512 |
| Cache write tokens | 1,402 | 1,551 |
| Cache read tokens | 0 | 0 |
| Output tokens | 2,376 | 2,884 |
| Score / recommendation | 8 / apply | 8 / apply |
| `yearsRequired` | (not in v1) | 6 |
| `hardGates` | (not in v1) | "Must be authorized to work in the US; no visa sponsorship offered" |

**Observations**

1. Requirement priorities shifted between runs: v1 labeled mentoring and the event-sourced ledger as required, v2 labeled both as preferred.
2. v2 produced 21% more output tokens and took 25% longer.
3. One v2 red flag restates the hard gate instead of flagging a risk: "No sponsorship is offered. This is not a problem for Jordan as a US citizen."

**Decision and why:** No decision. One run per prompt is not evidence. Observations become eval metrics.
