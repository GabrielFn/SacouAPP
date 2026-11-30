import { MutationObserver } from "@tanstack/react-query";
import { describe, expect, test } from "vitest";

import { createFakeSacouApi } from "../../../adapters/fake-sacou-api";
import { createMemoryInviteLinkStore } from "../../../adapters/memory-invite-link-store";
import { createSingleFlight } from "../../../services/single-flight/single-flight";
import type { ApiError } from "../../../services/api/api-error";
import { apiErr, apiOk } from "../../../services/api/api-result";
import { createSacouQueryClient } from "../../../services/query/query-client";
import { queryKeys } from "../../../services/query/query-keys";
import { GROUP } from "../model/members.test.fixture";
import { deleteGroupMutation } from "./delete-group-mutation";

const LINK = { inviteId: "i", token: "TOKEN-0123456789-abcdefghijklmnopqrstuvwxyz" };

function setup() {
  const fake = createFakeSacouApi();
  const store = createMemoryInviteLinkStore({ [GROUP]: LINK });
  const client = createSacouQueryClient();
  client.setQueryData(queryKeys.group(GROUP), { name: "Racha" });
  client.setQueryData(queryKeys.groups(), [{ groupId: GROUP, name: "Racha" }]);
  const gone = { count: 0 };
  const options = deleteGroupMutation(
    { api: fake.api, client, store },
    GROUP,
    createSingleFlight<null>(),
    () => {
      gone.count += 1;
    },
  );
  return { fake, store, client, gone, observer: new MutationObserver(client, options) };
}

function problem(status: number, code: string): ApiError {
  return { kind: "problem", status, code } as ApiError;
}

describe("Excluir grupo (E6.10)", () => {
  test.each([
    ["a 204", apiOk(null)],
    ["the 404 of a group already gone", apiErr(problem(404, "groups.group-not-found"))],
  ])(
    "after %s the group leaves the cache, the list is read again and the screen goes away",
    async (_, answer) => {
      const { fake, store, client, gone, observer } = setup();
      fake.respond("deleteGroup", answer);

      await observer.mutate();

      expect(fake.calls().map((call) => [call.operation, call.args])).toEqual([
        ["deleteGroup", [GROUP]],
      ]);
      expect(client.getQueryData(queryKeys.group(GROUP))).toBeUndefined();
      expect(client.getQueryState(queryKeys.groups())?.isInvalidated).toBe(true);
      expect(store.snapshot()[GROUP]).toBeUndefined();
      expect(gone.count).toBe(1);
    },
  );

  test.each([
    ["a 403", apiErr(problem(403, "groups.forbidden"))],
    ["no network", apiErr({ kind: "offline" })],
  ])("after %s the group stays and nothing goes away", async (_, answer) => {
    const { fake, store, client, gone, observer } = setup();
    fake.respond("deleteGroup", answer);

    await expect(observer.mutate()).rejects.toBeDefined();

    expect(client.getQueryData(queryKeys.group(GROUP))).toEqual({ name: "Racha" });
    expect(store.snapshot()[GROUP]).toEqual(LINK);
    expect(gone.count).toBe(0);
  });

  test("two taps in the same frame send one request", async () => {
    const { fake, observer } = setup();
    fake.respond("deleteGroup", apiOk(null));

    await Promise.all([observer.mutate(), observer.mutate()]);

    expect(fake.calls().filter((call) => call.operation === "deleteGroup")).toHaveLength(1);
  });
});
