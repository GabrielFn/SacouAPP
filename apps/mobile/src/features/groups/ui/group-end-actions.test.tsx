import { Fragment, isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";

import { GroupEndActions } from "./GroupEndActions";

vi.mock("./DeleteGroupSection", () => ({
  DeleteGroupSection: function DeleteGroupSection() {},
}));
vi.mock("./ReportGroupRow", () => ({ GroupReportSection: function GroupReportSection() {} }));

interface Found {
  readonly name: string;
  readonly props: Readonly<Record<string, unknown>>;
}

function shallow(node: ReactNode): readonly Found[] {
  if (Array.isArray(node)) return node.flatMap((child: ReactNode) => shallow(child));
  if (!isValidElement(node)) return [];
  const element = node as ReactElement<Record<string, ReactNode>>;
  if (element.type === Fragment) return shallow(element.props.children);
  return [{ name: (element.type as { name: string }).name, props: element.props }];
}

const onDeleted = vi.fn();

describe("the end of Ajustes do grupo (E6.12, S9, criteria 58 and 59)", () => {
  test("Excluir grupo first, then Denunciar grupo, the same sections of E6.10 and E6.6", () => {
    const found = shallow(
      GroupEndActions({ groupId: "g1", groupName: "Racha", role: "admin", onDeleted }),
    );
    expect(found.map((item) => item.name)).toEqual(["DeleteGroupSection", "GroupReportSection"]);
    expect(found[0]?.props).toMatchObject({
      groupId: "g1",
      groupName: "Racha",
      role: "admin",
      onDeleted,
    });
    expect(found[1]?.props).toMatchObject({ groupId: "g1" });
  });

  test("each section keeps its own rule: a player gets both, and Excluir draws nothing for them", () => {
    const found = shallow(
      GroupEndActions({ groupId: "g1", groupName: "Racha", role: "player", onDeleted }),
    );
    expect(found.map((item) => item.name)).toEqual(["DeleteGroupSection", "GroupReportSection"]);
    expect(found[0]?.props.role).toBe("player");
  });

  test.each([
    [undefined, "admin" as const],
    ["Racha", undefined],
  ])("nothing while the group loads (name %s, role %s)", (groupName, role) => {
    expect(GroupEndActions({ groupId: "g1", groupName, role, onDeleted })).toBeNull();
  });
});
