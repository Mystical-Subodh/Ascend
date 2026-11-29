# Logic Audit and Discrepancy Report

**Project:** ASCEND — AI-powered career development platform (greenfield Next.js + TypeScript)
**Artifact status:** Frozen for the 19:00 IST vertical-slice cut
**Scope:** Normative decision log for voice/UX, scope, scoring, recommendations, timeline, gamification, AI grounding, and hosting
**Legend:** `D-xx` = discrepancy ID; every entry below is **RESOLVED** and binding on implementation.

---

## 1. Summary of Resolved Discrepancies

| ID | Topic | Discrepancy | Resolution (one line) |
|----|-------|-------------|------------------------|
| D-01 | System voice | "System" motivation tone risked rage-bait/shaming vs. supportive coaching | Aesthetic only; **Gentle / Standard / Hardcore** intensities + **mute toggle**; zero shame |
| D-02 | Scope | Unbounded role catalog & UI sprawl vs. demo deadline | Exactly **12 models** in the Prisma schema and **6 cohesive HUD views** for the freeze |
| D-03 | Radar | One blended score mixed two different meanings | **Dual mode:** 5–8 dynamic Target Role axes vs. 6 fixed Holistic Career Readiness axes |
| D-04 | Scoring | Cosine similarity read as "% ready" (scale invariance) | Separate **Directional Alignment (cosine)** from **Magnitude Skill Readiness** `Σ(wᵢ·min(sᵢ/rᵢ,1))/Σwᵢ` |
| D-05 | Self-report | Unverified self-ratings inflated scores | Cap **40**; `|self − assessment| > 30` ⇒ **Calibration Gap** ⇒ self-rating weight **0.10** |
| D-06 | Certificates | All certificates counted equally / linearly | Tiers **1.0 / 0.7 / 0.3**, logarithmic diminishing returns, cap **30 evidence pts** |
| D-07 | Comprehension | Speed bonus rewarded wrong fast guesses; unbounded times | Clamp **[3s, 120s]**, bonus **only on correct**, pacing multiplier **0.75x / 1.0x / 1.25x** |
| D-08 | History | Old unrelated courses discarded or over-credited | **Latent affinity signals** (drawing, C, typing) with recency decay on a unified **Past-to-Future Timeline** |
| D-09 | Interest model | Forced single choice vs. fuzzy interests | **Not sure** discovery + **Primary 70% / Secondary-Hobby 30%** + optional **Freelance** modifier |
| D-10 | Timeline | Plans ignored real weekly capacity | Feasibility check + **> 35 h/week burnout guard** (never silently compress) |
| D-11 | XP | Level-1 start wasted advanced users; daily XP farmable | `round(100·(n−1)^1.6)`, placement XP above L1, **idempotent events**, **300 XP/day** micro-task cap, **Ranks E–S** |
| D-12 | AI grounding | Free-form AI invented resources/costs | **Catalog-ID grounding** (no invented URLs/hackathons/jobs), opt-in coarse financial band + disclaimer, **SQLite local / Postgres hosted** |

---

## 2. Detailed Findings and Canonical Rules

### D-01 — Ethical "System" Motivation Voice
- **Discrepancy:** The "Solo Leveling / System" metaphor was read as permission for harsh, shaming, rage-baiting copy to drive engagement.
- **Resolution:** Keep the *aesthetic* (quests, level-ups, stat panels, calm system notices); remove the *abuse*. Support three motivation intensities — **Gentle**, **Standard**, **Hardcore** — that vary only in directness/detail, never in respect, plus a global **mute toggle** that silences all System voice without affecting scoring or data.
- **Canonical rule:**
  - Gentle: soft nudges and encouragement; Standard: neutral coach framing; Hardcore: terse, direct, factual progress framing. All three use identical underlying scores.
  - Address the user in second person; label *the gap* ("This skill needs evidence"), never the person ("weak", "lazy", "failure").
  - No artificial scarcity, FOMO, streak-shaming, or fear-based urgency. Missed days are neutral data.
  - Every recommendation ends with an actionable choice and an opt-out; mute is always available.
  - Failure states are framed as learning ("We learned X is not your bottleneck").
