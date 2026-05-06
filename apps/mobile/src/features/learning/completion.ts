import { useCallback, useEffect, useState } from "react";

import { useAuth } from "@/src/features/auth/AuthContext";
import { supabase } from "@/src/shared/db/supabase";

// Reads + writes for lesson_completion. The home screen uses this to
// compute the unlock graph (a lesson with non-empty requires_lesson_ids
// is locked until every prereq is in the user's completion set). The
// lesson player calls recordLessonCompletion when phase reaches
// "complete".

/** Idempotent — composite-PK upsert with ignoreDuplicates. */
export async function recordLessonCompletion(lessonId: string): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    console.warn("[completion] no authed user; skipping");
    return;
  }
  const { error } = await supabase.from("lesson_completion").upsert(
    { user_id: user.id, lesson_id: lessonId },
    { onConflict: "user_id,lesson_id", ignoreDuplicates: true },
  );
  if (error) console.error("[completion] upsert failed:", error);
}

export type UseCompletedLessons = {
  data: Set<string>;
  loading: boolean;
  refresh: () => Promise<void>;
};

/** Reactive read of the user's completed lesson ids. */
export function useCompletedLessons(): UseCompletedLessons {
  const { session } = useAuth();
  const [data, setData] = useState<Set<string>>(() => new Set());
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!session?.user) {
      setData(new Set());
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data: rows, error } = await supabase
      .from("lesson_completion")
      .select("lesson_id")
      .eq("user_id", session.user.id);
    if (error) {
      console.error("[completion] fetch failed:", error);
      setLoading(false);
      return;
    }
    setData(new Set((rows ?? []).map((r: { lesson_id: string }) => r.lesson_id)));
    setLoading(false);
  }, [session]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { data, loading, refresh };
}
