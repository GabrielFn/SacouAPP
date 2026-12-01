import type { CourtSessionTimeline } from "@sacou/match-engine";

/**
 * "Desfazer ponto" on the mandatory sheet runs DESFAZER, which takes the last action. It is offered
 * only when that last action is the point the sheet asks about: after "Corrigir" leaves several points
 * without an answer, the sheet asks about the oldest, and DESFAZER would take a newer one (R105).
 */
export function canUndoAskedPoint(
  timeline: CourtSessionTimeline | null,
  pointEventId: string | null,
): boolean {
  if (timeline === null || pointEventId === null) {
    return false;
  }
  return timeline.entries.at(-1)?.event.eventId === pointEventId;
}
