import { useRouter } from "expo-router";
import { View } from "react-native";

import { useServices } from "../../../services/services-context";
import { strings } from "../../../strings/pt-BR";
import { useTheme } from "../../../theme/theme-context";
import { BackBar } from "../../../ui/BackBar";
import { Button } from "../../../ui/Button";
import { EmptyState } from "../../../ui/EmptyState";
import { LinkIcon, PlusIcon } from "../../../ui/Icons";
import { LoadingState } from "../../../ui/LoadingState";
import { OfflineBanner } from "../../../ui/OfflineBanner";
import { PillButton } from "../../../ui/PillButton";
import { Screen } from "../../../ui/Screen";
import { Text } from "../../../ui/Text";
import { TourTarget } from "../../tour/ui/TourTarget";
import { useNotesEntry } from "../../groups/hooks/use-notes-entry";
import { GroupEndActions } from "../../groups/ui/GroupEndActions";
import { groupScreenButtons, roleLine } from "../../groups/model/group-home";
import {
  groupInviteHref,
  groupMembersHref,
  groupRatingsHref,
  groupSettingsHref,
  groupsHref,
} from "../../groups/navigation";
import { useGroupAdjustments } from "../hooks/use-group-adjustments";
import { useGroupHeader, type GroupHeaderModel } from "../hooks/use-group-header";
import { useGroupRounds, type GroupRoundsModel } from "../hooks/use-group-rounds";
import type { GroupRoundItem } from "../model/group-rounds";
import { createRoundHref, roundHref, summaryHref } from "../navigation";
import { FirstStepsCard } from "./FirstStepsCard";
import { GroupAdjustments } from "./GroupAdjustments";
import { GroupRoundRow } from "./GroupRoundRow";
import { GroupShortcuts } from "./GroupShortcuts";
import { NotesEntryRow } from "./NotesEntryRow";
import { SectionTitle } from "./SectionTitle";

const { groupRounds } = strings.rounds;

export interface RoundsSectionProps {
  readonly title: string;
  readonly items: readonly GroupRoundItem[];
  /** Said when the section has no round; `null` for a section that then simply is not drawn. */
  readonly emptyText: string | null;
  readonly hint?: string;
  readonly onOpen: (item: GroupRoundItem) => void;
}

function RoundsSection({ title, items, emptyText, hint, onOpen }: RoundsSectionProps) {
  const { tokens } = useTheme();
  const showEmpty = emptyText !== null && items.length === 0;
  const showHint = hint !== undefined && items.length > 0;
  return (
    <View style={{ gap: tokens.spacing.s10 }}>
      <SectionTitle>{title}</SectionTitle>
      {showEmpty ? <Text variant="muted">{emptyText}</Text> : null}
      {items.map((item) => (
        <GroupRoundRow key={item.card.roundId} item={item} onOpen={onOpen} />
      ))}
      {showHint ? <Text variant="muted">{hint}</Text> : null}
    </View>
  );
}

export interface GroupRoundsBodyProps {
  readonly model: Extract<GroupRoundsModel, { kind: "list" }>;
  readonly onOpen: (item: GroupRoundItem) => void;
}

/** "Próximas" and "Recentes"; the whole list empty says so once, with what to do. */
export function GroupRoundsBody({ model, onOpen }: GroupRoundsBodyProps) {
  const { tokens } = useTheme();
  const { upcoming, recent } = model.view;
  const hasRecent = recent.length > 0;
  if (upcoming.length === 0 && recent.length === 0) {
    return (
      <EmptyState
        title={groupRounds.emptyTitle}
        body={model.canCreate ? groupRounds.emptyOrganizer : groupRounds.emptyPlayer}
      />
    );
  }
  return (
    <View style={{ gap: tokens.spacing.l }}>
      <RoundsSection
        title={groupRounds.upcoming}
        items={upcoming}
        emptyText={groupRounds.noUpcoming}
        onOpen={onOpen}
      />
      {hasRecent ? (
        <RoundsSection
          title={groupRounds.recent}
          items={recent}
          emptyText={null}
          hint={groupRounds.recentHint}
          onOpen={onOpen}
        />
      ) : null}
    </View>
  );
}

export interface GroupRoundsContentProps {
  readonly model: GroupRoundsModel;
  readonly onOpen: (item: GroupRoundItem) => void;
}

