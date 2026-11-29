# ASCEND 4-Minute Judge Demo Script

Use this while recording the Google Drive demo video linked at the top of `README.md`. Record at 1440×900 or higher, enable browser notifications when prompted, and keep the cursor slow and deliberate.

## Before recording

```bash
npm run db:seed
npm run dev
```

Open `http://localhost:3000`, clear site data for the origin once, then reload so the first frame shows a clean cold start. Keep `README.md` and `docs/LOGIC.md` open in background tabs for the documentation segment.

## Scoring-dimension coverage map

| Dimension | Timecode | Visible proof |
| --- | --- | --- |
| Problem alignment and target-user empathy | 0:00–0:20 | Names the real learner constraint before showing product |
| Functionality and completeness | 0:20–2:40 | Command Hub, Careers, Roadmap, Opportunities all exercised live |
| AI integration and output quality | 1:20–2:40 | Market note, gap commentary, simulator narrative, interview prep |
| Logic, explainability, and personalization | 1:20–1:50 and 2:40–3:25 | Track splitter, weighted gaps, three contrasting personas |
| UX, interaction design, and polish | 0:45–1:20 | Dual radar toggle, timeline, toasts, aria-pressed persona buttons |
| Technical architecture and data integrity | 0:20–0:45 and 3:25–3:42 | localStorage restore, API-backed state, Mermaid architecture link |
| Safety, honesty, and disclosure | 1:50–2:15 and 3:25–3:42 | `Not financial advice`, mock fallback, disclosure table, gitignore |
| Verification and reliability | 3:42–3:55 | Typecheck, lint, unit, E2E, clean-build commands named on screen |
| Presentation clarity and close | 3:55–4:00 | One-sentence outcome and video/README handoff |

### Engine scoring dimensions (same run, no extra footage)

| Scoring dimension | Timecode | On-screen cue / narration |
| --- | --- | --- |
| Self-rating cap at 40; calibration gap over 30 drops self weight to 0.10 | 0:45–1:20 | On the radar card, point to Aarav's calibration warning (self 75 vs assessed 40 ML). |
| Certificate tiers 1.0 / 0.7 / 0.3, log returns, 30-point evidence cap, dedupe | 1:20–1:50 and 3:05–3:25 | Point to verified AWS/Coursera credentials; on Rohan, note the duplicate AWS certificate is counted once. |
| Comprehension rate, 3–120s clamp, correct-only speed bonus, 0.75x/1.0x/1.25x pacing | 0:00–0:20 and 0:20–0:45 | Point to the HUD comprehension chip and say the placement used seeded timed attempts; mention `/awakening` for the live diagnostic. |
| Latent affinity signals with recency decay (drawing, C, typing) | 0:45–1:20 | Point to Grade 8 Drawing & Art and C course on the Past → Checkpoint → Future timeline; label them inferred, not verified. |
| Not-sure discovery and Primary 70% / Secondary 30% / freelance opt-in | 0:20–0:45 and 2:40–3:05 | Aarav shows discovery tracks; Meera shows the track splitter and freelance modifier. |
| Directional Alignment separate from Magnitude Skill Readiness | 1:20–1:50 | Point to the two distinct bars in Top role matches and never call cosine alignment "percent ready". |
| Weighted gap severity and hours, gated by pacing | 1:20–1:50 | Point to Weighted Skill Gap Inspector and say hours are scaled by the pacing multiplier. |
| Feasibility check and 35 h/week burnout guard | 1:50–2:15 and 2:15–2:40 | Point to Feasibility & Pacing and to the simulation's weekly-hours input. |
| Cumulative XP curve, placement XP, idempotent events, 300 XP/day cap, ranks E–S | 1:50–2:15 | Complete one quest; point to the XP toast, rank chip, and `Done` state; replaying the same quest does not double-award. |
| Catalog-ID grounding, opt-in coarse financial bands, advisory-only disclaimer | 2:15–2:40 and 3:25–3:42 | Show `roleId:` chips in interview prep, the financial opt-in, and `Not financial advice`. |
| Ethics: Gentle / Standard / Hardcore voice and mute toggle | 3:25–3:42 | Click intensity buttons and mute in the shell; emphasize the scores do not change. |
| Persistence and stale-id recovery | 0:20–0:45 | Show `ascend_active_user_id` in Local Storage, reload, then set a bogus id and reload to see the default profile restored. |

## Timed recording script

### 0:00–0:20 — Hook and problem alignment

**Say:** "Students and early-career learners do not need another generic career blog. They need a defensible next move built from their actual background, constraints, and interests. This is ASCEND, an adaptive career strategy HUD."

**Show:** Cold load of `/` with the Command Hub visible. Point once to the comprehension percentage and rank chip in the header; both come from seeded timed diagnostic attempts. Do not click yet.

**Dimension proof:** Problem alignment, target-user empathy, clear product framing.

### 0:20–0:45 — One-click persona, persistence, architecture cue

**Say:** "Aarav is our low-clarity B.Tech CSE student exploring AI. One click links his profile, and the active user id is persisted in local storage under `ascend_active_user_id`."

