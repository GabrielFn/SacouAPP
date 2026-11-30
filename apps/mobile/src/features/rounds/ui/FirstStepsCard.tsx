import { View } from "react-native";

import { strings } from "../../../strings/pt-BR";
import { useTheme } from "../../../theme/theme-context";
import { Button } from "../../../ui/Button";
import { LinkIcon } from "../../../ui/Icons";
import { Text } from "../../../ui/Text";
import { TourTarget } from "../../tour/ui/TourTarget";

const { firstSteps } = strings.rounds.groupRounds;

export interface FirstStepsCardProps {
  /** `null` when this build has no invite link base: step 1 then has no button to offer. */
  readonly onInvite: (() => void) | null;
  readonly onNewRound: () => void;
}

/**
 * "Grupo criado. Agora:" (E6.12, S2): the invite first, the first round second. The principal button is
 * the invite; "Nova rodada" is the outline one (criterion 8a).
 */
export function FirstStepsCard({ onInvite, onNewRound }: FirstStepsCardProps) {
  const { colors, tokens } = useTheme();
  return (
    <View
      style={{
        gap: tokens.spacing.m,
        padding: tokens.spacing.l,
        backgroundColor: colors.surface,
        borderWidth: tokens.borderWidths.thin,
        borderColor: colors.borderCard,
        borderRadius: tokens.radii.card,
      }}
    >
      <Text variant="bodyStrong" accessibilityRole="header">
        {firstSteps.title}
      </Text>
      <View style={{ gap: tokens.spacing.s }}>
        <Text>{firstSteps.invite}</Text>
        {onInvite === null ? null : (
          <TourTarget step="invite" eligible>
            <Button
              label={strings.members.inviteToGroup}
              onPress={onInvite}
              renderIcon={(color) => <LinkIcon color={color} />}
            />
          </TourTarget>
        )}
      </View>
      <View style={{ gap: tokens.spacing.s }}>
        <Text>{firstSteps.round}</Text>
        <TourTarget step="newRound" eligible>
          <Button label={firstSteps.newRound} variant="outline" onPress={onNewRound} />
        </TourTarget>
      </View>
    </View>
  );
}
