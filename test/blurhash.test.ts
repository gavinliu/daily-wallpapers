import { strict as assert } from "node:assert";
import { test } from "node:test";
import axios from "axios";
import sharp from "sharp";
import { generateBlurhash } from "../src/blurhash";

test("compute a 4×3 hash from a 384×216 thumbnail and reject unexpected sizes", async (t) => {
  const url = "https://www.bing.com/th?id=OHR.Test_EN-CA1234567890_UHD.jpg";
  const image = sharp({
    create: {
      width: 384,
      height: 216,
      channels: 3,
      background: { r: 64, g: 128, b: 192 },
    },
  });
  let data = await image.png().toBuffer();
  t.mock.method(axios, "get", async (source: string) => {
    assert.equal(source, url + "&pid=hp&w=384&h=216&rs=1&c=4");
    return { data };
  });
  assert.equal(await generateBlurhash(url), "L07Wp@p0fQp0tofQfQfQfQfQfQfQ");
  data = await image.resize(1, 1).png().toBuffer();
  await assert.rejects(generateBlurhash(url), /dimensions/);
});
