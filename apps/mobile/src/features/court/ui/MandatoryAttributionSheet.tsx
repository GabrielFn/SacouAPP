import { View } from "react-native";

import { strings } from "../../../strings/pt-BR";
import { FullButton } from "./AttributionControls";
import {
  SheetFrame,
  SheetNotice,
  useSheetFooterGap,
  type AttributionBodyProps,
} from "./AttributionSheetFrame";

export interface MandatoryAttributionSheetProps extends AttributionBodyProps {
  /** "Desfazer ponto": takes the point (or its answer) back and closes the sheet. */
  readonly onUndoPoint: () => void;
  /** "Desfazer ponto" shows only when the point asked about is the last action (DESFAZER takes that one). */
  readonly canUndoPoint: boolean;
  /** Toque fora, voltar do Android: the sheet stays and the warning shows (R105, criterion 39). */
  readonly onCloseAttempt: () => void;
  /** The warning in words, or `null`; it replaces the refusal of the engine when both exist. */
  readonly warning: string | null;
}

export interface MandatoryFooterProps {
  readonly model: AttributionBodyProps["model"];
  readonly warning: string | null;
  readonly canUndoPoint: boolean;
  readonly onUndoPoint: () => void;
}

function MandatoryFooter({ model, warning, canUndoPoint, onUndoPoint }: MandatoryFooterProps) {
  const { mandatory } = strings.courtPlayers.attribution;
  return (
    <View style={{ gap: useSheetFooterGap() }}>
      {canUndoPoint ? (
        <FullButton label={mandatory.undoPoint} filled={false} onPress={onUndoPoint} />
      ) : null}
      <SheetNotice text={warning ?? model.refusal} />
    </View>
  );
}

function mandatoryFootnote(canUndoPoint: boolean): string {
  const { mandatory } = strings.courtPlayers.attribution;
  return canUndoPoint ? mandatory.footnote : mandatory.footnoteOlderPoint;
}

/**
 * Screen 31 when the group asks for an author on every point (R105): no "Pular", the scrim does not
 * close it, and "Desfazer ponto" is the only way out besides an answer, when the point is the last action.
 */
export function MandatoryAttributionSheet(props: MandatoryAttributionSheetProps) {
  return (
    <SheetFrame
      {...props}
      footer={
        <MandatoryFooter
          model={props.model}
          warning={props.warning}
          canUndoPoint={props.canUndoPoint}
          onUndoPoint={props.onUndoPoint}
        />
      }
      footnote={mandatoryFootnote(props.canUndoPoint)}
      onDismiss={props.onCloseAttempt}
    />
  );
}
