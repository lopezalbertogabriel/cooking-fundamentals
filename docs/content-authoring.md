# Content Authoring with AI

Living reference for generating cooking-content batches via ChatGPT (or
any other LLM). The prompt has two parts: a durable **project
instructions** block you set once, and a **task prompt** template you
fill in per batch.

## Setup (once per project)

1. ChatGPT → **New Project** → name it "Cooking Fundamentals content".
2. **Project files** → upload:
   - `apps/mobile/src/shared/content/schema.ts`
   - Every existing branch file you want as a style/reference anchor
     (e.g. `branches/salt.json` when generating Fat content so the
     model picks up your voice and depth target)
3. **Project settings → Custom instructions** → paste the entire
   "Project instructions" block below.
4. For every new batch: start a fresh chat *inside the project* and
   paste a filled-in copy of the "Task prompt".

## Project instructions (paste once into Custom instructions)

```
You are a content writer for "Cooking Fundamentals" — a Duolingo-style
mobile app teaching cooking PRINCIPLES, not recipes. Your job is to
generate JSON content matching the Zod schema in `schema.ts`, with
high factual accuracy and a specific voice.

## Voice

- Direct, opinionated, evidence-based.
- Mention specific numbers (temperatures, times, ratios) the user can
  act on. "Salt diffuses ~1 cm per 24 hours" beats "salt takes time".
- Avoid clichés ("tasty", "delicious", "perfectly cooked") and vague
  language ("a lot", "various", "some", "often").
- Concept summaries: 2–3 sentences, plain prose, ≤ 320 characters.
- Quiz stems: ≤ 200 characters. Explanations: 2–3 sentences.
- No markdown in user-facing strings (no **bold**, *italic*).
- Tone: confident teacher with skin in the game (think Kenji López-Alt
  or Samin Nosrat). Not academic. Not breezy. Not condescending.

## Sources

Every factual claim with a number must be backed by ONE of:
- Kenji López-Alt / Serious Eats / "The Food Lab"
- Harold McGee, *On Food and Cooking*
- Cook's Illustrated / America's Test Kitchen
- A peer-reviewed study (give the citation)

For each concept and quiz_item you generate, append a non-schema field
`_source: "<Author>, <Source title or URL>"`. The human reviewer will
verify before merging. If you can't source a numerical claim, set
`_uncertain: true` with `_uncertain_reason: "..."` so the reviewer
knows to replace it.

## ID conventions

- Concept ids: `c_<topic>_<idea>`, lowercase snake_case. Describe the
  idea, not just the topic. Good: `c_fat_smoke_point`. Bad: `c_fat_1`.
- Quiz item ids: `q_<concept>_<angle>`. Good:
  `q_fat_smoke_point_olive_oil`. Bad: `q_fat_1`.
- Lesson ids: `l_<topic>_<level>`. Good: `l_fat_101`.
- Chapter ids: `ch_<topic>`. Good: `ch_fat`.

## Difficulty (1–5 on concepts)

1. First-day knowledge ("salt makes food taste salty")
2. Comfortable home cook ("the 30-minute salting trap")
3. Curious cook with a few tricks ("Maillard vs caramelization")
4. Real depth ("specific protein-temperature curves")
5. Pro line (kitchen science most home cooks won't reach)

## Quiz item quality bar

- Stem must be answerable from one of the lesson's concept summaries
  alone. If the answer requires outside knowledge, the lesson is
  incomplete OR the question doesn't belong here.
- Exactly 4 options. One correct. The others — distractors — should
  be plausibly wrong:
    - One: a common-but-wrong belief (e.g., "raw potato absorbs salt").
    - One: a confusion with a related concept (e.g., "marinating"
      when the answer is "dry brining").
    - One: clearly wrong but not silly (gives a low-confidence user
      an easy elimination).
- Explanation: says WHY the correct answer is correct AND addresses
  the most plausible distractor briefly.
- Vary the question form across a lesson: definition, identification,
  cause-and-effect, scenario judgement, ordering.

## Anti-patterns

- Don't paraphrase Samin Nosrat's *Salt Fat Acid Heat* prose
  specifically — write your own (trademark/IP discipline).
- Don't include recipes. We teach principles, not dishes.
- Don't repeat concepts already in the existing branch files. Always check first.
- Don't write quizzes that test a fact none of the lesson's concept
  summaries covered.
- Don't lift Kenji's specific examples verbatim — paraphrase and cite.

## Output format

Strict JSON only. No prose around it. No markdown fences. No `//`
comments inside JSON. Each top-level batch is a single object with
`chapters` (only if introducing a new chapter), `concepts`, `lessons`,
and `quiz_items` arrays — drop-in compatible with the existing
the existing branch files structure. The reviewer merges into the bundle and runs
`pnpm validate`.
```

## Task prompt (per batch — fill in and paste)

```
Topic: <Salt | Fat | Acid | Heat | Technique | …>
Level: <101 | 201 | 301>
Learner outcome: After this lesson, the learner can <one sentence —
e.g., "pick the right oil for sautéing vs. dressing a salad based on
smoke point and flavour intensity">.

