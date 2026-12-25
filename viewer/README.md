# Knowledge Tree Viewer

A browser viewer for the [Knowledge Tree](../README.md) charts. Open `index.html` in a browser. No server is needed.

If `img/` is missing, unzip the portrait thumbnails from the repository root:

```powershell
Expand-Archive -LiteralPath sources\img.zip -DestinationPath viewer
```

## What you can do

- Browse subjects in the left explorer, organized into expandable folders by area. Search above the folders to filter subjects by name or area; English subject names also work in other languages.
- Select a subject to open its real chart. Pick a language (English, Korean, Japanese, or Simplified Chinese) to keep the same chart and view in that language. The viewer remembers the language for your next visit; a link to a chart opens in the chart's own language.
- Use **Explore subjects** to hide or show the explorer. On small screens it opens over the chart and closes when you select a subject. Press `Escape` inside the explorer to close it.
- Use **Search this chart** in the toolbar to highlight matching items within the current diagram, independently of the subject search.
- Click a person, building or artwork. The side panel shows a short Wikipedia summary, the life years, and the image source and license.
- Use the diagram's horizontal and vertical scrollbars to move around. Zoom with the buttons or `Ctrl` + mouse wheel.
- Hover over a person to highlight the links.

## Where the data comes from

- Chart text: [`../sources/`](../sources).
- Simplified Chinese chart text is a prebuilt machine translation of the English charts. It uses the same dates, connections, images, and references, and does not require a translation service.
- Chinese node labels wrap between characters to avoid overlapping portraits.
- Generation inputs: [`date_corrections.json`](../sources/date_corrections.json), [`misprint_corrections.json`](../sources/misprint_corrections.json), and [`people.json`](../sources/people.json). The browser does not load these files.
- Portraits: Wikimedia Commons, linked through Wikidata. Only public-domain, CC0, CC BY and CC BY-SA images are used. `credits.html` lists the author and license of each image.
- In the source project, run `scripts/knowledge_tree/build_viewer.py` last when rebuilding the viewer data. This distribution uses the generated files in `data/` and does not need the lookup caches.

## Third-party code

Licenses are in `lib/`: Cytoscape.js and cytoscape-dagre (MIT), and elkjs (Eclipse Public License 2.0).
