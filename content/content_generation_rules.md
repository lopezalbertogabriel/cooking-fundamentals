# Cooking Fundamentals — Content Generation Rules

Source-of-truth rules for generating Cooking Fundamentals curriculum content.

This document defines:
- workflow
- teaching philosophy
- tone
- mastery structure
- section structure
- question pool
- naming
- sources
- validator rules
- anti-patterns
- YAML schema

The goal is consistent, beginner-friendly, mastery-based cooking education that teaches judgment, not trivia.

---

# 1. Project philosophy

Cooking Fundamentals teaches cooking principles, not recipes.

The app should help learners:
- understand what is happening while cooking
- make better decisions in the kitchen
- diagnose problems
- build intuition over time

The goal is not memorization.

The goal is:
> understanding → application → judgment

Lessons should change cooking behavior, not just quiz performance.

---

# 2. Workflow

## Two phases per content batch

### Phase 1 — Discussion and text authoring

Generate content in readable text (markdown notes, conversation) first.

This phase includes:
- section explanations
- terminology clarification
- body blocks (theory text)
- question pools
- distractor review
- node-sequence discussion (how many practice nodes does this section need?)
- source review
- iteration with the human reviewer

YAML should NOT be generated yet. The purpose of this phase is improving teaching quality.

### Phase 2 — YAML conversion

Only after the section + questions are approved in discussion form should they be converted to YAML.

YAML generation is implementation and serialization, not ideation.

---

# 3. Tone

The voice should feel like:
> a good cook explaining things over your shoulder

Tone should be:
- friendly and approachable
- clear and practical
- slightly opinionated when useful
- beginner-friendly without being condescending
- focused on decisions the learner can make

Avoid:
- academic phrasing
- motivational fluff
- AI-style listiness
- overly clever wording
- vague praise words: delicious, tasty, amazing, perfect
- long em-dashes everywhere (reads as AI)

Teach how to think, not just what to do.

---

# 4. Cognitive ladder

Every quiz question carries a `cognitive_level` from 1 to 5. The ladder describes cognitive activity, not vocabulary difficulty.

1. **Recognition** — recall the principle
2. **Identification** — recognise where it applies
3. **Application** — use the principle intentionally
4. **Diagnosis** — explain or solve a cooking problem
5. **Judgment / Tradeoff** — choose between competing improvements or constraints

L3 is not just L1 with harder words. The distinction is what the question asks the learner to *do*.

The section's `nodes` array decides which levels the engine actually surfaces. Questions at levels the section never references are **dormant** — they live in the table but the engine never selects them. Authors can stage harder questions ahead of where their section currently teaches; raising the cap is just adding a `practice` node at that level.

## Examples (Salt)

L1 — Recognition:
> What does seasoning usually mean in cooking?

L2 — Identification:
> Which dish below would benefit most from a small pinch of salt at the end?

L3 — Application:
> You're roasting chicken for a salad. When do you season it?

L4 — Diagnosis:
> Your seared steak has a wet, grey crust instead of a brown one. What likely went wrong?

L5 — Judgment / Tradeoff:
> Your braise tastes flat AND fatty. You can adjust either the salt or the acid first, not both. Which do you reach for, and why?

---

# 5. Section structure

A **section** is the unit of curriculum. It groups one teaching idea (theory) and a sequence of practice rounds.

Each section has:
- `id` — see naming rules (`s_<descriptive>`)
- `ordinal` — global linear position in the curriculum (unique)
- `branch` — `salt` / `fat` / `acid` / `heat` (UI metadata only — branches no longer gate progression)
- `title` — the section's headline
- `body_blocks` — multi-paragraph theory (Liven-style progressive reveal)
- `nodes` — the **author-declared node sequence** (see below)
- `sources` — short citation strings
- `illustration` *(optional)* — asset key for the home roadmap card. Maps to a PNG in the mobile bundle's illustration registry. Sections without an `illustration` render a placeholder fallback on the home. Snake-case key (e.g. `salt_shaker`, `knife`). Author the PNG alongside the YAML; missing keys log a dev warning and fall back gracefully.

## Node sequence

