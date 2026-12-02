import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { strings } from "../../../strings/pt-BR";
import { useTheme } from "../../../theme/theme-context";
import { ChevronRightIcon, LockIcon } from "../../../ui/Icons";
import { Text } from "../../../ui/Text";
import { matchStatsHref } from "../../match-stats/navigation";
import type { MatchLineModel } from "../model/match-history";
import { listRowStyle } from "./list-row-style";

export interface MatchRowProps {
  readonly line: MatchLineModel;
  /** The last row of a list has no line under it. */
  readonly last: boolean;
  /** The small words under the result ("ter., 24 de nov. · Racha de terça · No banco"). */
  readonly children?: ReactNode;
}

export interface MatchRowFrameProps extends MatchRowProps {
  /** What closes the row on the right, after the score. */
  readonly trailing: ReactNode;
}

/** The shared parts of a line of "Suas partidas": the result, the caption, the +/−, the score and its mark on the right. */
function MatchRowFrame({ line, last, children, trailing }: MatchRowFrameProps) {
  const { colors, tokens } = useTheme();
  return (
    <View style={{ ...listRowStyle(colors, tokens, last), minHeight: tokens.sizes.settingRowMin }}>
      <View style={{ flex: 1, gap: tokens.spacing.xs }}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {line.resultLabel}
        </Text>
        {children === undefined || children === null ? null : (
          <Text variant="caption" numberOfLines={2}>
            {children}
          </Text>
        )}
      </View>
      {line.balance === null ? null : (
        <Text variant="caption" tabular>
          {line.balance}
        </Text>
      )}
      <Text variant="title" tabular>
        {line.score}
      </Text>
      {trailing}
    </View>
  );
}

/** A match of a group the person is in: an arrow, and the tap opens "Partida" (R105 S2, criterion 11). */
export function MatchRow(props: MatchRowProps) {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.line.accessibilityLabel}
      accessibilityHint={strings.stats.match.openHint}
      android_ripple={{ color: colors.borderDivider }}
      onPress={() => {
        router.push(matchStatsHref(props.line.target));
      }}
    >
      <MatchRowFrame {...props} trailing={<ChevronRightIcon />} />
    </Pressable>
  );
}

/** A match of a group the person left ("Grupo que você saiu", question 311): a lock, never a tap. */
export function LockedMatchRow(props: MatchRowProps) {
  return (
    <View accessible accessibilityLabel={props.line.accessibilityLabel}>
      <MatchRowFrame {...props} trailing={<LockIcon />} />
    </View>
  );
}

/** The variant of a line: locked for a group the person left. */
export function MatchLineRow(props: MatchRowProps) {
  if (props.line.locked) return <LockedMatchRow {...props} />;
  return <MatchRow {...props} />;
}
