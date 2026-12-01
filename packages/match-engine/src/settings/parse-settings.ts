import { deepFreeze, err, ok, type Result } from "@sacou/volley-rules";

import { LEAVES_MISSING_FROM_OLDER_SERVERS } from "./constants.data.js";
import { readSettingsTree, type LeafReading, type UnknownKeyPolicy } from "./parse-tree.js";
import { toGroupSettings } from "./settings-tree.js";
import type { GroupSettings, SettingsError, SettingsField } from "./types.js";
import { checkValue } from "./value-rules.js";

/** In a document, `null` is not "inherit": there is nothing above the group. */
function readDocumentLeaf(field: SettingsField, raw: unknown, present: boolean): LeafReading {
  if (!present && LEAVES_MISSING_FROM_OLDER_SERVERS.includes(field.path)) {
    return { kind: "value", value: field.defaultValue };
  }
  if (!present) {
    return { kind: "error", code: "settings.missing-field" };
  }
  if (raw === null) {
    return { kind: "error", code: "settings.wrong-type" };
  }
  const code = checkValue(field, raw);
  return code === null ? { kind: "value", value: raw } : { kind: "error", code };
}

/**
 * The complete document of a group, read strictly: a missing or extra leaf, a wrong type, a value out
 * of its range or list, or another `schemaVersion` is refused. Reading from storage goes through here
 * too, never straight into the type (ADR 0041).
 */
export function parseGroupSettings(raw: unknown): Result<GroupSettings, SettingsError> {
  return parseDocument(raw, "refuse");
}

/**
 * A document the server sent (the settings of a group, the resolved settings of a round). A server newer
 * than this build may carry a leaf or a block the catalog here does not know yet: it is skipped, not a
 * reason to drop the whole document (R105). Everything else is as strict as `parseGroupSettings`, which
 * stays the check of what the app sends.
 */
export function parseServerGroupSettings(raw: unknown): Result<GroupSettings, SettingsError> {
  return parseDocument(raw, "ignore");
}

function parseDocument(
  raw: unknown,
  unknownKeys: UnknownKeyPolicy,
): Result<GroupSettings, SettingsError> {
  const flat = readSettingsTree(raw, {
    requiresBlocks: true,
    unknownKeys,
    readLeaf: readDocumentLeaf,
  });
  return flat.ok ? ok(deepFreeze(toGroupSettings(flat.value))) : err(flat.error);
}
