import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useReducer } from "react";

import { errorTextOf } from "../../../services/api/api-error-text";
import type {
  GroupRole,
  Member,
  MemberLevel,
  MemberType,
  SacouApi,
} from "../../../services/api/sacou-api";
import { useServices } from "../../../services/services-context";
import { levelOf as wireLevel, type LevelTenths } from "../../../ui/skill-level";
import { canManageLevels, memberActions, type MemberSheet } from "../model/member-actions";
import { levelStateOf, levelsById, startTenths, type LevelState } from "../model/member-levels";
import {
  initialMembersScreenState,
  membersScreenReducer,
  type MembersScreenAction,
  type LevelSheetState,
  type MembersScreenState,
} from "../model/members-screen.reducer";
import { canManageInvites, memberName, typeNoticeOf } from "../model/members.selectors";
import { shownRole, shownSheet, shownType, type PendingMemberWrite } from "../model/shown-change";
import { notesEntry, pendingCount } from "../model/notes-entry";
import { groupMembersQuery } from "../queries/group-queries";
import { reportBody, type ReportFlow, type ReportTarget } from "../model/report";
import { setLevelMutation } from "../queries/level-mutations";
import { reportContentMutation } from "../queries/report-mutations";
import {
  changeRoleMutation,
  changeTypeMutation,
  leaveGroupMutation,
  removeMemberMutation,
} from "../queries/member-mutations";
import { useGroup, useGroupSettings, useMemberLevels } from "../queries/use-group-queries";

/** The sheet 19a of one member, derived each render from the cache and the draft of the reducer. */
export interface LevelSheetModel {
  readonly target: Member;
  readonly level: LevelState;
  /** The draft, else the level of the server, else the suggestion, else 3,0. */
  readonly shown: LevelTenths;
}

/** What the admin sees of each row; `null` for Placar and Jogador (they never ask, ADR 0047). */
export type LevelLookup = ((memberId: string) => LevelState) | null;

export function levelLookupOf(levels: readonly MemberLevel[] | undefined): LevelLookup {
  if (levels === undefined) return null;
  const byId = levelsById(levels);
  return (memberId) => levelStateOf(byId.get(memberId));
}

export function levelSheetOf(
  members: readonly Member[] | undefined,
  lookup: LevelLookup,
  sheet: LevelSheetState | null,
): LevelSheetModel | null {
  if (members === undefined || lookup === null || sheet === null) return null;
  const target = members.find((member) => member.memberId === sheet.memberId);
  if (target === undefined) return null;
  const level = lookup(target.memberId);
  return { target, level, shown: sheet.draft ?? startTenths(level) };
}

export interface MembersScreenModel {
  readonly group: ReturnType<typeof useGroup>;
  readonly members: ReturnType<typeof useMembersQuery>;
  /** `regulars.enabled` of the group; `true` (the default of a new group) while it loads. */
  readonly regularsEnabled: boolean;
  /** "Joao agora é mensalista." after the last change of type that went through, else `null`. */
  readonly typeNotice: string | null;
  readonly state: MembersScreenState;
  readonly dispatch: (action: MembersScreenAction) => void;
  /** The sheet 19c of the open row, derived from the cache each render (frontend.md, rule 1). */
  readonly sheet: MemberSheet | null;
  readonly canInvite: boolean;
  /** Admin and co-admin: the levels, the pending strip and the privacy line exist only for them. */
  readonly levelOf: LevelLookup;
  /**
   * The draw of the group is on: only then the rows show the level, with the privacy line and the head of
   * the column (criterion 65). The sheet 19c keeps the level either way. `undefined` until the settings load.
   */
  readonly drawEnabled: boolean | undefined;
  /** The draw notes the strip announces; 0 hides it (criteria 64 and 65). */
  readonly pendingCount: number;
  readonly levelSheet: LevelSheetModel | null;
  readonly pending: boolean;
  /** The text of the last refused write, or `null`. */
  readonly errorText: string | null;
  readonly changeRole: (target: Member, role: GroupRole) => void;
  readonly changeType: (target: Member, memberType: MemberType) => void;
  readonly leave: (onLeft: () => void) => void;
  readonly removeMember: (target: Member) => void;
  readonly saveLevel: (memberId: string, tenths: LevelTenths) => void;
  /** The report of E6.6, apart from the member writes: its error shows in its own sheet. */
  readonly report: ReportModel;
}

/** "Denunciar" on screen 19 (E6.6): the member is read again from the cache each render. */
export interface ReportModel extends ReportFlow {
  readonly ask: (target: Member) => void;
}

/** The member of the open report sheet, by the id the reducer keeps. */
export function reportTargetOf(
  members: readonly Member[] | undefined,
  confirm: MembersScreenState["confirm"],
): ReportTarget | null {
  if (members === undefined || confirm?.kind !== "report") return null;
  const target = members.find((member) => member.memberId === confirm.memberId);
  return target === undefined
    ? null
    : { kind: "member", memberId: target.memberId, name: memberName(target) };
}

/** The sheet of the row `memberId`, read again from the members each render. */
export function sheetOf(
  members: readonly Member[] | undefined,
  memberId: string | null,
): MemberSheet | null {
  if (members === undefined || memberId === null) return null;
  const me = members.find((member) => member.isMe);
  const target = members.find((member) => member.memberId === memberId);
  return me === undefined || target === undefined ? null : memberActions(me, target, members);
}

