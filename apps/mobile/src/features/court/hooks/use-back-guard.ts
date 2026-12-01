import { useEffect, useRef } from "react";

import { useServices } from "../../../services/services-context";

/**
 * Blocks the back button of the phone while `active`. `onAttempt` runs on each press; it is read
 * from a ref, so a new function on each render does not release and block the button again.
 */
export function useBackGuard(active: boolean, onAttempt?: () => void): void {
  const { backGuard } = useServices();
  const latest = useRef(onAttempt);
  useEffect(() => {
    latest.current = onAttempt;
  });
  useEffect(
    () =>
      active
        ? backGuard.block(() => {
            latest.current?.();
          })
        : undefined,
    [active, backGuard],
  );
}