export function GroupRoundsContent({ model, onOpen }: GroupRoundsContentProps) {
  switch (model.kind) {
    case "loading":
      return <LoadingState accessibilityLabel={groupRounds.loading} />;
    case "error":
      return (
        <EmptyState
          alert
          title={groupRounds.errorTitle}
          body={groupRounds.errorBody}
          actions={[{ label: groupRounds.retry, variant: "secondary", onPress: model.retry }]}
        />
      );
    case "list":
      return <GroupRoundsBody model={model} onOpen={onOpen} />;
  }
}

export interface GroupRoundsScreenProps {
  readonly groupId: string;
}

export interface GroupTitleProps {
  readonly header: GroupHeaderModel;
  readonly showNewRound: boolean;
  readonly onNewRound: () => void;
}

/** The back button with the role beside it and "+ Nova rodada", then the name of the group on its own line. */
function GroupTitle({ header, showNewRound, onNewRound }: GroupTitleProps) {
  const { tokens } = useTheme();
  return (
    <View style={{ gap: tokens.spacing.xs }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.spacing.s10 }}>
        <View style={{ flex: 1 }}>
          <BackBar
            title={header.role === undefined ? groupRounds.title : roleLine(header.role)}
            fallbackHref={groupsHref}
            look="label"
          />
        </View>
        {showNewRound ? (
          <TourTarget step="newRound" eligible>
            <PillButton
              label={groupRounds.newRound}
              onPress={onNewRound}
              renderIcon={(color) => <PlusIcon color={color} />}
            />
          </TourTarget>
        ) : null}
      </View>
      <Text variant="display" displaySize="displayMedium" accessibilityRole="header">
        {header.name ?? groupRounds.title}
      </Text>
    </View>
  );
}

/**
 * The group screen (R97 part 2, D6; ADR 0075; E6.12): the role beside "Voltar" and the name under it, the shortcuts "Membros" and
 * "Como jogamos", "Convidar para o grupo" for who organizes, the draw notes to check for who rates, then the next rounds and the recent ones.
 * Right after the group is created, the card "Grupo criado" takes the place of "+ Nova rodada" and of
 * that invite button. "Ajustes do grupo" closes the screen (S4); its sheets have their own reducer.
 */
export function GroupRoundsScreen({ groupId }: GroupRoundsScreenProps) {
  const router = useRouter();
  const { inviteBaseUrl } = useServices();
  const model = useGroupRounds(groupId);
  const header = useGroupHeader(groupId);
  const adjustments = useGroupAdjustments(groupId, header.name);
  const notes = useNotesEntry(groupId, header.role);
  const buttons = groupScreenButtons({
    role: header.role,
    activeMembers: header.activeMembers,
    roundCount: model.kind === "list" ? model.roundCount : undefined,
    inviteBaseUrl,
  });
  const open = (item: GroupRoundItem) => {
    router.push(
      item.target === "summary"
        ? summaryHref(groupId, item.card.roundId)
        : roundHref(groupId, item.card.roundId),
    );
  };
  const newRound = () => {
    router.push(createRoundHref(groupId));
  };
  const invite = () => {
    router.push(groupInviteHref(groupId));
  };
  const rules = () => {
    router.push(groupSettingsHref(groupId));
  };
  return (
    <Screen scroll>
      <GroupTitle header={header} showNewRound={buttons.newRoundPill} onNewRound={newRound} />
      {model.kind === "list" && model.bannerText !== null ? (
        <OfflineBanner text={model.bannerText} />
      ) : null}
      {buttons.firstSteps ? (
        <FirstStepsCard onInvite={buttons.cardInvite ? invite : null} onNewRound={newRound} />
      ) : null}
      <GroupShortcuts
        activeMembers={header.activeMembers}
        onMembers={() => {
          router.push(groupMembersHref(groupId));
        }}
        onSettings={rules}
      />
      {buttons.inviteButton ? (
        <TourTarget step="invite" eligible>
          <Button
            label={strings.members.inviteToGroup}
            variant="outline"
            onPress={invite}
            renderIcon={(color) => <LinkIcon color={color} />}
          />
        </TourTarget>
      ) : null}
      {notes === null ? null : (
        <NotesEntryRow
          count={notes}
          onPress={() => {
            router.push(groupRatingsHref(groupId));
          }}
        />
      )}
      {buttons.firstSteps ? null : <GroupRoundsContent model={model} onOpen={open} />}
      <GroupAdjustments
        role={header.role}
        name={header.name}
        model={adjustments}
        onRules={rules}
        onLeft={() => {
          router.replace(groupsHref);
        }}
      >
        <GroupEndActions
          groupId={groupId}
          groupName={header.name}
          role={header.role}
          onDeleted={() => {
            router.replace(groupsHref);
          }}
        />
      </GroupAdjustments>
    </Screen>
  );
}
