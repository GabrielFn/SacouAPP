import { MutationObserver, type QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { createFakeSacouApi } from "../../../adapters/fake-sacou-api";
import { createMemoryInviteLinkStore } from "../../../adapters/memory-invite-link-store";
import type { ApiError } from "../../../services/api/api-error";
import { apiErr, apiOk } from "../../../services/api/api-result";
import { createSacouQueryClient } from "../../../services/query/query-client";
import { useGroupAdjustments } from "./use-group-adjustments";

interface MutationOptions {
  readonly mutationFn: (variables: unknown) => Promise<unknown>;
}

interface Holder {
  client: QueryClient | null;
  api: unknown;
  store: unknown;
  errors: Map<number, unknown>;
  calls: number;
}

const holder = vi.hoisted((): Holder => ({
  client: null,
  api: null,
  store: null,
  errors: new Map(),
  calls: 0,
}));

vi.mock("react", () => ({
  useReducer: (_reducer: unknown, initial: unknown) => [initial, () => undefined],
}));
vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useQueryClient: () => holder.client,
  // The hook calls useMutation twice, in order: rename, then leave.
  useMutation: (options: MutationOptions) => {
    const slot = holder.calls++ % 2;
    const observer = new MutationObserver<unknown, unknown, unknown>(
      holder.client as QueryClient,
      options,
    );
    return {
      isError: holder.errors.has(slot),
      error: holder.errors.get(slot),
      mutate: (variables: unknown, callbacks?: { onSuccess?: () => void }) =>
        observer.mutate(variables).then(
          () => {
            callbacks?.onSuccess?.();
          },
          (error: unknown) => {
            holder.errors.set(slot, error);
          },
        ),
    };
  },
}));
vi.mock("../../../services/services-context", () => ({
  useServices: () => ({ sacouApi: holder.api, inviteLinkStore: holder.store }),
}));

describe("useGroupAdjustments leave (E6.12, S4)", () => {
  const fake = createFakeSacouApi();

  beforeEach(() => {
    holder.client = createSacouQueryClient();
    holder.api = fake.api;
    holder.store = createMemoryInviteLinkStore();
    holder.errors.clear();
    holder.calls = 0;
  });

  test("the last admin: the refusal text reaches leaveErrorText and onLeft does not run", async () => {
    const lastAdmin = { kind: "problem", status: 409, code: "groups.last-admin" } as ApiError;
    fake.respond("leaveGroup", apiErr(lastAdmin));
    const onLeft = vi.fn();

    useGroupAdjustments("g1", "Racha").leave(onLeft);
    await new Promise((resolve) => setTimeout(resolve, 0));
    holder.calls = 0;

    expect(useGroupAdjustments("g1", "Racha").leaveErrorText).toBe(
      "O grupo precisa de pelo menos um admin. Promova outra pessoa antes.",
    );
    expect(onLeft).not.toHaveBeenCalled();
  });

  test("a leave that works runs onLeft after the success and shows no error", async () => {
    fake.respond("leaveGroup", apiOk(null));
    const onLeft = vi.fn();

    useGroupAdjustments("g1", "Racha").leave(onLeft);
    expect(onLeft).not.toHaveBeenCalled();
    await new Promise((resolve) => setTimeout(resolve, 0));
    holder.calls = 0;

    expect(onLeft).toHaveBeenCalledTimes(1);
    expect(useGroupAdjustments("g1", "Racha").leaveErrorText).toBeNull();
  });
});
