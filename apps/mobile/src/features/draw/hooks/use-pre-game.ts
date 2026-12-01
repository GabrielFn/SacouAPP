import type { GroupSettings } from "@sacou/match-engine";
import type { Result } from "@sacou/volley-rules";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "expo-router";

import type { Member } from "../../../services/api/sacou-api";
import { wallClockNow } from "../../../services/api/wall-clock";
import { useServices } from "../../../services/services-context";
import { useCourtRuntime } from "../../court/hooks/court-runtime-context";
import { courtHref, takeOverHref } from "../../court/navigation";
import { useCourtSummaryLookup } from "../../court/hooks/use-court-summary-lookup";
import { useOnline } from "../../../services/api/use-online";
import { useRoundCourt, type RoundCourtRead } from "../../court/hooks/use-round-court";
import {
  useOtherRoundCourt,
  type OtherRoundCourtRead,
} from "../../court/hooks/use-other-round-court";
import type { RoundEndLookup } from "../../court/ports/round-end-lookup";
import type { DrawArrangement } from "../model/draw-arrangement";
import type { DrawFlowAction, DrawFlowState } from "../model/draw-flow.reducer";
import { positionsOf, profilePositionsOf } from "../model/default-lineup";
import type { MatchStartInput } from "../model/match-start";
import {
  closeFirstOf,
  otherCourtView,
  stillToClose,
  courtToSettle,
  unsentForeignCourt,
  type CloseFirst,
  type OtherCourtView,
} from "../model/other-court-view";
import { startRecoveryOf, type StartRecovery } from "../model/start-recovery";
import {
  startFromDraw,
  startOrTakeOver,
  type CourtOpening,
  type StartFromDrawError,
  type SummaryCheck,
} from "../session/start-from-draw";

export interface PreGameDeps {
  readonly groupId: string;
  readonly roundId: string;
  readonly state: DrawFlowState;
  readonly dispatch: (action: DrawFlowAction) => void;
  readonly arrangement: DrawArrangement;
  readonly settings: GroupSettings;
  readonly members: readonly Member[];
}

export interface PreGameModel {
  /** Base, choices, teams and positions: what every selector of the 08 reads. */
  readonly input: MatchStartInput;
  readonly court: RoundCourtRead;
  /** A match open in another round on this phone, and what the 08 does about it (R97, D2, D5). */
  readonly otherCourt: OtherCourtView;
  /** Still reading the log for that match: the start waits. */
  readonly readingOther: boolean;
  readonly starting: boolean;
  /** Why the last "Começar partida" did not start, `null` otherwise. */
  readonly startError: StartFromDrawError | null;
  /** What the sheet offers after that failure (question 305): derived, never stored. */
  readonly startRecovery: StartRecovery;
  /** "Sortear": the coin decides who serves first (D10). */
  readonly flip: () => void;
  /** "Começar partida": a forgotten match, or one of another account, opens its sheet first. */
  readonly start: () => void;
  /** "Começar mesmo assim": the start without the summary of the server (question 305). */
  readonly startAnyway: () => void;
  /** "Abrir a partida aberta" (R97, D2). */
  readonly openOther: () => void;
  /** "Encerrar e começar" (R97, D5) and "Fechar e começar" (R104) of the sheets. */
  readonly confirmCloseOther: () => void;
  readonly cancelCloseOther: () => void;
}

interface StartVariables {
  readonly input: MatchStartInput;
  /** The match of another round to close before starting, confirmed on its sheet, or `null`. */
  readonly closeFirst: CloseFirst | null;
  readonly check: SummaryCheck;
}

function otherOf(read: OtherRoundCourtRead, rounds: RoundEndLookup): OtherCourtView {
  if (read.status === "reading" || read.court === null) return { kind: "none" };
  const now = wallClockNow();
  const origin = read.court.origin;
  return otherCourtView(
    read.court,
    origin === null ? { kind: "unknown" } : rounds.endOf(origin, read.court.openedAt, now),
    now,
  );
}

