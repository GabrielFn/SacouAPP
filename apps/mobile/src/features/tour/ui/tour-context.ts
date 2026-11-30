import { createContext, useContext } from "react";

import type { CurrentStep } from "../model/tour.selectors";
import type { TargetRect, TourStepId } from "../model/tour-steps";

export interface TourContextState {
  /** The step on show now, derived from the reducer; `null` when no balloon shows. */
  readonly current: CurrentStep | null;
  /** The record was read and has none: the home still has to tell a new account from a veteran. */
  readonly awaitingHome: boolean;
  /** Grows each time a scroll comes to rest: the targets measure again, for a button the scroll brought into view. */
  readonly scrollSettled: number;
}

export interface TourContextActions {
  register: (step: TourStepId, rect: TargetRect) => void;
  unregister: (step: TourStepId) => void;
  /** "Próximo", the touch on the lit button and the back button of Android: the step of the moment is done. */
  next: () => void;
  skip: () => void;
  /** A scroll of a screen came to rest. */
  scrolled: () => void;
  restart: () => void;
  /** The home told how many groups the account has, so a veteran is told from a new account. */
  homeLoaded: (groupCount: number) => void;
}

/** State, actions and meta, as the composition patterns of the app ask (react-composition-patterns). */
export interface TourContextValue {
  readonly state: TourContextState;
  readonly actions: TourContextActions;
  readonly meta: { readonly total: number };
}

function nothing(): void {
  /* no provider above: the tour stays quiet, as in a screen rendered alone */
}

const INERT: TourContextValue = {
  state: { current: null, awaitingHome: false, scrollSettled: 0 },
  actions: {
    register: nothing,
    unregister: nothing,
    next: nothing,
    skip: nothing,
    scrolled: nothing,
    restart: nothing,
    homeLoaded: nothing,
  },
  meta: { total: 0 },
};

export const TourContext = createContext<TourContextValue>(INERT);

export function useTour(): TourContextValue {
  return useContext(TourContext);
}
