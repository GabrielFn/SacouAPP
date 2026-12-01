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
  /** Toque fora, voltar do Android: the sheet stays and the warning shows (R105, criterion 39). */
  readonly onCloseAttempt: () => void;
  /** The warning in words, or `null`; it replaces the refusal of the engine when both exist. */
  readonly warning: string | null;
}

export interface MandatoryFooterProps {
  readonly model: AttributionBodyProps["model"];
  readonly warning: string | null;
  readonly onUndoPoint: () => void;
}

function MandatoryFooter({ model, warning, onUndoPoint }: MandatoryFooterProps) {
  const { mandatory } = strings.courtPlayers.attribution;
  return (
    <View style={{ gap: useSheetFooterGap() }}>
      <FullButton label={mandatory.undoPoint} filled={false} onPress={onUndoPoint} />
      <SheetNotice text={warning ?? model.refusal} />
    </View>
  );
}

/**
 * Screen 31 when the group asks for an author on every point (R105): no "Pular", the scrim does not
 * close it, and "Desfazer ponto" is the only way out besides an answer.
 */
export function MandatoryAttributionSheet(props: MandatoryAttributionSheetProps) {
  return (
    <SheetFrame
      {...props}
      footer={
        <MandatoryFooter
          model={props.model}
          warning={props.warning}
          onUndoPoint={props.onUndoPoint}
        />
      }
      footnote={strings.courtPlayers.attribution.mandatory.footnote}
      onDismiss={props.onCloseAttempt}
    />
  );
}
