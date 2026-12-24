import { isBlurhashValid } from "blurhash";
import { generateBlurhash } from "./blurhash";
import { validateWallpaper } from "./image";
import { Market } from "./markets";
import { Image, Wallpaper } from "./type";

export function validateArchive(market: Market, images: Image[]) {
  if (!images.length) throw new Error("Empty archive");
  for (const [index, item] of images.entries()) {
    validateWallpaper(market, item);
    if (index && images[index - 1].startdate !== item.enddate) {
      throw new Error(
        `Expected ${images[index - 1].startdate}, got ${item.enddate}`
      );
    }
    if (
      !/^L[\w#$%*+,.:;=?@\[\]^{|}~-]{27}$/.test(item.blurhash) ||
      !isBlurhashValid(item.blurhash).result
    ) {
      throw new Error(`Invalid 4×3 BlurHash: ${item.enddate}`);
    }
  }
}

export type Candidate = Wallpaper & { blurhash?: string };

export async function mergeImages(
  market: Market,
  existing: Image[],
  incoming: Candidate[],
  today: string,
  hash = generateBlurhash
): Promise<Image[]> {
  const days = new Map(existing.map((item) => [item.enddate, item]));
  if (days.size !== existing.length)
    throw new Error("Duplicate archived dates");

  for (const item of incoming) {
    validateWallpaper(market, item);
    if (item.enddate > today) throw new Error(`Future date: ${item.enddate}`);
    if (days.has(item.enddate)) continue;
    const blurhash = item.blurhash || (await hash(item.url));
    days.set(item.enddate, { ...item, blurhash });
  }
  const result = Array.from(days.values()).sort((a, b) =>
    b.enddate.localeCompare(a.enddate)
  );
  validateArchive(market, result);
  return result;
}
