# Lampac DLNA Card

Play videos from your **Lampac DLNA** library directly from their movie or series card in **Lampa Web**. The extension reads your local DLNA library, matches titles by TMDB ID and media type, and adds a **Downloaded** source when at least one matching video is ready to play.

[Installation page and illustrated guide](https://soul-was-here.github.io/lampa-dlna-card/)

## Before you start

- Open **Lampa Web** in your browser. The **Lampac DLNA** module must be available at the same address. This setup has been tested with Lampac NextGen.
- Add a video you have permission to store and play to your Lampac DLNA library. Check that the complete file appears in **Lampa → DLNA**.
- The library entry must include the TMDB ID and media type for the matching movie or series. A file name alone cannot link a video to a card.

## Install the extension

1. In Lampa, open **Settings → Extensions → Add Plugin**.
2. Paste the URL below and choose **Ready**.
3. Reload Lampa if prompted. If you tested a local copy of the extension, disable it before using the published version.

```text
https://soul-was-here.github.io/lampa-dlna-card/plugin.js
```

![Lampa’s Add Plugin dialog with the published URL and Ready button](docs/screenshots/add-plugin.jpg)

## Open a downloaded movie or episode

1. Open the movie or series card that matches your DLNA library entry.
2. Choose **Watch → Downloaded**. Look for **Lampac DLNA** under the source name. Some older Lampa layouts show **Downloaded** as a separate card button.
3. Select a ready file to play it in Lampa.

The illustrations use a sample series.

![Sample series card with Downloaded selected in the Source menu](docs/screenshots/source-menu-demo.jpg)

The episode screen shows what is ready and what is still downloading. **Continue watching** uses Lampa's shared viewing progress. It resumes an unfinished episode or offers the next one when that file is ready. A green check marks an episode you have watched.

![Downloaded episode list with Continue watching, progress bars, and watched marks](docs/screenshots/episode-list-demo.jpg)

If two or more seasons have files in DLNA, select **Filter** to show one season or return to **All seasons**. When you start playback from a filtered list, the playlist uses ready videos from the selected season. Reopen **Downloaded** to refresh download status.

![Season filter with All seasons, Season 1, and Season 2](docs/screenshots/season-filter-demo.jpg)

## Troubleshooting

| What you see | What to check |
| --- | --- |
| **Downloaded** is missing | Open **Lampa → DLNA** and verify that at least one matching video is complete. Check that the DLNA entry includes the TMDB ID and media type for the card. |
| A file says **Still downloading** | Wait for Lampac to finish writing it, then reopen **Downloaded**. The extension shows incomplete files without offering playback. |
| **Filter** is missing | It appears only when there are local files from two or more seasons. |
| The file opens but will not play | Try the same file from Lampac's DLNA list. Codec and container support depend on your device and Lampa player. |
| The extension fails to load | Check the full plugin URL, disable any temporary copy, and reload Lampa. Open Lampa Web directly from the Lampac address so the extension can reach the DLNA API on that same origin. |

The extension follows Lampa's language. It includes English, Ukrainian, Polish, German, Spanish, French, Italian, and European and Brazilian Portuguese. Other settings fall back to English.

## What runs where

GitHub Pages serves the extension and this guide. The extension reads the DLNA catalog and download status from your Lampac server and streams selected videos directly from that server. Library data and media stay on your Lampac connection. The extension needs neither a Synology Media Server package nor a separate cloud API. A setup that requires a private Lampac URL token is outside this version's supported configuration.

## Development

Open [`docs/index.html`](docs/index.html) for a local preview. Node.js 20 or later can run the tests without installing dependencies.

```sh
node --test
node --check docs/plugin.js
node --check docs/page.js
```

The tests use synthetic catalog and download-manager responses. The extension reads `/dlna` and `/dlna/tracker/managers` and plays through `/dlna/stream`. It does not start, stop, or delete downloads. Directory lookups are limited to matching titles and there is no background polling. GitHub Pages deploys the static `docs` folder from `main`.

Upstream references are the [Lampac DLNA module](https://github.com/lampac-nextgen/lampac/tree/main/Modules/DLNA) and [Lampa source](https://github.com/yumata/lampa-source).
