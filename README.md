# Mumbai Metro Map

An interactive map of the Mumbai and Navi Mumbai metro network, from the first line in 2014 to the
plans for 2031 and beyond.

- Every line by status: operational, under construction, approved or proposed
- A timeline that plays the network's growth, with running length and station totals
- Search, interchange highlights, Wikipedia summaries and shareable links

It is a static site with no server and no API keys.

## Run it

Needs Node 24 or later.

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run build` | Checks the data and types, then builds to `dist/` |
| `npm run data:check` | Checks stations, lengths and track order |
| `npm run data:fetch` | Rebuilds track geometry from OpenStreetMap |

## Data

Lines, stations and sources are in `src/data/`. Each line lists its sources and the date it was last
checked. Routes and stations that are not finalised are marked approximate, and stations that could
not be located are listed but not drawn. This is not an official map.

## Credits

- Track and station positions: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL
- Map tiles: [OpenFreeMap](https://openfreemap.org) and [OpenMapTiles](https://openmaptiles.org)
- Summaries: [Wikipedia](https://en.wikipedia.org), CC BY-SA 4.0
