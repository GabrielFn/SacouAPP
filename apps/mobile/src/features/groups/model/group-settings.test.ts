import {
  applyTemplate,
  defaultGroupSettings,
  getSettingsTemplate,
  SETTINGS_CATALOG,
  type GroupSettings,
  type SettingsPath,
  type SettingsTemplateKey,
} from "@sacou/match-engine";
import { describe, expect, test } from "vitest";

import {
  groupSettingsFormReducer,
  initialGroupSettingsFormState,
  type GroupSettingsFormAction,
} from "./group-settings-form.reducer";
import {
  blockSummary,
  canManageSettings,
  choiceOptions,
  fieldValueText,
  isBlockEnabled,
  isProLeaf,
  liberoNote,
  parseFieldText,
  settingsError,
  sheetChanges,
  sheetErrorText,
  showsProBadge,
  visibleSettings,
} from "./group-settings.selectors";
import { settingsStrings } from "../../../strings/settings.pt-BR";
import { enabledPathOf, SETTINGS_SCREEN, visibleRows, type BlockSpec } from "./settings-layout";
import { leafLayer, settingsPatch, withLeaf } from "./settings-patch";
import { templateLabel, toSettingsView } from "./settings-document";

const racha = applyTemplate(defaultGroupSettings(), getSettingsTemplate("racha-organizado"));

/** The group of the canvas: 14 spots, Tuesday 20:30, tie-break to 15 and a lead of 2. */
const canvasGroup: GroupSettings = [
  ["attendance.capacity", 14],
  ["schedule.enabled", true],
  ["schedule.startTime", "20:30"],
  ["schedule.venue", "Ginásio Sesc"],
].reduce(
  (settings, [path, value]) => withLeaf(settings, path as SettingsPath, value as never),
  racha,
);

function run(...actions: readonly GroupSettingsFormAction[]) {
  return actions.reduce(groupSettingsFormReducer, initialGroupSettingsFormState);
}

describe("the reducer of screen 18", () => {
  test("a change goes to pending and leaves it when saved or when it fails", () => {
    const changed = run({ type: "leaf-changed", path: "queue.enabled", value: false });
    expect(changed.pending).toEqual({ "queue.enabled": false });
    expect(
      groupSettingsFormReducer(changed, { type: "leaf-saved", path: "queue.enabled" }).pending,
    ).toEqual({});
    const failed = groupSettingsFormReducer(changed, {
      type: "leaf-failed",
      path: "queue.enabled",
      message: "Sem conexão. A mudança não foi salva.",
    });
    expect(failed.pending).toEqual({});
    expect(failed.message).toBe("Sem conexão. A mudança não foi salva.");
  });

  test("a new change clears the old message", () => {
    const failed = run({ type: "message-shown", message: "x" });
    expect(
      groupSettingsFormReducer(failed, { type: "leaf-changed", path: "draw.enabled", value: true })
        .message,
    ).toBeNull();
  });

  test("opening a block closes the other one", () => {
    const first = run({ type: "block-toggled", block: "attendance" });
    expect(first.expanded).toBe("attendance");
    expect(
      groupSettingsFormReducer(first, { type: "block-toggled", block: "scoring" }).expanded,
    ).toBe("scoring");
    expect(
      groupSettingsFormReducer(first, { type: "block-toggled", block: "attendance" }).expanded,
    ).toBeNull();
  });

  test("a sheet with confirm and cancel: cancelling changes no pending leaf", () => {
    const opened = run(
      { type: "sheet-opened", sheet: { kind: "field", path: "scoring.pointsPerSet", text: "25" } },
      { type: "sheet-text-changed", text: "21" },
    );
    expect(opened.sheet).toEqual({ kind: "field", path: "scoring.pointsPerSet", text: "21" });
    const cancelled = groupSettingsFormReducer(opened, { type: "sheet-cancelled" });
    expect(cancelled.pending).toEqual({});
    expect(cancelled.sheet).toEqual({ kind: "none" });
  });

  test("the schedule sheet takes a weekday and a time", () => {
    const opened = run(
      { type: "sheet-opened", sheet: { kind: "schedule", weekday: 2, time: "20:00" } },
      { type: "sheet-weekday-selected", weekday: 4 },
      { type: "sheet-text-changed", text: "19:30" },
    );
    expect(opened.sheet).toEqual({ kind: "schedule", weekday: 4, time: "19:30" });
  });
});

