import { useEffect } from "react";

import { useServices } from "../../../services/services-context";
import { watchWriter, WRITER_CHECK_INTERVAL_MS } from "../sync/detect-takeover";
import { useCourtSync } from "./court-sync-context";

/** The court of the route: it is watched only in front, loaded and taking gestures. */
export interface WatchedCourt {
  readonly focused: boolean;
  readonly ready: boolean;
  readonly blocked: boolean;
}

/**
 * While the court is in front and marking, asks the server every 15 s who writes it (R103, S3): when
 * another phone took it over, the session is marked and the court turns into the 09b by itself. With
 * the app in the background nothing is read: the watch asks `AppForeground`, as the upload does.
 */
export function useWriterWatch(courtSessionId: string, court: WatchedCourt): void {
  const { scheduler, appForeground } = useServices();
  const sync = useCourtSync();
  const watching = court.focused && court.ready && !court.blocked;
  useEffect(() => {
    if (!watching) return undefined;
    return watchWriter({
      scheduler,
      intervalMs: WRITER_CHECK_INTERVAL_MS,
      inFront: () => appForeground.isInFront(),
      check: () => sync.checkWriter(courtSessionId),
    });
  }, [scheduler, appForeground, sync, courtSessionId, watching]);
}
