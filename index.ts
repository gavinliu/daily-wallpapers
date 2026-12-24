import { readFileSync } from "node:fs";
import { Candidate, mergeImages, validateArchive } from "./src/archive";
import { fetchRecent } from "./src/bing";
import { updateCover } from "./src/cover";
import { readArchive, saveArchive, verifyMonths } from "./src/file";
import { localDay, Market, markets, parseMarket } from "./src/markets";

function readHistory(path: string) {
  const data = JSON.parse(readFileSync(path, "utf8"));
  const history = new Map<Market, Candidate[]>();
  for (const [key, items] of Object.entries(data)) {
    const market = parseMarket(key);
    if (history.has(market) || !Array.isArray(items) || !items.length) {
      throw new Error(`Invalid history for ${market}`);
    }
    history.set(market, items);
  }
  if (!history.size) throw new Error("Empty history");
  return history;
}

async function main(args: string[]) {
  const root = process.cwd();
  const verify = args[0] === "--verify";
  if (verify) args.shift();
  if (args[0] === "--import" && (args.length !== 2 || verify)) {
    throw new Error("Usage: yarn backfill <history.json>");
  }
  const history = args[0] === "--import" ? readHistory(args[1]) : undefined;
  const selected = history
    ? history.keys()
    : (args.length ? args : Object.keys(markets)).map(parseMarket);

  for (const market of selected) {
    try {
      let images = readArchive(root, market);
      if (verify) {
        validateArchive(market, images);
        if (images[images.length - 1].enddate !== "20240101") {
          throw new Error("Expected history starting on 20240101");
        }
        verifyMonths(root, market, images);
      } else {
        const incoming = history?.get(market) ?? (await fetchRecent(market));
        const today = localDay(market, new Date());
        images = await mergeImages(market, images, incoming, today);
        saveArchive(root, market, images);
        if (market === "zh-cn") await updateCover(root, images[0]);
      }
      const first = images[images.length - 1].enddate;
      console.log(
        `${market}: ${images.length} wallpapers, ${first}–${images[0].enddate}`
      );
    } catch (error) {
      console.error(
        `${market}: ${error instanceof Error ? error.message : error}`
      );
      process.exitCode = 1;
    }
  }
}

main(process.argv.slice(2)).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
