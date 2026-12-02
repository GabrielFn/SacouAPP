import type { ReactNode } from "react";
import {
  Pressable,
  type AccessibilityRole,
  type AccessibilityState,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { pressScale } from "../theme/motion.data";
import { useTheme } from "../theme/theme-context";

export type PressSize = keyof typeof pressScale;

export interface PressableScaleProps {
  /** `control` is a button, chip or icon (0.97); `card` is a card (0.98). */
  readonly size?: PressSize;
  readonly accessibilityRole?: AccessibilityRole;
  readonly accessibilityLabel?: string;
  readonly accessibilityHint?: string;
  readonly accessibilityState?: AccessibilityState;
  readonly disabled?: boolean;
  readonly onPress?: () => void;
  readonly style?: StyleProp<ViewStyle>;
  readonly children: ReactNode;
}

/** The scale of a control: `pressScale` while the finger is on it and it is on, else 1. */
export function scaleOf(size: PressSize, pressed: boolean, disabled: boolean): number {
  return pressed && !disabled ? pressScale[size] : 1;
}

/**
 * A `Pressable` that answers the finger at once (no animation, so "remover animações" has nothing to
 * stop): it shrinks while pressed, acts on release, and keeps the touch until the finger is
 * `spacing.l` away from the edge.
 */
export function PressableScale({
  size = "control",
  disabled = false,
  style,
  children,
  ...rest
}: PressableScaleProps) {
  const { tokens } = useTheme();
  return (
    <Pressable
      {...rest}
      disabled={disabled}
      pressRetentionOffset={tokens.spacing.l}
      style={({ pressed }) => [style, { transform: [{ scale: scaleOf(size, pressed, disabled) }] }]}
    >
      {children}
    </Pressable>
  );
}
