import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useWindowDimensions, View } from "react-native";

import { useServices } from "../../../services/services-context";
import { applyTourAction } from "../model/apply-tour-action";
import { initialTourState, tourReducer, type TourAction } from "../model/tour.reducer";
import { currentStep } from "../model/tour.selectors";
import { TOUR_LENGTH, type TargetRect, type TourStepId } from "../model/tour-steps";
import { TourContext, type TourContextValue } from "./tour-context";
import { TourOverlay } from "./TourOverlay";

export interface TourProviderProps {
  readonly children: ReactNode;
}

/**
 * Holds the tour: reads what the phone remembers, keeps it in the reducer and writes it back after each
 * change. The reducer stays pure; the write is here (frontend.md, rule 4). The overlay is a sibling of the
 * screens, never a `Modal`, so the sheets of the screens stay above it (E6.13, door 2).
 */
export function TourProvider({ children }: TourProviderProps) {
  const { tourMemory, backPress, keyboard } = useServices();
  const [keyboardOpen, setKeyboardOpen] = useState(() => keyboard.isVisible());
  const [scrollSettled, setScrollSettled] = useState(0);
  const window = useWindowDimensions();
  const [state, rawDispatch] = useReducer(tourReducer, initialTourState);
  // The same actions run through the pure reducer here, so the write sees the state they produce.
  const latest = useRef(state);

  const dispatch = useCallback(
    (action: TourAction) => {
      latest.current = applyTourAction(tourMemory, latest.current, action);
      rawDispatch(action);
    },
    [tourMemory],
  );

  useEffect(() => {
    const alive = { value: true };
    tourMemory.load().then(
      (record) => {
        if (alive.value) dispatch({ type: "loaded", record });
      },
      () => {
        if (alive.value) dispatch({ type: "loadFailed" });
      },
    );
    return () => {
      alive.value = false;
    };
  }, [tourMemory, dispatch]);

  const current = useMemo(
    () => currentStep(state, { window, keyboardOpen }),
    [state, window, keyboardOpen],
  );
  const step = current?.step;
  const awaitingHome = state.progress.kind === "ready" && !state.progress.known;

  const next = useCallback(() => {
    if (step !== undefined) dispatch({ type: "stepDone", step });
  }, [step, dispatch]);

  useEffect(() => keyboard.subscribe(setKeyboardOpen), [keyboard]);

  useEffect(() => {
    if (step === undefined) return undefined;
    return backPress.onBack(() => {
      dispatch({ type: "stepDone", step });
      return true;
    });
  }, [step, backPress, dispatch]);

  // Stable on purpose: the targets run effects keyed on these, which must not restart with each step.
  const stable = useMemo(
    () => ({
      register: (target: TourStepId, rect: TargetRect) => {
        dispatch({ type: "targetShown", step: target, rect });
      },
      unregister: (target: TourStepId) => {
        dispatch({ type: "targetHidden", step: target });
      },
      scrolled: () => {
        setScrollSettled((count) => count + 1);
      },
      skip: () => {
        dispatch({ type: "skipped" });
      },
      restart: () => {
        dispatch({ type: "restarted" });
      },
      homeLoaded: (groupCount: number) => {
        dispatch({ type: "firstHome", groupCount });
      },
    }),
    [dispatch],
  );

  const value = useMemo<TourContextValue>(
    () => ({
      state: { current, awaitingHome, scrollSettled },
      actions: { ...stable, next },
      meta: { total: TOUR_LENGTH },
    }),
    [current, awaitingHome, scrollSettled, stable, next],
  );

  const open = current !== null;
  return (
    <TourContext.Provider value={value}>
      <View style={{ flex: 1 }}>
        <View
          style={{ flex: 1 }}
          importantForAccessibility={open ? "no-hide-descendants" : "auto"}
          accessibilityElementsHidden={open}
        >
          {children}
        </View>
        <TourOverlay />
      </View>
    </TourContext.Provider>
  );
}
