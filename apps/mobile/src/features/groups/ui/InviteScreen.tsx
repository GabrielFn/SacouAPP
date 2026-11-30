import { Pressable, View } from "react-native";

import { strings } from "../../../strings/pt-BR";
import { useTheme } from "../../../theme/theme-context";
import { fontFamilies } from "../../../theme/tokens.data";
import { BackBar } from "../../../ui/BackBar";
import { Button } from "../../../ui/Button";
import { ConfirmSheet } from "../../../ui/ConfirmSheet";
import { EmptyState } from "../../../ui/EmptyState";
import { LinkIcon } from "../../../ui/Icons";
import { LoadingState } from "../../../ui/LoadingState";
import { QrCode } from "../../../ui/QrCode";
import { Screen } from "../../../ui/Screen";
import { SegmentedControl, type SegmentOption } from "../../../ui/SegmentedControl";
import { Text } from "../../../ui/Text";
import type { MemberType } from "../../../services/api/sacou-api";
import { useActiveLinks } from "../hooks/use-active-links";
import {
  useInviteScreen,
  type InviteScreenModel,
  type InviteTypeChoice,
  type ReadyInvite,
} from "../hooks/use-invite-screen";
import type { InviteTypeTexts } from "../model/invite-link";
import { canManageInvites } from "../model/members.selectors";
import { groupMembersHref } from "../navigation";
import { useGroup } from "../queries/use-group-queries";
import { ActiveLinks } from "./ActiveLinks";

const texts = strings.invite;

/** Mensalista first: it is where the screen opens with mensalistas on (question 267). */
const TYPE_OPTIONS: readonly SegmentOption<MemberType>[] = [
  { value: "regular", label: texts.types.regular.name },
  { value: "dropIn", label: texts.types.dropIn.name },
];

export interface LinkCardProps {
  readonly shown: string;
  readonly copied: boolean;
  readonly onCopy: () => void;
}

/** The shortened link and "Copiar": the only way the token reaches the clipboard (ADR 0049, D7). */
function LinkCard({ shown, copied, onCopy }: LinkCardProps) {
  const { colors, tokens } = useTheme();
  return (
    <View style={{ gap: tokens.spacing.xs }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: tokens.spacing.s10,
          minHeight: tokens.sizes.settingRowMin,
          paddingHorizontal: tokens.spacing.m,
          backgroundColor: colors.surface,
          borderRadius: tokens.radii.tile,
          borderWidth: tokens.borderWidths.thin,
          borderColor: colors.borderCard,
        }}
      >
        <Text accessibilityLabel={texts.linkLabel(shown)} numberOfLines={1} style={{ flex: 1 }}>
          {shown}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={texts.copyLabel}
          onPress={onCopy}
          style={{
            minHeight: tokens.sizes.minTouchTarget,
            paddingHorizontal: tokens.spacing.m,
            justifyContent: "center",
            borderRadius: tokens.radii.field,
            borderWidth: tokens.borderWidths.thin,
            borderColor: colors.text,
          }}
        >
          <Text style={{ fontFamily: fontFamilies.body700 }}>{texts.copy}</Text>
        </Pressable>
      </View>
      {copied ? (
        <Text variant="muted" accessibilityLiveRegion="polite">
          {texts.copied}
        </Text>
      ) : null}
    </View>
  );
}

export interface ReadyInviteViewProps {
  readonly invite: ReadyInvite;
  readonly typeTexts: InviteTypeTexts;
  readonly model: InviteScreenModel;
}

function ReadyInviteView({ invite, typeTexts, model }: ReadyInviteViewProps) {
  return (
    <>
      <QrCode matrix={invite.matrix} accessibilityLabel={typeTexts.qrLabel} />
      <Text variant="muted" style={{ textAlign: "center" }}>
        {typeTexts.qrHint}
      </Text>
      <LinkCard shown={invite.shown} copied={model.state.copied} onCopy={model.copy} />
      <Button
        label={typeTexts.whatsapp}
        disabled={model.pending}
        onPress={model.sendOnWhatsApp}
        renderIcon={(color) => <LinkIcon color={color} />}
      />
      <Button
        label={texts.regenerate}
        variant="dangerText"
        disabled={model.pending}
        onPress={model.askRegenerate}
      />
      <Text variant="muted" style={{ textAlign: "center" }}>
        {texts.validity}
      </Text>
    </>
  );
}

