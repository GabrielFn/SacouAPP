import { OnboardingScreen } from "../features/profile/ui/OnboardingScreen";
import { useSession } from "../services/auth/use-session";

/** Screen 27 on the first access: while the profile is missing; mandatory, no skip (R106, D6). */
export default function OnboardingRoute() {
  const session = useSession();
  return session.status === "signedIn" ? <OnboardingScreen account={session.account} /> : null;
}
