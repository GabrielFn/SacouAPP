import { Pressable, View } from "react-native";

import type { GroupRole, Member, MemberType } from "../../../services/api/sacou-api";
import { wallClockNow } from "../../../services/api/wall-clock";
import { strings } from "../../../strings/pt-BR";
import { useTheme } from "../../../theme/theme-context";
import { BottomSheet } from "../../../ui/BottomSheet";
import { Button } from "../../../ui/Button";
import { Chip } from "../../../ui/Chip";
import { ChevronRightIcon } from "../../../ui/Icons";
import { SegmentedControl } from "../../../ui/SegmentedControl";
import { Text } from "../../../ui/Text";
import { roleLabel } from "../model/groups-list.selectors";
import type { MemberSheet, RoleChip } from "../model/member-actions";
import { memberRowModel } from "../model/members.selectors";

const { sheet, row } = strings.members;
const levelTexts = strings.ratings.optionsRow;

const TYPE_OPTIONS: readonly { readonly value: MemberType; readonly label: string }[] = [
  { value: "regular", label: row.regular },
  { value: "dropIn", label: row.dropIn },
];

export interface RoleChipsProps {
  readonly chips: readonly RoleChip[];
  readonly lastAdmin: boolean;
  readonly disabled: boolean;
  readonly onRole: (role: GroupRole) => void;
}

function RoleChips({ chips, lastAdmin, disabled, onRole }: RoleChipsProps) {
  const { tokens } = useTheme();
  return (
    <View style={{ gap: tokens.spacing.s }}>
      <Text variant="bodyStrong">{sheet.role}</Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={sheet.role}
        style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.spacing.s }}
      >
        {chips.map((chip) => (
          <Chip
            key={chip.role}
            label={roleLabel(chip.role)}
            selected={chip.state === "current"}
            disabled={disabled || chip.state === "disabled"}
            onPress={() => {
              onRole(chip.role);
            }}
          />
        ))}
      </View>
      <Text variant="muted">{lastAdmin ? sheet.lastAdmin : sheet.roleHelp}</Text>
    </View>
  );
}

export interface LevelRowProps {
  readonly text: string;
  /** "Usada quando o sorteio estiver ligado." under the title while the draw is off (criterion 65). */
  readonly hint: string | null;
  readonly disabled: boolean;
  readonly onPress: () => void;
}

/** "Nota do sorteio · 4,0 · sugerida": opens the sheet 19a (admins only, ADR 0047). */
function LevelRow({ text, hint, disabled, onPress }: LevelRowProps) {
  const { colors, tokens } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        hint === null ? levelTexts.label(text) : `${levelTexts.label(text)}. ${hint}`
      }
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing.s,
        minHeight: tokens.sizes.settingRowMin,
        paddingHorizontal: tokens.spacing.m,
        borderRadius: tokens.radii.tile,
        borderWidth: tokens.borderWidths.thin,
        borderColor: colors.borderCard,
        backgroundColor: colors.surface,
      }}
    >
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{levelTexts.title}</Text>
        {hint === null ? null : <Text variant="muted">{hint}</Text>}
      </View>
      <Text variant="muted">{text}</Text>
      <ChevronRightIcon color={colors.textMuted} />
    </Pressable>
  );
}

export interface TypeSectionProps {
  readonly selected: MemberType;
  readonly regularBlocked: boolean;
  readonly disabled: boolean;
  readonly onType: (memberType: MemberType) => void;
}

function TypeSection({ selected, regularBlocked, disabled, onType }: TypeSectionProps) {
  const { tokens } = useTheme();
  return (
    <View style={{ gap: tokens.spacing.s }}>
      <Text variant="bodyStrong">{sheet.type}</Text>
      <SegmentedControl
        options={TYPE_OPTIONS}
        selected={selected}
        accessibilityLabel={sheet.type}
        disabled={disabled || regularBlocked}
        onSelect={onType}
      />
      {regularBlocked ? <Text variant="muted">{sheet.needsAccount}</Text> : null}
    </View>
  );
}

export interface ExitSectionProps {
  readonly options: MemberSheet;
  readonly pending: boolean;
  readonly onLeave: () => void;
  readonly onRemove: () => void;
}

/** "Remover do grupo" on another row (question 30), "Sair do grupo" on the own one. */
function ExitSection({ options, pending, onLeave, onRemove }: ExitSectionProps) {
  const { tokens } = useTheme();
  if (options.canRemove) {
    return (
      <View style={{ gap: tokens.spacing.s }}>
        <Button
          label={sheet.remove}
          variant="dangerOutline"
          disabled={pending}
          onPress={onRemove}
        />
        <Text variant="muted" style={{ textAlign: "center" }}>
          {sheet.removeHelp}
        </Text>
      </View>
    );
  }
  if (!options.canLeave) return null;
  return (
    <View style={{ gap: tokens.spacing.s }}>
      <Button
        label={sheet.leave}
        variant="dangerOutline"
        disabled={pending || options.lastAdmin}
        onPress={onLeave}
      />
      {options.lastAdmin ? <Text variant="muted">{sheet.lastAdmin}</Text> : null}
    </View>
  );
}

export interface MemberOptionsSheetProps {
  readonly sheet: MemberSheet | null;
  /** A write is on its way: the choices wait for it. */
  readonly pending: boolean;
  readonly onClose: () => void;
  readonly onRole: (target: Member, role: GroupRole) => void;
  readonly onType: (target: Member, memberType: MemberType) => void;
  readonly onLeave: () => void;
  /** "Nota do sorteio" and its text; `null` for who cannot see the levels. */
  readonly levelText: string | null;
  /** Said under "Nota do sorteio" while the draw of the group is off; `null` with it on. */
  readonly levelHint: string | null;
  readonly onLevel: (target: Member) => void;
  readonly onRemove: (target: Member) => void;
  /** "Denunciar" on another row, for every role (E6.6). */
  readonly onReport: (target: Member) => void;
}

/**
 * The sheet 19c: role, type, the level for admins, "Remover" on another row, "Sair" on the own one, and "Denunciar"
 * at the end of every other row (E6.6, question 232).
 */
export function MemberOptionsSheet({
  sheet: options,
  pending,
  onClose,
  onRole,
  onType,
  onLeave,
  levelText,
  levelHint,
  onLevel,
  onRemove,
  onReport,
}: MemberOptionsSheetProps) {
  if (options === null) return null;
  const { target } = options;
  const model = memberRowModel(target, wallClockNow());
  return (
    <BottomSheet visible title={model.title} onClose={onClose}>
      <Text variant="muted">{model.detail}</Text>
      {options.roles === null ? null : (
        <RoleChips
          chips={options.roles}
          lastAdmin={options.lastAdmin}
          disabled={pending}
          onRole={(role) => {
            onRole(target, role);
          }}
        />
      )}
      {options.type === null ? null : (
        <TypeSection
          selected={target.memberType}
          regularBlocked={options.type.regularBlocked}
          disabled={pending}
          onType={(memberType) => {
            onType(target, memberType);
          }}
        />
      )}
      {options.showsLevel && levelText !== null ? (
        <LevelRow
          text={levelText}
          hint={levelHint}
          disabled={pending}
          onPress={() => {
            onLevel(target);
          }}
        />
      ) : null}
      <ExitSection
        options={options}
        pending={pending}
        onLeave={onLeave}
        onRemove={() => {
          onRemove(target);
        }}
      />
      {options.canReport ? (
        <Button
          label={strings.report.memberAction}
          variant="dangerText"
          disabled={pending}
          onPress={() => {
            onReport(target);
          }}
        />
      ) : null}
    </BottomSheet>
  );
}
