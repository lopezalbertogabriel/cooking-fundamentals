import { useCallback, useEffect, useState } from "react";

import { useAuth } from "@/src/features/auth/AuthContext";
import { supabase } from "@/src/shared/db/supabase";

import type { MasteryFields } from "./mastery";

// Hook for screens that need to read the user's mastery state across all
// concepts. One-shot fetch on mount + on session change. Manual refresh
// callback for screens that mutate state and want to see the result.
//
// Not reactive (no Realtime subscription). For Milestone A scale that's
// fine — mastery changes lag the UI by at most a screen transition.
// Reach for Realtime when multiple devices or many users hit the same
// rows; both are post-Milestone-A concerns.

export type MasteryByConcept = Map<string, MasteryFields>;

export type UseMasteryState = {
  data: MasteryByConcept;
  loading: boolean;
  refresh: () => Promise<void>;
};

export function useMasteryState(): UseMasteryState {
  const { session } = useAuth();
  const [data, setData] = useState<MasteryByConcept>(() => new Map());
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!session?.user) {
      setData(new Map());
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data: rows, error } = await supabase
      .from("user_concept_state")
      .select(
        "concept_id,correct_streak,total_seen,total_correct,last_seen_at,mastered_at,needs_review",
      )
      .eq("user_id", session.user.id);
    if (error) {
      console.error("[mastery] fetch failed:", error);
      setLoading(false);
      return;
    }
    const map: MasteryByConcept = new Map();
    type Row = MasteryFields & { concept_id: string };
    for (const row of (rows ?? []) as Row[]) {
      const { concept_id, ...fields } = row;
      map.set(concept_id, fields);
    }
    setData(map);
    setLoading(false);
  }, [session]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { data, loading, refresh };
}
