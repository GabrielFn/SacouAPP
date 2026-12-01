import {
  getUnattributedPoints,
  type CourtSessionTimeline,
  type MemberId,
  type PointAuthorship,
} from "@sacou/match-engine";
import { useCallback, useEffect, useMemo, useReducer } from "react";

import { strings } from "../../../strings/pt-BR";
import { useServices } from "../../../services/services-context";
import { attributionSheet, type AttributionSheetModel } from "../attribution/attribution-selectors";
import {
  acceptsSheetTouch,
  attributionSheetReducer,
  INITIAL_ATTRIBUTION_SHEET,
  type AttributionSheetState,
  type SheetWarning,
} from "../attribution/attribution-sheet.reducer";
import type { ScreenReaderAnnouncer } from "../ports/screen-reader-announcer";
import { DEFAULT_POINT_KIND, type AuthoredPointKind } from "../attribution/attribution.reducer";
import { canUndoAskedPoint } from "../attribution/mandatory-undo";
import { refusalText } from "../model/refusal-text";
import type { PlayCommand } from "../session/command-drafts";
import type { CommandResult } from "../session/court-session-controller";

export interface MandatoryAttributionHandle {
  /** The sheet for the oldest point nobody answered; `null` when there is none. */
  readonly model: AttributionSheetModel | null;
  readonly warning: string | null;
  readonly onChooseKind: (kind: AuthoredPointKind) => void;
  readonly onAuthor: (memberId: MemberId) => void;
  readonly onOpponentError: () => void;
  /** Toque fora, voltar do Android. */
  readonly onCloseAttempt: () => void;
  /** Whether "Desfazer ponto" shows: only when the point asked about is the last action. */
  readonly canUndoPoint: boolean;
  /** "Desfazer ponto" is a touch of the sheet too: it waits for the 700 ms like the others. */
  readonly onUndoPoint: (undo: () => void) => void;
}

function warningText(warning: SheetWarning | null): string | null {
  const { mandatory } = strings.courtPlayers.attribution;
  if (warning === null) {
    return null;
  }
  return warning === "choose-author"
    ? mandatory.warningChooseAuthor
    : mandatory.warningChooseKindAndAuthor;
}

/**
 * Each attempt to close reads the warning out: the live region of the notice does not read again a
 * text that did not change, and the second attempt shows the same warning (R105).
 */
export function announceCloseWarning(
  screenReader: ScreenReaderAnnouncer,
  state: AttributionSheetState,
): void {
  const next = attributionSheetReducer(state, { type: "close-attempted" }).warning;
  const text = warningText(next);
  // A new warning is read by the live region of the sheet; only the same warning again is announced.
  if (text !== null && next === state.warning) {
    screenReader.announce(text);
  }
}

/**
 * "De quem foi?" when the group asks for an author on every point (R105). Which point it asks about
 * is read from the log, never kept: the oldest one without an answer. So "Desfazer" of the answer
 * brings the sheet back for the same point, and the leftovers of "Corrigir" are asked one by one.
 * What the person did on the sheet (the type, the warning) is the reducer's; it starts over when the
 * point changes. Off, it never asks.
 */
export function useMandatoryAttribution(
  timeline: CourtSessionTimeline | null,
  dispatch: (command: PlayCommand) => Promise<CommandResult>,
  enabled: boolean,
): MandatoryAttributionHandle {
  const { courtRoster, clock, screenReader } = useServices();
  const [state, send] = useReducer(attributionSheetReducer, INITIAL_ATTRIBUTION_SHEET);
  const pointEventId =
    enabled && timeline !== null ? (getUnattributedPoints(timeline)[0]?.eventId ?? null) : null;
  useEffect(() => {
    send(
      pointEventId === null
        ? { type: "point-cleared" }
        : { type: "point-shown", pointEventId, at: clock.now() },
    );
  }, [pointEventId, clock]);
  const model = useMemo(() => {
    if (timeline === null || pointEventId === null) {
      return null;
    }
    const sheet = attributionSheet(timeline, courtRoster, {
      status: "open",
      pointEventId,
      kind: state.kind ?? DEFAULT_POINT_KIND,
      next: [],
      refusal: state.refusal,
    });
    // No type is chosen for the person: a chip shows as picked only after they pick it.
    return sheet === null
      ? null
      : {
          ...sheet,
          kinds: sheet.kinds.map((chip) => ({
            ...chip,
            selected: chip.selected && state.kind !== null,
          })),
        };
  }, [timeline, pointEventId, courtRoster, state.kind, state.refusal]);

  const touching = useCallback(
    () => state.pointEventId === pointEventId && acceptsSheetTouch(state, clock.now()),
    [state, pointEventId, clock],
  );
  const record = useCallback(
    (authorship: PointAuthorship) => {
      if (pointEventId === null) {
        return;
      }
      void dispatch({ type: "attribute-point", pointEventId, authorship }).then((result) => {
        if (!result.ok) {
          send({ type: "command-refused", text: refusalText(result.error) });
        }
      });
    },
    [dispatch, pointEventId],
  );
  const canUndoPoint = canUndoAskedPoint(timeline, pointEventId);
  return {
    model,
    warning: warningText(state.warning),
    canUndoPoint,
    onChooseKind: useCallback(
      (kind: AuthoredPointKind) => {
        if (touching()) {
          send({ type: "kind-chosen", kind });
        }
      },
      [touching],
    ),
    onAuthor: useCallback(
      (author: MemberId) => {
        if (!touching()) {
          return;
        }
        if (state.kind === null) {
          send({ type: "author-attempted-without-kind" });
        } else {
          record({ kind: state.kind, author });
        }
      },
      [touching, state.kind, record],
    ),
    onOpponentError: useCallback(() => {
      if (touching()) {
        record({ kind: "opponent-error", author: null });
      }
    }, [touching, record]),
    onUndoPoint: useCallback(
      (undo: () => void) => {
        if (canUndoPoint && touching()) {
          undo();
        }
      },
      [canUndoPoint, touching],
    ),
    onCloseAttempt: useCallback(() => {
      send({ type: "close-attempted" });
      announceCloseWarning(screenReader, state);
    }, [screenReader, state]),
  };
}
