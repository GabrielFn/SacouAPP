import { strings } from "../../../strings/pt-BR";
import { PlusIcon } from "../../../ui/Icons";
import { IconButton } from "../../../ui/IconButton";
import { TourTarget } from "../../tour/ui/TourTarget";

export interface HomeCreateGroupPlusProps {
  /** Whether the tour's step 1 points at this "+" (the person already has groups and organizes one). */
  readonly tourEligible: boolean;
  readonly onPress: () => void;
}

/** The "+" of the home header, the way to create a group once the empty-state button is gone (E6.13, step 1). */
export function HomeCreateGroupPlus({ tourEligible, onPress }: HomeCreateGroupPlusProps) {
  return (
    <TourTarget step="createGroup" eligible={tourEligible}>
      <IconButton accessibilityLabel={strings.groups.createGroup} onPress={onPress}>
        <PlusIcon />
      </IconButton>
    </TourTarget>
  );
}
