import { apiErrorText } from "../../../services/api/api-error-text";
import { offlineTexts } from "../../../strings/api-errors.pt-BR";
import { EmptyState } from "../../../ui/EmptyState";
import { LoadingState } from "../../../ui/LoadingState";
import { OfflineBanner } from "../../../ui/OfflineBanner";
import type { CachedReportView } from "../model/my-matches-view";

/** What a screen of R105 says while its answer has not come. */
export interface CachedReportTexts {
  readonly loading: string;
  readonly offlineTitle: string;
  readonly offlineBody: string;
  readonly loadFailed: string;
  readonly retry: string;
}

export interface CachedReportFallbackProps {
  readonly view: Exclude<CachedReportView<unknown>, { readonly kind: "ready" }>;
  readonly texts: CachedReportTexts;
  readonly onRetry: () => void;
}

/**
 * "Suas partidas" and "Partida" without an answer (R105, criteria 8 and 19): loading; offline with nothing
 * kept; or the error the server gave. Both of the last with "Tentar de novo".
 */
export function CachedReportFallback({ view, texts, onRetry }: CachedReportFallbackProps) {
  if (view.kind === "loading") return <LoadingState accessibilityLabel={texts.loading} />;
  const actions = [{ label: texts.retry, variant: "secondary" as const, onPress: onRetry }];
  if (view.kind === "offline-empty") {
    return <EmptyState title={texts.offlineTitle} body={texts.offlineBody} actions={actions} />;
  }
  return (
    <EmptyState alert title={texts.loadFailed} body={apiErrorText(view.error)} actions={actions} />
  );
}

export interface StaleReportBannerProps {
  /** The answer kept from the last time, shown without a network. */
  readonly stale: boolean;
}

/** The "Sem conexão" strip above an answer kept from the last time (R105, criteria 8 and 19). */
export function StaleReportBanner({ stale }: StaleReportBannerProps) {
  return stale ? <OfflineBanner text={offlineTexts.bannerNow} /> : null;
}