export interface InviteTypePickerProps {
  readonly choice: InviteTypeChoice;
  readonly help: string | null;
}

/** "Entra como" Mensalista or Avulso (criterion 48): each type shows its own link. */
function InviteTypePicker({ choice, help }: InviteTypePickerProps) {
  const { tokens } = useTheme();
  return (
    <View style={{ gap: tokens.spacing.s10 }}>
      <Text variant="bodyStrong">{texts.typeLabel}</Text>
      <SegmentedControl
        accessibilityLabel={texts.typeLabel}
        options={TYPE_OPTIONS}
        selected={choice.selected}
        onSelect={choice.choose}
      />
      {help === null ? null : <Text variant="muted">{help}</Text>}
    </View>
  );
}

export interface InviteBodyProps {
  readonly model: InviteScreenModel;
}

function InviteBody({ model }: InviteBodyProps) {
  const { view, texts: typeTexts } = model;
  switch (view.kind) {
    case "unavailable":
      return (
        <EmptyState title={texts.unavailableTitle} body={texts.unavailableBody} actions={[]} />
      );
    case "loading":
      return <LoadingState accessibilityLabel={texts.loading} />;
    case "failed":
      return (
        <EmptyState
          alert
          title={texts.loadError}
          body={view.errorText}
          actions={[{ label: texts.retry, variant: "secondary", onPress: model.retry }]}
        />
      );
    case "ready":
      // Never null here: "ready" needs a link of the type on screen, and the type (so its texts) exists only once
      // the settings loaded. The fallback only narrows the type, without a `!`.
      return typeTexts === null ? (
        <LoadingState accessibilityLabel={texts.loading} />
      ) : (
        <ReadyInviteView invite={view.invite} typeTexts={typeTexts} model={model} />
      );
  }
}

export interface ActiveLinksSectionProps {
  readonly groupId: string;
  readonly model: InviteScreenModel;
}

/** The end of the 19d: every valid link, which can be turned off from here (criterion 54). */
export function ActiveLinksSection({ groupId, model }: ActiveLinksSectionProps) {
  const links = useActiveLinks({
    groupId,
    shownInviteId: model.shownInviteId,
    regenerateShown: model.regenerate,
  });
  const onCancel = model.closeDisable;
  return (
    <ActiveLinks
      rows={links.rows}
      disabled={links.pending || model.pending}
      onAsk={model.askDisable}
      confirmingInviteId={model.state.disablingInviteId}
      errorText={links.errorText}
      onConfirm={(inviteId) => {
        onCancel();
        links.disable(inviteId);
      }}
      onCancel={onCancel}
    />
  );
}

export interface InviteScreenProps {
  readonly groupId: string;
}

/** Screen 19d, a whole screen: the QR, the link, WhatsApp and "Desativar e gerar outro" (D7). */
export function InviteScreen({ groupId }: InviteScreenProps) {
  const { tokens } = useTheme();
  const group = useGroup(groupId);
  const groupName = group.data?.name ?? "";
  const model = useInviteScreen(groupId, groupName);
  // "Links valendo" only for Admin and Co-admin (criterion 54); the list route is theirs too.
  const organizer = group.data !== undefined && canManageInvites(group.data.role);
  return (
    <Screen scroll>
      <BackBar title={texts.header(groupName)} fallbackHref={groupMembersHref(groupId)} />
      <View style={{ gap: tokens.spacing.m }}>
        <Text variant="display" displaySize="displayTitleSmall" accessibilityRole="header">
          {texts.title}
        </Text>
        <Text variant="muted">{texts.intro}</Text>
      </View>
      {model.typeChoice === null ? null : (
        <InviteTypePicker choice={model.typeChoice} help={model.texts?.help ?? null} />
      )}
      <InviteBody model={model} />
      {model.view.kind === "ready" && organizer ? (
        <ActiveLinksSection groupId={groupId} model={model} />
      ) : null}
      <Text variant="muted">{texts.roundHint}</Text>
      <ConfirmSheet
        visible={model.state.confirmingRegenerate}
        title={texts.regenerateConfirmTitle}
        body={texts.regenerateConfirmBody}
        confirmLabel={texts.regenerateConfirm}
        cancelLabel={texts.cancel}
        onConfirm={model.regenerate}
        onCancel={model.closeRegenerate}
      />
    </Screen>
  );
}
