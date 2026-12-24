# Historical data

The December 2026 import preserves the original 768 mainland entries from 2024-11-17 onward. The tables below identify the metadata used for earlier dates and other editions. The repository stores metadata and BlurHashes. Images are hosted by Bing.

## Sources

| Scope | Source and reconciliation |
| --- | --- |
| Latest eight days per new edition | [Bing HPImageArchive](https://global.bing.com/HPImageArchive.aspx?format=js&idx=0&n=8&setmkt=en-US). These responses take priority over third-party history during the initial import. |
| `zh-cn` through 2024-11-16 | [Zhu-junwei/bing-wallpaper-archive](https://github.com/Zhu-junwei/bing-wallpaper-archive/blob/e12632311dee1b99dfa3f92c483076853f22bd49/Bing_zh-CN_all.json). Identical records for 2024-06-17 were counted once. |
| `de-de`, `en-ca`, `en-gb`, `en-in`, `en-us`, `fr-fr`, `it-it`, `ja-jp` | [flow2000/bing-wallpaper-api](https://github.com/flow2000/bing-wallpaper-api/tree/2407f8bd44cb4654dae02814eb96d64f158b9bb0/data), cross-checked against [zijie3/BingWallpaperJson](https://github.com/zijie3/BingWallpaperJson/tree/f6ce73744fdb7a0bdc22304c5540b53963227897/json). Where the search timestamp disagreed with the listed date, the original timestamped response supplied the record for that day. This affected Japan on 2024-01-09 and the UK on 2025-01-19 through 2025-01-22 and 2026-01-21. |
| `es-es`, `pt-br`, `fr-ca`, `en-row` | [wzshiming/bing-wallpaper](https://github.com/wzshiming/bing-wallpaper/tree/3d346d9f71335e6ed9a9f4e6130b37dff6602897/assets) supplies the image IDs, credits and search links. For ROW before 2024-05-19, [Cao0220/bing_img](https://github.com/Cao0220/bing_img/tree/4afa9fffb4f77f3620f36e62689c85ea1e027c27/2024) and [ChinaLeng/actions-sync-bing-img](https://github.com/ChinaLeng/actions-sync-bing-img/blob/f2d639867eb3227d9fa2c2cbbd840731d7030d2a/datas/en-AU/20240418.json) supply the original responses. |
| Headlines for those four editions | Match the local day and image name within the edition using [aburrido/bing](https://github.com/aburrido/bing/tree/eb5873e3fdfceed0345f45e779c9c61ff07ef1e5/fr-CA) for French Canada and [Cao0220/bing_img](https://github.com/Cao0220/bing_img/tree/4afa9fffb4f77f3620f36e62689c85ea1e027c27) for the others. [npanuhin/Bing-Wallpaper-Archive](https://github.com/npanuhin/Bing-Wallpaper-Archive/tree/b71440fb37cc0d22a092fd159ba447f07c1bc2a9) supplied the remaining 19 captions by exact Bing image ID. |

Bing's `fullstartdate` is a UTC timestamp. Use the local calendar day at the middle of the 24-hour window, 12 hours after that timestamp, in the [market time zone](../archives/markets.json). This handles the Pacific spring transition, when Bing sometimes starts the next day's wallpaper at 23:00 local time. For historical files containing only Bing's raw `enddate`, use that day for China and Spain and subtract one day for French Canada, Brazil and ROW. This preserves the day shown to users at month boundaries. The archive uses the previous calendar day for `startdate`.

For the initial import, each new URL was requested with `&pid=hp&w=384&h=216&rs=1&c=4`. Identical thumbnail bytes shared an encoding. Image names alone are insufficient to identify identical photos across markets.

On 2026-12-24, all 768 previously stored mainland hashes decoded successfully. Re-encoding the thumbnails then available at the same URLs produced 122 exact matches and 646 different strings. The import retains the original values. Offline verification checks the hash format and archive consistency without downloading the thumbnails again.

## Backfilling a gap

After building, run `yarn backfill /path/to/history.json` and then `yarn verify`. Use a JSON object keyed by market, with each value an array in the archive format. For example, this record can be used to restore the first day of the mainland archive.

```json
{
  "zh-cn": [
    {
      "startdate": "20231231",
      "enddate": "20240101",
      "title": "新年伊始",
      "copyright": "睡在雪地里的赤狐，阿布鲁佐，意大利 (© marco vancini/500px/Getty Images)",
      "copyrightlink": "https://www.bing.com/search?q=%E5%85%83%E6%97%A6&form=hpcapt&mkt=zh-cn",
      "url": "https://www.bing.com/th?id=OHR.SleepingFox_ZH-CN2622967726_UHD.jpg"
    }
  ]
}
```

Omit `blurhash` to compute it from Bing or supply a previously computed 4×3 hash from a trusted export. The importer keeps existing days and checks the merged timeline before saving each market. Include every missing day between the oldest and newest records. A failed market is reported separately so successful markets can still update.
