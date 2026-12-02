import { getServeAlignment } from "@sacou/match-engine";
import { ROTATION_SLOTS } from "@sacou/volley-rules";
import { test } from "vitest";
import { createScaledTokens, shortSide } from "../../../theme/scale";
import { computeCourtLayout } from "./court-layout";
import { layoutTeamMarkers, placementFrame } from "./team-markers";
import type { PlayerChipModel, TeamPanelModel } from "./court-screen.types";

test("repro", () => {
  const out: unknown[][] = [];
  const push = (...a: unknown[]) => out.push(a);
  const [w, h] = [932, 430];
  const layout = computeCourtLayout({
    windowWidth: w,
    windowHeight: h,
    insetTop: 0,
    insetBottom: 0,
    insetLeft: 0,
    insetRight: 0,
  });
  const tokens = createScaledTokens({ windowWidth: shortSide(w, h), fontScale: 1 });
  const lineup = ["m1", "m2", "m3", "m4", "m5", "m6"];
  const al = getServeAlignment({ libero: null, lineup, setterZone: 3, system: "6x2" }, "receiving");
  const names = ["Maximiliano", "Ana C.", "Guilhermina", "João P.", "Bernardete", "Valentina"];
  const chips = ROTATION_SLOTS.map<PlayerChipModel>((zone, i) => ({
    memberId: al.slots[zone].memberId,
    name: names[i] ?? "",
    displayName: names[i] ?? "",
    zone,
    point: al.slots[zone].point,
    isServer: false,
    isSetter: al.slots[zone].memberId === al.actingSetter,
    isLibero: false,
  }));
  const panel: TeamPanelModel = {
    side: "a",
    label: "L",
    color: "orange",
    score: 16,
    isServing: false,
    rotation: { system: "6x2", setterZone: 3 },
    hasSetPoint: false,
    serverName: null,
    chips,
  };
  const input = { panel, layout, tokens, end: "right" as const };
  push(JSON.stringify(placementFrame(input)));
  for (const d of layoutTeamMarkers(input))
    push(
      d.chip.zone,
      d.chip.displayName,
      d.chip.isSetter,
      d.chip.point.x,
      d.chip.point.y,
      d.placed.x.toFixed(1),
      d.placed.y.toFixed(1),
      d.placed.name.text,
      d.placed.name.side,
      JSON.stringify(d.placed.name.box),
    );
  throw new Error(out.map((l) => l.join(" ")).join("|"));
});
