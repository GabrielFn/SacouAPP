import type { ReactNode } from "react";

import { apiErrorText } from "../../../services/api/api-error-text";
import type { MyGroup } from "../../../services/api/sacou-api";
import { strings } from "../../../strings/pt-BR";
import { Button } from "../../../ui/Button";
import { EmptyState } from "../../../ui/EmptyState";
import { LoadingState } from "../../../ui/LoadingState";
import type { GroupsViewState } from "../model/groups-view-state";

export interface GroupsStateViewProps {
  readonly state: GroupsViewState;
  readonly onRetry: () => void;
  /** What the screen shows when there are groups; each screen draws its own. */
  readonly renderList: (groups: readonly MyGroup[]) => ReactNode;
  /** The empty list offers "Criar grupo". */
  readonly onCreateGroup: () => void;
  /** The "Criar grupo" of the empty list, when the screen wraps it (the home, for the tour); else the plain button. */
  readonly emptyAction?: ReactNode;
}

const { states } = strings.groups;

export interface EmptyGroupsProps {
  readonly onCreateGroup: () => void;
  /** What goes under the title: the "Criar grupo" button, possibly wrapped by the tour. */
  readonly children?: ReactNode;
}

/** "Você ainda não tem grupos": the button comes as a child so a screen can wrap it for the tour. */
function EmptyGroups({ onCreateGroup, children }: EmptyGroupsProps) {
  return (
    <EmptyState title={states.emptyTitle} body={states.emptyBody}>
      {children ?? <Button label={strings.groups.createGroup} onPress={onCreateGroup} />}
    </EmptyState>
  );
}

/** One place that answers every state of the groups query, shared by the home and the list (D5). */
export function GroupsStateView({
  state,
  onRetry,
  renderList,
  onCreateGroup,
  emptyAction,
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
      return <EmptyGroups onCreateGroup={onCreateGroup}>{emptyAction}</EmptyGroups>;
    case "list":
      return renderList(state.groups);
  }
}
