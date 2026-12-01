import type { RoundCourt } from "../session/round-court";
import type { CourtSummaryLookup } from "./court-summary-lookup";
import {
  roundCourtStep,
  type RoundCourtEntryAction,
  type RoundCourtStep,
} from "./round-court-entry";

/** Where a tap that opened something leads: the 09a or the court of this phone. */
export type RoundCourtDestination = Exclude<RoundCourtStep, { readonly kind: "failed" }>;

export interface RoundCourtTapDeps {
  /**
   * Set while a tap reads the summary. It is read and written at once, not on the next render: a
   * second tap before the button redraws as busy starts no second read.
   */
  readonly inFlight: { current: boolean };
  /** The summary read now, or `undefined` when this phone opens its own court without asking. */
  readonly read: () => Promise<CourtSummaryLookup | undefined>;
  readonly local: RoundCourt | null;
  readonly dispatch: (action: RoundCourtEntryAction) => void;
  readonly go: (destination: RoundCourtDestination) => void;
}

/** One tap on "Abrir quadra": reads the summary once, then opens the 09a or the court, or says why not. */
export async function tapRoundCourt(deps: RoundCourtTapDeps): Promise<void> {
  const { inFlight, dispatch } = deps;
  if (inFlight.current) return;
  inFlight.current = true;
  try {
    dispatch({ type: "asked" });
    const step = roundCourtStep(await deps.read(), deps.local);
    if (step.kind === "failed") {
      dispatch({ type: "failed", reason: step.reason });
      return;
    }
    dispatch({ type: "opened" });
    deps.go(step);
  } catch {
    // A read that threw is a tap that opened nothing: said, with "Tentar de novo", never a busy button.
    dispatch({ type: "failed", reason: "failed" });
  } finally {
    inFlight.current = false;
  }
}