describe("visibleSettings and settingsPatch", () => {
  test("a pending leaf shows over the server document", () => {
    const visible = visibleSettings(racha, { "scoring.pointsPerSet": 21 });
    expect(visible.scoring.pointsPerSet).toBe(21);
    expect(racha.scoring.pointsPerSet).toBe(25);
  });

  test("a pending leaf equal to the server changes nothing", () => {
    expect(visibleSettings(racha, { "queue.enabled": racha.queue.enabled })).toEqual(racha);
  });

  test("the patch of one switch is that leaf and nothing else", () => {
    const edited = withLeaf(racha, "queue.enabled", false);
    expect(settingsPatch(racha, edited)).toEqual({ schemaVersion: 1, queue: { enabled: false } });
    expect(leafLayer([["queue.enabled", false]])).toEqual({
      schemaVersion: 1,
      queue: { enabled: false },
    });
  });

  test("the layer of two leaves of one block is a single block", () => {
    expect(
      leafLayer([
        ["schedule.weekday", 4],
        ["schedule.startTime", "19:30"],
      ]),
    ).toEqual({ schemaVersion: 1, schedule: { weekday: 4, startTime: "19:30" } });
  });

  test("a value the engine refuses is shown as text and not sent", () => {
    expect(settingsError(withLeaf(racha, "scoring.pointsPerSet", 100))).toBe(
      "Use um valor de 1 a 99.",
    );
    expect(settingsError(racha)).toBeNull();
  });
});

describe("blockSummary", () => {
  test("the group of the canvas reads as the canvas", () => {
    expect(blockSummary("attendance", canvasGroup)).toBe(
      "Limite 14 · lista de espera · toda terça 20h30",
    );
    expect(blockSummary("regulars", canvasGroup)).toBe(
      "Entram sozinhos · avulsos a partir de 24h antes",
    );
    expect(blockSummary("scoring", canvasGroup)).toBe(
      "25 pontos · 1 set · tie-break 15 · vantagem de 2",
    );
  });

  test("a block that is off says so", () => {
    expect(blockSummary("scoring", withLeaf(canvasGroup, "scoring.enabled", false))).toBe(
      "Desligado",
    );
  });

  test("no limit, three sets and no lead", () => {
    const loose = [
      ["attendance.capacityLimited", false],
      ["scoring.bestOf", 3],
      ["scoring.winMargin", 1],
      ["scoring.tieBreakEnabled", false],
    ].reduce(
      (settings, [path, value]) => withLeaf(settings, path as SettingsPath, value as never),
      canvasGroup,
    );
    expect(blockSummary("attendance", loose)).toContain("sem limite");
    expect(blockSummary("scoring", loose)).toBe("25 pontos · 3 sets · sem vantagem");
  });

  test("the free system has no libero even with the switch on", () => {
    const free = withLeaf(
      withLeaf(racha, "rotation.system", "livre"),
      "rotation.liberoEnabled",
      true,
    );
    expect(liberoNote(free)).toBe("sem líbero");
    expect(liberoNote(withLeaf(free, "rotation.system", "5x1"))).toBe("com líbero");
  });
});

