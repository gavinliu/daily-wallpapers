import { isDeepStrictEqual } from "node:util";
import * as fs from "node:fs";
import { join } from "node:path";
import { Image } from "./type";
import { Market } from "./markets";

export function readArchive(root: string, market: Market): Image[] {
  const file = join(root, "archives", market, "all.json");
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : [];
}

function months(images: Image[]) {
  const grouped = new Map<string, Image[]>();
  for (const item of images) {
    const month = item.enddate.slice(0, 6);
    if (!grouped.has(month)) grouped.set(month, []);
    grouped.get(month)!.push(item);
  }
  return grouped;
}

function writeChanged(file: string, content: string) {
  if (fs.existsSync(file) && fs.readFileSync(file, "utf8") === content) return;
  fs.writeFileSync(file + ".tmp", content);
  fs.renameSync(file + ".tmp", file);
}

export function saveArchive(root: string, market: Market, images: Image[]) {
  const dir = join(root, "archives", market);
  for (const [month, items] of months(images)) {
    fs.mkdirSync(join(dir, month), { recursive: true });
    writeChanged(join(dir, month, "wallpapers.json"), JSON.stringify(items));
  }
  writeChanged(join(dir, "all.json"), JSON.stringify(images, null, 2));

  if (market === "zh-cn") {
    const file = join(root, "README.md");
    const readme = fs.readFileSync(file, "utf8");
    writeChanged(
      file,
      readme.replace(/^!\[\]\(.*\)$/m, `![](${images[0].url})`)
    );
  }
}

export function verifyMonths(root: string, market: Market, images: Image[]) {
  const dir = join(root, "archives", market);
  const expected = months(images);
  for (const month of fs.readdirSync(dir)) {
    if (/^\d{6}$/.test(month) && !expected.has(month)) {
      throw new Error(`Unexpected month: ${month}`);
    }
  }
  for (const [month, items] of expected) {
    const file = join(dir, month, "wallpapers.json");
    if (!isDeepStrictEqual(JSON.parse(fs.readFileSync(file, "utf8")), items)) {
      throw new Error(`Monthly archive differs from all.json: ${file}`);
    }
  }
}
