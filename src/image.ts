import { Market, previousDay } from "./markets";
import { Wallpaper } from "./type";

export const host = "https://www.bing.com";

export function parseImageUrl(market: Market, value: string): string {
  const id = new URL(value, host).searchParams.get("id");
  const match = id?.match(
    /^OHR\.([\w-]+)_(ROW|[A-Z]{2}-[A-Z]{2})(\d+)_(UHD|\d+x\d+)\.jpg$/
  );
  const expected = market === "en-row" ? "ROW" : market.toUpperCase();
  if (!match || match[2] !== expected) {
    throw new Error(`Unexpected image for ${market}: ${id}`);
  }
  return `${host}/th?id=OHR.${match[1]}_${match[2]}${match[3]}_UHD.jpg`;
}

export function parseThumbnailUrl(url: string): string {
  return url + "&pid=hp&w=384&h=216&rs=1&c=4";
}

export function validateWallpaper(market: Market, item: Wallpaper) {
  const link = new URL(item.copyrightlink);
  if (
    item.startdate !== previousDay(item.enddate) ||
    !item.title?.trim() ||
    !item.copyright?.trim() ||
    link.protocol !== "https:" ||
    parseImageUrl(market, item.url) !== item.url
  ) {
    throw new Error(`Invalid wallpaper: ${market}/${item.enddate}`);
  }
}
