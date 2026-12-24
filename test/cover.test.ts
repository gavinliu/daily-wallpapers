import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, TestContext } from "node:test";
import axios from "axios";
import sharp from "sharp";
import { buildCovers, publishCover } from "../src/pages";

const latest = {
  startdate: "20240101",
  enddate: "20240102",
  title: "Sample",
  copyright: 'A "test" <photo> & credit',
  copyrightlink: "https://www.bing.com/search?q=photo",
  url: "https://www.bing.com/th?id=OHR.Test_ZH-CN1234567890_UHD.jpg",
  // A solid RGB(64, 128, 192) placeholder.
  blurhash: "L07Wp@p0fQp0tofQfQfQfQfQfQfQ",
};
const base = "https://example.github.io/wallpapers";
const before = "# Daily\n![](other.png)\n<!-- daily-cover -->";
const after = "<!-- /daily-cover -->\nKeep this.\n";

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), "daily-cover-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const readme = join(root, "README.md");
  const original = before + "\nOld image\n" + after;
  writeFileSync(readme, original);
  return { root, readme, original, dir: join(root, "build", "pages") };
}

test("animate the archived hash once and link only the verified Pages bytes", async (t) => {
  const { root, dir, readme, original } = fixture(t);
  const photo = await sharp({
    create: {
      width: 1280,
      height: 720,
      channels: 3,
      background: { r: 210, g: 60, b: 30 },
    },
  })
    .png()
    .toBuffer();
  const get = t.mock.method(axios, "get", async (_url: string) => ({
    data: photo,
  }));
  const sha = await buildCovers(root, [latest], base);
  assert.ok(sha);
  assert.equal(readFileSync(readme, "utf8"), original);
  assert.equal(existsSync(join(root, "docs", "cover.webp")), false);
  const index = readFileSync(join(dir, "index.html"), "utf8");
  assert.ok(index.includes('src="cover-20240102.webp"'));
  assert.ok(index.includes("A &quot;test&quot; &lt;photo&gt; &amp; credit"));
  const animation = readFileSync(join(dir, "cover-20240102.webp"));
  assert.equal(sha, createHash("sha256").update(animation).digest("hex"));
  const meta = await sharp(animation, { animated: true }).metadata();
  assert.equal(meta.format, "webp");
  assert.equal(meta.loop, 1);
  assert.ok(meta.pages && meta.pages > 3);
  assert.equal(meta.width! * 9, meta.pageHeight! * 16);
  const average = (page: number) =>
    sharp(animation, { page }).removeAlpha().resize(1, 1).raw().toBuffer();
  const start = await average(0);
  const end = await average(meta.pages - 1);
  assert.ok(start.every((v, i) => Math.abs(v - [64, 128, 192][i]) < 6));
  assert.ok(end.every((v, i) => Math.abs(v - [210, 60, 30][i]) < 6));

  // The README job uses a fresh checkout and the URL returned by deploy-pages.
  rmSync(dir, { recursive: true });
  get.mock.mockImplementation(async (url: string) => {
    assert.equal(url, base + "/cover-20240102.webp");
    return { data: animation };
  });
  await publishCover(root, latest, base + "/", sha, 0);
  const md = readFileSync(readme, "utf8");
  assert.ok(md.startsWith(before) && md.endsWith(after));
  assert.ok(md.includes(`src="${base}/cover-20240102.webp"`));
  assert.ok(
    md.includes(
      `media="(prefers-reduced-motion: reduce)" srcset="${latest.url}"`
    )
  );
  assert.ok(md.includes("A &quot;test&quot; &lt;photo&gt; &amp; credit"));

  assert.equal(await buildCovers(root, [latest], base), undefined);
  assert.equal(existsSync(dir), false);
  assert.equal(get.mock.callCount(), 2);

  // On a new day the previous animation is copied into the replacement site.
  const next = { ...latest, enddate: "20240103" };
  const render = t.mock.fn(async () => Buffer.from("new"));
  await buildCovers(root, [next, latest], base, render);
  assert.equal(render.mock.callCount(), 1);
  assert.deepEqual(readFileSync(join(dir, "cover-20240102.webp")), animation);
  assert.equal(readFileSync(readme, "utf8"), md);
});

test("failed generation, an offline site or stale CDN bytes leave the README intact", async (t) => {
  const { root, original, readme } = fixture(t);
  const get = t.mock.method(
    axios,
    "get",
    async (): Promise<{ data: Buffer }> => {
      throw new Error("offline");
    }
  );
  await assert.rejects(buildCovers(root, [latest], base), /offline/);
  await assert.rejects(publishCover(root, latest, base, "wrong", 0), /offline/);
  get.mock.mockImplementation(async () => ({
    data: Buffer.from("error page"),
  }));
  await assert.rejects(
    publishCover(root, latest, base, "wrong", 0),
    /Wrong cover/
  );
  assert.equal(readFileSync(readme, "utf8"), original);
  writeFileSync(readme, "# Missing cover\n");
  await assert.rejects(buildCovers(root, [latest], base), /Missing README/);
});

test("replace the entire site with three covers, protecting the last link across a long outage", async (t) => {
  const { root, readme, dir } = fixture(t);
  const images = [5, 4, 3, 2, 1].map((day) => ({
    ...latest,
    enddate: `2024010${day}`,
  }));
  const render = async (image: typeof latest) => Buffer.from(image.enddate);
  await buildCovers(root, images, base, render);
  assert.deepEqual(readdirSync(dir).sort(), [
    "cover-20240103.webp",
    "cover-20240104.webp",
    "cover-20240105.webp",
    "index.html",
  ]);

  const stale = before + `<img src="${base}/cover-20240101.webp">` + after;
  writeFileSync(readme, stale);
  t.mock.method(axios, "get", async () => {
    throw new Error("not cached");
  });
  await buildCovers(root, images, base, render);
  assert.deepEqual(readdirSync(dir).sort(), [
    "cover-20240101.webp",
    "cover-20240104.webp",
    "cover-20240105.webp",
    "index.html",
  ]);
  assert.equal(readFileSync(readme, "utf8"), stale);
});
