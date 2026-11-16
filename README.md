# Listing Lens

A personal Chrome extension that analyzes job listings with Claude. Extracts listing text from the active tab, sends it to the Anthropic API with your resume, and returns a structured fit assessment. Supports follow-up chat, history, and TSV/CSV export.

No backend — all API calls go directly from your browser to `api.anthropic.com` using your own key.

---

## Install

```
npm install
npm run build
```

Then load the extension:

1. Open Chrome → `chrome://extensions`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked**
4. Select the `dist/` folder in this repo

Click the Listing Lens icon in the toolbar to open the side panel. On first use, open Settings (⚙) and paste your Anthropic API key and resume.

---

## Usage

1. Navigate to a job listing (LinkedIn, Greenhouse, Lever, Ashby, Workday, Indeed, or any site).
2. Click **Analyze this listing** in the side panel.
3. Review the extracted text in the preview, then click **Analyze**.
4. Read the fit assessment, then ask follow-up questions in the chat box.
5. Switch to the **History** tab to browse past analyses, copy rows as TSV, or export all as CSV.

If the extension doesn't have permission for the current site, a **Grant access to this site** button will appear — click it once to grant, and the extraction retries automatically.

For sites that don't extract cleanly, use **Paste instead** to paste the listing text manually.

---

## Updating site selectors

Each supported site has its own extractor in [`src/extract/`](src/extract/). Each extractor exports a single async function that takes a `Document` and returns an `ExtractedListing`.

| File | Site |
|---|---|
| `linkedin.ts` | LinkedIn Jobs |
| `greenhouse.ts` | Greenhouse boards |
| `lever.ts` | Lever job pages |
| `ashby.ts` | Ashby HQ |
| `workday.ts` | Workday (any tenant) |
| `indeed.ts` | Indeed |
| `generic.ts` | All other sites (uses @mozilla/readability) |

To fix a broken selector, edit the relevant file, update the CSS selector or `data-automation-id` attribute, run `npm test` to verify the extractor tests still pass, then rebuild with `npm run build` and reload the extension in `chrome://extensions`.

Extractor unit tests live in [`tests/extract.test.ts`](tests/extract.test.ts) and use jsdom fixtures — no browser required.

---

## Export columns

The columns in TSV row copy and CSV export are defined in [`src/types.ts`](src/types.ts) as `EXPORT_COLUMNS`. Reorder or add columns there; each column name must match a key in the `sessionToRow` function in [`src/lib/export.ts`](src/lib/export.ts).

Current columns (in order): `date`, `company`, `role`, `location`, `work_arrangement`, `compensation`, `fit_score`, `recommendation`, `url`, `summary`.

---

## Settings

| Setting | Description |
|---|---|
| API key | Your Anthropic API key (`sk-ant-…`). Stored in `chrome.storage.local`, never sent anywhere except `api.anthropic.com`. |
| Model | Claude model to use (default: `claude-sonnet-5-5`). |
| Resume | Paste your full resume. Sent as a system prompt block with prompt caching enabled. |
| Custom instructions | Extra instructions appended to every prompt (e.g. "I prefer remote roles" or "Focus on Python skills"). |

---

## Development

```
npm test              # run all unit tests (Vitest + jsdom)
npm run build         # build all three bundles to dist/
npx tsc --noEmit      # type-check extension source
npx tsc --noEmit --project tsconfig.test.json  # type-check tests
```

Three separate Vite configs handle the build:

| Config | Output | Notes |
|---|---|---|
| `vite.config.ts` | `sidepanel.html`, `options.html` + assets | React apps |
| `vite.sw.config.ts` | `service-worker.js` | ESM, no code splitting |
| `vite.extract.config.ts` | `extract-bundle.js` | IIFE; sets `window.__llExtract` |
