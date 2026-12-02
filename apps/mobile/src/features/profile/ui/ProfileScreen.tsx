import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { apiErrorText } from "../../../services/api/api-error-text";
import { offlineTexts } from "../../../strings/api-errors.pt-BR";
import { strings } from "../../../strings/pt-BR";
import { useTheme } from "../../../theme/theme-context";
import { Button } from "../../../ui/Button";
import { EmptyState } from "../../../ui/EmptyState";
import { LockIcon } from "../../../ui/Icons";
import { LoadingState } from "../../../ui/LoadingState";
import { GearIcon, ShareIcon } from "../../../ui/MenuIcons";
import { OfflineBanner } from "../../../ui/OfflineBanner";
import { Screen } from "../../../ui/Screen";
import { Text } from "../../../ui/Text";
import { useProfileView } from "../hooks/use-profile-view";
import { groupRowsOf } from "../model/group-stats";
import { playerCardOf, positionLineOf, statTilesOf } from "../model/player-card";
import type { ProfileView } from "../model/profile-view";
import { GroupStatsRow } from "./GroupStatsRow";
import { MyMatchesSection } from "./MyMatchesSection";
import { PlayerCardView } from "./PlayerCardView";
import { StatTile } from "./StatTile";
import { TrendLine } from "./TrendLine";

type LoadedView = Extract<ProfileView, { readonly kind: "ready" | "empty" }>;

const { me } = strings.profile;
/** The compact card takes this share of the row; the rest is the name and the buttons (190 of 358). */
const COMPACT_CARD_BASIS = "53%";

export interface BodyActions {
  /** The name of the Google account, only for the line at the top; the card never has it (question 163). */
  readonly accountName: string | null;
  readonly onShare: () => void;
  readonly onEditProfile: () => void;
}

export interface ProfileScreenProps extends BodyActions {
  readonly onOpenAccount: () => void;
  /** "Ver todas" of "Suas partidas" (R105). */
  readonly onOpenMatches: () => void;
  /** The profile is missing: opens screen 27 to write the nickname. */
  readonly onCompleteProfile: () => void;
}

/** The "Eu" tab (screen 14): the card, the six numbers of the season, the numbers per group and the matches (R105). */
export function ProfileScreen({
  accountName,
  onOpenAccount,
  onOpenMatches,
  onShare,
  onEditProfile,
  onCompleteProfile,
}: ProfileScreenProps) {
  const { view, retry } = useProfileView();
  return (
    <Screen aboveTabBar scroll>
      <Header onOpenAccount={onOpenAccount} />
      <ProfileBody
        view={view}
        accountName={accountName}
        onRetry={retry}
        onCompleteProfile={onCompleteProfile}
        onShare={onShare}
        onEditProfile={onEditProfile}
      >
        <MyMatchesSection onSeeAll={onOpenMatches} />
      </ProfileBody>
    </Screen>
  );
}

export interface HeaderProps {
  readonly onOpenAccount: () => void;
}

