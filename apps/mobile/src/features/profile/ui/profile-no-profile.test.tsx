import { isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";

import { strings } from "../../../strings/pt-BR";
import type { ProfileView } from "../model/profile-view";
import { ProfileScreen } from "./ProfileScreen";

const EMPTY_STATE = vi.hoisted(() => function EmptyState() {});
const LOADING_STATE = vi.hoisted(() => function LoadingState() {});
const viewRef = vi.hoisted(() => ({ current: { kind: "loading" } as unknown as ProfileView }));

vi.mock("react-native", () => ({ View: "View", Pressable: "Pressable" }));
vi.mock("../../../theme/theme-context", () => ({
  useTheme: () => ({ colors: {}, tokens: { spacing: {}, sizes: {} } }),
}));
vi.mock("../../../ui/Button", () => ({ Button: () => null }));
vi.mock("../../../ui/Text", () => ({ Text: () => null }));
vi.mock("../../../ui/Icons", () => ({ LockIcon: () => null }));
vi.mock("../../../ui/MenuIcons", () => ({ GearIcon: () => null, ShareIcon: () => null }));
vi.mock("../../../ui/EmptyState", () => ({ EmptyState: EMPTY_STATE }));
vi.mock("../../../ui/LoadingState", () => ({ LoadingState: LOADING_STATE }));
vi.mock("../../../ui/OfflineBanner", () => ({ OfflineBanner: () => null }));
vi.mock("../../../ui/Screen", () => ({ Screen: () => null }));
vi.mock("../hooks/use-profile-view", () => ({
  useProfileView: () => ({ view: viewRef.current, retry: () => undefined }),
}));
vi.mock("./PlayerCardView", () => ({ PlayerCardView: () => null }));
vi.mock("./GroupStatsRow", () => ({ GroupStatsRow: () => null }));
vi.mock("./MyMatchesSection", () => ({ MyMatchesSection: () => null }));

interface BodyProps {
  readonly view: ProfileView;
}
interface EmptyProps {
  readonly title: string;
  readonly actions: readonly { readonly label: string; readonly onPress: () => void }[];
}

function bodyElementOf(node: ReactNode): ReactElement<BodyProps> | null {
  if (Array.isArray(node)) {
    for (const child of node as ReactNode[]) {
      const found = bodyElementOf(child);
      if (found !== null) return found;
    }
    return null;
  }
  if (!isValidElement(node)) return null;
  const element = node as ReactElement<{ readonly children?: ReactNode; readonly view?: unknown }>;
  if (element.props.view !== undefined) return element as ReactElement<BodyProps>;
  return bodyElementOf(element.props.children);
}

function renderBody(view: ProfileView, onCompleteProfile: () => void): ReactElement {
  viewRef.current = view;
  const screen = ProfileScreen({
    accountName: null,
    onOpenAccount: () => undefined,
    onOpenMatches: () => undefined,
    onShare: () => undefined,
    onEditProfile: () => undefined,
    onCompleteProfile,
  });
  const body = bodyElementOf(screen);
  if (body === null) throw new Error("body not found");
  const render = body.type as (props: BodyProps) => ReactElement;
  return render(body.props);
}

describe("the Eu tab without a profile (R106)", () => {
  test("shows Complete seu perfil with a button that opens screen 27, not a spinner", () => {
    const onCompleteProfile = vi.fn();
    const rendered = renderBody(
      { kind: "no-profile" },
      onCompleteProfile,
    ) as ReactElement<EmptyProps>;
    expect(rendered.type).toBe(EMPTY_STATE);
    expect(rendered.props.title).toBe("Complete seu perfil");
    expect(rendered.props.actions.map((action) => action.label)).toEqual([
      strings.profile.me.completeProfile,
    ]);
    rendered.props.actions[0]?.onPress();
    expect(onCompleteProfile).toHaveBeenCalledTimes(1);
  });

  test("only the loading view draws the spinner", () => {
    expect(renderBody({ kind: "loading" }, () => undefined).type).toBe(LOADING_STATE);
  });
});
