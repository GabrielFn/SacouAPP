import { apiErrorOf, type ApiError } from "../../../services/api/api-error";
import type { MyMatches } from "../../../services/api/sacou-api";
import type { QuerySnapshot } from "./profile-view";

/** A screen that reads one answer of the server and keeps it for offline (R105: "Suas partidas", "Partida"). */
export type CachedReportView<T> =
  | { readonly kind: "loading" }
  | { readonly kind: "offline-empty" }
  | { readonly kind: "error"; readonly error: ApiError }
  | {
      readonly kind: "ready";
      readonly report: T;
      /** The answer kept from the last time, without a network: the "Sem conexão" strip shows. */
      readonly stale: boolean;
    };

export type MyMatchesView = CachedReportView<MyMatches>;

const UNKNOWN_ERROR: ApiError = { kind: "unexpected", status: 0 };

/**
 * One state for the screens "Suas partidas" and "Partida" (R105, criteria 8 and 19), derived from the query and the network
 * (frontend.md, rule 1): with a list in the cache it always shows, with the strip when offline; with
 * none, offline is the empty state with "Tentar de novo".
 */
export function cachedReportView<T>(
  snapshot: QuerySnapshot<T>,
  online: boolean,
): CachedReportView<T> {
  if (snapshot.data !== undefined) return { kind: "ready", report: snapshot.data, stale: !online };
  if (snapshot.status === "error") {
    const error = apiErrorOf(snapshot.error) ?? UNKNOWN_ERROR;
    return error.kind === "offline" ? { kind: "offline-empty" } : { kind: "error", error };
  }
  return snapshot.fetchStatus === "paused" ? { kind: "offline-empty" } : { kind: "loading" };
}

export function myMatchesView(snapshot: QuerySnapshot<MyMatches>, online: boolean): MyMatchesView {
  return cachedReportView(snapshot, online);
}