/**
 * Sheet 08 (D6, D7). Its choices live in the flow of screen 07; the start runs as a local mutation (no
 * network: `networkMode: "always"`), so its status is not a flag of the screen, and its answer holds
 * only a route or a code. On success the court replaces the draw, so "Voltar" never returns to it.
 */
export function usePreGame(deps: PreGameDeps): PreGameModel {
  const { coinFlip, roundEnds } = useServices();
  const runtime = useCourtRuntime();
  const router = useRouter();
  const court = useRoundCourt(deps.roundId);
  const online = useOnline();
  const origin = { groupId: deps.groupId, roundId: deps.roundId };
  // Read only on the tap: the summary decides between the court and the 09a (E4.11, D5).
  const summary = useCourtSummaryLookup(origin, false);
  const input: MatchStartInput = {
    arrangement: deps.arrangement,
    settings: deps.settings,
    positionOf: positionsOf(deps.members),
    profilePositionsOf: profilePositionsOf(deps.members),
    preGame: deps.state.preGame,
  };
  const local = court.status === "read" ? court.court : null;
  const start = useMutation({
    mutationFn: ({
      input: variables,
      closeFirst,
      check,
    }: StartVariables): Promise<Result<CourtOpening, StartFromDrawError>> =>
      startOrTakeOver({
        check,
        lookUp: () => (online ? summary.refresh() : Promise.resolve(undefined)),
        local,
        confirmedClose: closeFirst?.courtSessionId ?? null,
        start: () => startFromDraw(runtime, origin, variables, closeFirst),
      }),
    networkMode: "always",
    gcTime: 0,
    scope: { id: `court-start:${deps.roundId}` },
    onSuccess: (result) => {
      if (!result.ok) {
        // Nothing of that court is on the server to take over: its sheet asks to close it here.
        if (result.error === "other-account-unsent") deps.dispatch({ type: "close-other-asked" });
        return;
      }
      if (result.value.kind === "court") {
        router.replace(courtHref("court", { courtSessionId: result.value.courtSessionId }));
      } else {
        router.push(takeOverHref(origin));
      }
    },
  });
  // Read again once each start settles: a start may close the old match and then fail (R97, D5).
  const otherRead = useOtherRoundCourt(deps.roundId, start.isPending ? 0 : start.submittedAt);
  const answer = start.data;
  const run = (closeFirst: CloseFirst | null, check: SummaryCheck = "read") => {
    if (!start.isPending) start.mutate({ input, closeFirst, check });
  };
  const startError: StartFromDrawError | null =
    answer?.ok === false ? answer.error : start.error === null ? null : "failed";
  const otherCourt = courtToSettle(
    otherOf(otherRead, roundEnds),
    unsentForeignCourt(local, startError),
  );
  const attempt = start.variables;
  const startRecovery = startRecoveryOf(startError, attempt?.check ?? "read");
  return {
    input,
    court,
    otherCourt,
    readingOther: otherRead.status === "reading",
    starting: start.isPending,
    startError,
    startRecovery,
    flip: () => {
      deps.dispatch({ type: "first-server-chosen", side: coinFlip.flip() });
    },
    start: () => {
      if (closeFirstOf(otherCourt) === null) run(null);
      else deps.dispatch({ type: "close-other-asked" });
    },
    startAnyway: () => {
      if (startRecovery === "none") return;
      // The old match confirmed on the sheet for the attempt that failed is still the one to end.
      const confirmed = attempt?.closeFirst ?? null;
      run(stillToClose(otherCourt, confirmed) ? confirmed : null, "skipped");
    },
    openOther: () => {
      if (otherCourt.kind === "open") {
        router.push(courtHref("court", { courtSessionId: otherCourt.courtSessionId }));
      }
    },
    confirmCloseOther: () => {
      deps.dispatch({ type: "close-other-dismissed" });
      const confirmed = closeFirstOf(otherCourt);
      if (confirmed !== null) run(confirmed);
    },
    cancelCloseOther: () => {
      deps.dispatch({ type: "close-other-dismissed" });
    },
  };
}
