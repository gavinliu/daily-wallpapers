import axios from "axios";
import { setTimeout as delay } from "node:timers/promises";
import { host, parseImageUrl } from "./image";
import { localDay, Market, markets, previousDay } from "./markets";
import { Wallpaper } from "./type";

type BingImage = Omit<Wallpaper, "startdate" | "enddate"> & {
  fullstartdate: string;
};

export function archiveUrl(market: Market): string {
  const { mkt } = markets[market];
  const params = new URLSearchParams({
    format: "js",
    idx: "0",
    n: "8",
    pid: "hp",
    FORM: "BEHPTB",
    uhd: "1",
    uhdwidth: "3840",
    uhdheight: "2160",
    setmkt: mkt,
    setlang: mkt,
    mkt,
  });
  return `https://global.bing.com/HPImageArchive.aspx?${params}`;
}

export function fromBing(market: Market, item: BingImage): Wallpaper {
  // fullstartdate is UTC. Bing's enddate can be a day late or repeat at DST.
  const stamp = item.fullstartdate;
  if (!/^\d{12}$/.test(stamp) || !item.copyrightlink) {
    throw new Error("Incomplete Bing metadata");
  }
  const instant = new Date(
    stamp.replace(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})$/, "$1-$2-$3T$4:$5:00Z")
  );
  if (
    isNaN(instant.getTime()) ||
    instant.toISOString().replace(/\D/g, "").slice(0, 12) !== stamp
  ) {
    throw new Error(`Invalid Bing timestamp: ${stamp}`);
  }
  // On US spring DST dates Bing can start at 23:00 the previous evening.
  // Sample the middle of the daily window to identify its publication day.
  instant.setUTCHours(instant.getUTCHours() + 12);
  const enddate = localDay(market, instant);
  return {
    startdate: previousDay(enddate),
    enddate,
    title: item.title,
    copyright: item.copyright,
    copyrightlink: new URL(item.copyrightlink, host).href,
    url: parseImageUrl(market, item.url),
  };
}

export async function request<T>(
  url: string,
  responseType: "json" | "arraybuffer"
) {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await axios.get<T>(url, {
        responseType,
        timeout: 15000,
        maxContentLength: 2 * 1024 * 1024,
      });
      return response.data;
    } catch (error) {
      if (attempt >= 2 || !axios.isAxiosError(error)) throw error;
      const status = error.response?.status;
      if (status && status < 500 && status !== 408 && status !== 429)
        throw error;
      await delay(1000 * 2 ** attempt);
    }
  }
}

export async function fetchRecent(market: Market): Promise<Wallpaper[]> {
  const data = await request<{ images: BingImage[] }>(
    archiveUrl(market),
    "json"
  );
  if (!Array.isArray(data.images) || !data.images.length) {
    throw new Error("No Bing wallpapers returned");
  }
  return data.images.map((item) => fromBing(market, item));
}
