import { strict as assert } from "node:assert";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import axios from "axios";
import { readArchive, saveArchive } from "../src/file";
import { markets, parseMarket } from "../src/markets";
import { buildPages, publishCover } from "../src/pages";
import { siteFiles } from "../src/site";

test("the gallery exposes every archive day, grouped by edition and local month", () => {
  const { files, revision } = siteFiles(process.cwd());
  const html = files.get("index.html")!;
  const editions = JSON.parse(
    html.match(/id="editions"[^>]*>(.*?)<\/script>/)![1]
  );
  assert.equal(editions.length, Object.keys(markets).length);
  assert.ok(html.includes(`./app.js?v=${revision}`));
  assert.ok(html.includes(`./style.css?v=${revision}`));
  assert.match(files.get("blurhash.js")!, /Wolt Enterprises/);
  assert.ok(files.has("logo.svg"));
  assert.equal(JSON.parse(files.get("version.json")!).revision, revision);

  for (const { market, first, last, count } of editions) {
    const all = readArchive(process.cwd(), parseMarket(market));
    assert.equal(last, all[0].enddate);
    assert.equal(first, all[all.length - 1].enddate);
    assert.equal(count, all.length);
    assert.ok(!files.has(`archives/${market}/all.json`));
    const published = Array.from(files)
      .filter(([path]) => path.startsWith(`archives/${market}/`))
      .flatMap(([path, content]) => {
        const items = JSON.parse(content);
        for (const item of items) {
          assert.equal(
            path,
            `archives/${market}/${item.enddate.slice(0, 6)}/wallpapers.json`
          );
        }
        return items;
      });
    assert.deepEqual(published, all);
  }
});

test("a new edition day deploys even if the README cover is unchanged, and an identical site skips", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "wallpaper-gallery-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const key of Object.keys(markets)) {
    const market = parseMarket(key);
    saveArchive(root, market, readArchive(process.cwd(), market).slice(-1));
  }
  const first = readArchive(root, "zh-cn")[0];
  first.copyright = 'A "test" <photo> & credit';
  saveArchive(root, "zh-cn", [first]);
  const readme = join(root, "README.md");
  writeFileSync(readme, "<!-- daily-cover -->\n<!-- /daily-cover -->");
  const base = "https://example.github.io/gallery/";
  const dir = join(root, "build", "pages");
  const bytes = Buffer.from("test cover");
  const render = t.mock.fn(async () => bytes);
  let revision = "";
  t.mock.method(axios, "get", async (url: string) => {
    if (url.startsWith(base + "version.json?")) return { data: { revision } };
    assert.equal(url, base + "cover-20240101.webp");
    return { data: bytes };
  });
  const hash = await buildPages(root, base, render);
  assert.ok(hash);
  const html = readFileSync(join(dir, "index.html"), "utf8");
  assert.ok(html.includes('src="cover-20240101.webp"'));
  assert.ok(html.includes("A &quot;test&quot; &lt;photo&gt; &amp; credit"));
  assert.ok(!html.includes("{{"));
  revision = JSON.parse(
    readFileSync(join(dir, "version.json"), "utf8")
  ).revision;
  await publishCover(root, first, base, hash, 0);
  const published = readFileSync(readme, "utf8");
  rmSync(dir, { recursive: true });
  assert.equal(await buildPages(root, base, render), undefined);
  assert.equal(existsSync(dir), false);
  assert.equal(render.mock.callCount(), 1);

  const japan = readArchive(process.cwd(), "ja-jp").slice(-2);
  saveArchive(root, "ja-jp", japan);
  assert.equal(await buildPages(root, base, render), hash);
  assert.notEqual(
    JSON.parse(readFileSync(join(dir, "version.json"), "utf8")).revision,
    revision
  );
  assert.deepEqual(
    JSON.parse(
      readFileSync(join(dir, "archives/ja-jp/202401/wallpapers.json"), "utf8")
    ),
    japan
  );
  assert.equal(readFileSync(readme, "utf8"), published);
});
