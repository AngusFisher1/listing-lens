<p align="center">
  <img src="docs/banner.svg" alt="Listing Lens: see how you fit before you apply" width="100%">
</p>

<p align="center">
  <img alt="Chrome Manifest V3" src="https://img.shields.io/badge/Chrome-Manifest%20V3-4f46e5?style=flat-square&logo=googlechrome&logoColor=white">
  <img alt="Powered by Claude" src="https://img.shields.io/badge/Powered%20by-Claude-a855f7?style=flat-square">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&logo=typescript&logoColor=white">
  <img alt="React 18" src="https://img.shields.io/badge/React-18-149eca?style=flat-square&logo=react&logoColor=white">
  <img alt="No backend" src="https://img.shields.io/badge/backend-none-10b981?style=flat-square">
</p>

<p align="center">
  <b>Open a job posting. Click once. Find out if you should apply, what's missing, and how to pitch yourself.</b>
</p>

---

## See it in action

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/demo-analyze.gif" alt="Analyzing a posting: read the page, check the text, get a scored verdict" width="320"><br>
      <sub><b>One click to a verdict.</b> Read the page, check the text, get a score.</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/demo-chat.gif" alt="Asking a follow-up question and watching the answer stream in" width="320"><br>
      <sub><b>Then keep asking.</b> The chat already knows the posting, your resume, and the analysis.</sub>
    </td>
  </tr>
</table>

## What you get

<table>
  <tr>
    <td width="33%" valign="top">
      <h3>A clear verdict</h3>
      A 1 to 10 fit score, an <b>Apply</b>, <b>Stretch</b>, or <b>Skip</b> call, and a short summary in plain language.
    </td>
    <td width="33%" valign="top">
      <h3>Gaps first</h3>
      Every key requirement is checked against your resume, sorted so the things you can act on come first: experience gaps, then things your resume doesn't show yet.
    </td>
    <td width="33%" valign="top">
      <h3>What to do next</h3>
      Tailoring moves for your resume, overclaim risks to avoid, red flags in the posting, and questions to ask the recruiter.
    </td>
  </tr>
  <tr>
    <td width="33%" valign="top">
      <h3>Follow-up chat</h3>
      Ask for rewritten bullets, a cover letter opening, or how to handle a gap. Answers stream in, and you can stop them any time.
    </td>
    <td width="33%" valign="top">
      <h3>History and export</h3>
      Every analysis is saved with its chat. Search and filter by verdict, copy a row into a spreadsheet, or export everything as CSV.
    </td>
    <td width="33%" valign="top">
      <h3>Private by design</h3>
      No account and no server. Your key, resume, and history stay in your browser. The only network call goes to Anthropic.
    </td>
  </tr>
</table>

## How it works

<p align="center">
  <img src="docs/how-it-works.svg" alt="Four steps: read the posting, check the text, Claude analyzes, get the verdict" width="100%">
</p>

## A closer look

<table>
  <tr>
    <td align="center"><img src="docs/screen-welcome.png" alt="Welcome screen with recent analyses" width="250"><br><sub>Start from any posting</sub></td>
    <td align="center"><img src="docs/screen-requirements.png" alt="Requirements card with match bar and gaps first" width="250"><br><sub>Requirements, gaps first</sub></td>
    <td align="center"><img src="docs/screen-dark.png" alt="The report in dark mode" width="250"><br><sub>Follows your dark mode</sub></td>
  </tr>
</table>

<p align="center">
  <img src="docs/screen-history.png" alt="History with search, verdict filters, and score rings" width="320">
  &nbsp;&nbsp;
  <img src="docs/screen-settings.png" alt="Settings page with API key, model choice, and resume" width="440">
</p>

---

## Get started in 2 minutes

You need Chrome (or another Chromium browser such as Edge), Node 20 or newer, and an Anthropic API key (create one in the Anthropic Console).

**1. Build it**

```bash
npm install
```

```bash
npm run build
```

**2. Load it into Chrome**

1. Go to `chrome://extensions` (or `edge://extensions`).
2. Turn on **Developer mode** in the top right.
3. Click **Load unpacked** and pick the `dist/` folder.
4. Pin Listing Lens to the toolbar so it's one click away.

**3. Set it up**

Click the toolbar icon to open the side panel, then click the gear icon. Paste your API key, pick a model, and paste your resume as plain text. That's it.

**4. Use it**

Open a job posting and click **Analyze this page**. On a site Listing Lens hasn't read before, Chrome asks for permission once. If a page won't read cleanly, use **Paste a posting instead**.

### Works best on