/** The options of the members query of screen 19: "always" is what the test of criterion 5 holds. */
export function membersScreenQuery(api: SacouApi, groupId: string) {
  return { ...groupMembersQuery(api, groupId), refetchOnMount: "always" } as const;
}

/**
 * The members, read again whenever screen 19 opens, even with the 60 s cache still fresh: who just
 * accepted the invite must show up (E6.12, criterion 5). Only this screen asks for it.
 */
function useMembersQuery(groupId: string) {
  const { sacouApi } = useServices();
  return useQuery(membersScreenQuery(sacouApi, groupId));
}

/**
 * What screen 19 reads of the settings: `regulars.enabled` (`true`, the default of a new group, while it
 * loads or fails) and `draw.enabled` (`undefined` until known, so the notes never show and go away).
 */
function useMembersSettings(groupId: string) {
  const settings = useGroupSettings(groupId);
  const values = settings.data?.settings;
  return {
    regularsEnabled: values?.attendance.regularsEnabled ?? true,
    drawEnabled: values?.draw.enabled,
  };
}

/** The role or type being saved, read from the variables of the pending mutation. */
function pendingMemberWrite(
  role: { isPending: boolean; variables?: { target: Member; role: GroupRole } },
  type: { isPending: boolean; variables?: { target: Member; memberType: MemberType } },
): PendingMemberWrite | null {
  if (role.isPending && role.variables !== undefined) {
    return { memberId: role.variables.target.memberId, role: role.variables.role };
  }
  if (type.isPending && type.variables !== undefined) {
    return { memberId: type.variables.target.memberId, memberType: type.variables.memberType };
  }
  return null;
}

/** Screen 19: the queries, the reducer and the writes; the screen only draws (D6). */
export function useMembersScreen(groupId: string): MembersScreenModel {
  const { sacouApi, inviteLinkStore } = useServices();
  const client = useQueryClient();
  const deps = { api: sacouApi, client, store: inviteLinkStore };
  const group = useGroup(groupId);
  const canInvite = group.data !== undefined && canManageInvites(group.data.role);
  const members = useMembersQuery(groupId);
  const { regularsEnabled, drawEnabled } = useMembersSettings(groupId);
  const canRate = group.data !== undefined && canManageLevels(group.data.role);
  const levels = useMemberLevels(groupId, canRate);
  const levelOf = canRate ? levelLookupOf(levels.data) : null;
  const [state, dispatch] = useReducer(membersScreenReducer, initialMembersScreenState);
  const role = useMutation(changeRoleMutation(deps, groupId));
  const type = useMutation(changeTypeMutation(deps, groupId));
  const leave = useMutation(leaveGroupMutation(deps, groupId));
  const remove = useMutation(removeMemberMutation(deps, groupId));
  const setLevel = useMutation(setLevelMutation(deps, groupId));
  const report = useMemberReport(groupId, members.data, state, dispatch);
  const pendingWrite = pendingMemberWrite(role, type);
  const writes = [role, type, leave, remove, setLevel];
  const failed = writes.find((write) => write.isError);
  return {
    group,
    members,
    regularsEnabled,
    typeNotice: type.isSuccess ? typeNoticeOf(type.variables) : null,
    state,
    dispatch,
    sheet: shownSheet(sheetOf(members.data, state.sheetMemberId), pendingWrite),
    canInvite,
    levelOf,
    drawEnabled,
    pendingCount:
      notesEntry({
        role: group.data?.role,
        drawEnabled,
        activeMembers: group.data?.activeMembers,
        pending: levelOf === null ? undefined : pendingCount(members.data, levels.data),
      }) ?? 0,
    levelSheet: levelSheetOf(members.data, levelOf, state.level),
    pending: writes.some((write) => write.isPending),
    errorText: failed === undefined ? null : errorTextOf(failed.error),
    changeRole: (target, next) => {
      if (next !== shownRole(target, pendingWrite)) role.mutate({ target, role: next });
    },
    changeType: (target, next) => {
      if (next !== shownType(target, pendingWrite)) type.mutate({ target, memberType: next });
    },
    leave: (onLeft) => {
      dispatch({ type: "confirm-closed" });
      leave.mutate(undefined, { onSuccess: onLeft });
    },
    removeMember: (target) => {
      dispatch({ type: "confirm-closed" });
      remove.mutate(target);
    },
    saveLevel: (memberId, tenths) => {
      setLevel.mutate(
        { memberId, level: wireLevel(tenths) },
        {
          onSuccess: () => {
            dispatch({ type: "level-closed" });
          },
        },
      );
    },
    report,
  };
}

/** The report of screen 19: the mutation, and the target the reducer keeps by id (E6.6). */
function useMemberReport(
  groupId: string,
  members: readonly Member[] | undefined,
  state: MembersScreenState,
  dispatch: (action: MembersScreenAction) => void,
): ReportModel {
  const { sacouApi } = useServices();
  const report = useMutation(reportContentMutation(sacouApi, groupId));
  const target = reportTargetOf(members, state.confirm);
  return {
    target,
    pending: report.isPending,
    errorText: report.isError ? errorTextOf(report.error) : null,
    sent: report.isSuccess,
    ask: (member) => {
      report.reset();
      dispatch({ type: "member-confirm-asked", kind: "report", memberId: member.memberId });
    },
    send: (reason) => {
      if (target === null) return;
      report.mutate(reportBody(target, reason), {
        onSuccess: () => {
          dispatch({ type: "confirm-closed" });
        },
      });
    },
  };
}
