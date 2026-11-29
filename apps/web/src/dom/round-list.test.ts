import { describe, expect, it } from "vitest";

import type { FetchLike } from "../adapters/api-client";

import { createRoundList, type Region, type RegionHost } from "./round-list";

const URL_OF_PAGE = "/r/K7fQ2xK7fQ2xK7fQ2xK7fQ";

interface FakeRegion extends Region {
  readonly name: string;
  replacedBy: Region | null;
}

function region(name: string): FakeRegion {
  const node: FakeRegion = {
    name,
    replacedBy: null,
    replaceWith: (next) => {
      node.replacedBy = next;
    },
  };
  return node;
}

function host(regions: Readonly<Record<string, FakeRegion>>): RegionHost {
  return { querySelector: (selector) => regions[selector] ?? null };
}

function setUp(options: { fetch: FetchLike; fresh?: RegionHost }) {
  const counts = region("old counts");
  const lists = region("old lists");
  const requests: { input: string; init: RequestInit }[] = [];
  const parsed: string[] = [];
  const list = createRoundList({
    fetch: (input, init) => {
      requests.push({ input, init });
      return options.fetch(input, init);
    },
    url: URL_OF_PAGE,
    page: host({ ".counts": counts, ".lists": lists }),
    parse: (html) => {
      parsed.push(html);
      return options.fresh ?? host({});
    },
  });
  return { list, counts, lists, requests, parsed };
}

const page = (status: number) => () =>
  Promise.resolve(new Response("<main>fresh</main>", { status }));

describe("createRoundList", () => {
  it("fetches the page again, without the cache, and swaps the count and the lists", async () => {
    const freshCounts = region("new counts");
    const freshLists = region("new lists");
    const { list, counts, lists, requests, parsed } = setUp({
      fetch: page(200),
      fresh: host({ ".counts": freshCounts, ".lists": freshLists }),
    });
    await list.refresh();
    expect(requests).toEqual([
      {
        input: URL_OF_PAGE,
        init: { method: "GET", cache: "no-store", credentials: "same-origin" },
      },
    ]);
    expect(parsed).toEqual(["<main>fresh</main>"]);
    expect(counts.replacedBy).toBe(freshCounts);
    expect(lists.replacedBy).toBe(freshLists);
  });

  it("keeps a region the new page no longer has (the count of a round that stopped showing it)", async () => {
    const freshLists = region("new lists");
    const { list, counts, lists } = setUp({
      fetch: page(200),
      fresh: host({ ".lists": freshLists }),
    });
    await list.refresh();
    expect(counts.replacedBy).toBeNull();
    expect(lists.replacedBy).toBe(freshLists);
  });

  it("keeps everything when the server refuses the page", async () => {
    const { list, counts, lists, parsed } = setUp({
      fetch: page(429),
      fresh: host({ ".counts": region("x"), ".lists": region("y") }),
    });
    await list.refresh();
    expect(parsed).toEqual([]);
    expect(counts.replacedBy).toBeNull();
    expect(lists.replacedBy).toBeNull();
  });

  it("keeps everything without a connection", async () => {
    const { list, counts, lists } = setUp({
      fetch: () => Promise.reject(new TypeError("Failed to fetch")),
    });
    await expect(list.refresh()).resolves.toBeUndefined();
    expect(counts.replacedBy).toBeNull();
    expect(lists.replacedBy).toBeNull();
  });
});