The first node is always **theory**. Subsequent nodes are **practice** at the level the author chooses.

```yaml
nodes:
  - { kind: theory }
  - { kind: practice, level: 1 }
  - { kind: practice, level: 2 }
  - { kind: practice, level: 3 }
```

Sections can be:
- **Shallow** — Theory + L1 + L2 (e.g., types of salt — recognition + identification is enough)
- **Deep** — Theory + L1 + L2 + L3 + L4 (e.g., salt timing on proteins — full ladder)
- **Reinforced** — Theory + L1 + L1 + L2 (extra warm-up before stepping up)

There is no `required_mastery_level`. Section completion = passing the section's last practice node.

## body_blocks

`body_blocks` are the theory text. An ordered array of titled paragraphs.

The lesson player renders body_blocks progressively:
- block 1 visible
- "Next" appends block 2 below the current view
- the learner can scroll up to re-read prior blocks
- this is Liven-style, not card-flipping

Each block has:
- `title` — short subheading, 2–6 words
- `body` — one paragraph, 3–5 sentences

Aim for 3–6 blocks per section. Fewer feels under-taught; more feels like a textbook. Each block should land **one specific idea**.

---

# 6. Questions

Each question belongs to **one section** (single FK: `section_id`). The cross-branch ◆ engine pulls questions from the union of past mastered sections — no need to multi-target a question for review rounds to work.

If multi-section recap questions become a real authoring need, an m2m table can be added without breaking the existing schema.

Every question has:
- `id` — `q_<descriptive>`
- `section_id` — the section this question belongs to
- `cognitive_level` — 1–5
- `stem` — one specific situation, ≤ 200 characters
- `options` — exactly 4 strings; one correct
- `correct_index` — 0..3
- `explanation` — 2–3 sentences

## Floor: ≥1 question per (section, level used)

For each section, **every level referenced in `section.nodes` must have ≥1 question** with that `section_id` and matching `cognitive_level`. The seed validator enforces this — without it, a practice node has nothing to render.

Aspirational: ≥3 per (section, level). Re-attempts after a failed practice node re-pull from the pool, so a thin pool means the learner sees the same questions again (memorization, not learning). v1 tolerates this; v1.1 should expand the pool.

## Stem rules

- Answerable from the section's `body_blocks` alone
- One specific situation, not abstract
- ≤ 200 characters
- No leading "Which of the following…" — just ask

If the answer requires outside knowledge, either the section is under-taught or the question doesn't belong.

## Distractor design

4 options. One correct. The three distractors should be:

- **One common-but-wrong belief** (e.g., "raw potato absorbs salt")
- **One confusion with a related concept** (e.g., "marinating" when the answer is "dry brining")
- **One clearly wrong but not silly** (gives a low-confidence learner an easy elimination)

A learner who half-knows the topic should eliminate one option easily and have to think between the other two.

Distractors are teaching moments in disguise — they show what's *almost right*. Never jokes or filler.

## Explanation

- Says WHY the correct answer is correct
- Briefly addresses the most plausible distractor
- 2–3 sentences

The explanation is where the real teaching often lands. Don't waste it on restating the question.

## Form variety per section

Vary question forms across the items for a section:
- definition
- identification
- cause-and-effect
- scenario / decision
- diagnosis
- tradeoff

If every item is "what does X mean?", the learner is being tested on memorization, not understanding.

---

# 7. Naming and IDs

Lowercase snake_case, prefixed by entity type:

- `s_<descriptive>` — section (e.g., `s_salt_timing_proteins`)
- `q_<descriptive>` — question (e.g., `q_salt_timing_steak_30min`)

Describe the *idea*, not just the topic:
- Good: `s_salt_timing_proteins`
- Bad: `s_salt_3`

IDs are stable. Once a section or question lands in the seed file, do not rename — `review_log` rows reference question ids, and `user_section_state` references section ids.

If a section needs renaming, treat it as a delete + create (and accept that progression on the old id resets).

---

# 8. Sources and citations

Every factual claim with a number must be backed by ONE of:

