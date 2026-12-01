import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useWindowDimensions, View } from "react-native";

import { useServices } from "../../../services/services-context";
import {
  initialTourState,
  isTourClosed,
  sameRecord,
  toRecord,
  tourReducer,
} from "../model/tour.reducer";
import { currentStep } from "../model/tour.selectors";
import {
  TOUR_LENGTH,
  type TargetRect,
  type TourRecord,
  type TourStepId,
  type TourWording,
} from "../model/tour-steps";
import { ScrollSettledContext, type ScrollSettled } from "../../../ui/scroll-settled";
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
  const keyboardOpen = useSyncExternalStore(keyboard.subscribe, keyboard.isVisible);
  const [scrollSettled, setScrollSettled] = useState(0);
  const window = useWindowDimensions();
  const [state, dispatch] = useReducer(tourReducer, initialTourState);

  // The write follows the reducer: when the record it holds changes, the phone is told. The first record
  // (what was just read) is not written back; a write that fails is dropped, memory stays ahead (criterion 6).
  const record = useMemo(() => toRecord(state), [state]);
  const written = useRef<TourRecord | null>(null);
  useEffect(() => {
    const before = written.current;
    written.current = record;
    if (before !== null && record !== null && !sameRecord(before, record)) {
      tourMemory.save(record).catch(() => undefined);
    }
  }, [record, tourMemory]);

  useEffect(() => {
    const alive = { value: true };
    tourMemory.load().then(
      (stored) => {
        if (alive.value) dispatch({ type: "loaded", record: stored });
      },
      () => {
        if (alive.value) dispatch({ type: "loadFailed" });
      },
    );
    return () => {
      alive.value = false;
    };
  }, [tourMemory]);

  const current = useMemo(
    () => currentStep(state, { window, keyboardOpen }),
    [state, window, keyboardOpen],
  );
  const step = current?.step;
  const awaitingHome = state.progress.kind === "ready" && !state.progress.known;

  const next = useCallback(() => {
    if (step !== undefined) dispatch({ type: "stepDone", step });
  }, [step, dispatch]);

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
      register: (target: TourStepId, rect: TargetRect, wording?: TourWording) => {
        dispatch({ type: "targetShown", step: target, rect, wording });
      },
      unregister: (target: TourStepId) => {
        dispatch({ type: "targetHidden", step: target });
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

  // With the tutorial skipped or finished no step is waiting, so a scroll must not render the app again.
  const waiting = state.progress.kind === "ready" && !isTourClosed(state);
  const scrollSettledPort = useMemo<ScrollSettled>(
    () => ({
      onScrollSettled: () => {
        if (waiting) setScrollSettled((count) => count + 1);
      },
    }),
    [waiting],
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
      <ScrollSettledContext.Provider value={scrollSettledPort}>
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
      </ScrollSettledContext.Provider>
    </TourContext.Provider>
  );
}
