import type { KeyValueStore } from "../services/query/key-value-store";

/** The row of the "Pular" flag of screen 27, removed in R106: no leftover stays on the phone. */
export const LEGACY_ONBOARDING_SKIP_KEY = "onboarding-skipped";

/** Deletes the old flag once per start; a store that fails is ignored (the flag is never read). */
export async function removeLegacyOnboardingSkip(store: KeyValueStore): Promise<void> {
  try {
    await store.removeItem(LEGACY_ONBOARDING_SKIP_KEY);
  } catch {
    // Nothing reads the flag any more: a failed delete only leaves an unused row.
  }
}
