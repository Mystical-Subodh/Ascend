# [Google Drive Demo Video — WATCH THE 4-MINUTE WALKTHROUGH](https://drive.google.com/file/d/REPLACE_WITH_GOOGLE_DRIVE_FILE_ID/view?usp=sharing)

# ASCEND — Adaptive Career Strategy & Execution HUD

> Replace the link above with the shareable Google Drive video URL before submission. The recording script is in [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md).

## 1. Overview and problem alignment

**Problem.** Students and early-career learners rarely lack ambition; they lack a trustworthy next step. Generic advice ignores their background, constraints, interests, finances, and conflicting goals. The result is scattered learning, unfinished portfolios, and decisions made by guesswork.

**ASCEND** converts a learner's evidence into a living strategy system: an adaptive diagnostic, role-fit matching, weighted skill-gap inspection, a phased quest roadmap, what-if opportunity simulation, interview prep, and a mentor link. It is built for the people represented in the three one-click demo personas:

- A low-clarity B.Tech CSE student exploring AI.
- A UI/UX learner balancing freelance, product, and multi-interest ambitions.
- A final-year ECE student pivoting to software/AI under financial constraints and an M.Tech-vs-job decision.

**Alignment.** The product does not just describe careers; it operationalizes them. Every insight is tied to a visible next action, every completed quest updates XP/rank, and every recommendation can be inspected, challenged, or replayed through the simulator. The HUD makes the reasoning legible instead of hiding it behind a chat box.

**Decision logic.** See [docs/LOGIC.md](docs/LOGIC.md) for the scoring, rank, gap-weighting, and roadmap rules.

## 2. Architecture

```mermaid
flowchart TD
  subgraph Browser["Browser / HUD"]
    UI["Next.js App Router pages<br/>Command Hub, Careers, Roadmap,<br/>Opportunities, Awakening, Mentor"]
    Store["Zustand HUD store<br/>activeUserId + localStorage<br/>ascend_active_user_id"]
    UI <--> Store
  end

  subgraph Server["ASCEND core"]
    API["API route handlers<br/>/api/health<br/>/api/profile<br/>/api/roadmap/task/complete"]
    Engine["Deterministic engine<br/>diagnostic, role fit, weighted gaps,<br/>XP/rank, roadmap, simulation"]
    AI["AI provider adapter<br/>schema-validated structured output<br/>retry + deterministic fallback"]
    API --> Engine
    Engine --> AI
  end

  subgraph Data["Local data"]
    DB[("SQLite via Prisma<br/>profiles, quests, roadmaps")]
    Seed["Seeded demo personas<br/>Aarav, Meera, Rohan"]
    Seed --> DB
  end

  Store -->|"fetch with cache: no-store"| API
  API --> DB
  Store -->|"persist / restore / 404 fallback"| Browser
  AI -->|"configured provider"| External["External LLM API"]
  AI -->|"mock or invalid response"| Fallback["Local deterministic fallback"]
```

The client store restores `activeUserId` from `window.localStorage` under `ascend_active_user_id` inside try/catch guards. If a stored id returns 404, the store clears it and retries `/api/profile`, so a deleted temp profile never bricks the HUD. All negotiation stays behind server-side API routes; no provider key is exposed to the browser.

## 3. One-click demo personas

Open the Command Hub and use the **Aarav**, **Meera**, and **Rohan** buttons. Each switch is a single click and replaces the active HUD context.

| Persona | One-click story | What to show the judge |
| --- | --- | --- |
| **Aarav** — B.Tech CSE 2nd year, low goal clarity, AI/ML curiosity, Python + hackathons, strong Grade 8 drawing signal | "I do not know if AI/ML is right for me." | Adaptive diagnostic placement, Past → Checkpoint → Future timeline, internship/upskill track split, AI/ML and AI product role matches. |
| **Meera** — UI/UX learner, freelance + product ambitions, multi-interest, portfolio focus | "I want design, freelance, and product options without losing focus." | Multi-Interest Track Splitter, Primary vs Secondary/Hobby, portfolio-driven roadmap, UI/UX and indie-builder matches. |
| **Rohan** — final-year ECE, full-stack/AI pivot, constrained finances, job vs M.Tech | "I need employability and a financially realistic decision." | ROI-aware track split, weighted gap inspector, What-If Simulator with financial-band opt-in, `Not financial advice` disclaimer. |

After switching, reload the page: the active persona is restored from `ascend_active_user_id`. This is also covered by the Playwright suite.

## 4. Mandatory AI Tools APIs Models and Third-Party Services Disclosure

