import { useRouter } from "expo-router";

import { strings } from "../../../strings/pt-BR";
import { BalanceIcon } from "../../../ui/Icons";
import { DoneStrip, InfoStrip } from "../../../ui/NoticeStrip";
import { groupRatingsHref } from "../../groups/navigation";
import type { DrawNotesStrip } from "../model/draw-notes";

const texts = strings.draw.notes;

export interface DrawNotesProps {
  readonly groupId: string;
  readonly roundId: string;
  readonly strip: DrawNotesStrip;
}

/**
 * "4 dos 14 confirmados estão sem nota conferida." with "Conferir notas", opening 19b with only the group
 * and the round on the route; or "Notas conferidas. Toque em Sortear de novo." (criteria 67 and 69).
 */
export function DrawNotes({ groupId, roundId, strip }: DrawNotesProps) {
  const router = useRouter();
  if (strip === null) return null;
  if (strip.kind === "reviewed") return <DoneStrip text={texts.reviewed} />;
  return (
    <InfoStrip
      text={texts.pending(strip.pending, strip.confirmed)}
      action={texts.review}
      accessibilityLabel={texts.reviewLabel(strip.pending, strip.confirmed)}
      onPress={() => {
        router.push(groupRatingsHref(groupId, roundId));
      }}
    >
      <BalanceIcon />
    </InfoStrip>
  );
}
