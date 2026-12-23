# Photo deployment pipeline

This repository uses chunked base64 source files because the GitHub connector is text-first and large binary uploads are unreliable.

## Kaizen workflow

For every new photo:

1. Optimize locally to WebP before GitHub upload.
2. Compute SHA-256 of the exact WebP.
3. Split its base64 into small chunks (target 3-4 KB each).
4. Create the chunk files as Git blobs only — do not commit each chunk.
5. Add one line to `.site-assets/photo-manifest.tsv`.
6. Update the relevant HTML/CSS.
7. Create one Git tree and one commit containing all chunks + page changes.
8. GitHub Actions reconstructs the WebP, checks base64 integrity, verifies SHA-256 and MIME type, then deploys.
9. Verify the single deployment run before declaring the photo live.

This avoids repeated deployments, cache confusion, and silent truncated-image failures.


## Osaka & Kyoto journal

The public gallery joins each record in `assets/travel/osaka-kyoto/photos.json` to a fixed `stop_id` in `journal.json`. Keep these IDs stable for shared URLs. Meal pictures also have a course ID. Run `python3 scripts/check_journal.py` before release. The public site contains no PEM ledger and never requests a private album.

### Higher-resolution assets

Use Python 3.10+ with Pillow 10+. Provide a folder containing only approved originals matching the existing filenames. From the repository root run

```sh
python3 scripts/travel_copy.py --originals "$HOME/approved" --out "$HOME/album-review"
```

This stages a copy outside Git. It writes WebP up to 480, 1200, 1920 (covers and leads) and 2560 pixels, without upscaling or carrying EXIF into the public assets. Check the staged photographs at full size for faces, documents, reflections and identifiers before publishing. Copy only the approved public assets and updated manifest into the site. Keep the 480px fallback for unmatched files.

### Local album

Build from the same checkout into a fresh private folder, outside all repositories and published web roots. Set PEM_MONTH to a local monthly JSON file and TRIP_LABEL to the exact trip label from that ledger.

```sh
python3 scripts/travel_copy.py --private --out "$HOME/album-local" \
  --pem "$PEM_MONTH" --trip "$TRIP_LABEL" --originals "$HOME/camera"
python3 -m http.server 8780 --bind 127.0.0.1 --directory "$HOME/album-local"
```

Open `http://127.0.0.1:8780/travel/2026-12-osaka-kyoto.html?lang=zh` on that machine. Only confirmed JPY expenses with a matching tag and date are included, once per transaction ID. Rebuild to refresh this snapshot. The local album suppresses external maps and sharing. It can display capture times and GPS when present. Optional inputs include repeated `--companion NAME` and `--extra /path/to/extra.json` containing a mapping like `{"photo.jpg":"stop-2026-12-20-2"}` relative to that JSON. Do not commit or publish the local output.
