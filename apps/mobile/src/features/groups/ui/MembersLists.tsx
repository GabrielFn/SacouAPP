import type { ReactNode } from "react";
import { View } from "react-native";

import type { Member } from "../../../services/api/sacou-api";
import { useTheme } from "../../../theme/theme-context";
import { fontFamilies } from "../../../theme/tokens.data";
import { Text } from "../../../ui/Text";
import type { LevelLookup } from "../hooks/use-members-screen";
import { levelBadge } from "../model/member-levels";
import type { MembersSection } from "../model/members-sections";
import { memberName, memberRowModel } from "../model/members.selectors";
import { LevelColumnHeader } from "./MemberLevelParts";
import { MemberRow } from "./MemberRow";

export interface ListCardProps {
  readonly children: ReactNode;
}

function ListCard({ children }: ListCardProps) {
  const { colors, tokens } = useTheme();
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: tokens.radii.tile,
        borderWidth: tokens.borderWidths.thin,
        borderColor: colors.borderCard,
        overflow: "hidden",
      }}
    >
      {children}
    </View>
  );
}

export interface SectionHeadProps {
  /** `null` in the state "Só você" (sketch 15a). */
  readonly title: string | null;
  /** The head of the level column, on top of the first section even when it has no title (criterion 66). */
  readonly column: boolean;
}

/** The title of a section and, on the first one, "Nota do sorteio" at the right; nothing if neither. */
export function SectionHead({ title, column }: SectionHeadProps) {
  const { tokens } = useTheme();
  if (title === null && !column) return null;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.spacing.s10 }}>
      {title === null ? (
        <View style={{ flex: 1 }} />
      ) : (
        <Text
          variant="muted"
          accessibilityRole="header"
          style={{
            flex: 1,
            fontFamily: fontFamilies.body700,
            fontSize: tokens.fontSizes.small,
          }}
        >
          {title}
        </Text>
      )}
      {column ? <LevelColumnHeader /> : null}
    </View>
  );
}

export interface MembersSectionsListProps {
  readonly sections: readonly MembersSection[];
  /** Everybody in the group: the row of who looks decides if the others have a sheet. */
  readonly all: readonly Member[];
  /** The instant "entrou ontem" is counted from; injected so the rows do not read the clock. */
  readonly now: number;
  /**
   * `null` for Placar and Jogador (the route is never called, ADR 0047) and with the draw off (criterion 65):
   * no level on the rows and no head of the column.
   */
  readonly levelOf: LevelLookup;
  readonly onLevel: (memberId: string) => void;
  readonly onOptions: (memberId: string) => void;
}

/** The one list of screen 19: a titled card for each section, in the order the sections come. */
export function MembersSectionsList({
  sections,
  all,
  now,
  levelOf,
  onLevel,
  onOptions,
}: MembersSectionsListProps) {
  const { tokens } = useTheme();
  // Every row has a sheet for who is in the list (E6.6: anyone may report someone else).
  const hasSheet = all.some((member) => member.isMe);
  return (
    <View style={{ gap: tokens.spacing.l }}>
      {sections.map((section, index) => (
        <View key={section.key} style={{ gap: tokens.spacing.s10 }}>
          <SectionHead title={section.title} column={index === 0 && levelOf !== null} />
          {section.members.length === 0 ? (
            <Text variant="muted">{section.emptyHint}</Text>
          ) : (
            <ListCard>
              {section.members.map((member) => (
                <MemberRow
                  key={member.memberId}
                  model={memberRowModel(member, now)}
                  own={member.isMe}
                  level={
                    levelOf === null
                      ? null
                      : levelBadge(memberName(member), levelOf(member.memberId))
                  }
                  onLevel={() => {
                    onLevel(member.memberId);
                  }}
                  onOptions={
                    hasSheet
                      ? () => {
                          onOptions(member.memberId);
                        }
                      : null
                  }
                />
              ))}
            </ListCard>
          )}
        </View>
      ))}
    </View>
  );
}
