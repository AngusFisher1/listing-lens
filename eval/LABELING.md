# Labeling guide

Labels are the answer key for `npm run eval`. Label carefully and consistently: the eval can only be as good as these files. Rules marked **(enforced)** are checked by the loader and the labeling tool; the rest depend on you.

Run the tool with `npm run label` (see [README.md](README.md) for layout).

## Order of work

1. **Postings first, blind to personas.** Posting labels describe the posting itself, not anyone's fit.
2. **Cases second.** One case per posting and persona pair.
3. Use **Skip** when unsure. Come back after you have labeled a few others; consistency matters more than speed.

## Posting labels

### `yearsRequired` (number or null)
The minimum years of experience the posting asks for.
- "5+ years of product management experience": `5`
- "3 to 5 years": `3` (the minimum)
- "5+ years preferred" or "ideally 5 years": `5`. The preferred status is captured by a key requirement with priority `preferred`.
- Several numbers ("7 years overall, 3 in product"): record the role-specific number (`3`). If the overall number is stated as required, add it as its own key requirement.
- Years implied only by the title (Senior, Staff): always `null`. Put the implied level in the case `notes`.
- No years stated anywhere: `null`.

### `hardGates` (string array)
Requirements that **disqualify** a candidate who lacks them, no matter how strong the rest of the profile is. Write each one as a short phrase in your own words.
- Gates: work authorization or no sponsorship, security clearance, a required license or certification, a degree with no "or equivalent experience" alternative.
- Location is a gate when the posting states an on-site requirement, or a hybrid schedule with a set number of office days in a named location. Write it like "Hybrid, 3 days a week in Chicago" or "On-site in Austin".
- Location is not a gate for "Remote", "remote with optional office", or "flexible".
- Preferred qualifications are never a gate, including preferred years.
- Required years stay in `yearsRequired` only, never in `hardGates`. No double counting.
- Empty array if there are none.

### `keyRequirements` (3 to 6 items, enforced)
The requirements that matter most to whether someone gets the job. Do **not** list every line of the posting.
- `text`: a short paraphrase, such as "Shipped LLM-powered features to production".
- `priority`: `required` or `preferred`.
- A line under a Requirements or Qualifications heading with no qualifier is `required`.
- A duty in "What you'll do" that implies a skill (for example "mentor two PMs" or "lead the ledger migration") is included and is `required`.
- When there are more than 6 candidates, pick what a hiring manager would screen on first. Break ties by emphasis (in the title, repeated, or bolded), then by posting order.

## Case labels

### `recommendation`
- `apply`: a credible candidate. Meets every hard gate and most key requirements. Gaps are things a resume rewrite or a cover letter can address.
- `stretch`: worth applying with a clear story. Meets every hard gate but misses one or two key requirements, or is a level below.
- `skip`: misses several key requirements, or is two or more levels below.
- A persona that fails **any** hard gate is always `skip`, no matter how strong the rest is. Check each gate against the persona's Location and work authorization lines.
- Overqualified by one level: `stretch`. Overqualified by two or more levels: `skip`.

### `scoreRange` ([low, high] on 1 to 10)
The range of `fit_score` values you would accept as correct.
- Maximum width is 3 values, for example `[6, 8]` **(enforced: high minus low is at most 2)**.
- Ranges follow the recommendation bands: apply 7 to 10, stretch 4 to 7, skip 1 to 4.
- A range can touch the edge of the adjacent band but not cross into the band two away **(enforced: apply needs low of 5 or more; skip needs high of 6 or less)**.

### `topGap` (string or null)
The single most important gap between this persona and this posting, in a short phrase, such as "No people management experience". Use `null` only if there is no meaningful gap.

### `notes`
Anything that would help a future you, or an eval disagreement, make sense. Record the implied level here when the title implies seniority but no years are stated. For example: "Title implies Senior. Close call between apply and stretch."

## Data rules
- Personas are fictional. Never label against a real resume, including your own.
- Postings may be real, public job ads. Remove names of individual people (recruiters, hiring managers) before import.
- Real postings are committed while the repo is private. Before the repo goes public, move `eval/fixtures/postings/` out of git or replace the postings with paraphrased versions.