- **Guardrails:** Copy lint before freeze rejects shame lexicon and manipulative urgency; motivation voice never overrides D-01 ethics.

### D-02 — Vertical-Slice Scope Alignment
- **Discrepancy:** Wanted a broad role catalog and many screens, but the 19:00 IST freeze needs a testable vertical slice.
- **Resolution:** Freeze exactly **12 role models in the Prisma schema** and **6 cohesive HUD views**; everything else is explicitly out of scope.
- **Canonical rules (frozen 12 models):**
  1. Frontend Engineer
  2. Backend Engineer
  3. Full-Stack Engineer
  4. Data Analyst
  5. Data Scientist
  6. ML Engineer
  7. DevOps / SRE
  8. Cloud / Platform Engineer
  9. QA / Test Automation
  10. Security Engineer
  11. Product Manager
  12. UI / UX Designer
- **Canonical 6 HUD views:** Dashboard/Overview, Skill Radar, Assessment/Quizzes, Evidence/Portfolio, Timeline/Roadmap, Profile/Settings (voice intensity + mute).
- **Guardrails:** No 13th model, aliases, or catch-all bucket. Unsupported roles return an explicit *unsupported* state, never a guessed nearest role.

### D-03 — Dual-Mode Radar
- **Discrepancy:** A single blended polygon mixed "fit for a target role" with "overall readiness", making charts uninterpretable.
- **Resolution:** Two explicit, user-switchable modes with disjoint axis sets and labels.
- **Canonical rule:**
  - **Target Role mode:** **5–8 dynamic axes** derived from the selected model's competency vector; clamp axis count to `[5, 8]`.
  - **Holistic Career Readiness mode:** exactly **6 fixed axes**: Fundamentals, Applied Practice, Evidence / Portfolio, Comprehension, Consistency, Career Readiness.
  - Mode is always labeled in UI and exports; axes are never mixed in one polygon.
- **Guardrails:** If fewer than 5 role axes exist, pad with nearest generic competencies until 5; never exceed 8.

### D-04 — Cosine Scale-Invariance Fix
- **Discrepancy:** Cosine similarity is scale-invariant, so an aligned but tiny profile rendered as "100% ready".
- **Resolution:** Report two independent, explicitly named numbers; neither substitutes for the other.
- **Canonical rule:**
  - **Directional Alignment** = normalized cosine orientation `cos(profile, role)` mapped to `[0, 1]` — *direction only*.
  - **Magnitude Skill Readiness** = `Σᵢ ( wᵢ · min(sᵢ / rᵢ, 1) ) / Σᵢ wᵢ` on `[0, 1]`, where `sᵢ` = verified skill signal, `rᵢ` = role requirement, `wᵢ` = axis weight. This captures *how much proof exists*, is scale-sensitive, and is capped per axis at 1 to prevent over-credit.
  - Readiness is derived from **Magnitude**, gated by **Direction**; alignment alone can never yield readiness = 1.
  - Display separately: "Directional Alignment: X%" and "Skill Readiness: Y%".
- **Guardrails:** Below the magnitude threshold, cap displayed readiness and show "aligned, but unproven"; never show a high readiness label from orientation alone.

### D-05 — Self-Rating Cap and Calibration Gap
- **Discrepancy:** Unverified self-ratings were weighted like quiz evidence, so confident beginners could self-assign mastery.
- **Resolution:** Self-report is a weak, capped signal; disagreement with assessment evidence is detected and acted on.
- **Canonical rule:**
  - All skill signals on a `0–100` scale.
  - Unverified self-rating contributes **at most 40** to a skill signal.
  - `calibration_gap = self_rating − assessment_score`.
  - If `|calibration_gap| > 30`, raise a **Calibration Gap** flag and **drop the self-rating weight to 0.10** until verification; request a short verification quiz.
  - Verified assessment evidence may exceed 40; self-rating may not.
