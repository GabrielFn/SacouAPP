import { useRouter } from "expo-router";
import { View } from "react-native";

import { errorTextOf } from "../../../services/api/api-error-text";
import { wallClockNow } from "../../../services/api/wall-clock";
import { useServices } from "../../../services/services-context";
import { strings } from "../../../strings/pt-BR";
import { useTheme } from "../../../theme/theme-context";
import { BackBar } from "../../../ui/BackBar";
import { Button } from "../../../ui/Button";
import { ConfirmSheet } from "../../../ui/ConfirmSheet";
import { EmptyState } from "../../../ui/EmptyState";
import { ErrorStrip } from "../../../ui/ErrorStrip";
import { LinkIcon } from "../../../ui/Icons";
import { LoadingState } from "../../../ui/LoadingState";
import { Screen } from "../../../ui/Screen";
import { Text } from "../../../ui/Text";
import { useMembersScreen, type MembersScreenModel } from "../hooks/use-members-screen";
import { organizes } from "../model/groups-list.selectors";
import { optionsLevelText } from "../model/member-levels";
import { isOnlyYou, membersSections } from "../model/members-sections";
import { memberName, membersHeader } from "../model/members.selectors";
import { groupInviteHref, groupRatingsHref, groupsHref } from "../navigation";
import { LevelPrivacyLine, MemberLevelDialog, PendingNotesStrip } from "./MemberLevelParts";
import { MemberOptionsSheet } from "./MemberOptionsSheet";
import { MembersSectionsList } from "./MembersLists";
import { ReportSentNotice } from "./ReportSentNotice";
import { ReportDialog } from "./ReportSheet";

const texts = strings.members;

export interface InviteButtonProps {
  readonly onInvite: () => void;
}

/** "Convidar para o grupo" opens the screen 19d, with the link and the QR (D1). */
function InviteButton({ onInvite }: InviteButtonProps) {
  return (
    <Button
      label={texts.inviteToGroup}
      onPress={onInvite}
      renderIcon={(color) => <LinkIcon color={color} />}
    />
  );
}

export interface TypeChangeNoticeProps {
  readonly text: string | null;
}

/** "Joao agora é mensalista.", read aloud by the screen reader when the change went through. */
export function TypeChangeNotice({ text }: TypeChangeNoticeProps) {
  return text === null ? null : (
    <Text variant="muted" accessibilityLiveRegion="polite">
      {text}
    </Text>
  );
}

/** The state "Só você": the person who looks is alone, so the screen says what to do next. */
function OnlyYouNotice() {
  const { tokens } = useTheme();
  return (
    <View style={{ gap: tokens.spacing.xs }}>
      <Text variant="bodyStrong">{texts.onlyYou.title}</Text>
      <Text variant="muted">{texts.onlyYou.body}</Text>
    </View>
  );
}

export interface MembersDialogsProps {
  readonly model: MembersScreenModel;
  readonly onLeft: () => void;
}

/** The sheet 19c and the confirmations, one at a time (the reducer keeps only one open). */
function MembersDialogs({ model, onLeft }: MembersDialogsProps) {
  const { state, dispatch } = model;
  const confirm = state.confirm;
  const removed =
    confirm?.kind === "remove"
      ? (model.members.data?.find((member) => member.memberId === confirm.memberId) ?? null)
      : null;
  const closeConfirm = () => {
    dispatch({ type: "confirm-closed" });
  };
  return (
    <>
      <MemberOptionsSheet
        sheet={model.sheet}
        pending={model.pending}
        onClose={() => {
          dispatch({ type: "sheet-closed" });
        }}
        onRole={model.changeRole}
        onType={model.changeType}
        onLeave={() => {
          dispatch({ type: "leave-asked" });
        }}
        levelText={
          model.sheet === null || model.levelOf === null
            ? null
            : optionsLevelText(model.levelOf(model.sheet.target.memberId))
        }
        levelHint={model.drawEnabled === false ? strings.ratings.optionsRow.drawOff : null}
        onLevel={(target) => {
          dispatch({ type: "level-opened", memberId: target.memberId });
        }}
        onRemove={(target) => {
          dispatch({ type: "member-confirm-asked", kind: "remove", memberId: target.memberId });
        }}
        onReport={model.report.ask}
      />
      <ReportDialog report={model.report} onClose={closeConfirm} />
      <MemberLevelDialog model={model} />
      <ConfirmSheet
        visible={removed !== null}
        title={
          removed === null
            ? texts.sheet.remove
            : texts.sheet.removeConfirmTitle(memberName(removed))
        }
        body={texts.sheet.removeHelp}
        confirmLabel={texts.sheet.removeConfirm}
        cancelLabel={texts.sheet.cancel}
        onConfirm={() => {
          if (removed !== null) model.removeMember(removed);
        }}
        onCancel={closeConfirm}
      />
      <ConfirmSheet
        visible={confirm?.kind === "leave"}
        title={texts.sheet.leaveConfirmTitle}
        body={texts.sheet.leaveConfirmBody}
        confirmLabel={texts.sheet.leaveConfirm}
        cancelLabel={texts.sheet.cancel}
        onConfirm={() => {
          model.leave(onLeft);
        }}
        onCancel={closeConfirm}
      />
    </>
  );
}

