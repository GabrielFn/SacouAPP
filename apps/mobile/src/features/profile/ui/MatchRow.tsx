import type { ReactNode } from "react";
import { View } from "react-native";

import { useTheme } from "../../../theme/theme-context";
import { LockIcon } from "../../../ui/Icons";
import { Text } from "../../../ui/Text";
import type { MatchLineModel } from "../model/match-history";

export interface MatchRowProps {
  readonly line: MatchLineModel;
  /** The last row of a list has no line under it. */
  readonly last: boolean;
  /** The small words under the result ("ter., 24 de nov. · Racha de terça · No banco"). */
  readonly children?: ReactNode;
}

export interface MatchRowFrameProps extends MatchRowProps {
  /** What closes the row on the right, after the score. */
  readonly trailing?: ReactNode;
}

/** The shared parts of a line of "Suas partidas": the result, the caption and the score. */
function MatchRowFrame({ line, last, children, trailing }: MatchRowFrameProps) {
  const { colors, tokens } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={line.accessibilityLabel}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing.s10,
        minHeight: tokens.sizes.settingRowMin,
        paddingVertical: tokens.spacing.s10,
        paddingHorizontal: tokens.spacing.m,
        borderBottomWidth: last ? undefined : tokens.borderWidths.thin,
        borderBottomColor: colors.borderDivider,
      }}
    >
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
      <Text variant="title" tabular>
        {line.score}
      </Text>
      {trailing}
    </View>
  );
}

/** A match of a group the person is in. The tap to "Partida" comes with R105 S2b. */
export function MatchRow(props: MatchRowProps) {
  return <MatchRowFrame {...props} />;
}

/** A match of a group the person left ("Grupo que você saiu", question 311): a lock, never a tap. */
export function LockedMatchRow(props: MatchRowProps) {
  return <MatchRowFrame {...props} trailing={<LockIcon />} />;
}

/** The variant of a line: locked for a group the person left. */
export function MatchLineRow(props: MatchRowProps) {
  if (props.line.locked) return <LockedMatchRow {...props} />;
  return <MatchRow {...props} />;
}
