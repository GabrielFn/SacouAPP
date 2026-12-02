import { test } from "vitest";
import { computeCourtLayout } from "./court-layout";

test("insets", () => {
  const out: string[] = [];
  for (const t of [0, 24, 32, 48]) for (const b of [0, 16, 24, 48]) for (const l of [0, 24, 48]) {
    const k = computeCourtLayout({ windowWidth: 914.3, windowHeight: 411.4, insetTop: t, insetBottom: b, insetLeft: l, insetRight: l });
    out.push(`t${String(t)} b${String(b)} l${String(l)} side=${k.halfCourtSide.toFixed(1)} zh=${k.zoneHeight.toFixed(1)} zw=${k.zoneWidth.toFixed(1)}`);
  }
  throw new Error(out.join("|"));
});
