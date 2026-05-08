// Curriculum content store. Single source of truth at runtime — the
// renderer reads sections + questions through the selector hooks in
// hooks.ts; nothing else touches the network for content.
//
// Boot flow (called once from the root layout, never per-mount):
//   1. status: 'hydrating'
//   2. Try AsyncStorage cache. If hit → status: 'ready', render
//      immediately while a background refresh runs.
//   3. Background refresh:
//        - Cheap meta query → if content_hash unchanged, exit (cache
//          stays authoritative).
//        - Hash differs → full pull of sections + questions, replace
//          state, write through cache.
//   4. If no cache AND the background fetch fails → status: 'gated'
//      so the OfflineGate component can show.
//
// We never await the refresh in boot(). First paint depends only on
// the cache check — adding network latency to cold start would defeat
// the whole point of having a warm cache.

import { create } from "zustand";

import { readCache, writeCache } from "./cache";
import { fetchContentMeta, fetchQuestions, fetchSections, indexQuestions } from "./fetch";
import type { Question, QuestionIndex, Section } from "./types";

type Status = "idle" | "hydrating" | "ready" | "gated";

type State = {
  status: Status;
  sections: Section[];
  questions: Question[];
  questionIndex: QuestionIndex;
  contentHash: string | null;
  lastError: string | null;
};

type Actions = {
  // Fired once from the root layout effect. Idempotent — repeat calls
  // before 'ready' are no-ops.
  boot: () => Promise<void>;
  // Force a network refresh regardless of hash. Used by the offline
  // gate's retry button. Throws on network failure so the caller can
  // re-render the gate with a "tried, still nothing" hint.
  refresh: () => Promise<void>;
};

const initial: State = {
  status: "idle",
  sections: [],
  questions: [],
  questionIndex: new Map(),
  contentHash: null,
  lastError: null,
};

export const useContentStore = create<State & Actions>((set, get) => ({
  ...initial,

  boot: async () => {
    if (get().status !== "idle") return;
    set({ status: "hydrating" });

    const cached = await readCache();
    if (cached) {
      set({
        status: "ready",
        sections: cached.sections,
        questions: cached.questions,
        questionIndex: indexQuestions(cached.questions),
        contentHash: cached.contentHash,
      });
    }

    // Background refresh. Don't await — first paint shouldn't pay
    // for the network roundtrip when the cache is warm.
    void backgroundRefresh(set, get, /* hadCache */ cached !== null);
  },

  refresh: async () => {
    await pullAndApply(set, get);
  },
}));

// Shared refresh path used by both boot() (fire-and-forget) and
// refresh() (awaited from the offline retry).
async function pullAndApply(
  set: (partial: Partial<State>) => void,
  get: () => State & Actions,
): Promise<void> {
  const meta = await fetchContentMeta();
  // Already up to date — bail early. The cheap meta query keeps cold
  // launches fast when content hasn't changed.
  if (meta.contentHash === get().contentHash) return;

  const [sections, questions] = await Promise.all([fetchSections(), fetchQuestions()]);
  await writeCache({ sections, questions, contentHash: meta.contentHash });
  set({
    status: "ready",
    sections,
    questions,
    questionIndex: indexQuestions(questions),
    contentHash: meta.contentHash,
    lastError: null,
  });
}

async function backgroundRefresh(
  set: (partial: Partial<State>) => void,
  get: () => State & Actions,
  hadCache: boolean,
): Promise<void> {
  try {
    await pullAndApply(set, get);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (hadCache) {
      // Cache rendered fine; quietly note the refresh failure.
      // Next launch will retry. Don't disrupt the user.
      set({ lastError: message });
    } else {
      // No cache, no network → there's nothing to render. Surface
      // the offline gate.
      set({ status: "gated", lastError: message });
    }
  }
}
