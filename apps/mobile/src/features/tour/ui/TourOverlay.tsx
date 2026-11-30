import { useState } from "react";
import { StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { strings } from "../../../strings/pt-BR";
import { useTheme } from "../../../theme/theme-context";
import { tourBalloonWidthRatio } from "../../../theme/tour-tokens.data";
import { balloonPlacement } from "../model/balloon-placement";
import type { CurrentStep } from "../model/tour.selectors";
import type { TargetRect } from "../model/tour-steps";
import { useTour } from "./tour-context";
import { TourBalloon } from "./TourBalloon";

const NOT_MEASURED = 0;
const BOTH_SIDES = 2;
const HALF = 2;

/** The four dark strips around the lit button: they swallow the touch, the hole lets it through. */
function scrimStrips(lit: TargetRect, width: number, height: number): readonly TargetRect[] {
  const right = lit.x + lit.width;
  const bottom = lit.y + lit.height;
  return [
    { x: 0, y: 0, width, height: lit.y },
    { x: 0, y: bottom, width, height: height - bottom },
    { x: 0, y: lit.y, width: lit.x, height: lit.height },
    { x: right, y: lit.y, width: width - right, height: lit.height },
  ];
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

export interface TourStepLayerProps {
  readonly current: CurrentStep;
}

function TourStepLayer({ current }: TourStepLayerProps) {
  const { colors, tokens } = useTheme();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { actions } = useTour();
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
  const last = current.number === current.total;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {scrimStrips(lit, window.width, window.height).map((strip) => (
        <View
          key={`${String(strip.x)}-${String(strip.y)}`}
          onStartShouldSetResponder={() => true}
          style={{
            position: "absolute",
            left: strip.x,
            top: strip.y,
            width: strip.width,
            height: strip.height,
            backgroundColor: colors.tourScrim,
          }}
        />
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
        <TourBalloon.Counter number={current.number} total={current.total} />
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
