import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { useTheme } from "../theme/theme-context";
import { CheckIcon, ChevronRightIcon } from "./Icons";
import { Text } from "./Text";

// The strips that tell something without alarm (E6.12, criterion 64): a neutral ground of the theme, never
// the warning color nor ⚠. Each variant is its own component (react-composition-patterns): the info strip
// leads somewhere, the done strip only says it.

/** The neutral card shared by the variants: the surface of the theme with the card border. */
function useStripStyle() {
  const { colors, tokens } = useTheme();
  return {
    flexDirection: "row",
    alignItems: "center",
    gap: tokens.spacing.s10,
    minHeight: tokens.sizes.minTouchTarget,
    paddingHorizontal: tokens.spacing.m,
    paddingVertical: tokens.spacing.s,
    borderRadius: tokens.radii.button,
    backgroundColor: colors.surface,
    borderWidth: tokens.borderWidths.thin,
    borderColor: colors.borderCard,
  } as const;
}

export interface InfoStripProps {
  readonly text: string;
  /** The verb at the right ("Conferir", "Conferir notas"). */
  readonly action: string;
  /** What the screen reader says of the whole strip, the text and the verb. */
  readonly accessibilityLabel: string;
  readonly onPress: () => void;
  /** The icon at the left, given by who uses the strip (the balance of the notes). */
  readonly children: ReactNode;
}

/** "⚖ 3 notas do sorteio para conferir.  Conferir": the whole strip is one touch target. */
export function InfoStrip({ text, action, accessibilityLabel, onPress, children }: InfoStripProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={useStripStyle()}
    >
      {children}
      <Text variant="bodyStrong" style={{ flex: 1 }}>
        {text}
      </Text>
      <Text variant="bodyStrong" style={{ color: colors.link }}>
        {action}
      </Text>
      <ChevronRightIcon color={colors.link} />
    </Pressable>
  );
}

export interface DoneStripProps {
  readonly text: string;
}

/** "✓ Notas conferidas. Toque em Sortear de novo.", read aloud when it shows. */
export function DoneStrip({ text }: DoneStripProps) {
  const style = useStripStyle();
  return (
    <View style={style} accessibilityLiveRegion="polite" accessibilityRole="alert">
      <CheckIcon />
      <Text variant="bodyStrong" style={{ flex: 1 }}>
        {text}
      </Text>
    </View>
  );
}