describe("the rotation systems", () => {
  test("are exactly the ones of the catalog, with Pro on 4x2, 5x1 and 6x2", () => {
    const options = choiceOptions("rotation.system");
    const catalog = SETTINGS_CATALOG.fields.find((field) => field.path === "rotation.system");
    expect(options.map(({ value }) => value)).toEqual(catalog?.values);
    expect(options.map(({ label }) => label)).toEqual(["Livre / 6x0", "5x1", "4x2", "6x2"]);
    expect(options.filter(({ pro }) => pro).map(({ label }) => label)).toEqual([
      "5x1",
      "4x2",
      "6x2",
    ]);
    expect(options.map(({ label }) => label)).not.toContain("6x0");
  });

  test("every choice of the screen has a label in pt-BR", () => {
    SETTINGS_SCREEN.flatMap((spec) => spec.rows)
      .filter(({ row }) => row.kind === "choice")
      .forEach(({ row }) => {
        if (row.kind !== "choice") return;
        const labels = settingsStrings.choices[row.path] ?? {};
        choiceOptions(row.path).forEach((option) => {
          expect(labels[String(option.value)]).toBeTypeOf("string");
        });
      });
  });
});

describe("who changes the rules", () => {
  test.each([
    ["admin", true],
    ["coAdmin", true],
    ["scorekeeper", false],
    ["player", false],
  ] as const)("%s: %s", (role, can) => {
    expect(canManageSettings(role)).toBe(can);
  });
});

