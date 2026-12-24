import { decode } from "blurhash";
import sharp from "sharp";
import { request } from "./bing";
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

export async function generateCover(image: Image) {
  const photo = await request<Buffer>(
    image.url + "&pid=hp&w=1280&h=720&rs=1&c=4",
    "arraybuffer"
  );
  return renderCover(image.blurhash, photo);
}
