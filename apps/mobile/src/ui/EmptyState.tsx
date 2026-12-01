import type { ReactNode } from "react";
import { View } from "react-native";

import { useTheme } from "../theme/theme-context";
import { ActionButtons, type ScreenAction } from "./ActionButtons";
import { Text } from "./Text";

export interface EmptyStateProps {
  readonly title: string;
  /** What it means; a page whose title says it all has none. */
  readonly body?: string;
  readonly actions?: readonly ScreenAction[];
  /** The screen reader announces the text at once (an error), not only when it is reached. */
  readonly alert?: boolean;
  /** Anything else under the actions, e.g. a button wrapped by the tour. */
  readonly children?: ReactNode;
}

/** A page with nothing to show or something wrong: what it is, what it means, and what to do. */
export function EmptyState({
  title,
  body,
  actions = [],
  alert = false,
  children,
}: EmptyStateProps) {
  const { tokens } = useTheme();
  return (
    <View style={{ gap: tokens.spacing.l }}>
      <View accessibilityRole={alert ? "alert" : undefined} style={{ gap: tokens.spacing.s }}>
        <Text variant="title">{title}</Text>
        {body === undefined ? null : <Text variant="muted">{body}</Text>}
      </View>
      <ActionButtons actions={actions} />
      {children}
    </View>
  );
}
