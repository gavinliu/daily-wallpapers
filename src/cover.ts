import { decode } from "blurhash";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { request } from "./bing";
import { writeChanged } from "./file";
import { Image } from "./type";

const width = 1152;
const height = 648;
const steps = 22;
const raw = { width, height, channels: 3 } as const;

export async function renderCover(blurhash: string, source: Buffer) {
  const photo = await sharp(source)
    .resize(width, height)
    .removeAlpha()
    .raw()
    .toBuffer();
  const placeholder = await sharp(Buffer.from(decode(blurhash, 64, 36)), {
    raw: { width: 64, height: 36, channels: 4 },
  })
    .resize(width, height)
    .removeAlpha()
    .raw()
    .toBuffer();

  // Start with the actual archived placeholder. As the colours settle,
  // progressively bring the original photograph into focus.
  const frames = [placeholder];
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const sigma = width * 0.055 * (1 - t) ** 1.52 + 0.46;
    const frame = await sharp(photo, { raw }).blur(sigma).raw().toBuffer();
    if (t < 0.5) {
      const x = t * 2;
      const mix = x * x * (3 - 2 * x);
      for (let j = 0; j < frame.length; j++) {
        frame[j] = Math.round((1 - mix) * placeholder[j] + mix * frame[j]);
      }
    }
    frames.push(frame);
  }
  frames.push(photo);

  // Sharp accepts animation frames as one vertical strip. Play once and
  // leave the final photograph visible while the reader browses the page.
  return sharp(Buffer.concat(frames), {
    raw: { ...raw, height: height * frames.length, pageHeight: height },
  })
    .webp({
      quality: 82,
      minSize: true,
      loop: 1,
      delay: [420, ...Array(steps - 1).fill(55), 1500],
    })
    .toBuffer();
}

const coverBlock = /<!-- daily-cover -->[\s\S]*?<!-- \/daily-cover -->/;
const coverPath = "docs/cover.webp";

export async function updateCover(root: string, image: Image) {
  const readmePath = join(root, "README.md");
  const readme = readFileSync(readmePath, "utf8");
  if (!coverBlock.test(readme)) throw new Error("Missing README cover markers");

  const alt = image.copyright
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const block = `<!-- daily-cover -->
<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="${image.url}">
  <img src="${coverPath}" alt="${alt}" width="100%">
</picture>

<p align="center">
  <sub>Latest cover · <a href="${image.url}">Open UHD</a> · <a href="archives/zh-cn/all.json">Mainland China archive and credits</a></sub>
</p>
<!-- /daily-cover -->`;
  const updated = readme.replace(coverBlock, () => block);
  const file = join(root, coverPath);
  if (updated === readme && existsSync(file)) return;

  const photo = await request<Buffer>(
    image.url + "&pid=hp&w=1280&h=720&rs=1&c=4",
    "arraybuffer"
  );
  const animation = await renderCover(image.blurhash, photo);
  mkdirSync(join(root, "docs"), { recursive: true });
  writeChanged(file, animation);
  writeChanged(readmePath, updated);
}
