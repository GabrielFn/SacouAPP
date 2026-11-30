import type { ReactNode } from "react";
import { View, type LayoutChangeEvent } from "react-native";

import { strings } from "../../../strings/pt-BR";
import { useTheme } from "../../../theme/theme-context";
import { Button } from "../../../ui/Button";
import { Text } from "../../../ui/Text";

const { tour } = strings;

export interface TourBalloonFrameProps {
  /** The width, as a share of the window (token), already worked out by the overlay. */
  readonly width: number;
  readonly left: number;
  readonly top: number;
  readonly hidden: boolean;
  readonly onLayout: (event: LayoutChangeEvent) => void;
  readonly children: ReactNode;
}

/** The card of the balloon: surface, card radius, spacing from the tokens. Its parts are its children. */
function Frame({ width, left, top, hidden, onLayout, children }: TourBalloonFrameProps) {
  const { colors, tokens } = useTheme();
  return (
    <View
      onLayout={onLayout}
      style={{
        position: "absolute",
        left,
        top,
        width,
        opacity: hidden ? 0 : 1,
        gap: tokens.spacing.s,
        padding: tokens.spacing.l,
        backgroundColor: colors.surface,
        borderRadius: tokens.radii.card,
      }}
    >
      {children}
    </View>
  );
}

export interface TourBalloonCounterProps {
  readonly number: number;
  readonly total: number;
}

function Counter({ number, total }: TourBalloonCounterProps) {
  return (
    <Text variant="muted" accessibilityLabel={tour.counterLabel(number, total)}>
      {tour.counter(number, total)}
    </Text>
  );
}

export interface TourBalloonTextProps {
  readonly children: string;
}

function Title({ children }: TourBalloonTextProps) {
  return (
    <Text variant="bodyStrong" accessibilityRole="header">
      {children}
    </Text>
  );
}

function Body({ children }: TourBalloonTextProps) {
  return <Text>{children}</Text>;
}

export type TourBalloonActionsVariant = "advance" | "finish";

export interface TourBalloonActionsProps {
  /** "advance" says "Próximo"; "finish" is the last step and says "Concluir". */
  readonly variant: TourBalloonActionsVariant;
  readonly onNext: () => void;
  readonly onSkip: () => void;
}

function Actions({ variant, onNext, onSkip }: TourBalloonActionsProps) {
  const { tokens } = useTheme();
  return (
    <View style={{ gap: tokens.spacing.s, marginTop: tokens.spacing.s }}>
      <Button label={variant === "finish" ? tour.finish : tour.next} onPress={onNext} />
      <Button
        label={tour.skip}
        accessibilityLabel={tour.skipLabel}
        variant="link"
        onPress={onSkip}
      />
    </View>
  );
}

/** The balloon, in parts: `<TourBalloon.Frame>` with a counter, a title, a text and the actions inside. */
export const TourBalloon = { Frame, Counter, Title, Body, Actions };