**Do:** Click **Aarav**. Open DevTools → Application → Local Storage, point to `ascend_active_user_id`, then close DevTools and reload. Wait for `Welcome back, Aarav`. If you have time, set the key to `missing-user-demo`, reload, and show the HUD falling back to the default profile with the key rewritten.

**Show briefly:** `README.md` Mermaid diagram in a background tab if time permits.

**Dimension proof:** Functionality, technical architecture, data integrity, persistence recovery.

### 0:45–1:20 — Command Hub: dual radar and past-to-future evidence

**Say:** "The HUD separates role-specific skill vectors from holistic readiness. It also preserves evidence from the past, not just the target title."

**Do:** Toggle **Role Skill Vector** → **Holistic Readiness** → back. Scroll to **Past → Checkpoint → Future**. Point to Grade 8 drawing/C course and the future role target.

**Show:** Toast notification if visible; notification permission prompt if not yet granted.

**Dimension proof:** UX polish, interaction design, explainable evidence model.

### 1:20–1:50 — Careers: explainable matching and gaps

**Say:** "Career Direction does not output a single magic answer. It shows directional alignment, current readiness, a primary/secondary track split, and a weighted skill gap."

**Do:** Navigate to `/careers`. Point to **Top role matches**, **Directional Alignment**, **Current Readiness**, **Multi-Interest Track Splitter**, **Primary**, **Secondary/Hobby**, **Weighted Skill Gap Inspector**, and **AI Market Reality commentary**.

**Dimension proof:** AI quality, logic transparency, personalization, multi-interest handling.

### 1:50–2:15 — Roadmap: execution and progression

**Say:** "Recommendations become quests. Completing a quest updates the roadmap, XP, and rank in the same HUD loop."

**Do:** Navigate to `/roadmap`. Show **Feasibility & Pacing**, **Phased Quest Board**, and **Practical Projects & Boss Challenges**. Click the first available **Complete Quest**. Point to **Done**, the XP toast, and any level-up banner. Scroll to **Curated Company / Reputable Hackathons**.

**Say:** "Advisory output only; career and financial decisions remain with the learner."

**Dimension proof:** Functionality, progression mechanics, safety disclaimer.

### 2:15–2:40 — Opportunities: simulation and interview prep

**Do:** Navigate to `/opportunities`. Set **plusHours = 5**, **targetWeeks = 12**, choose `track-gate-mtech-funded`, check financial-band opt-in, click **Run simulation**. Point to **Simulated readiness**, **Readiness delta**, and **Not financial advice**. Click **Generate all three** in **AI Interview Prep Studio**, then switch **System** and **Behavioral** tabs.

**Say:** "The same learner can test trade-offs without committing to them, then practice the exact role they are considering."

**Dimension proof:** AI integration, scenario modeling, safety, feature completeness.

### 2:40–3:05 — Persona switch: Meera

**Say:** "Now watch the system adapt to a completely different constraint profile."

**Do:** Return to `/`, click **Meera**. Point to her headline, portfolio-driven roadmap, **Primary** vs **Secondary/Hobby**, and design/product matches. Reload once to show persistence again.

**Dimension proof:** Personalization, multi-interest logic, UX consistency, persistence.

### 3:05–3:25 — Persona switch: Rohan

**Do:** Click **Rohan**. Point to his full-stack/AI pivot, constrained finances, job versus M.Tech framing, ROI-aware track split, and weighted gaps.

**Say:** "Same engine, different evidence: financial realism changes the recommendation, not just the labels."

**Dimension proof:** Target-user empathy, explainability, decision quality.

### 3:25–3:42 — Logic, AI disclosure, and safety

**Do:** Switch to `docs/LOGIC.md`, then to the `README.md` disclosure table. Scroll slowly through the provider/model rows: Gemini, OpenAI, Anthropic, OpenRouter, Groq, and deterministic mock fallback. Point to `.env` and `*.db` gitignore lines.

**Say:** "All AI calls are server-side, schema-validated, and fall back deterministically when a key is absent or a response fails validation. Secrets and database files are never committed."

**Dimension proof:** Architecture, AI governance, honesty, disclosure, security.

### 3:42–3:55 — Verification and clean build

**Do:** Show a terminal with the command list from `README.md`, then type or display:

```bat
npm run typecheck
npm run lint
npm test
npm run test:e2e
rmdir /s /q .next
npm run build
```

**Say:** "Typecheck, lint, unit tests, and Playwright E2E all run locally. On OneDrive we remove `.next` before the production build to avoid stale artifacts."

**Dimension proof:** Reliability, reproducibility, testing discipline.

### 3:55–4:00 — Close

**Say:** "ASCEND turns uncertainty into an inspectable, executable career strategy — and it does it for three very different learners in one click. Full setup, architecture, and disclosure are in the README; this recording is the four-minute proof."

**Show:** Return to the Command Hub with **Rohan** active and localStorage visible. End recording.

**Dimension proof:** Presentation clarity and memorable close.