function Header({ onOpenAccount }: HeaderProps) {
  const { colors, tokens } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      <Text variant="display" displaySize="displayTitle" accessibilityRole="header">
        {me.title}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={me.settings}
        onPress={onOpenAccount}
        style={{
          width: tokens.sizes.iconButton,
          height: tokens.sizes.iconButton,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <GearIcon color={colors.text} />
      </Pressable>
    </View>
  );
}

export interface ProfileBodyProps extends BodyActions {
  readonly view: ProfileView;
  readonly onRetry: () => void;
  /** What comes under "Por grupo" once the numbers are in ("Suas partidas"). */
  readonly children?: ReactNode;
  readonly onCompleteProfile: () => void;
}

function retryAction(onPress: () => void) {
  return { label: me.retry, variant: "secondary" as const, onPress };
}

function ProfileBody({ view, onRetry, onCompleteProfile, ...rest }: ProfileBodyProps) {
  switch (view.kind) {
    case "loading":
      return <LoadingState accessibilityLabel={me.loading} />;
    case "no-profile":
      return (
        <EmptyState
          title={me.completeProfileTitle}
          body={me.completeProfileBody}
          actions={[{ label: me.completeProfile, onPress: onCompleteProfile }]}
        />
      );
    case "offline-empty":
      return (
        <EmptyState
          title={me.offlineTitle}
          body={me.offlineBody}
          actions={[retryAction(onRetry)]}
        />
      );
    case "error":
      return (
        <EmptyState
          alert
          title={me.loadFailed}
          body={apiErrorText(view.error)}
          actions={[retryAction(onRetry)]}
        />
      );
    case "empty":
    case "ready":
      return <LoadedBody view={view} {...rest} />;
  }
}

export interface ProfileActionsProps {
  readonly onShare: () => void;
  readonly onEditProfile: () => void;
}

/**
 * "Compartilhar" and "Editar perfil" take the full width under the card: in the column beside it the
 * label broke in the middle of the word at 360 dp (R99).
 */
export function ProfileActions({ onShare, onEditProfile }: ProfileActionsProps) {
  const { tokens } = useTheme();
  return (
    <View style={{ gap: tokens.spacing.s }}>
      <Button
        label={me.share}
        onPress={onShare}
        renderIcon={(color) => <ShareIcon color={color} />}
      />
      <Button label={me.editProfile} onPress={onEditProfile} variant="outline" />
    </View>
  );
}

export interface LoadedBodyProps extends BodyActions {
  readonly view: LoadedView;
  /** What comes under "Por grupo" ("Suas partidas", R105). */
  readonly children?: ReactNode;
}

export function LoadedBody({
  view,
  accountName,
  onShare,
  onEditProfile,
  children,
}: LoadedBodyProps) {
  const { tokens } = useTheme();
  const card = playerCardOf(view.profile, view.stats);
  const positionLine = positionLineOf(view.profile);
  return (
    <View style={{ gap: tokens.spacing.xl }}>
      {view.stale ? <OfflineBanner text={offlineTexts.bannerNow} /> : null}
      <View style={{ flexDirection: "row", gap: tokens.spacing.s14, alignItems: "stretch" }}>
        <View style={{ flexBasis: COMPACT_CARD_BASIS }}>
          <PlayerCardView card={card} size="compact" showStats />
        </View>
        <View style={{ flex: 1, gap: tokens.spacing.s10 }}>
          <View>
            <Text variant="title" numberOfLines={2}>
              {accountName ?? card.nickname}
            </Text>
            {positionLine === null ? null : <Text variant="muted">{positionLine}</Text>}
          </View>
          <View style={{ flexDirection: "row", gap: tokens.spacing.xs, alignItems: "flex-start" }}>
            <LockIcon />
            <Text variant="caption" style={{ flex: 1 }}>
              {me.numbersFromScore}
            </Text>
          </View>
        </View>
      </View>
      <ProfileActions onShare={onShare} onEditProfile={onEditProfile} />
      {view.kind === "empty" ? (
        <Text variant="muted">{me.emptyStats}</Text>
      ) : (
        <Numbers view={view} />
      )}
      {children}
    </View>
  );
}

export interface NumbersProps {
  readonly view: LoadedView;
}

/** "Estatísticas" of all groups, then "Por grupo". */
function Numbers({ view }: NumbersProps) {
  const { colors, tokens } = useTheme();
  const rows = groupRowsOf(view.stats);
  return (
    <View style={{ gap: tokens.spacing.xl }}>
      <View style={{ gap: tokens.spacing.s }}>
        <View
          style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}
        >
          <Text variant="title" accessibilityRole="header">
            {me.statsTitle}
          </Text>
          <Text variant="caption">{me.allGroups(view.stats.year)}</Text>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.spacing.s }}>
          {statTilesOf(view.stats.total).map((tile) => (
            <StatTile key={tile.key} tile={tile} />
          ))}
        </View>
        <TrendLine />
      </View>
      {rows.length === 0 ? null : (
        <View style={{ gap: tokens.spacing.s }}>
          <Text variant="title" accessibilityRole="header">
            {me.byGroupTitle}
          </Text>
          <View
            style={{
              backgroundColor: colors.surface,
              borderWidth: tokens.borderWidths.thin,
              borderColor: colors.borderCard,
              borderRadius: tokens.radii.button,
              overflow: "hidden",
            }}
          >
            {rows.map((row, index) => (
              <GroupStatsRow key={row.groupId} row={row} last={index === rows.length - 1} />
            ))}
          </View>
        </View>
      )}
    </View>
  );
}
