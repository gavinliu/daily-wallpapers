import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { readArchive } from "../src/file";

test("import isolates malformed markets and leaves previous archives intact", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "daily-wallpapers-cli-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const run = (...args: string[]) =>
    spawnSync(process.execPath, [join(__dirname, "../index.js"), ...args], {
      cwd,
      encoding: "utf8",
    });
  const first = {
    startdate: "20231231",
    enddate: "20240101",
    title: "Sleeping fox",
    copyright: "Red fox (© Photographer)",
    copyrightlink: "https://www.bing.com/search?q=fox",
    url: "https://www.bing.com/th?id=OHR.SleepingFox_EN-US7231760677_UHD.jpg",
    blurhash: "LAG8Q4n34T~CT0wJNGaw4.oz%MEL",
  };
  const file = join(cwd, "import.json");
  writeFileSync(file, JSON.stringify({ "en-US": [first] }));
  assert.equal(run("--import", file).status, 0);
  const archive = join(cwd, "archives/en-us/all.json");
  const before = readFileSync(archive, "utf8");
  const gap = { ...first, startdate: "20240102", enddate: "20240103" };
  const second = {
    ...first,
    url: first.url.replace("EN-US7231760677", "EN-CA4697579541"),
  };
  writeFileSync(file, JSON.stringify({ "en-us": [gap], "en-ca": [second] }));
  const result = run("--import", file);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /en-us: Expected 20240102/);
  assert.equal(readFileSync(archive, "utf8"), before);
  assert.deepEqual(readArchive(cwd, "en-ca"), [second]);
  assert.equal(run("--verify", "en-us", "en-ca").status, 0);

  // Archive updates must work without a README, Pages configuration or network.
  const mainland = {
    ...first,
    url: first.url.replace("EN-US7231760677", "ZH-CN2622967726"),
  };
  writeFileSync(file, JSON.stringify({ "zh-cn": [mainland] }));
  assert.equal(run("--import", file).status, 0);
  assert.deepEqual(readArchive(cwd, "zh-cn"), [mainland]);
});
