import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useReducer, useState } from "react";

import { useServices } from "../../../services/services-context";
import { useCourtRuntime } from "../../court/hooks/court-runtime-context";
import { createSingleFlight } from "../../../services/single-flight/single-flight";
import { deleteGroupErrorText, deleteNameMatches } from "../model/delete-group";
import {
  closedDeleteGroupDialog,
  deleteGroupDialogReducer,
  type DeleteGroupDialogState,
} from "../model/delete-group.reducer";
import { deleteGroupMutation } from "../queries/delete-group-mutation";

/** The dialog of "Excluir grupo" (E6.10): what is typed, and the status of the one deletion in flight. */
export interface DeleteGroupModel {
  readonly dialog: DeleteGroupDialogState;
  /** The typed name confirms and no deletion is on its way: the red button may be touched (criterion 14). */
  readonly canConfirm: boolean;
  readonly pending: boolean;
  /** The text of the 403 or of the failed call; the dialog stays open (criteria 17 and 18). */
  readonly errorText: string | null;
  readonly open: () => void;
  readonly close: () => void;
  readonly type: (text: string) => void;
  readonly confirm: () => void;
}

/**
 * The dialog's fields live in the reducer, the call's status in the mutation (frontend.md, rules 1 and 4). After the
 * deletion `onDeleted` runs (the screen goes to the list of groups); the dialog closes with it.
 */
export function useDeleteGroup(
  groupId: string,
  groupName: string,
  onDeleted: () => void,
): DeleteGroupModel {
  const { sacouApi, inviteLinkStore } = useServices();
  // Screen 18 is inside the DatabaseGate: the log of the court is open (criterion 33).
  const { log } = useCourtRuntime();
  const client = useQueryClient();
  const [dialog, dispatch] = useReducer(deleteGroupDialogReducer, closedDeleteGroupDialog);
  // Never changed, only kept across renders: a second tap in the same frame joins the first call (single-flight.ts).
  const [flight] = useState(() => createSingleFlight<null>());
  const deletion = useMutation(
    deleteGroupMutation(
      { api: sacouApi, client, store: inviteLinkStore, court: log },
      groupId,
      flight,
      () => {
        dispatch({ type: "closed" });
        onDeleted();
      },
    ),
  );
  const matches = dialog.kind === "open" && deleteNameMatches(dialog.typed, groupName);
  const canConfirm = matches && !deletion.isPending;
  return {
    dialog,
    canConfirm,
    pending: deletion.isPending,
    errorText: deletion.isError ? deleteGroupErrorText(deletion.error) : null,
    open: () => {
      deletion.reset();
      dispatch({ type: "opened" });
    },
    close: () => {
      if (deletion.isPending) return;
      dispatch({ type: "closed" });
    },
    type: (text) => {
      dispatch({ type: "typed", text });
    },
    confirm: () => {
      if (!canConfirm) return;
      deletion.mutate();
    },
  };
}
