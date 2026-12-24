import { createHash } from "node:crypto";
import { appendFileSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import sharp from "sharp";
import { validateArchive } from "./archive";
import { request } from "./bing";
import { generateCover } from "./cover";
import { readArchive, writeChanged } from "./file";
import { Image } from "./type";

const coverBlock = /<!-- daily-cover -->[\s\S]*?<!-- \/daily-cover -->/;
const filename = (image: Image) => `cover-${image.enddate}.webp`;
const digest = (bytes: Buffer) =>
  createHash("sha256").update(bytes).digest("hex");

function coverUrl(base: string, image: Image) {
  const url = new URL(base);
  if (url.protocol !== "https:") throw new Error("Expected an HTTPS Pages URL");
  return new URL(filename(image), url.href.replace(/\/?$/, "/")).href;
}

function readCover(root: string) {
  const file = join(root, "README.md");
  const readme = readFileSync(file, "utf8");
  const block = readme.match(coverBlock)?.[0];
  if (!block) throw new Error("Missing README cover markers");
  return { file, readme, block };
}

function credit(image: Image) {
  return image.copyright
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function picture(image: Image, url: string) {
  return `<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="${image.url}">
  <img src="${url}" alt="${credit(image)}" width="100%">
</picture>`;
}

function markup(image: Image, url: string) {
  return `<!-- daily-cover -->
${picture(image, url)}

<p align="center">
  <sub>Latest cover · <a href="${image.url}">Open UHD</a> · <a href="archives/zh-cn/all.json">Mainland China archive and credits</a></sub>
</p>
<!-- /daily-cover -->`;
}

function indexPage(image: Image) {
  return `<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Daily Wallpapers · ${image.enddate}</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #101216; color: #eee; font: 1rem/1.6 system-ui; }
  figure { max-width: 1152px; margin: 1rem; text-align: center; }
  img { display: block; margin-bottom: 1rem; }
  a { color: inherit; }
</style>
<figure>
  ${picture(image, filename(image))}
  <figcaption><a href="${image.url}">${credit(image)}</a></figcaption>
</figure>
</html>
`;
}

async function previousCover(url: string) {
  try {
    const bytes = await request<Buffer>(url, "arraybuffer");
    const meta = await sharp(bytes, { animated: true }).metadata();
    if (meta.format === "webp" && (meta.pages ?? 0) > 1) return bytes;
  } catch {
    // First deployment or missing asset. Rebuild from the archived record.
  }
}

export async function buildCovers(
  root: string,
  images: Image[],
  base?: string,
  render = generateCover
) {
  const dir = join(root, "build", "pages");
  const { block } = readCover(root);
  const latest = images[0];
  if (base && block === markup(latest, coverUrl(base, latest))) return;

  const covers = images.slice(0, 3);
  const current =
    base && block.match(/<img src="[^"]*\/cover-(\d{8})\.webp"/)?.[1];
  // After a long outage keep the linked cover until its replacement is live.
  const linked = current && images.find((item) => item.enddate === current);
  if (linked && !covers.includes(linked)) covers[2] = linked;

  // Each Pages deployment replaces the entire site, including older files.
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  let sha256 = "";
  for (const image of covers) {
    const cached =
      base && linked && image.enddate <= linked.enddate && image !== latest
        ? await previousCover(coverUrl(base, image))
        : undefined;
    const bytes = cached ?? (await render(image));
    writeChanged(join(dir, filename(image)), bytes);
    if (image === latest) sha256 = digest(bytes);
  }
  writeChanged(join(dir, "index.html"), indexPage(latest));
  return sha256;
}

export async function publishCover(
  root: string,
  image: Image,
  base: string,
  expected: string,
  retries = 5
) {
  const { file, readme } = readCover(root);
  const url = coverUrl(base, image);
  // A successful deployment can precede CDN propagation. Never link a stale
  // image, an HTML error page, or a different archive revision.
  for (let attempt = 0; ; attempt++) {
    try {
      const bytes = await request<Buffer>(url, "arraybuffer");
      if (digest(bytes) !== expected) throw new Error(`Wrong cover at ${url}`);
      break;
    } catch (error) {
      if (attempt >= retries) throw error;
      await delay(5000);
    }
  }
  writeChanged(
    file,
    readme.replace(coverBlock, () => markup(image, url))
  );
}

async function main([command, base, expected]: string[]) {
  const root = process.cwd();
  const images = readArchive(root, "zh-cn");
  validateArchive("zh-cn", images);

  if (command === "build") {
    const sha256 = await buildCovers(root, images, base);
    if (sha256 && process.env.GITHUB_OUTPUT) {
      appendFileSync(process.env.GITHUB_OUTPUT, `sha256=${sha256}\n`);
    }
    console.log(
      sha256 ? `Built build/pages/${filename(images[0])}` : "Cover is current"
    );
  } else if (command === "publish" && base && expected) {
    await publishCover(root, images[0], base, expected);
  } else {
    throw new Error(
      "Usage: yarn cover:build [pages-url] or yarn cover:publish <pages-url> <sha256>"
    );
  }
}

if (require.main === module) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
