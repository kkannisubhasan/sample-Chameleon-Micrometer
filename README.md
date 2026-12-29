# Chameleon Micrometer

Single-screen puzzle layout, dedicated input system, and layered HTML5 Canvas jungle environment built with pure **HTML**, **CSS**, **Vanilla JavaScript**, and **HTML5 Canvas** — with zero external libraries, build tools, or image dependencies.

## Project Structure

```text
sample-Chameleon-Micrometer/
├── index.html          # Main entry point, canvas host, title, stage & pause overlays
├── css/
│   └── style.css       # Colourful jungle palette tokens, responsive layout & UI styles
├── js/
│   ├── config.js       # Logical world (1280x720), playArea (960x560), screens & palette
│   ├── layout.js       # Pure declarative puzzle layout data (zero drawing code)
│   ├── canvas.js       # Responsive HiDPI scaling, centering transform & boundary helpers
│   ├── input.js        # Dedicated mouse, pointer, keyboard & UI-isolation input module
│   ├── renderer.js     # 7-layer procedural jungle environment & temporary zone markers
│   ├── ui.js           # Overlay visibility, pause/resume/restart & button bindings
│   ├── game.js         # State updates (title/stage/paused), input hook & update/render loop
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

## Input Controls (`js/input.js`)

- **Micrometer rotation:** `ArrowLeft` / `A` (`-1`), `ArrowRight` / `D` (`+1`), opposing keys cancel to `0`.
- **Confirm adjustment:** `Space` or `Enter` (only during active Stage when no UI button is focused).
- **Pause / Resume:** `Escape` toggles between Stage and Pause overlay.
- **Restart:** `R` restarts the Stage when in Stage or Paused (ignored on Title and ignored when modifier keys like `Ctrl+R` are held).
- **Pointer / Mouse:** Tracks logical canvas position (`pointer.x`, `pointer.y`), movement delta (`deltaX`, `deltaY`), press/release edges, `insideCanvas`, `insidePlayArea`, and `lastClick` strictly from clicks originating on `<canvas>`.
- **Browser & UI isolation:** Prevents browser scrolling for arrow keys and `Space`; keeps menu buttons and canvas controls strictly separated (`pointerdown` bound to canvas, focused UI buttons respected on `Enter`/`Space`, canvas refocused on entering Stage and clicking canvas, `event.repeat` ignored for edge actions, held keys cleared on window `blur` and tab `visibilitychange`).

## Puzzle Layout Zones (`js/layout.js`)

All coordinates live inside the fixed `playArea` (`960 × 560` within `1280 × 720`) with zero drawing code:

- **Central network area (`networkArea`):** `x: 184, y: 104, w: 912, h: 384`.
- **Marble start points:** `S1` `(256, 200)` and `S2` `(256, 392)`.
- **Destinations:** `D1` `(1024, 200)` and `D2` `(1024, 392)`.
- **Pigment nodes:** `P1`–`P4` at `(448|832, 200|392)`.
- **Rails:** `R1`–`R6` horizontal corridors (`width: 28`).
- **Narrow bridges:** `B1`, `B2` horizontal center spans & `B3` vertical cross-bridge (`16px` thick).
- **Predator eyes:** `E1` `(544, 296)` and `E2` `(736, 296)`.
- **Micrometer dock:** `x: 184, y: 504, w: 912, h: 112` (`readout`, `track`, `handle` sub-zones).

Toggle `CM.CONFIG.showLayoutMarkers` in `js/config.js` to show or hide temporary markers.

## Known Limitations

- **Input & environment ready only:** Micrometer angle adjustment, marble physics, colour mixing, bridge rules, predator eye AI, scoring, and levels are not implemented yet.
- **No audio, sprites, or persistence:** Zero external image or audio assets are used.
- **Fixed 16:9 world framing:** Non-16:9 viewports preserve aspect ratio with dark jungle letterbox/pillarbox margins.
- **Global namespace instead of ES modules:** Enables direct `file://` opening without a local server.
