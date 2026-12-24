<h1 align="center">Daily Wallpapers</h1>

<p align="center">
  Bing’s daily wallpapers from <strong>13 editions</strong>, archived since <strong>1 January 2024</strong>.<br>
  Get UHD image links, original credits and BlurHash previews as JSON.
</p>

<p align="center">
  <a href="https://gavinliu.github.io/daily-wallpapers/">Browse wallpapers</a> &nbsp; · &nbsp;
  <a href="#json-api">JSON API</a> &nbsp; · &nbsp;
  <a href="#editions">Editions</a> &nbsp; · &nbsp;
  <a href="#blurhash-previews">BlurHash</a> &nbsp; · &nbsp;
  <a href="https://github.com/gavinliu/daily-wallpapers/actions/workflows/schedule.yml">Updates</a>
</p>

<!-- daily-cover -->
<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="https://www.bing.com/th?id=OHR.SantaStockings_ZH-CN9883648008_UHD.jpg">
  <img src="https://gavinliu.github.io/daily-wallpapers/cover-20261224.webp" alt="圣诞集市上的雪花球，萨尔茨堡，奥地利 (© George Pachantouris/Getty Images)" width="100%">
</picture>

<p align="center">
  <sub>Latest cover · <a href="https://www.bing.com/th?id=OHR.SantaStockings_ZH-CN9883648008_UHD.jpg">Open UHD</a> · <a href="archives/zh-cn/all.json">Mainland China archive and credits</a></sub>
</p>
<!-- /daily-cover -->

