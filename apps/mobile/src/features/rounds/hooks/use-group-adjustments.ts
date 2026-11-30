import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useReducer } from "react";

import { errorTextOf } from "../../../services/api/api-error-text";
import { useServices } from "../../../services/services-context";
import { canSaveName } from "../../groups/model/group-adjustments";
import {
  groupAdjustmentsReducer,
  initialGroupAdjustmentsState,
  type GroupAdjustmentsAction,
  type GroupAdjustmentsState,
} from "../../groups/model/group-adjustments.reducer";
import { leaveGroupMutation } from "../../groups/queries/member-mutations";
import { renameGroupMutation } from "../../groups/queries/rename-group-mutation";

/** "Ajustes do grupo" of the group screen: the sheet state, the rename and the leave (E6.12, S4). */
export interface GroupAdjustmentsModel {
  readonly state: GroupAdjustmentsState;
  readonly dispatch: (action: GroupAdjustmentsAction) => void;
  /** "Salvar" is on: a typed name that changes something, and nothing on its way. */
  readonly canSave: boolean;
  /** The text of a refused leave ("Promova outro admin antes..."), or `null`. */
  readonly leaveErrorText: string | null;
  readonly save: () => void;
  readonly leave: (onLeft: () => void) => void;
}

/**
 * The writes of "Ajustes do grupo". The name shown outside the sheet is the one of the cache (`name`); the
 * leave is the same `leaveGroupMutation` as sheet 19c, so the last admin gets the same refusal.
 */
export function useGroupAdjustments(
  groupId: string,
  name: string | undefined,
): GroupAdjustmentsModel {
  const { sacouApi, inviteLinkStore } = useServices();
  const client = useQueryClient();
  const [state, dispatch] = useReducer(groupAdjustmentsReducer, initialGroupAdjustmentsState);
  const rename = useMutation(renameGroupMutation({ api: sacouApi, client }, groupId));
  const leave = useMutation(
    leaveGroupMutation({ api: sacouApi, client, store: inviteLinkStore }, groupId),
  );
  const canSave = state.kind === "rename" && !state.saving && canSaveName(state.draft, name);
  return {
    state,
    dispatch,
    canSave,
    leaveErrorText: leave.isError ? errorTextOf(leave.error) : null,
    save: () => {
      if (state.kind !== "rename" || !canSave) return;
      dispatch({ type: "save-started" });
      rename.mutate(state.draft, {
        onSuccess: () => {
          dispatch({ type: "saved" });
        },
        onError: (error) => {
          dispatch({ type: "save-failed", errorText: errorTextOf(error) });
        },
      });
    },
    leave: (onLeft) => {
      dispatch({ type: "closed" });
      leave.mutate(undefined, { onSuccess: onLeft });
    },
  };
}
