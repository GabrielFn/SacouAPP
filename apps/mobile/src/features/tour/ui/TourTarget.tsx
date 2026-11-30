import { useIsFocused } from "expo-router";
import { useCallback, useEffect, useRef, type ComponentRef, type ReactNode } from "react";
import { useWindowDimensions, View } from "react-native";

import type { TourStepId, TourWording } from "../model/tour-steps";
import { useTour } from "./tour-context";

export interface TourTargetProps {
  readonly step: TourStepId;
  /** Whether the button counts for the tour now, as the screen calculates it (role, build, what loaded). */
  readonly eligible: boolean;
  /** The other wording of the balloon, when the button has another name (the draw off). */
  readonly wording?: TourWording;
  /** The button itself, untouched: the tour only measures it and listens to the touch on it. */
  readonly children: ReactNode;
}

/**
 * Wraps the button a step explains. While the screen is in front and the button is eligible, it tells the
 * tour where the button is; when the layout changes it measures again. A touch on the button counts as
 * "Próximo" for the step on show, and the button's own `onPress` runs as always.
 */
export function TourTarget({ step, eligible, wording, children }: TourTargetProps) {
  const { state, actions } = useTour();
  const focused = useIsFocused();
  // A new window size (split screen, rotation) renders the target again, and the effect below measures it.
  useWindowDimensions();
  const frame = useRef<ComponentRef<typeof View>>(null);
  const active = eligible && focused;
  const { register, unregister } = actions;

  const measure = useCallback(() => {
    frame.current?.measureInWindow((x, y, width, height) => {
      if (width > 0 && height > 0) register(step, { x, y, width, height, wording });
    });
  }, [register, step, wording]);

  useEffect(() => {
    if (!active) return undefined;
    return () => {
      unregister(step);
    };
  }, [active, unregister, step]);

  // The screen may move the button without resizing it (a card arrives above it): measure after each render.
  useEffect(() => {
    if (active) measure();
  });

  return (
    <View
      ref={frame}
      collapsable={false}
      onLayout={active ? measure : undefined}
      onTouchEnd={() => {
        if (state.current?.step === step) actions.next();
      }}
    >
      {children}
    </View>
  );
}
