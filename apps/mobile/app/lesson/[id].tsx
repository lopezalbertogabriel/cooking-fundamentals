// Phase 0 placeholder — the lesson route is being replaced by /session
// in Phase 4. Until then this redirects to the home screen so any
// surviving deep links don't dead-end.
//
// See docs/plans/2026-05-07-feat-main-screen-and-core-loop-redesign-plan.md.

import { Redirect } from "expo-router";

export default function LessonRedirect() {
  return <Redirect href="/" />;
}
