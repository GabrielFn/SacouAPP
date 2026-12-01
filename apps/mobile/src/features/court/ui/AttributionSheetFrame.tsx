import type { MemberId } from "@sacou/match-engine";
import type { ReactNode } from "react";
import { useWindowDimensions, View } from "react-native";

import { strings } from "../../../strings/pt-BR";
import { useTheme } from "../../../theme/theme-context";
import { fontFamilies } from "../../../theme/tokens.data";
import { AlertCircleIcon, CheckIcon } from "../../../ui/Icons";
import { Text } from "../../../ui/Text";
import { attributionLayoutFor } from "../attribution/attribution-layout";
import type { AttributionSheetModel } from "../attribution/attribution-selectors";
import type { AuthoredPointKind } from "../attribution/attribution.reducer";
import {
  AuthorButton,
  FullButton,
  Grid,
  KIND_COLUMNS,
  KindChip,
  PLAYER_COLUMNS,
  SHEET,
} from "./AttributionControls";
import { SheetSurface } from "./SheetPanel";
import { sheetGap } from "./sheet-max-height";

/** What both variants of the sheet answer: the type, the player or the error of the opponent. */
export interface AttributionBodyProps {
  readonly model: AttributionSheetModel;
  readonly onChooseKind: (kind: AuthoredPointKind) => void;
  readonly onAuthor: (memberId: MemberId) => void;
  readonly onOpponentError: () => void;
}

export interface StatusLineProps {
  readonly title: string;
}

function StatusLine({ title }: StatusLineProps) {
  const { colors, tokens } = useTheme();
  const { onScore } = strings.courtPlayers.attribution;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.spacing.s10 }}>
      <View
        style={{
          flexShrink: 1,
          minHeight: tokens.sizes.statusPill,
          flexDirection: "row",
          alignItems: "center",
          gap: tokens.spacing.s6,
          paddingHorizontal: tokens.spacing.m,
          borderRadius: tokens.radii.statusPill,
          backgroundColor: colors.goingText,
        }}
      >
        <CheckIcon color={SHEET.onInk} />
        <Text
          style={{
            flexShrink: 1,
            color: SHEET.onInk,
            fontFamily: fontFamilies.body700,
            fontSize: tokens.fontSizes.small,
          }}
        >
          {title}
        </Text>
      </View>
      <Text
        variant="caption"
        style={{ marginLeft: "auto", color: SHEET.muted, fontFamily: fontFamilies.body600 }}
      >
        {onScore}
      </Text>
    </View>
  );
}

function Question() {
  const { tokens } = useTheme();
  const { question, questionHint, afterSpace } = strings.courtPlayers.attribution;
  return (
    <Text
      variant="display"
      accessibilityRole="header"
      style={{
        color: SHEET.ink,
        fontSize: tokens.sheet.fontSizes.titleLarge,
        lineHeight: tokens.sheet.fontSizes.titleLarge,
      }}
    >
      {question}
      <Text
        style={{
          color: SHEET.muted,
          fontFamily: fontFamilies.body600,
          fontSize: tokens.fontSizes.small,
        }}
      >
        {afterSpace(questionHint)}
      </Text>
    </Text>
  );
}

function KindsBlock({ model, onChooseKind }: AttributionBodyProps) {
  const { kindsLabel } = strings.courtPlayers.attribution;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={kindsLabel}>
      <Grid columns={KIND_COLUMNS}>
        {model.kinds.map((option) => (
          <KindChip
            key={option.kind}
            label={option.label}
            selected={option.selected}
            disabled={!option.enabled}
            onPress={() => {
              onChooseKind(option.kind);
            }}
          />
        ))}
      </Grid>
    </View>
  );
}

function PlayersBlock({ model, onAuthor }: AttributionBodyProps) {
  const { tokens } = useTheme();
  const { inParentheses, onCourtHint } = strings.courtPlayers.attribution;
  return (
    <View style={{ gap: tokens.spacing.s6 }}>
      <Text variant="caption" style={{ color: SHEET.muted, fontFamily: fontFamilies.body600 }}>
        {model.teamOnCourt}
        {inParentheses(onCourtHint)}
      </Text>
      <Grid columns={PLAYER_COLUMNS}>
        {model.players.map((option) => (
          <AuthorButton key={option.memberId} option={option} onPress={onAuthor} />
        ))}
      </Grid>
    </View>
  );
}

function OpponentErrorButton({ model, onOpponentError }: AttributionBodyProps) {
  return (
    <FullButton
      label={model.opponentError}
      filled={false}
      onPress={onOpponentError}
      icon={<AlertCircleIcon color={SHEET.ink} />}
    />
  );
}

/** The gap the blocks of the sheet keep, for the footers that sit outside the frame. */
export function useSheetFooterGap(): number {
  const { tokens } = useTheme();
  const { height } = useWindowDimensions();
  return sheetGap(tokens.spacing, height);
}

/** The refusal or the warning of the sheet, read out by the screen reader when it appears. */
export interface SheetNoticeProps {
  readonly text: string | null;
}

export function SheetNotice({ text }: SheetNoticeProps) {
  return text === null ? null : (
    <Text accessibilityLiveRegion="assertive" style={{ color: SHEET.refusal }}>
      {text}
    </Text>
  );
}

export interface FootnoteProps {
  readonly text: string;
}

function Footnote({ text }: FootnoteProps) {
  return (
    <Text variant="caption" style={{ color: SHEET.muted, textAlign: "center" }}>
      {text}
    </Text>
  );
}

export interface SheetFrameProps extends AttributionBodyProps {
  /** What closes the sheet or tells why it will not: "Pular" or "Desfazer ponto" and the warning. */
  readonly footer: ReactNode;
  readonly footnote: string;
  /** A tap on the scrim, outside the sheet. */
  readonly onDismiss: () => void;
}

/**
 * The sheet itself, shared by its two variants. Upright it stacks as the prototype; on its side it
 * has two columns: the question on the left, the six of the rally and the error of the opponent on
 * the right.
 */
export function SheetFrame(props: SheetFrameProps) {
  const { tokens } = useTheme();
  const { width, height } = useWindowDimensions();
  const columns = attributionLayoutFor(width, height) === "columns";
  const gap = sheetGap(tokens.spacing, height);
  const question = (
    <View style={{ gap }}>
      <StatusLine title={props.model.title} />
      <Question />
      <KindsBlock {...props} />
    </View>
  );
  const players = (
    <View style={{ gap }}>
      <PlayersBlock {...props} />
      <OpponentErrorButton {...props} />
      {columns ? <Footnote text={props.footnote} /> : null}
    </View>
  );
  return (
    <SheetSurface
      placement="bottom"
      inkTopBorder
      accessibilityLabel={props.model.title}
      onDismiss={props.onDismiss}
    >
      {columns ? (
        <View style={{ flexDirection: "row", gap: tokens.spacing.xl }}>
          <View style={{ flex: 1, gap }}>
            {question}
            {props.footer}
          </View>
          <View style={{ flex: 1 }}>{players}</View>
        </View>
      ) : (
        <>
          {question}
          {players}
          {props.footer}
          <Footnote text={props.footnote} />
        </>
      )}
    </SheetSurface>
  );
}
