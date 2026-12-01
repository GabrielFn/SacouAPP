import { useState } from "react";

import { strings } from "../../../strings/pt-BR";
import type { ScreenAction } from "../../../ui/ActionButtons";
import { ConfirmSheet } from "../../../ui/ConfirmSheet";
import { ErrorScreen } from "../../../ui/ErrorScreen";
import { takeOverActionOf, type TakeOverOffer } from "../takeover/take-over-offer";

/** The courts of another account, or of none (ADR 0067, D8). */
export type OwnerBlock = "other-account" | "unowned";

export interface CourtBlockedViewProps {
  readonly kind: OwnerBlock;
  /** Points of this phone the server never got: taking the court over leaves them out (S4). */
  readonly unsentPoints: number;
  readonly onLeave: () => void;
  /** "Assumir a quadra" only when offered: never to a player, nor before the round is known. */
  readonly offer: TakeOverOffer;
}

const TEXTS = {
  "other-account": strings.court.otherAccount,
  unowned: strings.court.unowned,
} as const satisfies Record<OwnerBlock, unknown>;

type BlockedTexts = (typeof TEXTS)[OwnerBlock];

/** The body by what is offered: only the offered (or still read) court talks of taking it over. */
function bodyOf(texts: BlockedTexts, offer: TakeOverOffer): string {
  switch (offer.kind) {
    case "not-allowed":
      return texts.bodyReadOnly;
    case "unconfirmed":
      return texts.bodyRoleUnread;
    case "offered":
    case "pending":
      return texts.body;
  }
}

/**
 * The court of another account, or of none (ADR 0067, D8): no gesture, only "Sair da quadra" and
 * "Assumir a quadra", which first says how many points of this phone will be left out. A role that does
 * not write the court sees only "Sair da quadra", with a body that says why (R103, F2), and so does
 * the account whose role could not be read.
 */
export function CourtBlockedView({ kind, unsentPoints, onLeave, offer }: CourtBlockedViewProps) {
  const texts = TEXTS[kind];
  const onTakeOver = takeOverActionOf(offer);
  const { discard } = strings.court;
  const [confirming, setConfirming] = useState(false);
  const takeOver: readonly ScreenAction[] =
    onTakeOver === null
      ? []
      : [
          {
            label: texts.takeOver,
            onPress: () => {
              if (unsentPoints > 0) setConfirming(true);
              else onTakeOver();
            },
          },
        ];
  return (
    <>
      <ErrorScreen
        title={texts.title}
        body={bodyOf(texts, offer)}
        actions={[
          ...takeOver,
          {
            label: texts.leave,
            variant: takeOver.length > 0 ? "outline" : undefined,
            onPress: onLeave,
          },
        ]}
      />
      <ConfirmSheet
        visible={confirming && onTakeOver !== null}
        title={discard.title(unsentPoints)}
        body={discard.body}
        confirmLabel={discard.confirm}
        cancelLabel={discard.cancel}
        onConfirm={() => {
          setConfirming(false);
          onTakeOver?.();
        }}
        onCancel={() => {
          setConfirming(false);
        }}
      />
    </>
  );
}
