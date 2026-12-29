# Chameleon Micrometer

Single-screen puzzle layout, centralized state machine, dedicated input system, and layered HTML5 Canvas jungle environment built with pure **HTML**, **CSS**, **Vanilla JavaScript**, and **HTML5 Canvas** — with zero external libraries, build tools, or image dependencies.

## Project Structure

```text
sample-Chameleon-Micrometer/
├── index.html          # Main entry point, canvas host, HUD & 6 state overlays
├── css/
│   └── style.css       # Colourful jungle palette tokens, HUD strip & modal styles
├── js/
│   ├── config.js       # Logical world (1280x720), playArea (960x560), level/metric defaults & palette
│   ├── pigments.js     # Canonical pigments, separate node charge model, shift/charge rules & validators
│   ├── layout.js       # Pure declarative puzzle layout data (zero drawing code)
│   ├── state.js        # Centralized 6-state machine, transition table, update gating & resets
│   ├── micrometer.js   # Reusable circular micrometer dial with pending/confirm separation
│   ├── canvas.js       # Responsive HiDPI scaling, centering transform & boundary helpers
│   ├── input.js        # Dedicated mouse, pointer, keyboard & UI-isolation input module
│   ├── renderer.js     # 7-layer procedural jungle environment & temporary zone markers
│   ├── ui.js           # Overlays, HUD metric formatting & button callbacks
│   ├── game.js         # Game controller, gated update()/render() & single rAF loop guard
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

## Game States & Update Gating (`js/state.js`)

Implemented states: `MENU`, `PLAYING`, `PAUSED`, `LEVEL_COMPLETE`, `GAME_OVER`, `GAME_WON`.

- **Allowed transitions:**
  - `MENU` → `PLAYING`
  - `PLAYING` → `PAUSED`, `LEVEL_COMPLETE`, `GAME_OVER`, `GAME_WON`, `MENU`
  - `PAUSED` → `PLAYING`, `MENU`
  - `LEVEL_COMPLETE` → `PLAYING`, `GAME_WON`, `MENU`
  - `GAME_OVER` → `PLAYING`, `MENU`
  - `GAME_WON` → `PLAYING`, `MENU`
- **Tracked progress metrics:** `currentLevel`, `totalLevels`, `score`, `elapsedTime`, `danger` (`0..maxDanger`), `deliveredMarbles` (`0..targetMarbles`).
- **Strict update gating:**
  - Gameplay updates (`elapsedTime`, confirm triggers, rotation axis) run **only** in `PLAYING`.
  - Ambient animation updates freeze in `PAUSED`, `LEVEL_COMPLETE`, `GAME_OVER`, and `GAME_WON`.
- **Single animation loop:** `game.js` enforces a single `requestAnimationFrame` handle (`rafId`), releasing it before rescheduling and ignoring duplicate `start()` calls.
- **Centralized resets:** `resetLevel(levelNumber)` resets level metrics while keeping cumulative score; `resetRun()` resets level to `1`, score to `0`, and all level metrics.

## Input Controls (`js/input.js`)

- **Micrometer rotation:** `ArrowLeft` / `A` (`-1`), `ArrowRight` / `D` (`+1`), active in `PLAYING` only.
- **Confirm adjustment:** `Space` or `Enter` (`PLAYING` only, when no UI button is focused).
- **Pause / Resume:** `Escape` toggles `PLAYING` ↔ `PAUSED`.
- **Restart:** `R` restarts when outside `MENU` (ignored on `MENU` and when modifier keys like `Ctrl+R` are held).
- **Pointer / Mouse:** Tracks logical coordinates, movement deltas, button press/release edges, `insidePlayArea`, and canvas-only `lastClick`.

## Circular Micrometer (`js/micrometer.js`)

Reusable Canvas 2D dial (`CM.createMicrometer(options)`) centered inside the micrometer dock:

- **Visual anatomy:** Dark contrast halo, machined brass/gold outer ring, recessed emerald inner dial, pigment sector arcs, 48 precision radial tick marks, committed-angle marker dot, tapered pointer needle, left/right direction indicators, and center selected pigment jewel display.
- **Component state:** Stores discrete `selectedStep` (`0..15`), exact logical `rotationAngle` (normalized `[0, 2π)`), smoothly interpolated `visualAngle`, `selectedIndex`, `calibrationValue` (`0.0..100.0`), `activeDirection`, and a separate `committed` snapshot.
- **CW / CCW rotation:** Mouse/pointer drag calculates angle relative to dial center `(x, y)` using shortest-arc deltas across the 12 o'clock seam; keyboard (`ArrowLeft`/`A`, `ArrowRight`/`D`) triggers an immediate deterministic single step plus steady hold repeat without double-stepping.
- **Smooth interpolation:** `visualAngle` eases toward `rotationAngle` via exponential smoothing along the shortest arc while keeping the logical step, pigment, and calibration value snapped and deterministic.
- **Confirm-gated & inactive-safe:** Updates only preview state (`PENDING` badge) until `Space`/`Enter` triggers `confirm()` (`CONFIRMED`). All drag and keyboard rotation input is ignored outside active `PLAYING`, and duplicate `pointerdown` / repeated `keydown` events are suppressed.

## Pigment Identities & Separate Node Charge (`js/pigments.js`)

Canonical pigments with unique IDs and display colours (shared by layout nodes and the circular micrometer):

| Key | Unique ID | Code | Display Colour |
| --- | --- | --- | --- |
| `green` | `pigment_green` | `G` | `#38d36f` |
| `blue` | `pigment_blue` | `B` | `#38bdf8` |
| `yellow` | `pigment_yellow` | `Y` | `#facc15` |
| `violet` | `pigment_violet` | `V` | `#c084fc` |

- **Strictly separate properties:** Each node stores `pigmentId` (identity/colour) and `charge` (finite scalar within `[minCharge, maxCharge]`) separately. Shifting pigment never alters charge, and updating charge never alters pigment.
- **Explicit documented mappings:**
  - `DEFAULT_PIGMENT_SHIFT_MAP`: `green ↔ blue ↔ yellow ↔ violet` cyclic graph (`next` / `prev`).
  - `DEFAULT_CHARGE_CONFIG`: Bounds, default step (`25`), clamping, and `byPigmentDelta: null` (opt-in only).
  - `DEFAULT_ADJUSTMENT_MAPPING`: Dual-channel mapping (`pigmentAction: "shift"`, `chargeAction: "none"`) so colour and charge remain independent unless explicitly configured.
- **Helpers:** `createNode`, `createNodesFromLayout`, `getNodeState`, `getNodePigment`, `getNodeCharge`, `setNodePigment`, `shiftNodePigment`, `setNodeCharge`, `updateNodeCharge`, `applyAdjustmentToNode`, `validateNodeState`, `validateNodeCollection`, and `createNodeRuleSet`.

## Known Limitations

- **State machine & environment ready only:** Core puzzle mechanics (micrometer rotation physics, marble movement, colour mixing, bridge rules, predator eye detection, automatic win/loss triggers) are not implemented yet.
- **No audio, sprites, or persistence:** Zero external image or audio assets are used.
- **Fixed 16:9 world framing:** Non-16:9 viewports preserve aspect ratio with dark jungle letterbox/pillarbox margins.
- **Global namespace instead of ES modules:** Enables direct `file://` opening without a local server.