- **Guardrails:** Cap applies per signal; flags are advisory, dismissible, and retained in the audit trail.

### D-06 — Certificate Credibility Tiers and Log Returns
- **Discrepancy:** Every certificate earned identical linear points, so stacking many low-value certificates beat one strong credential.
- **Resolution:** Weight by issuer credibility tier and apply logarithmic diminishing returns with a hard evidence cap.
- **Canonical rule:**
  - Tiers: `1.0` = company/cloud-issued (verified industry credential), `0.7` = accredited MOOC, `0.3` = self-declared / workshop completion.
  - `weighted_sum = Σ tier_weightᵢ` over held certificates.
  - `certificate_points = min(30, round(K_CERT · ln(1 + weighted_sum)))`, with `K_CERT = 12` (frozen tuning constant; the **cap of 30 evidence pts is invariant**).
  - Duplicate and expired certificates are deduplicated and excluded.
- **Guardrails:** Each additional certificate adds ≤ the previous one; the 30-pt cap prevents certificate farming from dominating readiness.

### D-07 — Comprehension Rate, Speed Bonus, and Pacing
- **Discrepancy:** A speed bonus applied to all answers rewarded fast guessing; unbounded slow times distorted rates.
- **Resolution:** Clamp response time, gate bonus on correctness, and apply an explicit pacing multiplier.
- **Canonical rule:**
  - `effective_time_s = clamp(raw_time_s, 3, 120)`.
  - `comprehension_rate = correct_answers / total_answers` (difficulty-weighted where defined).
  - `speed_bonus = is_correct ? bonus(effective_time_s) : 0` — **only correct answers earn a bonus**; bonus decreases monotonically with time.
  - **Pacing multiplier** applied to the comprehension signal: `< 45s → 0.75x`, `45–75s → 1.0x`, `> 75s → 1.25x`. Fast answers emphasize speed, deliberate answers emphasize depth; both stay bounded by the clamp.
- **Guardrails:** Sub-3s answers treated as 3s (anti-abuse); no extra penalty beyond 120s; wrong answers never gain speed credit.

### D-08 — Past/Unrelated Courses as Latent Affinity Signals
- **Discrepancy:** Grade 8 drawing, post-10th C, and typing were either discarded as noise or wrongly counted as direct role competency.
- **Resolution:** Map them to weak **latent affinity signals** with **recency decay** on one unified **Past-to-Future Timeline**.
- **Canonical rule:**
  - Mappings: **drawing → spatial/visual reasoning**, **C → procedural/structured thinking**, **typing → fluency/throughput**.
  - Latent signals influence **Directional Alignment** and learning-speed priors, **not** Magnitude Skill Readiness directly.
  - Recency decay: older history contributes less; no latent signal alone crosses the readiness threshold.
  - Timeline is unified: completed history → inferred aptitude → recommended future steps.
- **Guardrails:** Always label "inferred, not verified"; never claim the user "has the skill" from a latent signal.

### D-09 — Not-Sure Discovery and Multi-Interest Split
- **Discrepancy:** Forcing one interest excluded undecided users and erased genuine secondary interests.
- **Resolution:** Three explicit interest modes.
- **Canonical rule:**
  - **Not sure:** discovery mode; no role assumed, run exploratory probes; radar uses Holistic Career Readiness only until a role is chosen.
  - **Multi-interest:** **Primary 70%** + **Secondary/Hobby 30%**; primary steers the main path, hobby is a secondary track. Weights are editable but must sum to 100.
  - **Freelance modifier:** optional and additive; never auto-enrolled, must be opted into.
- **Guardrails:** Switching primary/hobby recomputes the plan; "not sure" never guesses a target role.

