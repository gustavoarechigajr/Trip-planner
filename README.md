# Trip Planner

A small offline web app for travelling: the day-by-day plan with a map, station guides, bus route maps, a Tokyo route finder, bookings, to-dos, food lists and costs. It's one installable app instead of a pile of separate HTML files.

**Trips are files.** Each trip is a single JSON file you import on your phone (Trips tab → *Import trip file*). It's saved on the phone only and keeps working without signal. Export it any time to back it up or share it. The format is described in [docs/trip-format.md](docs/trip-format.md), and [samples/example-trip.json](samples/example-trip.json) is a small example. No personal trip data lives in this repo.

## Use it on a phone

1. Open the site (GitHub Pages) in Chrome once while you have signal.
2. Menu ⋮ → **Add to Home screen** / **Install app**.
3. In the app, **Trips → Import trip file** and pick your `.trip.json`.

After that it opens offline. Google Maps links still need signal.

## Update a trip

Edit the trip JSON (or ask Claude to), keep the same `"id"`, and import it again: it replaces the old copy and keeps your ticked to-dos.

## Update the app

Edit the files and push. Phones pick up the new version the next time the app opens with signal (or *Trips → Check for app updates*). If you add or rename a file, add it to `FILES` in `sw.js` and bump `VERSION`.

| Path | What it is |
| --- | --- |
| `index.html`, `app/` | The app: views (`app.js`), day map (`map.js`), route maps (`routemap.js`), storage (`store.js`), English/Spanish text (`i18n.js`) |
| `tools/tokyo-transit/` | Tokyo route finder. `network.js` holds the rail network. It reads home and places from the trip that's open. |
| `sw.js`, `manifest.webmanifest`, `icons/` | Offline support and install |
| `samples/` | Example trip |
| `scripts/import_tokyo_transit.py` | Rebuilds the Tokyo tool from the standalone `tokyo-transit-map.html` |

Run it locally with any static server, e.g. `python3 -m http.server`, then open http://localhost:8000.
