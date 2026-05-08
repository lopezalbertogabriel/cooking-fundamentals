// Path state store. One per user, lazily bootstrapped after sign-in.
//
// Optimistic local advance + queued server sync:
//   1. advance() updates local state instantly so the UI moves without
//      waiting on the network.
//   2. Each advance enqueues a "path" write (latest current_node_id)
//      and possibly a "mastery" write (when a section just completed).
//   3. flushOutbox() drains pending writes via supabase upserts. Latest
//      path-write wins (older entries are superseded). Mastery writes
//      dedupe by section_id.
//   4. NetInfo + AppState wiring at the bottom of this module fires
//      flushOutbox on connectivity regain / app foreground.
//
// The store reads the curriculum content store for sections — pure
// path math lives in path.ts; this file owns I/O + state.

import NetInfo from "@react-native-community/netinfo";
import { AppState } from "react-native";
import { create } from "zustand";

import { supabase } from "@/src/shared/db/supabase";
import { useContentStore } from "@/src/shared/content/store";

import { advanceFrom, getCurrentRuntimeNode, initialNodeId, type RuntimeNode } from "./path";

type Status = "idle" | "bootstrapping" | "ready" | "error";

type PathWrite = {
  kind: "path";
  user_id: string;
  current_node_id: string;
  sections_since_cross_branch: number;
};

type MasteryWrite = {
  kind: "mastery";
  user_id: string;
  section_id: string;
  mastered_at: string;
};

type PendingWrite = (PathWrite | MasteryWrite) & { ts: number };

type State = {
  status: Status;
  userId: string | null;
  currentNodeId: string | null;
  sectionsSinceCrossBranch: number;
  masteredSectionIds: Set<string>;
  outbox: PendingWrite[];
  lastError: string | null;
};

type Actions = {
  bootstrap: (userId: string) => Promise<void>;
  // Called by the renderer when a node passes. Computes the next node
  // from the current path state, updates local state optimistically,
  // and queues a server write. If the completed node was the LAST
  // practice node of a section, also queues a mastery write.
  advance: () => Promise<void>;
  flushOutbox: () => Promise<void>;
  reset: () => void;
};

const initial: State = {
  status: "idle",
  userId: null,
  currentNodeId: null,
  sectionsSinceCrossBranch: 0,
  masteredSectionIds: new Set(),
  outbox: [],
  lastError: null,
};

