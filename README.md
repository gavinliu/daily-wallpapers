# Daily Wallpapers

![](https://www.bing.com/th?id=OHR.SantaStockings_ZH-CN9883648008_UHD.jpg)

Daily Bing wallpaper metadata for 12 localized editions and the international English feed. Each entry includes a UHD image URL, original credits and a 4×3 BlurHash. History starts on 1 January 2024.

## API

Use the lowercase market key and a six-digit calendar month. The original `zh-cn` URLs and JSON fields are unchanged.

```text
https://raw.githubusercontent.com/gavinliu/daily-wallpapers/refs/heads/master/archives/markets.json
https://raw.githubusercontent.com/gavinliu/daily-wallpapers/refs/heads/master/archives/{market}/all.json
https://raw.githubusercontent.com/gavinliu/daily-wallpapers/refs/heads/master/archives/{market}/{yyyyMM}/wallpapers.json
```

For example, [Japan in January 2024](archives/ja-jp/202401/wallpapers.json) and [the full mainland China archive](archives/zh-cn/all.json) use the same structure.

| Edition | Market key |
| --- | --- |
| Mainland China | `zh-cn` |
| United States, United Kingdom, India | `en-us`, `en-gb`, `en-in` |
| Canada in English and French | `en-ca`, `fr-ca` |
| Japan, Germany, France | `ja-jp`, `de-de`, `fr-fr` |
| Italy, Spain, Brazil | `it-it`, `es-es`, `pt-br` |
| International English (Bing ROW) | `en-row` |

Both archive endpoints return arrays, newest first. Each day appears once per edition.

| Field | Meaning |
| --- | --- |
| `enddate` | Local publication day in `yyyyMMdd`. Use this field for lookups and month selection. |
| `startdate` | Previous calendar day, following the original mainland archive convention. |
| `title` | Bing headline. The international feed often uses `Info`. |
| `copyright`, `copyrightlink` | Image description with attribution and the associated search link. |
| `url` | Bing UHD wallpaper URL. Availability depends on Bing. |
| `blurhash` | 28-character [BlurHash](https://blurha.sh/) encoded from the 384×216 thumbnail. |

[markets.json](archives/markets.json) lists each Bing request market and publication time zone. The international feed uses the ROW images returned for `en-AU` and follows US Pacific time. Different editions may show different dates or photos at the same instant.

## Updating the archive

Use Node.js 22 and the Yarn version pinned in `package.json`.

```sh
corepack enable
yarn install --immutable
yarn test
yarn start
yarn verify
```

`yarn test` compiles the TypeScript and runs offline tests. `yarn start` fetches the last eight days for each market. To update only selected markets, run `yarn start zh-cn en-us`. The scheduled workflow runs at 00:10, 08:10 and 16:10 UTC.

`yarn verify` checks daily continuity from 2024-01-01 through the latest stored day, market IDs, BlurHashes and agreement between monthly and full archives. See [historical sources and backfill](docs/history.md) for importing older records.

## License

The code is MIT licensed. Wallpaper rights remain with the respective owners identified in the credits.