| Category | Tool / service | API or integration | Model(s) | Where used | Data / disclosure |
| --- | --- | --- | --- | --- | --- |
| AI provider | Google Gemini | `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` | `gemini-2.0-flash` | Structured generation for diagnostic questions, career insight, gap commentary, simulator narrative, interview prep, mentor replies; `roadmapEnrichment` is defined in the adapter but not yet wired to a route | Prompt payload only; key from `GEMINI_API_KEY`; never logged or sent to the browser |
| AI provider | OpenAI | `https://api.openai.com/v1/chat/completions` | `gpt-4o-mini` | Same structured AI operations | Prompt payload only; key from `OPENAI_API_KEY` |
| AI provider | Anthropic | `https://api.anthropic.com/v1/messages` | `claude-3-5-haiku-latest` | Same structured AI operations | Prompt payload only; key from `ANTHROPIC_API_KEY` |
| AI provider | OpenRouter | `https://openrouter.ai/api/v1/chat/completions` | `openai/gpt-4o-mini` | Same structured AI operations | Prompt payload plus `HTTP-Referer: https://ascend.local` and `X-Title: ASCEND`; key from `OPENROUTER_API_KEY` |
| AI provider | Groq | `https://api.groq.com/openai/v1/chat/completions` | `llama-3.3-70b-versatile` | Same structured AI operations | Prompt payload only; key from `GROQ_API_KEY` |
| AI fallback | Local deterministic fallback | No external API, selected with `LLM_PROVIDER=mock` or when a live call fails | `none` | Keeps the demo complete and schema-valid without keys or during provider outages | No external data leaves the machine |
| Validation | Zod | In-process schema validation | n/a | Validates every structured AI result; invalid live output triggers one corrective retry, then fallback | Local only |
| Framework | Next.js / React / TypeScript | App Router, server route handlers | n/a | UI and API layer | Local only |
| State / UI | Zustand, Framer Motion, Recharts, Lucide, Tailwind CSS | Client libraries | n/a | HUD state, motion, radar charts, icons, styling | Local only |
| Persistence | Prisma + SQLite | Local database via `DATABASE_URL` | n/a | Seeded personas, profiles, quests, roadmaps | Local file only; `.db` files must stay gitignored |
| Testing | Vitest + Playwright | Unit and browser automation | n/a | Verification and demo regression suite | Local only |
| Reserved job APIs | Adzuna / JSearch | `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`, `JSEARCH_API_KEY` in `.env.example` | n/a | Reserved placeholders only; no live job search call is implemented in this build | The jobs shown in the app are clearly labeled sample catalog records |
| Demo hosting | Google Drive | Shareable video link at the top of this README | n/a | Judge demo video | Public only if the link is intentionally shared |
| Workspace | OneDrive | Local synced development folder | n/a | Source workspace; clean `.next` before builds | No secrets or databases should be synced/committed |

Provider selection is controlled by `LLM_PROVIDER`; model override by `LLM_MODEL`. If a provider is not configured, ASCEND runs in deterministic mock mode and the health endpoint reports the active status. AI output is advisory, not financial, medical, legal, or employment advice.

## 5. Setup

```bash
npm install
```

1. Create a local `.env` file from the provided example and fill in only what you need:

   ```bash
   cp .env.example .env        # macOS/Linux
   copy .env.example .env      # Windows cmd
   ```

   `DATABASE_URL=file:./dev.db` is prefilled in `.env.example`, so `npm run db:push` works immediately after copying.

   Typical keys: `DATABASE_URL`, `LLM_PROVIDER`, `LLM_MODEL`, and one matching provider key from the disclosure table.

2. **Never commit `.env`.** Confirm `.gitignore` contains at least:

   ```gitignore
   .env
   .env.*
   !.env.example
   prisma/*.db*
   dev.db*
   .next/
   node_modules/
   playwright-report/
   test-results/
   *.tsbuildinfo
   ```

3. If you accidentally stage a secret or database file, unstage it before committing:

   ```bash
   git restore --staged .env path/to/file.db
   ```

4. Prepare the database:

   ```bash
   npm run db:push
   npm run db:seed
   ```

5. Start the app:

   ```bash
   npm run dev
   ```

   Open `http://localhost:3000`.

`.env` is read only by the server process. The browser receives only provider status, never a key.

## 6. Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local Next.js development server |
| `npm run db:push` | Apply the Prisma schema to SQLite |
| `npm run db:seed` | Seed the three one-click demo personas and baseline data |
| `npm run typecheck` | TypeScript no-emit check |
| `npm run lint` | ESLint / Next.js lint |
| `npm test` | Vitest unit tests |
| `npm run test:e2e` | Playwright end-to-end suite |
| `npx playwright test --reporter=line` | Playwright with compact CI-style reporting |
| `npm run build` | Production build |
| `npm start` | Serve the production build |

### OneDrive clean-build note

OneDrive sync can leave stale `.next` artifacts. Remove it before every production build:

```bat
rmdir /s /q .next
npm run build
```

PowerShell equivalent:

```powershell
Remove-Item -Recurse -Force .next
npm run build
```

## 7. Judge quick path

1. Watch the video at the top, or run `npm run dev`.
2. Click **Aarav** → inspect Command Hub, dual radar, and timeline.
3. Open **Careers** → inspect track splitter, weighted gaps, and market note.
4. Open **Roadmap** → complete one quest and watch XP/rank update.
5. Open **Opportunities** → run the What-If Simulator and generate interview prep.
6. Click **Meera**, then **Rohan** → show the same system adapting to different constraints.
7. Reload → show `ascend_active_user_id` restoring the active user.
8. Point to the disclosure table and [docs/LOGIC.md](docs/LOGIC.md).

Full timed narration is in [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md).
