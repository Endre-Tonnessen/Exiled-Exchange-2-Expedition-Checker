// Live price coverage: every reward the recipe table knows, run through the price
// path against the current league's feed. The offline tests cannot see the feed
// move under the table: a league where the Sagas sat in an unread category
// (R44) passed every one of them.
//
// Opt-in, so the normal suite never touches the network:
//   PowerShell: $env:EE2_LIVE_PRICES='1'; npx --no -- vitest run price-coverage --reporter=default
// EE2_LEAGUE picks another league than the current softcore one.

import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { FlatPriceEntry } from "@/web/background/Prices";
import { normalize } from "@/web/expedition-check/parsing";
import {
  buildExactPriceIndex,
  lookupPrice,
  priceKeyForRow,
} from "@/web/expedition-check/price-key";
import type { CombinationTable } from "@/web/expedition-check/rune-identity";
import { splitRowQuantity } from "@/web/expedition-check/row-text";

// 182 names were priced on 2026-12-25. Far fewer means the feed changed shape,
// not that the market did.
const MIN_PRICED_NAMES = 100;
// An ended league's feed stops updating but keeps answering, and testing against
// one is how R44 first came back "not reproduced".
const MAX_FEED_AGE_HOURS = 48;
const REQUEST_TIMEOUT_MS = 30_000;

interface EconomyLeague {
  name: string;
  hardcore: boolean;
  indexed: boolean;
  isPrivate?: boolean;
}

interface Overview {
  type: string;
  lines: FlatPriceEntry[];
}

async function getJson<T>(url: string): Promise<{ body: T; headers: Headers }> {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} ${response.statusText}`);
    }
    return { body: (await response.json()) as T, headers: response.headers };
  } catch (error) {
    // fetch's own message ("fetch failed") names neither the URL nor the cause.
    const { message, cause } = error as Error;
    throw new Error(
      `GET ${url} failed: ${message}${cause ? ` (${String(cause)})` : ""}`,
    );
  }
}

async function currentLeague(): Promise<string> {
  if (process.env.EE2_LEAGUE) return process.env.EE2_LEAGUE;
  const { body } = await getJson<{ economyLeagues: EconomyLeague[] }>(
    "https://poe.ninja/poe2/api/data/index-state",
  );
  const league = body.economyLeagues.find(
    (l) => !l.hardcore && l.indexed && !l.isPrivate,
  );
  if (!league) throw new Error("index-state lists no current softcore league");
  return league.name;
}

describe.skipIf(process.env.EE2_LIVE_PRICES !== "1")(
  "live price coverage",
  () => {
    test(
      "every recipe reward against the current league's feed",
      { timeout: 3 * REQUEST_TIMEOUT_MS },
      async () => {
        const table: CombinationTable = JSON.parse(
          readFileSync(
            resolve(
              __dirname,
              "../../public/data/expedition/rune-combinations.json",
            ),
            "utf8",
          ),
        );

        const league = await currentLeague();
        // As Prices.ts does: the proxy takes these two in lowercase only.
        const proxyLeague = ["Standard", "Hardcore"].includes(league)
          ? league.toLowerCase()
          : league;
        const { body, headers } = await getJson<{ itemOverviews: Overview[] }>(
          // The URL Prices.ts loads.
          `https://api.exiledexchange2.dev/proxy/${encodeURIComponent(proxyLeague)}/overviewData.json`,
        );
        const lastModified = headers.get("last-modified");
        // NaN without the header, which fails the age check below.
        const ageHours =
          (Date.now() - Date.parse(lastModified ?? "")) / 3_600_000;

        const category = new Map<FlatPriceEntry, string>();
        for (const { type, lines } of body.itemOverviews) {
          for (const line of lines) category.set(line, type);
        }
        const index = buildExactPriceIndex([...category.keys()]);

        // Some names already carry their count ("5x Random Currency").
        const rows = new Map(
          table.combinations.map(({ name, quantity }) => [
            /^\d+x /.test(name) ? name : `${quantity}x ${name}`,
            name,
          ]),
        );

        const rowCount = { priced: 0, noData: 0, unpriceable: 0 };
        const rewardKeys = new Set<string>();
        const pricedFrom = new Map<string, string>(); // key -> category
        const noData = new Set<string>();
        const unpriceable = new Set<string>();
        const missedSnap: string[] = [];
        const wrongSnap: string[] = [];

        for (const [raw, name] of rows) {
          const key = priceKeyForRow(table, raw);
          if (key.status === "unpriceable") {
            rowCount.unpriceable++;
            unpriceable.add(name);
            continue;
          }
          rewardKeys.add(key.key);
          if (key.status === "text") missedSnap.push(raw);
          // A snap to a different recipe would be priced, and wrongly.
          const own = normalize(splitRowQuantity(name).rest);
          if (key.status === "recipe" && key.key !== own) {
            wrongSnap.push(`${raw} -> ${key.key}`);
          }
          const price = lookupPrice(key, index);
          if (price) {
            rowCount.priced++;
            pricedFrom.set(key.key, category.get(price)!);
          } else {
            rowCount.noData++;
            noData.add(name);
          }
        }

        const collisions = [...index]
          .filter(([, entry]) => entry === null)
          .map(([key]) => key);
        const rewardCollisions = collisions.filter((k) => rewardKeys.has(k));

        const perCategory: Record<string, number> = {};
        for (const type of pricedFrom.values()) {
          perCategory[type] = (perCategory[type] ?? 0) + 1;
        }
        const list = (items: Iterable<string>) =>
          [...items].sort().join("; ") || "none";

        console.log(
          [
            `league: ${league}`,
            `feed Last-Modified: ${lastModified} (${ageHours.toFixed(1)} h old)`,
            `rows: ${rows.size} = ${rowCount.priced} priced, ${rowCount.noData} no data, ${rowCount.unpriceable} unpriceable`,
            `reward keys: ${rewardKeys.size}, of them priced: ${pricedFrom.size}`,
            `priced by category: ${Object.entries(perCategory)
              .map(([type, n]) => `${type} ${n}`)
              .join(", ")}`,
            `no data (${noData.size}): ${list(noData)}`,
            `unpriceable (${unpriceable.size}): ${list(unpriceable)}`,
            `key collisions (${collisions.length}): ${list(collisions)}`,
          ].join("\n"),
        );

        // Soft, so one run reports every broken condition.
        expect.soft(missedSnap, "snap missed the table's own name").toEqual([]);
        expect.soft(wrongSnap, "snapped to another name").toEqual([]);
        expect.soft(rewardCollisions, "reward key held twice").toEqual([]);
        expect
          .soft(pricedFrom.size, "priced reward names")
          .toBeGreaterThanOrEqual(MIN_PRICED_NAMES);
        expect
          .soft(ageHours, "feed age in hours (stale league?)")
          .toBeLessThanOrEqual(MAX_FEED_AGE_HOURS);
      },
    );
  },
);
