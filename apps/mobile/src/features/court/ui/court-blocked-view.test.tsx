import type { ReactElement, ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";

import { strings } from "../../../strings/pt-BR";
import type { ScreenAction } from "../../../ui/ActionButtons";
import { CourtBlockedView } from "./CourtBlockedView";

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: <T,>(initial: T) => [initial, () => undefined],
}));
vi.mock("../../../ui/ErrorScreen", () => ({ ErrorScreen: "ErrorScreen" }));
vi.mock("../../../ui/ConfirmSheet", () => ({ ConfirmSheet: "ConfirmSheet" }));

interface ScreenProps {
  readonly title: string;
  readonly body: string;
  readonly actions: readonly ScreenAction[];
}

function screenOf(element: ReactElement): ScreenProps {
  const fragment = element as ReactElement<{ children: ReactNode }>;
  const [screen] = fragment.props.children as ReactElement<ScreenProps>[];
  if (screen === undefined) throw new Error("no ErrorScreen");
  return screen.props;
}

const { otherAccount } = strings.court;

describe("CourtBlockedView: who sees Assumir a quadra (R103, F2)", () => {
  test("a player sees only Sair da quadra, with a text that says why", () => {
    const onLeave = vi.fn();
    const screen = screenOf(
      CourtBlockedView({
        kind: "other-account",
        unsentPoints: 0,
        onLeave,
        offer: { kind: "not-allowed" },
      }) as ReactElement,
    );
    expect(screen.actions.map((action) => action.label)).toEqual([otherAccount.leave]);
    expect(screen.body).toBe(otherAccount.bodyReadOnly);
    screen.actions[0]?.onPress();
    expect(onLeave).toHaveBeenCalledTimes(1);
  });

  test("a role that writes the court gets Assumir a quadra first", () => {
    const onTakeOver = vi.fn();
    const screen = screenOf(
      CourtBlockedView({
        kind: "other-account",
        unsentPoints: 0,
        onLeave: vi.fn(),
        offer: { kind: "offered", onTakeOver },
      }) as ReactElement,
    );
    expect(screen.actions.map((action) => action.label)).toEqual([
      otherAccount.takeOver,
      otherAccount.leave,
    ]);
    expect(screen.body).toBe(otherAccount.body);
    screen.actions[0]?.onPress();
    expect(onTakeOver).toHaveBeenCalledTimes(1);
  });

  test.each([
    ["other-account", strings.court.otherAccount],
    ["unowned", strings.court.unowned],
  ] as const)(
    "%s with the role unread: only Sair da quadra, and no talk of taking over",
    (kind, texts) => {
      const screen = screenOf(
        CourtBlockedView({
          kind,
          unsentPoints: 0,
          onLeave: vi.fn(),
          offer: { kind: "unconfirmed" },
        }) as ReactElement,
      );
      expect(screen.actions.map((action) => action.label)).toEqual([texts.leave]);
      expect(screen.body).toBe(texts.bodyRoleUnread);
      expect(screen.body.toLowerCase()).not.toContain("assum");
    },
  );

  test("an unowned court shown to a player has its own read-only text", () => {
    const screen = screenOf(
      CourtBlockedView({
        kind: "unowned",
        unsentPoints: 2,
        onLeave: vi.fn(),
        offer: { kind: "not-allowed" },
      }) as ReactElement,
    );
    expect(screen.actions.map((action) => action.label)).toEqual([strings.court.unowned.leave]);
    expect(screen.body).toBe(strings.court.unowned.bodyReadOnly);
  });
});