describe("the layout of the screen", () => {
  test("every leaf the screen edits exists in the catalog", () => {
    const paths = new Set<string>(SETTINGS_CATALOG.fields.map((field) => field.path));
    SETTINGS_SCREEN.flatMap((spec) => spec.rows).forEach(({ row }) => {
      if ("path" in row) expect(paths.has(row.path)).toBe(true);
    });
  });

  test("a line that depends on a switch is shown only when the switch is on", () => {
    const attendance = SETTINGS_SCREEN[0];
    if (attendance === undefined) throw new Error("no block");
    const off = withLeaf(racha, "attendance.capacityLimited", false);
    const kinds = (settings: GroupSettings) =>
      visibleRows(attendance, settings).map((row) => ("path" in row ? row.path : row.kind));
    expect(kinds(racha)).toContain("attendance.capacity");
    expect(kinds(off)).not.toContain("attendance.capacity");
  });

  describe('R109: the block "Estatísticas"', () => {
    const stats = SETTINGS_SCREEN.find((spec) => spec.block === "stats");
    const mvp = SETTINGS_SCREEN.find((spec) => spec.block === "mvp");
    if (stats === undefined || mvp === undefined) throw new Error("no block");
    const pathsOf = (spec: BlockSpec) =>
      spec.rows.flatMap(({ row }) => ("path" in row ? [row.path] : []));
    /** What the card draws under its header: rows only while the header switch is on. */
    const shown = (spec: BlockSpec, settings: GroupSettings) =>
      isBlockEnabled(enabledPathOf(spec), settings)
        ? visibleRows(spec, settings).map((row) => ("path" in row ? row.path : row.kind))
        : [];
    const on = withLeaf(racha, "mvp.individualPoints", true);
    const off = withLeaf(racha, "mvp.individualPoints", false);

    test("its header writes mvp.individualPoints and it is always open", () => {
      expect(enabledPathOf(stats)).toBe("mvp.individualPoints");
      expect(stats.accordion).toBe(false);
      expect(settingsStrings.blocks.stats).toEqual({
        title: "Estatísticas",
        caption: "quem fez cada ponto",
      });
      expect(settingsStrings.statsHelp).toBe(
        "Depois de cada ponto, o placar pergunta quem fez e como. Assim cada um vê de onde vieram seus pontos.",
      );
    });

    test('"Todo ponto precisa de autor" shows only with the header on', () => {
      expect(shown(stats, on)).toEqual(["mvp.individualPointsRequired"]);
      expect(shown(stats, off)).toEqual([]);
    });

    test("MVP keeps only its two ways and each leaf appears once on the screen", () => {
      expect(pathsOf(mvp)).toEqual(["mvp.byStats", "mvp.voting"]);
      const everyPath = SETTINGS_SCREEN.flatMap((spec) => [
        ...(spec.enabledPath === undefined ? [] : [spec.enabledPath]),
        ...pathsOf(spec),
      ]);
      expect(everyPath.filter((path) => path === "mvp.individualPoints")).toHaveLength(1);
      expect(everyPath.filter((path) => path === "mvp.individualPointsRequired")).toHaveLength(1);
    });

    test("with MVP off the block still shows the stored value and its row", () => {
      const noMvp = withLeaf(on, "mvp.enabled", false);
      expect(shown(mvp, noMvp)).toEqual([]);
      expect(isBlockEnabled(enabledPathOf(stats), noMvp)).toBe(true);
      expect(shown(stats, noMvp)).toEqual(["mvp.individualPointsRequired"]);
    });

    test("turning it off writes only mvp.individualPoints and keeps the required value", () => {
      const required = withLeaf(on, "mvp.individualPointsRequired", true);
      const turnedOff = withLeaf(required, "mvp.individualPoints", false);
      expect(turnedOff.mvp.individualPointsRequired).toBe(true);
    });

    test("no Pro mark in the pilot, while the catalog keeps the leaves Pro", () => {
      expect(isProLeaf("mvp.individualPoints")).toBe(true);
      expect(showsProBadge("mvp.individualPoints")).toBe(false);
      expect(showsProBadge("mvp.individualPointsRequired")).toBe(false);
    });

    test('R109 Q5: the ready templates mark who made each point, "do-zero" does not', () => {
      const marks = (key: SettingsTemplateKey) =>
        applyTemplate(defaultGroupSettings(), getSettingsTemplate(key)).mvp;
      const ready: readonly SettingsTemplateKey[] = [
        "pelada",
        "racha-organizado",
        "treino",
        "areia-rei-da-quadra",
      ];
      for (const key of ready) {
        expect(marks(key).individualPoints).toBe(true);
        expect(marks(key).individualPointsRequired).toBe(false);
      }
      expect(marks("do-zero").individualPoints).toBe(false);
    });
  });

  test("R101 item 5: regulars and the window of the drop-ins are not in 'Presença e vagas'", () => {
    const attendance = SETTINGS_SCREEN.find((spec) => spec.block === "attendance");
    const regulars = SETTINGS_SCREEN.find((spec) => spec.block === "regulars");
    if (attendance === undefined || regulars === undefined) throw new Error("no block");
    const pathsOf = (spec: BlockSpec) =>
      spec.rows.flatMap(({ row }) => ("path" in row ? [row.path] : []));
    expect(pathsOf(attendance).filter((path) => /regulars|dropIn/u.test(path))).toEqual([]);
    expect(regulars.enabledPath).toBe("attendance.regularsEnabled");
    expect(pathsOf(regulars)).toEqual([
      "attendance.dropInWindowEnabled",
      "attendance.dropInOpensHoursBefore",
    ]);
  });

  test("the window shows only with regulars on, presence on and the window on", () => {
    const regulars = SETTINGS_SCREEN.find((spec) => spec.block === "regulars");
    if (regulars === undefined) throw new Error("no block");
    const kinds = (settings: GroupSettings) =>
      visibleRows(regulars, settings).map((row) => ("path" in row ? row.path : row.kind));
    expect(kinds(canvasGroup)).toEqual([
      "attendance.dropInWindowEnabled",
      "attendance.dropInOpensHoursBefore",
    ]);
    expect(kinds(withLeaf(canvasGroup, "attendance.dropInWindowEnabled", false))).toEqual([
      "attendance.dropInWindowEnabled",
    ]);
    expect(kinds(withLeaf(canvasGroup, "attendance.enabled", false))).toEqual([]);
  });

  test("a group without regulars says so, and the window leaves the summary", () => {
    const none = withLeaf(canvasGroup, "attendance.regularsEnabled", false);
    expect(blockSummary("regulars", none)).toBe("Sem mensalistas");
    expect(blockSummary("attendance", none)).not.toMatch(/mensalista|avulso/u);
  });

  test("the pilot has no money block and no money line (ADR 0046)", () => {
    expect(SETTINGS_SCREEN.map((spec) => spec.block)).toEqual([
      "attendance",
      "regulars",
      "scoring",
      "stats",
      "queue",
      "draw",
      "rotation",
      "mvp",
    ]);
    const paths = SETTINGS_SCREEN.flatMap((spec) => spec.rows).flatMap(({ row }) =>
      "path" in row ? [row.path] : [],
    );
    expect(paths.filter((path) => path.startsWith("money."))).toEqual([]);
  });
});

