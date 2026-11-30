import { View } from "react-native";

import { wallClockNow } from "../../../services/api/wall-clock";
import { strings } from "../../../strings/pt-BR";
import { useTheme } from "../../../theme/theme-context";
import { fontFamilies } from "../../../theme/tokens.data";
import { BalanceIcon, LockIcon } from "../../../ui/Icons";
import { LevelSheet } from "../../../ui/LevelSheet";
import { InfoStrip } from "../../../ui/NoticeStrip";
import { Text } from "../../../ui/Text";
import type { MembersScreenModel } from "../hooks/use-members-screen";
import { memberRowModel } from "../model/members.selectors";

// The level of screen 19, for admins and co-admins only (ADR 0047): the screen never draws these for
// Placar and Jogador.

const ratingTexts = strings.ratings;

export interface PendingNotesStripProps {
  readonly count: number;
  readonly onReview: () => void;
}

/** "⚖ 3 notas do sorteio para conferir." with "Conferir" (opens 19b): the informative strip (criterion 64). */
export function PendingNotesStrip({ count, onReview }: PendingNotesStripProps) {
  return (
    <InfoStrip
      text={ratingTexts.pending.count(count)}
      action={ratingTexts.pending.review}
      accessibilityLabel={ratingTexts.pendingLabel(count)}
      onPress={onReview}
    >
      <BalanceIcon />
    </InfoStrip>
  );
}

/** "Só admins veem a nota. Ela serve para equilibrar os times.", under the title (criterion 66). */
export function LevelPrivacyLine() {
  return <Text variant="muted">{ratingTexts.privacyRow}</Text>;
}

/** "🔒 NOTA DO SORTEIO", the head of the column of the levels at the right of the first section. */
export function LevelColumnHeader() {
  const { tokens } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.spacing.xs }}>
      <LockIcon />
      <Text
        variant="muted"
        style={{ fontFamily: fontFamilies.body700, fontSize: tokens.fontSizes.small }}
      >
        {ratingTexts.columnHeader}
      </Text>
    </View>
  );
}

export interface MemberLevelDialogProps {
  readonly model: MembersScreenModel;
}

/** The sheet 19a over screen 19: the draft is in the reducer of the screen, the level in the cache. */
export function MemberLevelDialog({ model }: MemberLevelDialogProps) {
  const sheet = model.levelSheet;
  if (sheet === null) return null;
  const row = memberRowModel(sheet.target, wallClockNow());
  const { level } = sheet;
  return (
    <LevelSheet
      visible
      name={row.title}
      detail={row.detail}
      initials={row.initials}
      dashedAvatar={row.dashedAvatar}
      suggestion={level.kind === "suggested" ? level.tenths : null}
      value={sheet.shown}
      pending={model.pending}
      errorText={model.errorText}
      onChange={(tenths) => {
        model.dispatch({ type: "level-drafted", tenths });
      }}
      onSave={(tenths) => {
        model.saveLevel(sheet.target.memberId, tenths);
      }}
      onClose={() => {
        model.dispatch({ type: "level-closed" });
      }}
    />
  );
}
