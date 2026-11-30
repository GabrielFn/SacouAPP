import type { ReactNode } from "react";

import { apiErrorText } from "../../../services/api/api-error-text";
import type { MyGroup } from "../../../services/api/sacou-api";
import { strings } from "../../../strings/pt-BR";
import { Button } from "../../../ui/Button";
import { EmptyState } from "../../../ui/EmptyState";
import { LoadingState } from "../../../ui/LoadingState";
import type { TourStepId } from "../../tour/model/tour-steps";
import { TourTarget } from "../../tour/ui/TourTarget";
import type { GroupsViewState } from "../model/groups-view-state";

export interface GroupsStateViewProps {
  readonly state: GroupsViewState;
  readonly onRetry: () => void;
  /** What the screen shows when there are groups; each screen draws its own. */
  readonly renderList: (groups: readonly MyGroup[]) => ReactNode;
  /** The empty list offers "Criar grupo". */
  readonly onCreateGroup: () => void;
  /** The tour step that explains the "Criar grupo" of the empty list; only the home passes it (E6.13). */
  readonly tourStep?: TourStepId;
}

const { states } = strings.groups;

export interface EmptyGroupsProps {
  readonly onCreateGroup: () => void;
  readonly tourStep?: TourStepId;
}

/** "Você ainda não tem grupos": with a tour step, the button is wrapped so the tour can light it. */
function EmptyGroups({ onCreateGroup, tourStep }: EmptyGroupsProps) {
  if (tourStep === undefined) {
    return (
      <EmptyState
        title={states.emptyTitle}
        body={states.emptyBody}
        actions={[{ label: strings.groups.createGroup, onPress: onCreateGroup }]}
      />
    );
  }
  return (
    <EmptyState title={states.emptyTitle} body={states.emptyBody}>
      <TourTarget step={tourStep} eligible>
        <Button label={strings.groups.createGroup} onPress={onCreateGroup} />
      </TourTarget>
    </EmptyState>
  );
}

/** One place that answers every state of the groups query, shared by the home and the list (D5). */
export function GroupsStateView({
  state,
  onRetry,
  renderList,
  onCreateGroup,
  tourStep,
}: GroupsStateViewProps) {
  switch (state.kind) {
    case "loading":
      return <LoadingState accessibilityLabel={states.loading} />;
    case "offline-empty":
      return <EmptyState title={states.offlineTitle} body={states.offlineBody} />;
    case "error":
      return (
        <EmptyState
          alert
          title={states.errorTitle}
          body={apiErrorText(state.error)}
          actions={[{ label: states.retry, variant: "secondary", onPress: onRetry }]}
        />
      );
    case "empty":
      return <EmptyGroups onCreateGroup={onCreateGroup} tourStep={tourStep} />;
    case "list":
      return renderList(state.groups);
  }
}
