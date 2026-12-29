# Chameleon Micrometer

Initial Phase 1 foundation for a colourful jungle puzzle game built with pure **HTML**, **CSS**, **Vanilla JavaScript**, and **HTML5 Canvas** — with zero external libraries or build tools.

## Project Structure

```text
sample-Chameleon-Micrometer/
├── index.html          # Main entry point, canvas host, title & stage overlays
├── css/
│   └── style.css       # Colourful jungle palette tokens, responsive layout & UI styles
├── js/
│   ├── config.js       # Shared constants, palette, logical resolution & screen names
│   ├── canvas.js       # HiDPI-aware responsive canvas manager (1280x720 logical space)
│   ├── renderer.js     # Jungle backdrop, ambient motes, mascot chameleon & stage frame
│   ├── ui.js           # Overlay visibility, button bindings & keyboard shortcuts
│   ├── game.js         # State management (title / stage), animation loop & resize handling
│   └── main.js         # Bootstraps modules once the DOM is ready
└── README.md           # Project overview and run instructions
```

## How to Run

### Option 1: Open directly in a browser
Double-click `index.html` or drag it into a modern browser (Chrome, Edge, Firefox, or Safari).  
Classic ordered `<script>` tags are used with a single `window.ChameleonMicrometer` namespace so the project works cleanly over `file://` with no CORS issues.

### Option 2: Run with a local static server
From the project root directory:

```powershell
# Using Python 3
python -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

## Current Scope (Phase 1 Foundation)

- Responsive, HiDPI-aware 16:9 HTML5 Canvas (`1280 x 720` logical coordinate space).
- Colourful animated jungle backdrop (sunbeams, misty ridges, swaying canopy foliage, blossoms, drifting pollen/firefly motes, decorative micrometer scale motif, and a geometric mascot chameleon).
- Title screen overlay with **Enter Clearing** button (`Enter` shortcut) transitioning to an empty framed **Puzzle Canvas Area** with a **Back to Title** button (`Esc` shortcut).
- `requestAnimationFrame` loop with clamped delta time, automatic pause/resume on tab visibility changes, and `prefers-reduced-motion` support.
- No external libraries, frameworks, or network dependencies.

## Known Limitations

- **Foundation only:** Core puzzle mechanics, micrometer measurement tools, scoring, levels, and win/loss states are intentionally not implemented yet.
- **No audio or persistence:** Sound effects, music, settings, and save data are not included in this phase.
- **Procedural placeholder art:** All jungle visuals and the mascot chameleon are drawn with basic Canvas 2D primitives; no sprite assets or audio files exist yet.
- **Fixed 16:9 logical canvas:** The viewport scales responsively, but the playable clearing maintains a 16:9 aspect ratio rather than dynamically reflowing the canvas layout for extreme portrait screens.
- **Modern browser features required:** Relies on `CanvasRenderingContext2D.roundRect()`, CSS `aspect-ratio`, `clamp()`, and `backdrop-filter`.
- **Global namespace modules:** Scripts share `window.ChameleonMicrometer` instead of ES module imports (`type="module"`) so `index.html` opens directly via `file://` without a local server.
