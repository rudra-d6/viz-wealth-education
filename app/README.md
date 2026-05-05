# Wealth & Education Explorer — D3 webapp

Implements Design 1 from the report: three coordinated panels
(choropleth, scatterplot, subnational dispersion strip) with
brushing-and-linking driven by hover/click on any country.

## Running

The app is **static HTML + JS + CSS** with no build step. Two ways to run:

1. **WebStorm / IntelliJ:** open `index.html` and use the built-in static
   server (right-click → Open in Browser).
2. **Python:** from the *project root* (one level above this folder), run
   `python -m http.server 8765` and open `http://localhost:8765/app/`.

Direct `file://` opening will not work because browsers block
`fetch()` from local files. Use one of the two methods above.

## File layout

```
app/
├── index.html         page structure + control sidebar
├── main.js            all D3 logic (one file, well-commented)
├── style.css
└── lib/
    ├── d3.v7.min.js                bundled locally — works offline
    └── topojson-client.v3.min.js
data/
├── processed.json         produced by ../data_pipeline.py (run once)
└── countries-110m.json    world-atlas TopoJSON (bundled)
```

## Data sources (acknowledged in tooltip footer of the page)

- **Wealth:** Mean International Wealth Index (IWI), Global Data Lab —
  https://globaldatalab.org/wealth/table/iwi/
- **Education:** World Education Dataset (Kaggle, Bushra Qurban; underlying
  indicators from World Bank / UNESCO Institute for Statistics) —
  https://www.kaggle.com/datasets/bushraqurban/world-education-dataset/data
- **Map:** world-atlas (Natural Earth, simplified at 1:110m) —
  https://github.com/topojson/world-atlas (ISC license)

## Code adaptations acknowledged

- World map projection and country path generation follow the standard d3
  pattern (Bostock, https://observablehq.com/@d3/world-map). Adapted by
  joining country shapes to the IWI dataset via numeric ISO 3166-1 codes.
- Brushing-and-linking pattern from Heer & Shneiderman (2012). Implemented
  bespoke for this dataset.

No example code was copied verbatim; all source code in `main.js` was
written for this project.
