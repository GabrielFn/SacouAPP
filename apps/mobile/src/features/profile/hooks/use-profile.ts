import { useQuery } from "@tanstack/react-query";

import { useServices } from "../../../services/services-context";
import { greetingNicknameOf } from "../model/profile-stub";
import { onboardingGate, type OnboardingGate } from "../model/onboarding-gate";
import { myProfileQuery } from "../queries/profile-queries";

// The profile stays only in the query cache (frontend.md, rule 1).

export function useMyProfile(enabled = true) {
  const { sacouApi } = useServices();
  return useQuery(myProfileQuery(sacouApi, enabled));
}

/** The nickname for the greeting: the profile record, live or restored from disk (a stub keeps the nickname). */
export function useGreetingNickname(): string | null {
  return greetingNicknameOf(useMyProfile().data);
}

/** Whether the session gate opens screen 27 (E4.3, D6); signed out it never asks for the profile. */
export function useOnboardingGate(signedIn: boolean): OnboardingGate {
  const profile = useMyProfile(signedIn);
  return signedIn ? onboardingGate(profile) : "skip";
}
