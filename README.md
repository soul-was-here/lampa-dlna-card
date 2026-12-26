# Lampac DLNA Card

Open files from your Lampac DLNA downloads without leaving the Lampa movie or series card. The extension adds a **Downloaded** source when it finds completed video files for the card's TMDB ID. The source opens an episode or video screen using Lampa's Explorer layout and Lampac's episode template when available. The selected file plays through Lampa's player.

## Requirements

- Lampa Web served from the same address as Lampac NextGen, with the DLNA module enabled.
- Downloads associated with a TMDB movie or TV card. The built-in **Download to DLNA** action supplies this metadata when Lampac can retrieve it.
- The client must support the file's media format. Codec support depends on the Lampa device and player.

No Synology Media Server, external catalog, or separate plugin API is required. The standard DLNA routes must be accessible from the Lampa session. A deployment that explicitly requires a private Lampac URL token is outside this version's supported setup.

## Install after publishing

Open the project page, copy the installation URL, and paste it into **Lampa → Settings → Extensions → Add plugin**. Reload Lampa. Open the same movie or series card and open **Watch → Source → Downloaded** when it appears. Older Lampa layouts can show it as a separate card button. The plugin follows the Lampa interface language. It includes English, Ukrainian, Polish, German, Spanish, French, Italian, and Portuguese (European and Brazilian). Unsupported languages use English.

On GitHub, use **Settings → Pages → Deploy from a branch → main → /docs**. If the default branch is named differently, use that branch. The project page and `plugin.js` are static files and need no build step. GitHub Pages serves the script. Once loaded, the script talks to the same Lampac origin as the Lampa page. It never sends catalog data or media to GitHub.

## Behavior

- The catalog lookup uses the TMDB ID and media type. Entries with no TMDB metadata are ignored unless they are inside a directory already matched to the card.
- Only matching directories are explored, up to three levels and twelve directory requests per card. Directory results are fetched sequentially.
- A matching file reported by the DLNA manager shows its download status. It is playable only after every byte has been downloaded and the visible length matches. Files excluded from the torrent download are omitted. If the manager cannot be read, the button stays hidden. Files outside active managers are treated as existing local library files.
- Card lookup happens on demand. Reopening the Downloaded source refreshes file status. There is no background polling.
- **Continue watching** appears when the last unfinished video is available or the next episode has completed downloading. It uses the shared Lampa timeline and respects the season filter.
- If local files cover two or more seasons, use **Filter** to show all seasons or one season. Playback started from a filtered list only queues completed files in that season.
- The episode screen reads Lampa's shared timeline so local and online episodes can show the same watch progress. Episode names and stills use Lampa's TMDB metadata when available.
- Movies and series still use Lampa's regular playback and file compatibility rules. Media URLs and subtitle links are restricted to the current Lampac origin.
- Device-specific behavior, including external player handoff and TV navigation, should be verified on the target client.

## Local development

Open `docs/index.html` to preview the English project page. Node.js 20 or later can run the tests without installing dependencies.

```sh
node --test
node --check docs/plugin.js
node --check docs/page.js
```

The tests use synthetic data shaped like Lampac's catalog and download-manager responses. The extension reads `/dlna` and `/dlna/tracker/managers` and plays video through `/dlna/stream`. It does not start, stop, or delete torrents.

Related upstream references are the [Lampac DLNA module](https://github.com/lampac-nextgen/lampac/tree/main/Modules/DLNA) and [Lampa source](https://github.com/yumata/lampa-source).
