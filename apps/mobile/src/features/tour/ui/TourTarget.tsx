import { useIsFocused } from "expo-router";
import { useCallback, useEffect, useRef, type ComponentRef, type ReactNode } from "react";
import { useWindowDimensions, View, type GestureResponderEvent } from "react-native";

import type { TourStepId, TourWording } from "../model/tour-steps";
import { useTour } from "./tour-context";

/** How far a finger may drift between touching and lifting and still count as a tap, in points. */
const TAP_SLOP = 10;

interface TouchPoint {
  readonly x: number;
  readonly y: number;
}

/** A touch that scrolls or drags the finger away is not a press on the button: only a tap counts. */
export function isTap(start: TouchPoint, end: TouchPoint): boolean {
  return Math.hypot(end.x - start.x, end.y - start.y) <= TAP_SLOP;
}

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
  const { scrollSettled } = state;
  const focused = useIsFocused();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const frame = useRef<ComponentRef<typeof View>>(null);
  const touchStart = useRef<TouchPoint | null>(null);
  const active = eligible && focused;
  const { register, unregister } = actions;

  const measure = useCallback(() => {
    frame.current?.measureInWindow((x, y, width, height) => {
      if (width > 0 && height > 0) register(step, { x, y, width, height }, wording);
    });
  }, [register, step, wording]);

  useEffect(() => {
    if (!active) return undefined;
    return () => {
      unregister(step);
    };
  }, [active, unregister, step]);

  // Measure again when the button turns eligible, its wording changes, a scroll comes to rest or the window
  // changes size (split screen, rotation); a button that only moves is caught by `onLayout`.
  useEffect(() => {
    if (active) measure();
  }, [active, measure, scrollSettled, windowWidth, windowHeight]);

  return (
    <View
      ref={frame}
      collapsable={false}
      onLayout={active ? measure : undefined}
      onTouchStart={(event: GestureResponderEvent) => {
        touchStart.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
      }}
      onTouchEnd={(event: GestureResponderEvent) => {
        const start = touchStart.current;
        touchStart.current = null;
        const end = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
        if (start !== null && isTap(start, end) && state.current?.step === step) actions.next();
      }}
    >
      {children}
    </View>
  );
}