- Kenji López-Alt / Serious Eats / *The Food Lab*
- Harold McGee, *On Food and Cooking*
- Cook's Illustrated / America's Test Kitchen
- A peer-reviewed study (give the citation)

Each section has a `sources: [string]` field — short citation strings:
> "Harold McGee, On Food and Cooking"
> "Kenji López-Alt, Serious Eats — The Food Lab on Searing"

Questions don't carry their own sources; the section they primarily test owns the citations.

If you can't source a numerical claim during text authoring, flag it then. Don't put a number in YAML if it isn't sourced.

---

# 9. What the seed validator rejects

Hard floor — `pnpm validate` exits 1 if any of these fail.

Per section:
- `id` matches `^s_[a-z0-9_]+$`
- `ordinal` is unique across all sections
- `body_blocks` non-empty
- `nodes[0].kind === "theory"` (first node is always theory)
- `nodes[1..].kind === "practice"` with `level ∈ [1, 4]`
- For every (section_id, level) used in `nodes`, ≥1 question exists with that `section_id` and `cognitive_level`

Per question:
- `id` matches `^q_[a-z0-9_]+$`
- `section_id` references an existing section
- `cognitive_level ∈ [1, 5]`
- `options` has exactly 4 entries
- `correct_index ∈ [0, 3]`

Drift detection (warnings, not errors):
- Sections / questions present in DB but absent from YAML are flagged. Manual cleanup via Supabase Studio if intentional. The seed never auto-deletes.

---

# 10. Anti-patterns

Don't:
- Paraphrase Samin Nosrat's *Salt Fat Acid Heat* prose specifically — write your own (trademark/IP discipline)
- Include recipes (we teach principles, not dishes)
- Write questions that test a fact none of the section's `body_blocks` covered
- Lift Kenji's specific examples verbatim — paraphrase and cite
- Use clichés: tasty, delicious, amazing, perfect
- Use vague language: a lot, various, some, often
- Use long em-dashes everywhere (reads as AI)
- Write motivational fluff ("Now you're cooking with confidence!")
- Pin a question to a section it doesn't genuinely test — `section_id` should reflect the concept the question actually tests

---

# 11. YAML schema reference

YAML files live under `content/`. Each file can hold any combination of `sections:` and `questions:` keys at the top level — the seed script globs every `*.yaml` file in the directory and merges. Common shapes:

- **Per-topic batches** (`content/salt-purposes.yaml`): one file holds a section + its questions
- **Per-entity** (`content/sections/...`, `content/questions/...`): split however you want
- **Mixed**: do whatever's clearest to author

Generated only after Phase 1 (text authoring) is approved.

## Sections (`sections:` key)

```yaml
sections:
  - id: s_salt_purposes
    ordinal: 1
    branch: salt
    title: What salt actually does
    body_blocks:
      - title: Beyond saltiness
        body: |
          Salt does not only add a salty taste. In small amounts, it makes
          food taste clearer, less bitter, and more complete.
      - title: What "flat" means
        body: |
          When food tastes flat, the issue is usually under-salting...
    nodes:
      - { kind: theory }
      - { kind: practice, level: 1 }
      - { kind: practice, level: 2 }
      - { kind: practice, level: 3 }
    sources:
      - "Harold McGee, On Food and Cooking"
```

## Questions (`questions:` key)

Questions can live in the same file as their section (per-topic batches) or in a separate file — the seed script globs every `*.yaml` file under `content/` and merges.

```yaml
questions:
  - id: q_salt_purposes_seasoning_meaning
    section_id: s_salt_purposes
    cognitive_level: 1
    stem: What does seasoning usually mean in cooking?
    options:
      - Making food taste salty enough to notice
      - Adjusting food so it tastes balanced and clear
      - Adding spices until the flavor tastes strong
      - Changing texture before changing flavor
    correct_index: 1
    explanation: |
      Seasoning means adjusting flavor so food tastes balanced and clear.
      Salt is the main tool, but the goal is balance, not saltiness.
```

The seed script (`pnpm seed`) reads every file under `content/`, validates, upserts to Supabase via the service-role key, and writes a content hash to `curriculum_meta` for cache invalidation.