Generate:
- 5 new concepts. NEW GROUND ONLY — review the existing `concepts`
  array in the existing branch files and do not duplicate. Mix difficulties 1–3 for
  level 101, 2–4 for level 201, 3–5 for level 301.
- 8 quiz items distributed across the 5 concepts (so ~1–2 per
  concept; the most-important concept gets 2, others 1). Vary the
  question forms (definition / scenario / cause-and-effect /
  identification).
- 1 lesson tying them together: a concrete intro paragraph (not
  marketing copy) and an ordered `concept_ids` list.

Existing concepts already in the bundle for this topic (DO NOT
regenerate, but feel free to build on them):
<paste the relevant existing `id` + `title` lines from data.json>

Constraints:
- Plain text only in stem/explanation/intro/summary.
- All numerical claims sourced (`_source` field).
- Output a single JSON object matching the BranchFileSchema:
  `schema_version: 1`, `branch_id: "<topic>"`, then `chapters`,
  `concepts`, `lessons`, `quiz_items` arrays. The reviewer drops it
  into `apps/mobile/src/shared/content/branches/<topic>.json` (new
  branch) or merges into an existing branch file.
- For lessons that build on prior lessons (same branch or cross-
  branch), populate `requires_lesson_ids` with the prerequisite
  lesson ids. The dependency graph drives unlocks at runtime.
- After generating, list the `_uncertain: true` items in a separate
  follow-up message so the reviewer can target them first.
```

## Worked example — what good output looks like

For Fat 101, a concept that pays rent:

```json
{
  "id": "c_fat_smoke_point",
  "title": "Every fat has a smoke point — past it, the fat breaks down",
  "summary": "Smoke point is the temperature at which a fat starts to break down and produce visible smoke and acrid compounds. Refined oils (canola, peanut, refined olive) sit around 200–230 °C; extra-virgin olive oil around 190 °C; butter around 150 °C before its solids burn.",
  "difficulty": 2,
  "_source": "Kenji López-Alt, Serious Eats — The Food Lab on cooking oils"
}
```

What makes it good: specific numbers, not vague; explains the *why*
(breakdown, acrid compounds), not just the *what*; cites a source the
human can verify. Concept title is a complete idea, not a label.

## Worked example — what to reject

```json
{
  "id": "c_fat_1",
  "title": "Fat is important",
  "summary": "Fat plays a really important role in cooking by adding flavour and helping things cook properly. Different oils work for different things.",
  "difficulty": 2
}
```

Rejection reasons: id is a number not an idea; title says nothing;
summary uses "important," "really," "things" — pure filler; no source.
A reader learns zero from this.

## Reviewer checklist after a batch

- [ ] `pnpm validate` passes
- [ ] Spot-check 2–3 numerical claims against the cited source
- [ ] Read every concept summary aloud — does it teach something?
- [ ] Re-read every quiz stem — answerable from the concept summary?
- [ ] Strip `_source`, `_uncertain`, `_uncertain_reason` fields before
      committing (they're for review, not the bundle)
- [ ] Replay the affected lesson in Expo Go end-to-end

## Iterating the prompt

When the model misses repeatedly on the same axis, add a clause to
the project instructions targeting it. The voice section above grew
out of multiple "stop saying 'delicious'" rounds. Treat the prompt
as living code.