| Site | How it reads the posting |
|---|---|
| LinkedIn Jobs | Dedicated extractor |
| Greenhouse | Dedicated extractor, including boards embedded on company sites |
| Lever | Dedicated extractor, including embeds |
| Ashby | Dedicated extractor |
| Workday | Dedicated extractor (any tenant) |
| Indeed | Dedicated extractor |
| Anything else | [Readability](https://github.com/mozilla/readability), the engine behind Firefox Reader View |

## Privacy

- **Your API key** is stored in `chrome.storage.local` and is only ever sent to `api.anthropic.com`. It never touches a web page, a log, or an error message.
- **Your resume and history** stay in your browser's extension storage.
- **Page access** is used only when you click Analyze, and only to read that tab.
- **There is no backend**, no analytics, and no account.

## FAQ

<details>
<summary><b>What does it cost?</b></summary>
<br>
You pay Anthropic directly for the tokens you use with your own key. A typical analysis is a few thousand tokens. Pick Haiku in Settings for the cheapest runs or Opus for the most thorough ones.
</details>

<details>
<summary><b>Which model should I use?</b></summary>
<br>
Claude Sonnet 5.5 is the default and the best balance of depth and speed. Opus 5.5 is more thorough and slower. Haiku 5.5 is fastest. You can also enter any model ID your key can use.
</details>

<details>
<summary><b>The posting came out wrong or cut off. What now?</b></summary>
<br>
The preview step shows exactly what Claude will read, so you can fix it before anything is sent. Trim stray text, click the refresh icon to read the page again, or paste the posting yourself.
</details>

<details>
<summary><b>Can I use it in Edge or Brave?</b></summary>
<br>
Yes. Any Chromium browser with side panel support works. Load the same <code>dist/</code> folder the same way.
</details>

---

## For developers

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Runs the side panel and settings page in a normal browser tab with Chrome and Anthropic mocked. Open `http://localhost:5180/dev/sidepanel.html`. |
| `npm run build` | Builds the extension into `dist/`, then checks the bundle never references `.env.local` or anything key-shaped. |
| `npm test` | Unit tests (Vitest and jsdom), including frozen snapshots of the v1 prompt. |
| `npx tsc --noEmit` | Type-checks the extension source. Add `-p tsconfig.test.json` to include tests and scripts. |
| `npm run analyze-one -- <posting.txt> <resume.txt>` | Runs one analysis from the command line. Reads `ANTHROPIC_API_KEY` from your environment or `.env.local`. |
| `npm run label` | Opens the local labeling tool for the eval golden set. |
| `npm run import-postings -- <folder>` | Imports `.txt` or `.md` postings into the eval fixtures, with boilerplate stripped. |

### The dev harness

`npm run dev` serves `dev/sidepanel.html` and `dev/options.html`, which fake `chrome.*` and the Anthropic API with canned data, so you can work on the UI without loading the extension. Add flags to the URL to reach specific states:

| Flag | Shows |
|---|---|
| `?reset` | Fresh demo data |
| `?empty` | No saved analyses |
| `?nokey`, `?noresume` | The setup checklist |
| `?noperm` | The site permission prompt |
| `?fail` | An API error |
| `?slow=8000` | A slower analysis, in milliseconds |
| `?still` | Animations off, for screenshots |

### Project layout

```
src/
  prompts/     versioned prompts; v1 is frozen as the eval baseline
  core/        Node-safe analysis, chat, validation (no chrome.*, no DOM)
  ui/          design tokens and shared components
  sidepanel/   the side panel (React)
  options/     the settings page (React)
  extract/     in-page extractors, one per site, plus a generic fallback
  lib/         storage, client, export, markdown
eval/          golden set, labeling tool, experiment log
scripts/       CLI tools (Node only)
dev/           browser harness for UI work
docs/          README images
```

### Evals

Prompt and model changes are gated by an offline eval against a hand-labeled golden set of real postings and fictional personas. The labeling tool makes that fast:

<p align="center">
  <img src="docs/screen-labeling.png" alt="The labeling tool: posting text with highlights on the left, label form on the right" width="720">
</p>

See [eval/README.md](eval/README.md) for the scorecard and [eval/LABELING.md](eval/LABELING.md) for the labeling rules.

### Fixing a site extractor

Each supported site has its own extractor in [`src/extract/`](src/extract/): a pure function that takes a `Document` and returns an `ExtractedListing`. To fix a broken selector, edit the file, run `npm test` (the extractor tests use jsdom fixtures, no browser needed), rebuild, and click reload on the extension card in `chrome://extensions`.

### Export columns

TSV and CSV columns are defined by `EXPORT_COLUMNS` in [`src/types.ts`](src/types.ts). Each name must match a key in `sessionToRow` in [`src/lib/export.ts`](src/lib/export.ts). Current order: `date`, `company`, `role`, `location`, `work_arrangement`, `compensation`, `fit_score`, `recommendation`, `url`, `summary`.

### Build outputs

| Config | Output | Notes |
|---|---|---|
| `vite.config.ts` | `sidepanel.html`, `options.html`, assets | React apps; Inter is bundled locally |
| `vite.sw.config.ts` | `service-worker.js` | ESM, no code splitting |
| `vite.extract.config.ts` | `extract-bundle.js` | IIFE that sets `window.__llExtract` |

## License

MIT. See [LICENSE](LICENSE).
