# First live run, 2026-11-16

Inputs: `samples/posting.txt` and `samples/resume.txt` (fictional). Command: `npm run analyze-one -- samples/posting.txt samples/resume.txt --prompt <v>`. One run per prompt version.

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

Cache reads are zero because each run was the first with its exact prefix. The tool schema is part of the cached prefix, so v2 cannot reuse v1's cache entry.

Outputs: `out-v1.json`, `out-v2.json`.
