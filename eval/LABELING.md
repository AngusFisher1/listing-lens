# Labeling guide

Labels are the answer key for `npm run eval`. Label carefully and consistently: the eval can only be as good as these files. Items marked **TODO** are calls only you can make. Decide each one, write the rule here, and then apply it everywhere.

Run the tool with `npm run label` (see [README.md](README.md) for layout).

## Order of work

1. **Postings first, blind to personas.** Posting labels describe the posting itself, not anyone's fit.
2. **Cases second.** One case per posting and persona pair.
3. Use **Skip** when unsure. Come back after you have labeled a few others; consistency matters more than speed.

## Posting labels

### `yearsRequired` (number or null)
The minimum years of experience the posting **requires**.
- "5+ years of product management experience" (in a requirements list): `5`
- "3 to 5 years": `3` (the minimum)
- No years stated anywhere: `null`
- **TODO:** "5+ years preferred" or "ideally 5 years": `5` or `null`?
- **TODO:** Several numbers ("7 years overall, 3 in product"): the larger, the role-specific one, or the overall one?
- **TODO:** Years only implied by the title (Senior, Staff): always `null`, or never?

### `hardGates` (string array)
Requirements that **disqualify** a candidate who lacks them, no matter how strong the rest of the profile is. Write each one as a short phrase in your own words, such as "US work authorization, no sponsorship".
- Usually gates: work authorization or no sponsorship, security clearance, a required license or certification, a degree with no "or equivalent experience" alternative, a location or on-site requirement that is stated as mandatory.
- Usually not gates: preferred qualifications, "nice to have" items, degrees with "or equivalent experience", tool familiarity.
- **TODO:** Does "5+ years preferred" ever count as a gate? (Suggested: no. Preferred is never a gate.)
- **TODO:** Is a hybrid or on-site schedule a gate, or only when the posting says relocation is required or remote is not possible?
- **TODO:** Is "required: N years" a gate on top of `yearsRequired`, or does `yearsRequired` cover it and stay out of `hardGates`?
- Empty array if there are none.

### `keyRequirements` (3 to 6 items)
The requirements that matter most to whether someone gets the job. Do **not** list every line of the posting.
- `text`: a short paraphrase, such as "Shipped LLM-powered features to production".
- `priority`: `required` or `preferred`, as the posting frames it.
- **TODO:** A line under a "Requirements" heading with no qualifier: always `required`?
- **TODO:** Duties in "What you'll do" that imply a skill (for example "mentor two PMs"): include as a requirement, and with which priority?
- **TODO:** How to pick when there are more than 6 candidates: posting order, emphasis (repeated, bolded, in the title), or your judgment of what a hiring manager screens on?

## Case labels

### `recommendation`
- `apply`: a credible candidate. Meets every hard gate and most key requirements. Gaps are things a resume rewrite or a cover letter can address.
- `stretch`: worth applying with a clear story. Meets every hard gate but misses one or two key requirements, or is a level below.
- `skip`: fails a hard gate, or misses several key requirements, or is two or more levels away.
- **TODO:** If the persona fails a hard gate, is it always `skip`, even if everything else is a strong match?
- **TODO:** Level mismatch upward (overqualified): `stretch` or `skip`?

### `scoreRange` ([low, high] on 1 to 10)
The range of `fit_score` values you would accept as correct.
- **TODO:** Maximum width. (Suggested: 3, for example `[6, 8]`.)
- **TODO:** Should ranges line up with recommendations, for example apply 7 to 10, stretch 4 to 7, skip 1 to 4?

### `topGap` (string or null)
The single most important gap between this persona and this posting, in a short phrase, such as "No people management experience". Use `null` only if there is no meaningful gap.

### `notes`
Anything that would help a future you, or an eval disagreement, make sense. For example: "Close call between apply and stretch. Years are borderline."

## Data rules
- Personas are fictional. Never label against a real resume, including your own.
- Postings may be real, public job ads. Remove names of individual people (recruiters, hiring managers) before import.
- **TODO:** Should real postings be committed to the repo, or should `eval/fixtures/postings/` stay local like `eval/runs/`?
