import { readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test } from "vitest";

// Kept out of src/app: expo-router bundles every file there, and node:fs breaks the Android bundle.
// The root layout cannot be rendered in Vitest: this guards that the start still deletes the old flag (R106).
test("the root layout deletes the old Pular flag at start", () => {
  const source = readFileSync(join(__dirname, "..", "app", "_layout.tsx"), "utf8");
  expect(source).toMatch(/void removeLegacyOnboardingSkip\(cacheStore\);/);
});
