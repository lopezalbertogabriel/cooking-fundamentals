---
date: 2026-05-07
topic: main-screen-and-core-loop
---

# Main screen UI and core loop

## What we're building

The home-screen shape and per-session experience for v1. Decisions here
supersede the open questions in
`docs/plans/2026-04-24-feat-cooking-fundamentals-app-v1-plan.md` and the
in-flight `docs/plans/2026-05-06-feat-a6-leveled-mastery-review-tab-plan.md`
— specifically, the Review bottom-tab is dropped: the path **is** the
review surface.

## Aesthetic anchor

- **Playful / gamified in motion**: mascot, celebrations, animations.
- **Calm / minimal in surface**: white/ivory + pastel accents.
- Net feel: modern adult-learner. Quiet still, lively in motion. Closer to
  Headspace + a children's-book illustrator than to candy-colored teen apps.

## Main screen shape

A linear, predefined curriculum. **No branch chooser. No bottom tabs. No
Review tab.** One primary action: Continue.

```
┌──────────────────────────────┐
│  🔥 7                        │  small streak chip (only number on home)
│                              │
│   ─── Salt fundamentals ───  │
│   ★  Salt's purpose          │  done — section opener (learn)
│   ●  practice                │  done
│   ●  practice (harder)       │  done
│   ◆  cross-check             │  done — rare cross-branch review
│   ○  Salt diffusion ← next   │  current
│   ○  practice                │  greyed
│   ─── Fat ─── (locked)       │  greyed section header
│                              │
│  ┌────────────────────────┐  │
│  │  Continue              │  │  primary CTA
│  │  Salt diffusion · ~4m  │  │  no review/practice/check label
│  │            [ Start ]   │  │
│  └────────────────────────┘  │
└──────────────────────────────┘
```

- **Streak chip** top-left, small. The only visible number on home.
- **Path window** shows past 2 + current + next 2–3 greyed. Not the whole
  curriculum (50+ nodes would overwhelm). Map view (see Open Questions) sits
  one tap away if/when needed.
- **Continue card** is the action. Engine resolves it to whichever node
  comes next.
- **Profile / settings** via a top-right icon when needed; v1 may skip.

## Curriculum structure

Each section follows a fixed rhythm: **learn opener, then practice nodes**.
Three node types on the path:

| Icon | Type | Contents |
|---|---|---|
| ★ | **Section opener** (learn) | Theory cards + first quiz. Teaches the section's concepts. |
| ○ | **Practice** | Quiz-only. Same concepts as the opener, progressively harder cognitive levels. |
| ◆ | **Cross-branch review** | Rare, system-inserted, decay-driven. Mixes concepts from earlier sections (possibly across branches). |

- **Path is fixed and linear.** No user-driven branch picking. Interest
  forks (vegetarian / Italian / etc.) defer to v2+ paired with side branches.
- **Sections give the user a predictable rhythm** — they know an opener
  precedes practice nodes; they can mentally pace.
- **v1 is MCQ-only** (matches existing plan). v2+ will introduce
  drag-to-match, ordering, mini-games. **The session player must be
  polymorphic on question type from day one** so adding new types later
  doesn't require a rewrite.

## Core loop (per session)

1. Tap Continue from home.
2. ★ openers: theory cards → quiz. ○/◆ nodes: quiz only.
3. Per-question feedback: soft green/red tint, explanation card, Continue.
   (Already largely built in `apps/mobile/src/features/lesson/MCQ.tsx`.)
4. Session-end celebration.

### Reward / end-of-session feel

- **Always celebratory** — every session ends with an animation. Never flat.
- **No numbers.** No "+25 XP", no "20/30 daily goal". The reward is *state
  changing* in the user's kitchen: path advances, pip fills, mascot reacts.
- **Tiered intensity:**
  - Default session → 1–1.5 s lightweight celebration.
  - Milestone (branch complete, streak 7/30/100, first-ever lesson, first
    ◆ cleared) → 2.5–3 s with sound + haptic, mascot stamp.
- **Animation variety pool** of 5–8 default celebrations rotated/randomized
  to avoid monotony.
- **Sound + haptic toggleable** in settings. Default-on.

### Daily cadence

- **Streak only, lenient.** Any completed session keeps the streak.
- **One auto-granted streak freeze per week** so a single missed day
  doesn't reset.
- **No daily goal counter.** No "2/3 lessons today." The streak is the
  whole daily commitment surface.

## Progress visibility

- **No percentages, no node counts, no level numbers visible.**
- **Qualitative cues only**: path progression, pip fills, branch saturation.
- XP, mastery levels (1–5), and decay timestamps stay backend / engine
  concepts. We surface their *effects*, never their values.
