# Chameleon Micrometer

Layered HTML5 Canvas jungle environment and gameplay shell built with pure **HTML**, **CSS**, **Vanilla JavaScript**, and **HTML5 Canvas** — with zero external libraries, build tools, or image dependencies.

## Project Structure

```text
sample-Chameleon-Micrometer/
├── index.html          # Main entry point, canvas host, title & stage overlays
├── css/
│   └── style.css       # Colourful jungle palette tokens, responsive layout & UI styles
├── js/
│   ├── config.js       # Logical world (1280x720), playArea (960x560), reserved zones & palette
│   ├── canvas.js       # Responsive HiDPI scaling, centering transform, boundary & coordinate helpers
│   ├── renderer.js     # 7-layer procedural jungle environment & reusable Canvas 2D primitives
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

## Layered Jungle Environment

All visuals are rendered procedurally with reusable functions in `js/renderer.js` (`renderer.primitives`):

1. **Sky & sunbeams:** Vertical sunlit canopy wash, ambient chromatic light pools, and drifting volumetric sunbeams (`drawSunbeam`, `drawDappledLightSpot`).
2. **Distant foliage:** Three atmospheric ridge layers with haze bands and distant palm silhouettes (`drawMistyRidge`, `drawSilhouettePalm`).
3. **Midground branches & hanging vines:** Tapered curved boughs with bark highlights, fork twigs, and moss pads (`drawBranch`), plus swaying vines with paired leaves and curled tips (`drawHangingVine`) positioned outside the central puzzle area.
4. **Ambient motes:** Deterministic drifting pollen/firefly particles updated inside `game.update(dt)`.
5. **Readable central puzzle clearing:** Calm deep-emerald `960 × 560` play area with logical `80px` grid (`12 × 7`) and clearly reserved regions defined in `CM.CONFIG.reservedZones`:
   - `board` (`x: 184, y: 104, w: 912, h: 384`) — upper deck for rails, bridges, and nodes.
   - `rails` (`x: 312, y: 200, w: 656, h: 192`) — centered horizontal rail & bridge band.
   - `leftNodes` / `rightNodes` (`96 × 328` each) — side node anchor lanes.
   - `micrometer` (`x: 184, y: 504, w: 912, h: 112`) — unobstructed lower micrometer dock.
6. **Foreground tropical framing & mascot:** Layered `drawPointedLeaf`, `drawMonsteraLeaf`, `drawPalmFrond`, `drawFernSprig`, and `drawBlossom` accents framing the edges, with the mascot chameleon perched on the outer lower-right branch during Stage view.
7. **Subtle canopy lighting & boundary frame:** Dappled overhead glints, soft edge vignette, micrometer border motif, and logical world frame.

## Verification & Known Limitations

- **Environment only:** No puzzle mechanics, rail/bridge placement, node logic, micrometer interactions, scoring, or levels are implemented yet.
- **No audio, sprites, or persistence:** Zero external image or audio assets are used; everything is Canvas 2D primitives.
- **Fixed 16:9 world framing:** Non-16:9 viewports preserve aspect ratio with dark jungle letterbox/pillarbox margins around the `1280 × 720` world.
- **Modern browser features required:** Relies on `CanvasRenderingContext2D.roundRect()`, `ResizeObserver` (with `window.resize` fallback), CSS `clamp()`, and `backdrop-filter`.
- **Global namespace instead of ES modules:** Enables direct `file://` opening without a local server.
