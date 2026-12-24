import sharp from "sharp";
import { encode } from "blurhash";
import { request } from "./bing";
import { parseThumbnailUrl } from "./image";

export async function generateBlurhash(url: string): Promise<string> {
  const image = await request<Buffer>(parseThumbnailUrl(url), "arraybuffer");
  const { data, info } = await sharp(image)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (info.width !== 384 || info.height !== 216 || info.channels !== 4) {
    throw new Error(`Unexpected thumbnail dimensions: ${url}`);
  }
  return encode(new Uint8ClampedArray(data), info.width, info.height, 4, 3);
}
