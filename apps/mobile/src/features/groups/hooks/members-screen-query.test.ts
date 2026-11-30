import { QueryObserver } from "@tanstack/react-query";
import { describe, expect, test } from "vitest";

import { createFakeSacouApi } from "../../../adapters/fake-sacou-api";
import { apiOk } from "../../../services/api/api-result";
import { createSacouQueryClient } from "../../../services/query/query-client";
import { GROUP, member } from "../model/members.test.fixture";
import { membersScreenQuery } from "./use-members-screen";

/** Opens the screen: an observer mounts, the data arrives, and it leaves. */
async function openScreen(
  client: ReturnType<typeof createSacouQueryClient>,
  fake: ReturnType<typeof createFakeSacouApi>,
): Promise<void> {
  const observer = new QueryObserver(client, membersScreenQuery(fake.api, GROUP));
  const unsubscribe = observer.subscribe(() => undefined);
  await new Promise((resolve) => setTimeout(resolve, 0));
  unsubscribe();
}

describe("screen 19 reads the members again each time it opens (E6.12, criterion 5)", () => {
  test("with the cache still fresh, the second opening asks the API again", async () => {
    const fake = createFakeSacouApi();
    fake.respond("listMembers", apiOk([member("me", "admin", { isMe: true })]));
    const client = createSacouQueryClient();
    await openScreen(client, fake);
    await openScreen(client, fake);
    const reads = fake.calls().filter((call) => call.operation === "listMembers");
    expect(reads).toHaveLength(2);
  });
});