export const usePathStore = create<State & Actions>((set, get) => ({
  ...initial,

  bootstrap: async (userId) => {
    if (get().status === "bootstrapping" || get().status === "ready") return;
    set({ status: "bootstrapping", userId });

    try {
      // Pull the user's path row + mastery rows in parallel.
      const [pathRes, masteryRes] = await Promise.all([
        supabase
          .from("user_path_state")
          .select("current_node_id, sections_since_cross_branch")
          .eq("user_id", userId)
          .maybeSingle(),
        supabase
          .from("user_section_state")
          .select("section_id, mastered_at")
          .eq("user_id", userId)
          .not("mastered_at", "is", null),
      ]);

      if (pathRes.error) throw new Error(`path_state: ${pathRes.error.message}`);
      if (masteryRes.error) throw new Error(`section_state: ${masteryRes.error.message}`);

      const masteredSectionIds = new Set<string>(
        (masteryRes.data ?? []).map((r) => r.section_id as string),
      );

      // Existing user — hydrate from server.
      if (pathRes.data) {
        set({
          status: "ready",
          currentNodeId: pathRes.data.current_node_id,
          sectionsSinceCrossBranch: pathRes.data.sections_since_cross_branch,
          masteredSectionIds,
          lastError: null,
        });
        return;
      }

      // Brand-new user — write a fresh row at the first node of the
      // curriculum. Content must be loaded by now (ContentGate gates
      // PathGate; see _layout.tsx).
      const sections = useContentStore.getState().sections;
      const firstNodeId = initialNodeId(sections);
      if (!firstNodeId) {
        // No content seeded — can't bootstrap. Renderer should never
        // hit this in practice (ContentGate covers it), but be loud
        // if it ever does.
        throw new Error("no sections in content store; cannot bootstrap path");
      }

      const { error } = await supabase.from("user_path_state").insert({
        user_id: userId,
        current_node_id: firstNodeId,
        sections_since_cross_branch: 0,
      });
      if (error) throw new Error(`path_state insert: ${error.message}`);

      set({
        status: "ready",
        currentNodeId: firstNodeId,
        sectionsSinceCrossBranch: 0,
        masteredSectionIds,
        lastError: null,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      set({ status: "error", lastError: message });
    }
  },

  advance: async () => {
    const state = get();
    if (state.status !== "ready" || !state.currentNodeId || !state.userId) return;

    const sections = useContentStore.getState().sections;
    const result = advanceFrom(state.currentNodeId, state.sectionsSinceCrossBranch, sections);

    // null means: already terminal, unparseable id, or section gone.
    // No-op rather than silently corrupting state.
    if (!result) return;

    // Local optimistic update. Note: result.nextNodeId may equal
    // DONE_NODE_ID — that's a real terminal state we want to persist
    // (so the renderer can show curriculum complete on next launch).
    const newMastered = new Set(state.masteredSectionIds);
    if (result.masteredSectionId) newMastered.add(result.masteredSectionId);
    set({
      currentNodeId: result.nextNodeId,
      sectionsSinceCrossBranch: result.newSectionsSinceCb,
      masteredSectionIds: newMastered,
    });

    // Queue server writes.
    const ts = Date.now();
    const writes: PendingWrite[] = [
      {
        kind: "path",
        user_id: state.userId,
        current_node_id: result.nextNodeId,
        sections_since_cross_branch: result.newSectionsSinceCb,
        ts,
      },
    ];
    if (result.masteredSectionId) {
      writes.push({
        kind: "mastery",
        user_id: state.userId,
        section_id: result.masteredSectionId,
        mastered_at: new Date(ts).toISOString(),
        ts,
      });
    }
    set({ outbox: [...get().outbox, ...writes] });

    void get().flushOutbox();
  },

  flushOutbox: async () => {
    const { outbox } = get();
    if (outbox.length === 0) return;

    // Deduplicate: keep only the latest path write; keep latest
    // mastery write per section_id.
    const latestPath = [...outbox].reverse().find((w) => w.kind === "path") as
      | PathWrite & { ts: number }
      | undefined;
    const latestMasteryBySection = new Map<string, MasteryWrite & { ts: number }>();
    for (const w of outbox) {
      if (w.kind === "mastery") latestMasteryBySection.set(w.section_id, w);
    }

    try {
      const tasks: Promise<void>[] = [];
      if (latestPath) tasks.push(upsertPath(latestPath));
      for (const m of latestMasteryBySection.values()) {
        tasks.push(upsertMastery(m));
      }
      await Promise.all(tasks);
      set({ outbox: [], lastError: null });
    } catch (err) {
      // Leave outbox in place; retry triggers will re-fire.
      set({ lastError: err instanceof Error ? err.message : String(err) });
    }
  },

  reset: () => set({ ...initial }),
}));

// Convenience: derive the current runtime descriptor from the store.
// Lives here (not in usePath.ts) so the path store + content store
// stay coupled in one place. Hooks file just re-exports.
export function selectCurrentRuntimeNode(): RuntimeNode | null {
  const { currentNodeId } = usePathStore.getState();
  if (!currentNodeId) return null;
  const sections = useContentStore.getState().sections;
  return getCurrentRuntimeNode(currentNodeId, sections);
}

async function upsertPath(w: PathWrite): Promise<void> {
  const { error } = await supabase
    .from("user_path_state")
    .upsert(
      {
        user_id: w.user_id,
        current_node_id: w.current_node_id,
        sections_since_cross_branch: w.sections_since_cross_branch,
      },
      { onConflict: "user_id" },
    );
  if (error) throw new Error(`path upsert: ${error.message}`);
}

async function upsertMastery(w: MasteryWrite): Promise<void> {
  const { error } = await supabase
    .from("user_section_state")
    .upsert(
      {
        user_id: w.user_id,
        section_id: w.section_id,
        mastered_at: w.mastered_at,
      },
      { onConflict: "user_id,section_id" },
    );
  if (error) throw new Error(`mastery upsert: ${error.message}`);
}

// ─── retry triggers ─────────────────────────────────────────────────
// Module-load wiring: flush whenever connectivity returns or the app
// foregrounds. Both are best-effort — duplicates are harmless because
// every write is idempotent.

NetInfo.addEventListener((s) => {
  if (s.isConnected) void usePathStore.getState().flushOutbox();
});

AppState.addEventListener("change", (s) => {
  if (s === "active") void usePathStore.getState().flushOutbox();
});