Browse the [wallpaper gallery](https://gavinliu.github.io/daily-wallpapers/) by region and date. Each selection has a shareable link, such as [Japan on 4 July 2025](https://gavinliu.github.io/daily-wallpapers/?market=ja-jp&date=2025-07-04). Use the arrow keys to move between days.

## JSON API

Open a JSON file directly or adapt the path under `archives/` for another edition.

- [Market keys and time zones](https://raw.githubusercontent.com/gavinliu/daily-wallpapers/refs/heads/master/archives/markets.json) · `markets.json`
- [Japan · July 2025](https://raw.githubusercontent.com/gavinliu/daily-wallpapers/refs/heads/master/archives/ja-jp/202507/wallpapers.json) · `{market}/{yyyyMM}/wallpapers.json`
- [Japan · Full history](https://raw.githubusercontent.com/gavinliu/daily-wallpapers/refs/heads/master/archives/ja-jp/all.json) · `{market}/all.json`

Monthly and full archives return one record per local day, newest first. To get the latest wallpaper, read the first item in `all.json`.

```js
const base = "https://raw.githubusercontent.com/gavinliu/daily-wallpapers/refs/heads/master/archives";
const market = "ja-jp";
const response = await fetch(`${base}/${market}/all.json`);
if (!response.ok) throw new Error(`Archive request failed (${response.status})`);

const [latest] = await response.json();
console.log(latest.enddate, latest.url, latest.blurhash);
```

For a specific day, match `enddate` in the edition’s local time zone. For 4 July 2025, open the `202507` file and find `"enddate": "20250704"`.

<details>
<summary><strong>Sample record and field guide</strong></summary>

This entry comes from the [US archive for July 2025](archives/en-us/202507/wallpapers.json).

```json
{
  "startdate": "20250703",
  "enddate": "20250704",
  "title": "Sparks over Seattle",
  "copyright": "Fourth of July fireworks over Lake Union in Seattle (© Dixin Yan)",
  "copyrightlink": "https://www.bing.com/search?q=US+Independence+Day&form=hpcapt&filters=HpDate%3a%2220250704_0700%22",
  "url": "https://www.bing.com/th?id=OHR.SeattleFireworks_EN-US0523563675_UHD.jpg",
  "blurhash": "L6BL*URj00tR1HWF|x%0Ecniw0OW"
}
```

| Field | Use |
| --- | --- |
| `enddate` | Local publication date, formatted as `yyyyMMdd`. |
| `startdate` | Previous date, retained for compatibility. |
| `title` | Bing’s localized headline. The international edition often uses `Info`. |
| `copyright` | Scene description and photographer or agency credit. |
| `copyrightlink` | Search page associated with the image. |
| `url` | Direct UHD image URL hosted by Bing. Availability can change. |
| `blurhash` | A 28-character string for rendering a placeholder before the image loads. |

</details>

## Editions

Select a market key to browse its monthly folders and full archive. Use the same lowercase key in API requests.

| Region | Edition |
| --- | --- |
| Asia | Mainland China [`zh-cn`](archives/zh-cn/) · Japan [`ja-jp`](archives/ja-jp/) · India [`en-in`](archives/en-in/) |
| North America | United States [`en-us`](archives/en-us/) · Canada, English [`en-ca`](archives/en-ca/) · Canada, French [`fr-ca`](archives/fr-ca/) |
| South America | Brazil [`pt-br`](archives/pt-br/) |
| Europe | United Kingdom [`en-gb`](archives/en-gb/) · Germany [`de-de`](archives/de-de/) · France [`fr-fr`](archives/fr-fr/) · Italy [`it-it`](archives/it-it/) · Spain [`es-es`](archives/es-es/) |
| International | Rest of the world, English [`en-row`](archives/en-row/) |

Bing serves the international ROW feed through `en-AU`. It follows US Pacific time. See [markets.json](archives/markets.json) for the request code and publication time zone of each edition.

## BlurHash previews

Compare three Bing editions on **4 July 2025**. Each placeholder is decoded from the archived BlurHash. Select the photo beneath it to open the UHD image.

| [Mainland China](archives/zh-cn/202507/wallpapers.json) | [United States](archives/en-us/202507/wallpapers.json) | [Japan](archives/ja-jp/202507/wallpapers.json) |
| :---: | :---: | :---: |
| ![Sardinia placeholder](docs/previews/zh-cn-20250704.png) | ![Seattle placeholder](docs/previews/en-us-20250704.png) | ![Dolomites placeholder](docs/previews/ja-jp-20250704.png) |
| [![Orosei, Sardinia](https://www.bing.com/th?id=OHR.OroseiSardegna_ZH-CN5789138034_UHD.jpg&pid=hp&w=384&h=216&rs=1&c=4)](https://www.bing.com/th?id=OHR.OroseiSardegna_ZH-CN5789138034_UHD.jpg) | [![Fireworks over Lake Union, Seattle](https://www.bing.com/th?id=OHR.SeattleFireworks_EN-US0523563675_UHD.jpg&pid=hp&w=384&h=216&rs=1&c=4)](https://www.bing.com/th?id=OHR.SeattleFireworks_EN-US0523563675_UHD.jpg) | [![Seceda in the Dolomites](https://www.bing.com/th?id=OHR.SecedaPeak_JA-JP7772253981_UHD.jpg&pid=hp&w=384&h=216&rs=1&c=4)](https://www.bing.com/th?id=OHR.SecedaPeak_JA-JP7772253981_UHD.jpg) |
| <sub>© EyeEm Mobile GmbH / Getty Images</sub> | <sub>© Dixin Yan</sub> | <sub>© Kalyakan / Adobe Stock</sub> |

Each [BlurHash](https://blurha.sh/) uses 4 × 3 components encoded from a 384 × 216 thumbnail. For a lightweight preview, decode it at 32 × 18 pixels and scale it to fit the image area.

## Run locally

The [scheduled workflow](.github/workflows/schedule.yml) checks the latest eight days at **00:10, 08:10 and 16:10 UTC**. Each edition updates independently.

With Node.js 22 and the Yarn version pinned in [package.json](package.json), run these commands from the repository root.

```sh
corepack enable
yarn install --immutable
yarn test     # Build and test offline
yarn start    # Update all editions
yarn verify   # Check archive files
```

Use `yarn start zh-cn en-us` to update just two editions. Verification checks dates, market IDs, BlurHash format and agreement between the full archive and monthly files. For older gaps, see [historical sources and backfill instructions](docs/history.md).

The README cover animates from the archived mainland China BlurHash to the latest photo. GitHub Actions publishes up to three dated WebP files to GitHub Pages and verifies the new image before updating the README. Archive updates run independently of cover publishing.

To preview the gallery and covers locally, run the following commands and open [localhost:4317](http://localhost:4317/). Building the covers needs access to Bing.

```sh
yarn pages:build
python3 -m http.server 4317 --bind 127.0.0.1 --directory build/pages
```

The gallery loads one month of JSON at a time and displays BlurHash placeholders while the photos load from Bing. Site files, monthly data and generated covers are published together from `build/pages/`. Generated files stay out of Git. For forks, select **GitHub Actions** as the source under **Settings → Pages**.

---

[MIT license](LICENSE) for the code. Wallpapers belong to the photographers and agencies named in each record.
