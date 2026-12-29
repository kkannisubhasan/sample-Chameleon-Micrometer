# Chameleon Micrometer

Modular HTML5 Canvas gameplay environment for a colourful jungle puzzle game built with pure **HTML**, **CSS**, **Vanilla JavaScript**, and **HTML5 Canvas** — with zero external libraries or build tools.

## Project Structure

```text
sample-Chameleon-Micrometer/
├── index.html          # Main entry point, canvas host, title & stage overlays
├── css/
│   └── style.css       # Colourful jungle palette tokens, responsive layout & UI styles
├── js/
│   ├── config.js       # Logical world (1280x720), centered playArea (960x560), grid & palette
│   ├── canvas.js       # Responsive HiDPI scaling, centering transform, boundary & coordinate helpers
│   ├── renderer.js     # Stateless chromatic jungle backdrop, play area boundary frame & grid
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

## Current Scope

- **Fixed logical coordinate system:** `1280 × 720` world space (`16 × 9` grid at `80px` cells) uniformly centered inside any viewport aspect ratio with HiDPI (`devicePixelRatio` capped at `2`) scaling and clean letterboxing/pillarboxing.
- **Centered single-screen play area:** `960 × 560` logical region (`x: 160..1120`, `y: 80..640`, exact `12 × 7` grid) with visible boundary border, corner coordinates, ruler ticks, and center crosshair.
- **Canvas boundary & coordinate helpers:** `canvas.js` exposes `screenToLogical()`, `logicalToScreen()`, `clampToWorld()`, `clampToPlayArea()`, and `isInsidePlayArea()`.
- **Responsive sizing:** Flexible CSS host combined with `ResizeObserver` and `window.resize` listener keeps the play area crisp and centered on desktop, tablet, and narrow screens.
- **Separate `update()` and `render()` loop:** `game.js` advances ambient mote positions (clamped to world bounds), delta time, and animation timers inside `update(deltaSeconds)`, while `renderer.js` performs pure stateless drawing in `render()`.
- **Chromatic jungle placeholder background:** Multi-tone emerald, teal, lime, gold, coral, and orchid canopy washes, sunbeams, foliage framing, blossoms, and a geometric mascot chameleon.
- **Title and stage screens:** Switch between Title and the main Play Area using **Enter Clearing** (`Enter`) and **Back to Title** (`Esc`).
- **No puzzle mechanics yet:** Ready to host gameplay logic, entities, and levels in future phases.

## Known Limitations

- **Environment only:** No puzzle mechanics, micrometer measurement interactions, scoring, levels, or win/loss states are implemented yet.
- **No audio or persistence:** Sound effects, music, settings, and save state are not included.
- **Procedural placeholder art:** All jungle elements and the chameleon mascot are drawn with Canvas 2D primitives.
- **Fixed 16:9 world framing:** Non-16:9 viewports preserve aspect ratio with dark jungle letterbox/pillarbox margins around the `1280 × 720` logical world.
- **Modern browser features required:** Relies on `CanvasRenderingContext2D.roundRect()`, `ResizeObserver` (with `window.resize` fallback), CSS `clamp()`, and `backdrop-filter`.
- **Global namespace instead of ES modules:** Enables direct `file://` opening without a local server.
