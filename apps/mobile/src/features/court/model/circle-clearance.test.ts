import { describe, expect, test } from "vitest";

import { cheapestClearing, movedOutOf } from "./circle-clearance";
import type { SeparableCircle } from "./circle-separation";
import type { Rect } from "./marker-placement.types";

const RADIUS = 10;

const circle = (x: number, y: number): SeparableCircle => ({
  x,
  y,
  parts: [{ dx: 0, dy: 0, radius: RADIUS }],
});
const boxOf = ({ x, y }: SeparableCircle): Rect => ({
  left: x - RADIUS,
  right: x + RADIUS,
  top: y - RADIUS,
  bottom: y + RADIUS,
});
const free = (moved: SeparableCircle) => moved;

describe("movedOutOf", () => {
  test("moves the circle out of the name by the shortest way", () => {
    const circles = [circle(0, 0), circle(50, 0)];
    const name: Rect = { left: -40, right: 4, top: -5, bottom: 30 };
    const moved = movedOutOf(
      circles,
      { index: 0, carried: boxOf(circles[0] as SeparableCircle), box: name },
      { anchors: circles, settle: free },
    );
    expect(moved?.[0]).toEqual(circle(14, 0));
  });

  test("never takes a way that puts the circle past a neighbor", () => {
    // Going right (6 px) would pass the neighbor at x = 3: it goes down instead.
    const circles = [circle(0, 0), circle(3, 40)];
    const name: Rect = { left: -40, right: -4, top: -15, bottom: 12 };
    const moved = movedOutOf(
      circles,
      { index: 0, carried: boxOf(circles[0] as SeparableCircle), box: name },
      { anchors: circles, settle: free },
    );
    expect(moved?.[0]?.x).toBe(0);
    expect(moved?.[0]?.y).toBe(22);
  });

  test("gives null when the zone brings the circle back every way", () => {
    const circles = [circle(0, 0)];
    const back = () => circle(0, 0);
    const name: Rect = { left: -5, right: 5, top: -5, bottom: 5 };
    expect(
      movedOutOf(
        circles,
        { index: 0, carried: boxOf(circle(0, 0)), box: name },
        {
          anchors: circles,
          settle: back,
        },
      ),
    ).toBeNull();
  });
});

describe("cheapestClearing", () => {
  test("of two ways to free a name, takes the one that moves the circles the least", () => {
    const circles = [circle(0, 0), circle(100, 0)];
    const near: Rect = { left: 8, right: 30, top: -30, bottom: 30 };
    const far: Rect = { left: 60, right: 200, top: -30, bottom: 30 };
    const moved = cheapestClearing(
      circles,
      [
        { index: 1, carried: boxOf(circles[1] as SeparableCircle), box: far },
        { index: 0, carried: boxOf(circles[0] as SeparableCircle), box: near },
      ],
      { anchors: circles, settle: free },
    );
    expect(moved).toEqual([circle(-2, 0), circle(100, 0)]);
  });
});