- Internal mastery tiers may map to named labels (*Tasted → Cooking →
  Comfortable → Mastered*) shown only on tap, never on home.

## Why this approach

- **Linear curriculum** removes choice fatigue and matches every dominant
  gamified-learning app (Duolingo, Mimo, Brilliant). Users want a
  curriculum, not freedom.
- **Path-as-review-surface** kills the "Review card the user always
  ignores" problem by removing the choice. The next tap is just the next
  thing — sometimes a learn node, sometimes a practice, occasionally a
  cross-branch ◆.
- **No numbers** respects the intuition that mastery percentages and XP
  counters create stress without informing decisions. State changes carry
  the dopamine.
- **Always-celebratory with milestone tiers** captures gamified dopamine
  every session while still making real milestones feel earned.
- **Calm palette + playful motion** feels modern and adult.

## Key decisions

- **Linear, predefined curriculum** on home. No branch chooser.
- **No bottom tabs** in v1. Stack-only routing. No Review tab.
- **Section rhythm**: ★ opener → ○ practice (harder each step) → occasional
  ◆ cross-branch review.
- **Continue card** is the only primary action. Subtitle: lesson title +
  estimated time. No "review" / "practice" / "check" framing word.
- **First-time tooltip** the first time a user encounters a ◆ node ("This
  one's a mix of what you've learned"). After that, the icon does the
  orientation.
- **No numbers visible** (XP, %, counts). Streak is the only on-home number.
- **Streak only, lenient** — auto-grant 1 streak freeze per week.
- **Always-celebratory rewards**, milestone-tiered, with a variety pool.
- **Mascot present** (design already exists). Used in celebrations, empty
  states, error states.
- **Palette**: white/ivory + pastel accents.
- **MCQ-only in v1**, polymorphic question renderer architecture from day one.
- **Cross-branch checkpoints**: schema must allow a ◆ node to reference
  concept_ids from any branch, not just the host branch.

## Open questions

Detail-level — better resolved with a prototype than a discussion.

- **Mastery viz on path**: pip glyph (●●○○), fill metaphor (salt cellar
  filling), or icon saturation. Default leaning: pip glyph.
- **Path window size**: how many past/future nodes are visible exactly.
- **Section header treatment**: divider line, ingredient icon, both?
- **Branch accent colors**: specific pastel for Salt / Fat / Acid / Heat.
- **Map view**: full-curriculum scroll one tap away. Nice-to-have for v1?
  User said "fixed linear curriculum the user can see until the end" —
  argues yes eventually, deferred for now.
- **First-launch experience**: before any path progress exists, what does
  home look like? Onboarding value-quiz lives in Phase 7.
- **Sound design**: celebration sounds, per-branch motifs, mute default.
- **Haptic patterns**: celebration vs correct vs wrong vs milestone.
- **Mascot states**: which moments does it appear in, what does it do.
- **Streak freeze UX**: silent auto-grant, or a one-time "you got a freeze"
  reveal?
- **Profile / settings entry point**: top-right gear, slide-out, or skip
  in v1.

## Implications for in-flight plans

- **`docs/plans/2026-05-06-feat-a6-leveled-mastery-review-tab-plan.md`**:
  the bottom-tab Review with barbell icon is **superseded.** The review
  queue still exists as an engine concept; it surfaces as ◆ cross-branch
  nodes on the path, not as its own tab. Plan needs revision or replacement.
- **`docs/plans/2026-04-24-feat-cooking-fundamentals-app-v1-plan.md`**:
  home-screen guidance needs updating — current doc describes per-branch
  card list; new shape is path-window + Continue.
- **Content schema**
  (`apps/mobile/src/shared/content/schema.ts`): must support node-type
  distinction (★ opener / ○ practice / ◆ cross-branch) and let ◆ nodes
  reference concepts from any branch. Practice nodes need a way to express
  "same concepts as opener, level N."
- **Lesson player** (`apps/mobile/app/lesson/[id].tsx`): keep as-is for ★
  openers (theory + quiz). Skip theory phase for ○ practice. Pull from
  wider concept pool for ◆.
- **`@react-navigation/bottom-tabs`** is installed but unused. Can stay
  installed for v2 (interest-fork hub may reuse it) or be removed to keep
  deps honest.

## Next steps

→ `/ce:plan` to translate this into implementation plan(s). Likely splits
into:

1. Replace home screen (linear path window + Continue card + small streak chip).
2. Path data structure: ★ / ○ / ◆ node types + cross-branch references.
3. Polymorphic question renderer (foundation for v2+ mini-games).
4. Reward screen system (celebration variety pool + milestone tiers).
5. Streak-freeze grant logic.
6. Supersede the A.6 review-tab plan.

🤖 100% Claude (in conversation with Alberto)
