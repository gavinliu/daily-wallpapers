import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { validateArchive } from "./archive";
import { months, readArchive } from "./file";
import { Market, markets } from "./markets";

// Keep these names independent of the site visitor's locale. Canada has two
// editions and the international feed uses the Australian Bing market code.
const labels: Record<Market, string> = {
  "zh-cn": "中国大陆",
  "en-us": "美国",
  "en-gb": "英国",
  "en-ca": "加拿大（英语）",
  "fr-ca": "加拿大（法语）",
  "en-in": "印度",
  "ja-jp": "日本",
  "de-de": "德国",
  "fr-fr": "法国",
  "it-it": "意大利",
  "es-es": "西班牙",
  "pt-br": "巴西",
  "en-row": "国际版",
};

const web = (name: string) =>
  readFileSync(join(__dirname, "../../web", name), "utf8");

export function siteFiles(root: string) {
  const files = new Map<string, string>();
  const editions = Object.keys(markets).map((key) => {
    const market = key as Market;
    const images = readArchive(root, market);
    validateArchive(market, images);
    for (const [month, items] of months(images)) {
      files.set(
        `archives/${market}/${month}/wallpapers.json`,
        JSON.stringify(items)
      );
    }
    return {
      market,
      name: labels[market],
      first: images[images.length - 1].enddate,
      last: images[0].enddate,
      count: images.length,
    };
  });
  for (const asset of ["style.css", "app.js", "logo.svg"]) {
    files.set(asset, web(asset));
  }
  const decoder = join(dirname(require.resolve("blurhash")), "index.mjs");
  files.set(
    "blurhash.js",
    `/* ${web("blurhash-LICENSE.txt")} */\n` +
      readFileSync(decoder, "utf8").replace(/\/\/# sourceMappingURL=.*$/, "")
  );
  const html = web("index.html").replace(
    "{{editions}}",
    JSON.stringify(editions)
  );
  const hash = createHash("sha256").update(html);
  for (const [name, data] of files) hash.update(name).update(data);
  const revision = hash.digest("hex").slice(0, 16);
  files.set("index.html", html.replace(/{{revision}}/g, revision));
  files.set("version.json", JSON.stringify({ revision }));
  return { files, revision };
}
