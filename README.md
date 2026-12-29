# Chameleon Micrometer

Single-screen puzzle layout and layered HTML5 Canvas jungle environment built with pure **HTML**, **CSS**, **Vanilla JavaScript**, and **HTML5 Canvas** — with zero external libraries, build tools, or image dependencies.

## Project Structure

```text
sample-Chameleon-Micrometer/
├── index.html          # Main entry point, canvas host, title & stage overlays
├── css/
│   └── style.css       # Colourful jungle palette tokens, responsive layout & UI styles
├── js/
│   ├── config.js       # Logical world (1280x720), playArea (960x560), marker toggle & palette
│   ├── layout.js       # Pure declarative puzzle layout data (zero drawing code)
│   ├── canvas.js       # Responsive HiDPI scaling, centering transform, boundary & coordinate helpers
│   ├── renderer.js     # 7-layer procedural jungle environment & temporary zone marker renderers
│   ├── ui.js           # Overlay visibility, button bindings & keyboard shortcuts
│   ├── game.js         # State updates, separate update(dt) / render() loop & ResizeObserver
│   └── main.js         # Bootstraps modules once the DOM is ready
└── README.md           # Project overview and run instructions
```

## How to Run

### Option 1: Open directly in a browser
Double-click `index.html` or drag it into a modern browser (Chrome, Edge, Firefox, or Safari).  
Classic ordered `<script>` tags share the `window.ChameleonMicrometer` namespace so the project works cleanly over `file://` with no CORS issues.

### Option 2: Run with a local static server
From the project root directory:

```powershell
# Using Python 3
python -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

## Puzzle Layout Zones (Pure Logical Coordinates)

All layout coordinates are computed proportionally from `playArea` (`960 × 560` inside `1280 × 720`) in `js/layout.js` with zero rendering logic, so resizing scales uniformly with no distortion:

- **Central network area (`networkArea`):** `x: 184, y: 104, w: 912, h: 384`.
- **Marble start points (`marbleStarts`):** `S1` `(256, 200)` and `S2` `(256, 392)` (`r: 26`).
- **Destinations (`destinations`):** `D1` `(1024, 200)` and `D2` `(1024, 392)` (`r: 28`).
- **Pigment nodes (`pigmentNodes`):** `P1`–`P4` at `(448|832, 200|392)` (`r: 24`, tinted lime, teal, coral, violet).
- **Rails (`rails`):** Horizontal corridors (`width: 28`) linking starts → pigment nodes → bridges → destinations (`R1`–`R6`).
- **Narrow bridges (`bridges`):** Distinct narrower spans (`16px` thick) — `B1` & `B2` horizontal center spans plus vertical cross-bridge `B3`.
- **Predator eyes (`predatorEyes`):** `E1` `(544, 296)` and `E2` `(736, 296)` watching the open pockets beside the central narrow bridges.
- **Micrometer dock (`micrometer`):** `x: 184, y: 504, w: 912, h: 112` with dedicated `readout`, `track`, and `handle` sub-zones.

Toggle `CM.CONFIG.showLayoutMarkers` in `js/config.js` to show or hide the temporary blueprint markers and legend.

## Known Limitations

- **Layout & environment only:** No puzzle simulation, marble physics, colour mixing, bridge mechanics, predator eye tracking, scoring, or levels are implemented yet.
- **No audio, sprites, or persistence:** Zero external image or audio assets are used.
- **Fixed 16:9 world framing:** Non-16:9 viewports preserve aspect ratio with dark jungle letterbox/pillarbox margins around the `1280 × 720` world.
- **Modern browser features required:** Relies on `CanvasRenderingContext2D.roundRect()`, `ResizeObserver` (with `window.resize` fallback), CSS `clamp()`, and `backdrop-filter`.
- **Global namespace instead of ES modules:** Enables direct `file://` opening without a local server.