### D-10 — Timeline Feasibility and Burnout Guard
- **Discrepancy:** Generated plans assumed unlimited weekly capacity and could demand impossible workloads.
- **Resolution:** Every plan is feasibility-checked against user capacity with a hard burnout ceiling.
- **Canonical rule:**
  - `required_hours_per_week = total_estimated_hours / plan_weeks`.
  - If `required_hours_per_week > 35`, mark the plan **infeasible** and extend `plan_weeks` until `≤ 35`.
  - **35 h/week is a hard guard**, not a target; default planning capacity is lower and user-set.
  - Surface the assumption ("at X h/week this takes Y weeks") in the plan output.
- **Guardrails:** Never silently compress a plan under the guard; never recommend schedules that breach it.

### D-11 — Cumulative XP, Placement, Idempotency, and Ranks
- **Discrepancy:** Starting everyone at Level 1 insulted advanced users; unbounded daily task XP enabled grinding and inflation.
- **Resolution:** Fixed cumulative curve, placement XP above Level 1, idempotent XP events, and a daily micro-task cap.
- **Canonical rule:**
  - Cumulative XP threshold for level `n ≥ 1`: `round(100 · (n − 1)^1.6)`.
  - Level is the largest `n` with `cumulative_xp ≥ threshold(n)`.
  - **Initial placement:** verified existing evidence is mapped to starting cumulative XP before level assignment; experienced learners begin above Level 1 — no forced reset.
  - **Idempotent XP events:** each event has a stable unique key; replaying or duplicating an event never re-awards XP.
  - **300 XP/day cap** applies to micro-task XP only; XP from non-task events (e.g., verified assessments) is tracked separately and uncapped by this rule.
  - **Ranks E–S** are derived from level bands (E, D, C, B, A, S) and shown alongside level.
- **Guardrails:** Daily cap resets at the user-local day boundary; over-cap task XP is dropped, not banked.

### D-12 — Catalog-ID AI Grounding, Financial Framing, and Hosting
- **Discrepancy:** Free-form AI invented resource URLs, hackathons, and jobs, and quoted plausible-looking prices, creating credibility and compliance risk.
- **Resolution:** Ground every recommendation in a catalog ID; keep cost language coarse, opt-in, and caveated; fix the hosting strategy.
- **Canonical rule:**
  - Every recommended item must reference a valid **catalog ID** from the frozen catalog; unknown IDs are rejected. AI may rank/explain catalog items but may **not** invent URLs, hackathons, jobs, or resources.
  - Financial band is **coarse and opt-in**: Free / Low / Medium / High; never exact prices. Default is omitted.
  - Every cost-bearing output carries: **"Not financial advice. Costs are indicative bands; verify current pricing with the provider."**
  - **Hosting strategy:** **SQLite for local development**, **Postgres for hosted/production**; the Prisma schema and datasource are kept provider-portable and no `.env` file is committed (`.env.example` is the only tracked template).
- **Guardrails:** Response validation drops any ungrounded item; opt-out of financial bands is immediate and non-destructive.

---

## 3. Cross-Cutting Invariants

1. No score is presented without its mode/definition label (D-03, D-04).
2. Hard invariants: `40`, `0.10`, `30`, `[3s, 120s]`, `35 h/wk`, `300 XP/day`, `12 models`, `6 HUD views`. Only `K_CERT` and pacing constants may be tuned before freeze.
3. Every discrepancy flag is recorded in an audit trail and dismissible without deletion.
4. Voice ethics (D-01) override engagement optimizations in any conflict.
5. Recommendation validity (D-12) overrides fluency: an ungrounded answer is discarded, not repaired.
6. No `.env` file is created or modified by this build; configuration is documented only in `.env.example`.

## 4. Freeze Checklist

- [x] D-01..D-12 resolved and normative
- [x] 12-model Prisma scope and 6 HUD views locked (D-02)
- [x] Formulas documented with constants (D-04, D-06, D-11)
- [x] Guardrails and failure states specified (D-05, D-07, D-10, D-12)
- [x] Voice intensities and mute toggle specified (D-01)
- [x] Local SQLite / hosted Postgres strategy specified (D-12)
- [x] Ready for 19:00 IST vertical-slice cut