export interface MembersLoadingProps {
  readonly failure: Error | null;
  readonly onRetry: () => void;
}

function MembersLoading({ failure, onRetry }: MembersLoadingProps) {
  return (
    <Screen>
      {failure === null ? (
        <LoadingState accessibilityLabel={texts.loading} />
      ) : (
        <EmptyState
          alert
          title={texts.loadError}
          body={errorTextOf(failure)}
          actions={[{ label: texts.retry, variant: "secondary", onPress: onRetry }]}
        />
      )}
    </Screen>
  );
}

export interface PendingNotesProps {
  readonly count: number;
  readonly onReview: () => void;
}

/** The informative strip of the draw notes, only with something to check (criterion 64). */
function PendingNotes({ count, onReview }: PendingNotesProps) {
  return count === 0 ? null : <PendingNotesStrip count={count} onReview={onReview} />;
}

/** With the draw off the rows show no level (criterion 65); the sheet 19c still opens the 19a. */
function rowLevelsOf(model: MembersScreenModel): MembersScreenModel["levelOf"] {
  return model.drawEnabled === true ? model.levelOf : null;
}

/** Where "Convidar para o grupo" goes: the footer, or the body when the admin is alone (criterion 15a). */
function inviteSlots(canInvite: boolean, alone: boolean) {
  return { footer: canInvite && !alone, body: canInvite && alone };
}

/** The sheet 19a shows its own refusal; the screen does not repeat it under the sheet. */
function visibleError(model: MembersScreenModel): string | null {
  return model.levelSheet === null ? model.errorText : null;
}

export interface MembersScreenProps {
  readonly groupId: string;
}

/**
 * Screen 19: who is in the group, by type, with the role and the positions and, for admins and co-admins
 * only, the level of each one (ADR 0047). Placar and Jogador never ask for the levels.
 */
export function MembersScreen({ groupId }: MembersScreenProps) {
  const router = useRouter();
  const { tokens } = useTheme();
  const { inviteBaseUrl } = useServices();
  const model = useMembersScreen(groupId);
  const { group, members } = model;
  if (group.data === undefined || members.data === undefined) {
    return (
      <MembersLoading
        failure={group.error ?? members.error}
        onRetry={() => {
          void group.refetch();
          void members.refetch();
        }}
      />
    );
  }
  const alone = isOnlyYou(members.data);
  const slots = inviteSlots(model.canInvite && inviteBaseUrl !== null, alone);
  const invite = (
    <InviteButton
      onInvite={() => {
        router.push(groupInviteHref(groupId));
      }}
    />
  );
  const screenError = visibleError(model);
  const rowLevels = rowLevelsOf(model);
  return (
    <Screen scroll footer={slots.footer ? invite : undefined}>
      <BackBar title={membersHeader(group.data.name, group.data.role)} fallbackHref={groupsHref} />
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: tokens.spacing.s10 }}>
        <Text variant="display" displaySize="displayTitleSmall" accessibilityRole="header">
          {texts.title}
        </Text>
        <Text variant="muted">{texts.count(group.data.activeMembers)}</Text>
      </View>
      {rowLevels === null ? null : <LevelPrivacyLine />}
      <TypeChangeNotice text={model.typeNotice} />
      <PendingNotes
        count={model.pendingCount}
        onReview={() => {
          router.push(groupRatingsHref(groupId));
        }}
      />
      {screenError === null ? null : <ErrorStrip text={screenError} />}
      <ReportSentNotice visible={model.report.sent} />
      <MembersSectionsList
        sections={membersSections({
          members: members.data,
          regularsEnabled: model.regularsEnabled,
          organizes: organizes(group.data.role) && !alone,
        })}
        all={members.data}
        now={wallClockNow()}
        levelOf={rowLevels}
        onLevel={(memberId) => {
          model.dispatch({ type: "level-opened", memberId });
        }}
        onOptions={(memberId) => {
          model.dispatch({ type: "sheet-opened", memberId });
        }}
      />
      {slots.body ? (
        <>
          <OnlyYouNotice />
          {invite}
        </>
      ) : null}
      <MembersDialogs
        model={model}
        onLeft={() => {
          router.replace(groupsHref);
        }}
      />
    </Screen>
  );
}
