import markets from "../archives/markets.json";

export { markets };
export type Market = keyof typeof markets;

export function parseMarket(value: string): Market {
  const key = value.toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(markets, key)) {
    throw new Error(`Unknown market: ${value}`);
  }
  return key as Market;
}

export function localDay(market: Market, date: Date): string {
  const formatter = new Intl.DateTimeFormat("sv-SE", {
    timeZone: markets[market].timeZone,
  });
  return formatter.format(date).replace(/-/g, "");
}

export function previousDay(day: string): string {
  const iso = day.replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3");
  const date = new Date(iso + "T00:00:00Z");
  if (
    !/^\d{8}$/.test(day) ||
    isNaN(date.getTime()) ||
    !date.toISOString().startsWith(iso)
  ) {
    throw new Error(`Invalid calendar day: ${day}`);
  }
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10).replace(/-/g, "");
}
