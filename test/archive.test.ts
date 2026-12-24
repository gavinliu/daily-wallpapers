import { strict as assert } from "node:assert";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { mergeImages, validateArchive } from "../src/archive";
import { archiveUrl, fromBing } from "../src/bing";
import { readArchive, saveArchive, verifyMonths } from "../src/file";
import { parseImageUrl, parseThumbnailUrl } from "../src/image";
import { localDay, parseMarket, previousDay } from "../src/markets";
import { Image } from "../src/type";

const hash = "LAG8Q4n34T~CT0wJNGaw4.oz%MEL";

function example(enddate: string): Image {
  return {
    startdate: previousDay(enddate),
    enddate,
    title: "Title",
    copyright: "Photo (© Photographer)",
    copyrightlink: "https://www.bing.com/search?q=photo",
    url: `https://www.bing.com/th?id=OHR.Photo_ZH-CN${enddate}00_UHD.jpg`,
    blurhash: hash,
  };
}

test("market selection is explicit and cannot escape the archive directory", () => {
  assert.equal(parseMarket("fr-CA"), "fr-ca");
  assert.throws(() => parseMarket("../en-us"));
  assert.throws(() => parseMarket("__proto__"));
  const params = new URL(archiveUrl("fr-ca")).searchParams;
  for (const name of ["mkt", "setmkt", "setlang"]) {
    assert.equal(params.get(name), "fr-CA");
  }
});

test("normalize relative and absolute URLs and reject Bing market fallbacks", () => {
  const item = {
    ...example("20240101"),
    fullstartdate: "202312311600",
    url: "/th?id=OHR.Photo_ZH-CN2024010100_1920x1080.jpg&pid=hp",
    copyrightlink: "/search?q=photo",
  };
  const normalized = fromBing("zh-cn", item);
  assert.equal(normalized.enddate, "20240101");
  assert.equal(normalized.copyrightlink, example("20240101").copyrightlink);
  assert.equal(normalized.url, example("20240101").url);
  assert.equal(parseImageUrl("zh-cn", normalized.url), normalized.url);
  assert.equal(
    parseThumbnailUrl(normalized.url),
    normalized.url + "&pid=hp&w=384&h=216&rs=1&c=4"
  );
  assert.throws(() => fromBing("en-us", item), /Unexpected image/);
  assert.throws(() => fromBing("zh-cn", { ...item, fullstartdate: "" }));
  const row = "/th?id=OHR.Photo_ROW1234567890_UHD.jpg";
  assert.equal(parseImageUrl("en-row", row), "https://www.bing.com" + row);
  assert.throws(() => parseImageUrl("en-ca", row));
});

test("the same instant may represent two local publication dates", () => {
  const instant = new Date("2024-01-01T00:30Z");
  assert.equal(localDay("zh-cn", instant), "20240101");
  assert.equal(localDay("en-us", instant), "20231231");
  assert.equal(localDay("en-in", new Date("2024-02-28T18:30Z")), "20240229");
  const item = {
    ...example("20240102"),
    fullstartdate: "202401010800",
    url: "/th?id=OHR.Photo_EN-US1234567890_UHD.jpg",
  };
  assert.equal(fromBing("en-us", item).enddate, "20240101");
});

test("London DST transitions keep a separate record per calendar day", () => {
  const item = {
    ...example("20241028"),
    url: "/th?id=OHR.Photo_EN-GB1234567890_UHD.jpg",
  };
  for (const [fullstartdate, expected] of [
    ["202403310000", "20240331"],
    ["202403312300", "20240401"],
    ["202410262300", "20241027"],
    ["202410280000", "20241028"],
  ]) {
    assert.equal(
      fromBing("en-gb", { ...item, fullstartdate }).enddate,
      expected
    );
  }
});

test("backfill only adds missing days and re-running does not fetch thumbnails", async () => {
  const existing = example("20240301");
  const candidate = { ...example("20240229"), blurhash: undefined };
  let calls = 0;
  const encode = async () => {
    calls++;
    return hash;
  };
  const incoming = [candidate, candidate, { ...existing, title: "changed" }];
  const first = await mergeImages(
    "zh-cn",
    [existing],
    incoming,
    "20240301",
    encode
  );
  const again = await mergeImages("zh-cn", first, incoming, "20240301", encode);
  assert.equal(calls, 1);
  assert.deepEqual(first, [existing, example("20240229")]);
  assert.deepEqual(again, first);
});

test("reject gaps, invalid dates, future items, duplicates and malformed hashes", async () => {
  const day = example("20240301");
  assert.throws(() => previousDay("20240230"));
  assert.throws(() => validateArchive("zh-cn", [day, example("20240228")]));
  assert.throws(() => validateArchive("zh-cn", [day, day]));
  assert.throws(() =>
    validateArchive("zh-cn", [{ ...day, blurhash: "L" + "!".repeat(27) }])
  );
  await assert.rejects(mergeImages("zh-cn", [], [day], "20240229"), /Future/);
  await assert.rejects(
    mergeImages("zh-cn", [day, day], [], "20240301"),
    /Duplicate/
  );
});

test("a failed thumbnail does not mutate the archived data", async () => {
  const original = [example("20240229")];
  const next = { ...example("20240301"), blurhash: undefined };
  await assert.rejects(
    mergeImages("zh-cn", original, [next], "20240301", async () => {
      throw new Error("thumbnail unavailable");
    }),
    /thumbnail unavailable/
  );
  assert.deepEqual(original, [example("20240229")]);
});

test("create all.json and monthly files, preserve README text, and detect drift", (t) => {
  const root = mkdtempSync(join(tmpdir(), "daily-wallpapers-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const md = join(root, "README.md");
  writeFileSync(md, "# Test\n![](old)\nKeep this.\n");
  const items = [example("20240301"), example("20240229")];
  assert.deepEqual(readArchive(root, "zh-cn"), []);
  saveArchive(root, "zh-cn", items);
  assert.deepEqual(readArchive(root, "zh-cn"), items);
  verifyMonths(root, "zh-cn", items);
  assert.equal(
    readFileSync(md, "utf8"),
    `# Test\n![](${items[0].url})\nKeep this.\n`
  );
  const feb = join(root, "archives/zh-cn/202402/wallpapers.json");
  assert.deepEqual(JSON.parse(readFileSync(feb, "utf8")), [items[1]]);
  writeFileSync(feb, "[]");
  assert.throws(() => verifyMonths(root, "zh-cn", items), /differs/);
});

test("missing copyright links and invalid Bing calendar days are rejected", () => {
  const item = { ...example("20240301"), fullstartdate: "202402301600" };
  assert.throws(() => fromBing("zh-cn", item), /timestamp/);
  assert.throws(
    () => fromBing("zh-cn", { ...item, copyrightlink: "" }),
    /metadata/
  );
});

test("Bing uses the new Pacific offset before the clocks spring forward", () => {
  const item = {
    ...example("20240311"),
    url: "/th?id=OHR.BeaumontClock_EN-US1267001824_UHD.jpg",
  };
  for (const [fullstartdate, expected] of [
    ["202403090800", "20240309"],
    ["202403100700", "20240310"],
    ["202403110700", "20240311"],
    ["202511020800", "20251102"],
  ]) {
    assert.equal(
      fromBing("en-us", { ...item, fullstartdate }).enddate,
      expected
    );
  }
});
