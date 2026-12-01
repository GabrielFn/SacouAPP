import { View } from "react-native";

import { strings } from "../../../strings/pt-BR";
import { FullButton } from "./AttributionControls";
import {
  SheetFrame,
  SheetNotice,
  useSheetFooterGap,
  type AttributionBodyProps,
} from "./AttributionSheetFrame";

export interface AttributionSheetProps extends AttributionBodyProps {
  readonly onSkip: () => void;
  /**
   * A tap outside the sheet. Over the court (31) it is "Pular"; on screens 24 and 25 it only
   * closes, because "Pular" there goes on to the next point of the queue.
   */
  readonly onClose?: () => void;
}

export interface SkipFooterProps {
  readonly model: AttributionSheetProps["model"];
  readonly onSkip: () => void;
}

function SkipFooter({ model, onSkip }: SkipFooterProps) {
  const { skip } = strings.courtPlayers.attribution;
  return (
    <View style={{ gap: useSheetFooterGap() }}>
      <FullButton label={skip} filled onPress={onSkip} />
      <SheetNotice text={model.refusal} />
    </View>
  );
}

/**
 * Screen 31 over the court (PontoIndividual.dc.html), after a point or from "Autor" (24) and
 * "Preencher" (25): the optional variant. A tap on the scrim, outside the sheet, does what "Pular"
 * does (decision of Gabriel, 19/11/2026).
 */
export function AttributionSheet(props: AttributionSheetProps) {
  return (
    <SheetFrame
      {...props}
      footer={<SkipFooter model={props.model} onSkip={props.onSkip} />}
      footnote={strings.courtPlayers.attribution.footnote}
      onDismiss={props.onClose ?? props.onSkip}
    />
  );
}
