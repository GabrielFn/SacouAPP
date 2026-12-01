import { useEffect, useRef, useState, type ComponentRef } from "react";
import { StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { strings } from "../../../strings/pt-BR";
import { useTheme } from "../../../theme/theme-context";
import { tourBalloonWidthRatio } from "../../../theme/tour-tokens.data";
import { useServices } from "../../../services/services-context";
import { balloonPlacement } from "../model/balloon-placement";
import type { CurrentStep } from "../model/tour.selectors";
import type { TargetRect } from "../model/tour-steps";
import { useTour } from "./tour-context";
import { TourBalloon } from "./TourBalloon";

const NOT_MEASURED = 0;
const BOTH_SIDES = 2;
const HALF = 2;
const ORIGIN = 0;

/** The four strips that frame `hole` inside `bounds`: they cover everything of the bounds but the hole. */
export function stripsAround(hole: TargetRect, bounds: TargetRect): readonly TargetRect[] {
  const holeRight = hole.x + hole.width;
  const holeBottom = hole.y + hole.height;
  const boundsRight = bounds.x + bounds.width;
  const boundsBottom = bounds.y + bounds.height;
  return [
    { x: bounds.x, y: bounds.y, width: bounds.width, height: hole.y - bounds.y },
    { x: bounds.x, y: holeBottom, width: bounds.width, height: boundsBottom - holeBottom },
    { x: bounds.x, y: hole.y, width: hole.x - bounds.x, height: hole.height },
    { x: holeRight, y: hole.y, width: boundsRight - holeRight, height: hole.height },
  ];
}

/** A strip that swallows the touch: a touch on it calls nothing and never reaches the screen below. */
export function holdsTouch(): boolean {
  return true;
}

function inflate(rect: TargetRect, by: number): TargetRect {
  return {
    x: rect.x - by,
    y: rect.y - by,
    width: rect.width + by * BOTH_SIDES,
    height: rect.height + by * BOTH_SIDES,
  };
}

/** The words of the step; the draw has two, by the name its button has (E6.13, criterion 23). */
function balloonText(current: CurrentStep) {
  const { steps } = strings.tour;
  return current.step === "draw" && current.rect.wording === "manual"
    ? steps.drawManual
    : steps[current.step];
}

export interface TouchStripProps {
  readonly rect: TargetRect;
  readonly color?: string;
}

/** One strip around the lit button: it holds the touch, and paints `color` when it is part of the scrim. */
function TouchStrip({ rect, color }: TouchStripProps) {
  return (
    <View
      onStartShouldSetResponder={holdsTouch}
      style={{
        position: "absolute",
        left: rect.x,
        top: rect.y,
        width: rect.width,
        height: rect.height,
        backgroundColor: color,
      }}
    />
  );
}

export interface TourStepLayerProps {
  readonly current: CurrentStep;
}

function TourStepLayer({ current }: TourStepLayerProps) {
  const { colors, tokens } = useTheme();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { actions } = useTour();
  const { screenReaderFocus } = useServices();
  const counter = useRef<ComponentRef<typeof View>>(null);
  const [balloonHeight, setBalloonHeight] = useState(NOT_MEASURED);
  const text = balloonText(current);
  const lit = inflate(current.rect, tokens.spacing.xs);
  const balloonWidth = window.width * tourBalloonWidthRatio;
  const placement = balloonPlacement(lit, window, balloonHeight, {
    insets,
    gap: tokens.spacing.m,
  });
  const onBalloonLayout = (event: LayoutChangeEvent) => {
    setBalloonHeight(event.nativeEvent.layout.height);
  };
  const { step } = current;
  // Each step brings the screen reader to its counter ("Passo N de 5"), then the title and text follow.
  useEffect(() => {
    screenReaderFocus.moveTo(counter.current);
  }, [step, screenReaderFocus]);
  const screen = { x: ORIGIN, y: ORIGIN, width: window.width, height: window.height };
  const last = current.number === current.total;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {stripsAround(lit, screen).map((strip) => (
        <TouchStrip
          key={`scrim-${String(strip.x)}-${String(strip.y)}`}
          rect={strip}
          color={colors.tourScrim}
        />
      ))}
      {stripsAround(current.rect, lit).map((strip) => (
        <TouchStrip key={`ring-${String(strip.x)}-${String(strip.y)}`} rect={strip} />
      ))}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: lit.x,
          top: lit.y,
          width: lit.width,
          height: lit.height,
          borderWidth: tokens.borderWidths.thick,
          borderColor: colors.accent,
          borderRadius: tokens.radii.button,
        }}
      />
      <TourBalloon.Frame
        width={balloonWidth}
        left={(window.width - balloonWidth) / HALF}
        top={placement.top}
        hidden={balloonHeight === NOT_MEASURED}
        onLayout={onBalloonLayout}
      >
        <View
          ref={counter}
          accessible
          accessibilityLabel={strings.tour.counterLabel(current.number, current.total)}
        >
          <TourBalloon.Counter number={current.number} total={current.total} />
        </View>
        <TourBalloon.Title>{text.title}</TourBalloon.Title>
        <TourBalloon.Body>{text.body}</TourBalloon.Body>
        <TourBalloon.Actions
          variant={last ? "finish" : "advance"}
          onNext={actions.next}
          onSkip={actions.skip}
        />
      </TourBalloon.Frame>
    </View>
  );
}

/** The layer over every screen: nothing while no step shows. A sibling of the screens, never a `Modal`. */
export function TourOverlay() {
  const { state } = useTour();
  if (state.current === null) return null;
  return <TourStepLayer current={state.current} />;
}
