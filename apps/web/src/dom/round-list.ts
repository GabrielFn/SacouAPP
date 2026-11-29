import type { FetchLike } from "../adapters/api-client";
import type { RoundListPort } from "../round-page/ports";

/** The parts the server draws again after an answer (`Round.cshtml`): the count in the header and the lists. */
export const REFRESHED_REGIONS = [".counts", ".lists"] as const;

/** A node of the page that can take the place of another one (`Element.replaceWith`). */
export interface Region {
  replaceWith(next: Region): void;
}

/** Where the regions are looked up: the live page and the page fetched again alike. */
export interface RegionHost {
  querySelector(selector: string): Region | null;
}

export interface RoundListOptions {
  readonly fetch: FetchLike;
  /** The page's own address (`/r/{code}`): same origin, anonymous, as the server already serves it. */
  readonly url: string;
  readonly page: RegionHost;
  readonly parse: (html: string) => RegionHost;
}

async function freshPage(options: RoundListOptions): Promise<RegionHost | null> {
  try {
    const response = await options.fetch(options.url, {
      method: "GET",
      cache: "no-store",
      credentials: "same-origin",
    });
    return response.ok ? options.parse(await response.text()) : null;
  } catch {
    return null;
  }
}

/** Swaps each region for the server's new one; a region missing on either side stays as it is. */
export function createRoundList(options: RoundListOptions): RoundListPort {
  return {
    refresh: async () => {
      const fresh = await freshPage(options);
      if (fresh === null) return;
      for (const selector of REFRESHED_REGIONS) {
        const current = options.page.querySelector(selector);
        const next = fresh.querySelector(selector);
        if (current !== null && next !== null) current.replaceWith(next);
      }
    },
  };
}
