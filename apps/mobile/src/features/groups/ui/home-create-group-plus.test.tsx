import type { ReactElement } from "react";
import { describe, expect, test, vi } from "vitest";

import { homeCreateGroupTarget } from "../../tour/model/tour.selectors";
import type { GroupsViewState } from "../model/groups-view-state";
import { HomeCreateGroupPlus } from "./HomeCreateGroupPlus";

vi.mock("../../tour/ui/TourTarget", () => ({ TourTarget: function TourTarget() {} }));
vi.mock("../../../ui/IconButton", () => ({ IconButton: function IconButton() {} }));
vi.mock("../../../ui/Icons", () => ({ PlusIcon: function PlusIcon() {} }));

interface TargetProps {
  readonly step: string;
  readonly eligible: boolean;
}

const list = (role: "admin" | "member"): GroupsViewState =>
  ({
    kind: "list",
    groups: [{ groupId: "g1", name: "Racha", role }],
  }) as unknown as GroupsViewState;

describe("step 1 of the tour on the home", () => {
  test("with groups the target is the plus of the header, registered as createGroup", () => {
    expect(homeCreateGroupTarget(list("admin"))).toBe("plus");
    const node = HomeCreateGroupPlus({ tourEligible: true, onPress: () => undefined });
    expect((node as ReactElement<TargetProps>).props).toMatchObject({
      step: "createGroup",
      eligible: true,
    });
  });

  test("with no group the target is the empty-state button and the plus does not count", () => {
    expect(homeCreateGroupTarget({ kind: "empty" })).toBe("emptyButton");
    const node = HomeCreateGroupPlus({ tourEligible: false, onPress: () => undefined });
    expect((node as ReactElement<TargetProps>).props.eligible).toBe(false);
  });

  test("groups the person only plays in, or a state still loading, point nowhere", () => {
    expect(homeCreateGroupTarget(list("member"))).toBe("none");
    expect(homeCreateGroupTarget({ kind: "loading" })).toBe("none");
  });
});
