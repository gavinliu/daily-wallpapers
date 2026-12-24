import { strict as assert } from "node:assert";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import axios from "axios";
import sharp from "sharp";
import { updateCover } from "../src/cover";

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

test("animate the archived hash once, preserve README content and reuse the cover", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "daily-cover-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const readme = join(root, "README.md");
  const file = join(root, "docs", "cover.webp");
  const before = "# Daily\n![](other.png)\n<!-- daily-cover -->";
  const after = "<!-- /daily-cover -->\nKeep this.\n";
  writeFileSync(readme, before + "\nOld image\n" + after);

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
  const get = t.mock.method(axios, "get", async () => ({ data: photo }));
  await updateCover(root, latest);
  const md = readFileSync(readme, "utf8");
  assert.ok(md.startsWith(before) && md.endsWith(after));
  assert.ok(md.includes('src="docs/cover.webp"'));
  assert.ok(
    md.includes(
      `media="(prefers-reduced-motion: reduce)" srcset="${latest.url}"`
    )
  );
  assert.ok(md.includes("A &quot;test&quot; &lt;photo&gt; &amp; credit"));

  const animation = readFileSync(file);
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

  await updateCover(root, latest);
  assert.equal(get.mock.callCount(), 1);
  get.mock.mockImplementation(async () => {
    throw new Error("offline");
  });
  const next = { ...latest, url: latest.url.replace("Test", "Next") };
  await assert.rejects(updateCover(root, next), /offline/);
  assert.equal(readFileSync(readme, "utf8"), md);
  assert.deepEqual(readFileSync(file), animation);
});