describe("a field sheet", () => {
  test("numbers and text are read as the leaf they write", () => {
    expect(parseFieldText("scoring.pointsPerSet", " 21 ")).toBe(21);
    expect(parseFieldText("scoring.pointsPerSet", "2x")).toBeNull();
    expect(parseFieldText("schedule.venue", "  Ginásio ")).toBe("Ginásio");
  });

  test("a draft is confirmed only when the engine accepts it", () => {
    const bad = { kind: "field", path: "scoring.pointsPerSet", text: "100" } as const;
    expect(sheetErrorText(racha, bad)).toBe("Use um valor de 1 a 99.");
    const good = { kind: "field", path: "scoring.pointsPerSet", text: "21" } as const;
    expect(sheetErrorText(racha, good)).toBeNull();
    expect(sheetChanges(good)).toEqual([{ path: "scoring.pointsPerSet", value: 21 }]);
  });

  test("the schedule sheet writes the weekday and the time", () => {
    const sheet = { kind: "schedule", weekday: 5, time: "24:00" } as const;
    expect(sheetChanges(sheet)).toHaveLength(2);
    expect(sheetErrorText(racha, sheet)).toBeTypeOf("string");
  });

  test("values are read for the rows", () => {
    expect(fieldValueText("attendance.dropInOpensHoursBefore", racha)).toBe("24h");
    expect(fieldValueText("schedule.venue", racha)).toBe("Escolher");
  });
});

describe("the document of the server", () => {
  const document = (
    settings: unknown,
    templateKey: string | null,
    savedTemplateId: string | null,
  ) => ({
    schemaVersion: 1,
    settings,
    templateKey,
    savedTemplateId,
    updatedAt: "2026-11-10T12:00:00Z",
  });

  test("a document the parser accepts becomes a view", () => {
    const view = toSettingsView(document(racha, "racha-organizado", null));
    expect(view?.settings).toEqual(racha);
  });

  test("a document the parser refuses becomes nothing", () => {
    expect(toSettingsView(document({ schemaVersion: 1 }, null, null))).toBeNull();
    expect(toSettingsView(document(null, null, null))).toBeNull();
  });

  test("a document from a newer server keeps the known leaves and skips the rest (R105)", () => {
    const newer = { ...racha, mvp: { ...racha.mvp, futureLeaf: true }, futureBlock: { on: true } };
    expect(toSettingsView(document(newer, null, null))?.settings).toEqual(racha);
  });

  test("the label of Modelo usado", () => {
    const view = (key: string | null, saved: string | null) => {
      const parsed = toSettingsView(document(racha, key, saved));
      if (parsed === null) throw new Error("document");
      return parsed;
    };
    const saved = [{ templateId: "t1", name: "Meu racha", createdAt: "2026-11-10T12:00:00Z" }];
    expect(templateLabel(view("treino", null), saved)).toEqual({ kind: "ready", key: "treino" });
    expect(templateLabel(view(null, "t1"), saved)).toEqual({ kind: "saved", name: "Meu racha" });
    expect(templateLabel(view(null, null), saved)).toEqual({ kind: "custom" });
    expect(templateLabel(view(null, "t1"), [])).toEqual({ kind: "custom" });
  });
});
