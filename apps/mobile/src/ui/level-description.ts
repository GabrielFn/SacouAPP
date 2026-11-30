import { strings } from "../strings/pt-BR";
import type { LevelTenths } from "./skill-level";

const TENTHS_PER_POINT = 10;
const FIRST_LEVEL = 1;

const { names, between } = strings.skillLevels;

/** The phrase of a whole level, 1 to 5; the nearest end outside the scale (never a blank). */
function nameOf(point: number): string {
  const index = Math.min(Math.max(point - FIRST_LEVEL, 0), names.length - 1);
  return names[index] ?? "";
}

/**
 * The phrase under the number of the sheet 19a (E6.12, criterion 70): a whole level says its own phrase
 * ("Me viro bem" for 3,0); a level between two whole ones names both. Pure: the phrases come from the same
 * source the profile reads.
 */
export function levelDescription(tenths: LevelTenths): string {
  const lower = Math.floor(tenths / TENTHS_PER_POINT);
  const upper = Math.ceil(tenths / TENTHS_PER_POINT);
  return lower === upper ? nameOf(lower) : between(nameOf(lower), nameOf(upper));
}
