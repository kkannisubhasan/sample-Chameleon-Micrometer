(function (global) {
  "use strict";

  const CM = (global.ChameleonMicrometer = global.ChameleonMicrometer || {});

  /**
   * Four independent, data-driven level configurations.
   * Each entry defines ID/name, nodes (count, positions, pigment & charge),
   * rails, bridge connections & calibration targets, marble starts/destinations,
   * predator timings, danger threshold, and completion conditions.
   * Zero DOM/Canvas code.
   */
  const LEVEL_CONFIGS = Object.freeze([
    Object.freeze({
      id: "level_1",
      number: 1,
      name: "Sunlit Canopy",
      nodes: Object.freeze([
        Object.freeze({ id: "P1", label: "P1", x: 448, y: 200, radius: 24, pigmentId: "pigment_green", initialCharge: 0, railId: "rail_top", connections: ["P2"] }),
        Object.freeze({ id: "P2", label: "P2", x: 832, y: 200, radius: 24, pigmentId: "pigment_blue", initialCharge: 25, railId: "rail_top", connections: ["P1"] }),
      ]),
      rails: Object.freeze([
        Object.freeze({ id: "rail_top", label: "Top Rail", y: 200 }),
      ]),
      bridgeTargets: Object.freeze({
        B1: Object.freeze({ targetAlignment: 0, targetWidth: 16, widthTolerance: 4, alignmentTolerance: 0.28, connectedNodeIds: ["P1", "P2"], connectedRailIds: ["rail_top"] }),
      }),
      activeBridgeIds: Object.freeze(["B1"]),
      marbleStarts: Object.freeze([
        Object.freeze({ id: "S1", label: "S1", x: 256, y: 200, radius: 26 }),
      ]),
      destinations: Object.freeze([
        Object.freeze({ id: "D1", label: "D1", x: 1024, y: 200, radius: 28 }),
      ]),
      predatorTiming: Object.freeze({ hidden: 6.0, watching: 2.5, warning: 1.8, active: 0.9, dangerRate: 6 }),
      ambientDangerRate: 0,
      dangerThreshold: 100,
      hints: Object.freeze([
        "Step 1/3: Rotate the micrometer (A/D, arrows, or drag) to preview pigment & calibration.",
        "Step 2/3: Press Space or Enter to confirm calibration and align bridge B1.",
        "Step 3/3: Route is valid! Marble rolls through B1 to destination D1 to complete Level 1.",
      ]),
      completion: Object.freeze({ requiredDeliveredMarbles: 1, requireValidRails: true, requireValidRoute: true }),
    }),

    Object.freeze({
      id: "level_2",
      number: 2,
      name: "Twin Vine Crossing",
      nodes: Object.freeze([
        Object.freeze({ id: "P1", label: "P1", x: 448, y: 200, radius: 24, pigmentId: "pigment_green", initialCharge: 0, railId: "rail_top", connections: ["P2", "P3"] }),
        Object.freeze({ id: "P2", label: "P2", x: 832, y: 200, radius: 24, pigmentId: "pigment_blue", initialCharge: 25, railId: "rail_top", connections: ["P1", "P4"] }),
        Object.freeze({ id: "P3", label: "P3", x: 448, y: 392, radius: 24, pigmentId: "pigment_yellow", initialCharge: 50, railId: "rail_bottom", connections: ["P1", "P4"] }),
        Object.freeze({ id: "P4", label: "P4", x: 832, y: 392, radius: 24, pigmentId: "pigment_violet", initialCharge: 75, railId: "rail_bottom", connections: ["P2", "P3"] }),
      ]),
      rails: Object.freeze([
        Object.freeze({ id: "rail_top", label: "Top Rail", y: 200 }),
        Object.freeze({ id: "rail_bottom", label: "Bottom Rail", y: 392 }),
      ]),
      bridgeTargets: Object.freeze({
        B1: Object.freeze({ targetAlignment: 0, targetWidth: 16, widthTolerance: 4, alignmentTolerance: 0.25, connectedNodeIds: ["P1", "P2"], connectedRailIds: ["rail_top"] }),
        B2: Object.freeze({ targetAlignment: 0, targetWidth: 16, widthTolerance: 4, alignmentTolerance: 0.25, connectedNodeIds: ["P3", "P4"], connectedRailIds: ["rail_bottom"] }),
        B3: Object.freeze({ targetAlignment: 0, targetWidth: 16, widthTolerance: 4, alignmentTolerance: 0.25, connectedNodeIds: ["P1", "P2", "P3", "P4"], connectedRailIds: ["rail_top", "rail_bottom"] }),
      }),
      marbleStarts: Object.freeze([
        Object.freeze({ id: "S1", label: "S1", x: 256, y: 200, radius: 26 }),
        Object.freeze({ id: "S2", label: "S2", x: 256, y: 392, radius: 26 }),
      ]),
      destinations: Object.freeze([
        Object.freeze({ id: "D1", label: "D1", x: 1024, y: 200, radius: 28 }),
        Object.freeze({ id: "D2", label: "D2", x: 1024, y: 392, radius: 28 }),
      ]),
      predatorTiming: Object.freeze({ hidden: 2.6, watching: 1.9, warning: 1.3, active: 1.7, dangerRate: 22 }),
      ambientDangerRate: 2.0,
      dangerThreshold: 100,
      hints: Object.freeze([
        "Twin Lanes: Keep charges unique on both rails and calibrate bridges B1 & B2.",
        "Confirm calibration (Space/Enter) to launch eligible marbles across valid routes.",
        "Deliver BOTH marbles (M1 & M2) to D1 and D2 to clear Level 2.",
      ]),
      completion: Object.freeze({ requiredDeliveredMarbles: 2, requireValidRails: true, requireValidRoute: true }),
    }),

    Object.freeze({
      id: "level_3",
      number: 3,
      name: "Emerald Gauntlet",
      nodes: Object.freeze([
        Object.freeze({ id: "P1", label: "P1", x: 420, y: 200, radius: 22, pigmentId: "pigment_blue", initialCharge: 25, railId: "rail_top", connections: ["P2", "P3"] }),
        Object.freeze({ id: "P2", label: "P2", x: 860, y: 200, radius: 22, pigmentId: "pigment_yellow", initialCharge: 25, railId: "rail_top", connections: ["P1", "P4"] }),
        Object.freeze({ id: "P3", label: "P3", x: 420, y: 296, radius: 22, pigmentId: "pigment_green", initialCharge: 50, railId: "rail_mid", connections: ["P1", "P5"] }),
        Object.freeze({ id: "P4", label: "P4", x: 860, y: 296, radius: 22, pigmentId: "pigment_violet", initialCharge: 75, railId: "rail_mid", connections: ["P2", "P6"] }),
        Object.freeze({ id: "P5", label: "P5", x: 420, y: 392, radius: 22, pigmentId: "pigment_violet", initialCharge: 60, railId: "rail_bottom", connections: ["P3", "P6"] }),
        Object.freeze({ id: "P6", label: "P6", x: 860, y: 392, radius: 22, pigmentId: "pigment_green", initialCharge: 60, railId: "rail_bottom", connections: ["P4", "P5"] }),
      ]),
      rails: Object.freeze([
        Object.freeze({ id: "rail_top", label: "Top Rail", y: 200 }),
        Object.freeze({ id: "rail_mid", label: "Mid Rail", y: 296 }),
        Object.freeze({ id: "rail_bottom", label: "Bottom Rail", y: 392 }),
      ]),
      bridgeTargets: Object.freeze({
        B1: Object.freeze({ targetAlignment: 0.1, targetWidth: 16, widthTolerance: 3.5, alignmentTolerance: 0.22, connectedNodeIds: ["P1", "P2"], connectedRailIds: ["rail_top"] }),
        B2: Object.freeze({ targetAlignment: -0.1, targetWidth: 16, widthTolerance: 3.5, alignmentTolerance: 0.22, connectedNodeIds: ["P5", "P6"], connectedRailIds: ["rail_bottom"] }),
        B3: Object.freeze({ targetAlignment: 0, targetWidth: 16, widthTolerance: 3.5, alignmentTolerance: 0.22, connectedNodeIds: ["P1", "P2", "P3", "P4", "P5", "P6"], connectedRailIds: ["rail_top", "rail_mid", "rail_bottom"] }),
      }),
      marbleStarts: Object.freeze([
        Object.freeze({ id: "S1", label: "S1", x: 256, y: 200, radius: 26 }),
        Object.freeze({ id: "S2", label: "S2", x: 256, y: 392, radius: 26 }),
      ]),
      destinations: Object.freeze([
        Object.freeze({ id: "D1", label: "D1", x: 1024, y: 200, radius: 28 }),
        Object.freeze({ id: "D2", label: "D2", x: 1024, y: 392, radius: 28 }),
      ]),
      predatorTiming: Object.freeze({ hidden: 1.9, watching: 1.5, warning: 1.0, active: 1.9, dangerRate: 28 }),
      ambientDangerRate: 2.8,
      dangerThreshold: 100,
      hints: Object.freeze([
        "Warning: Top (25%) & Bottom (60%) rails have duplicate charges — sequence adjustments carefully!",
        "Resolve all rail conflicts and align bridges B1, B2 & B3 within tolerance.",
        "Watch frequent predator eye warnings while delivering M1 & M2.",
      ]),
      completion: Object.freeze({ requiredDeliveredMarbles: 2, requireValidRails: true, requireValidRoute: true }),
    }),

    Object.freeze({
      id: "level_4",
      number: 4,
      name: "Apex Sanctuary",
      nodes: Object.freeze([
        Object.freeze({ id: "P1", label: "P1", x: 420, y: 200, radius: 22, pigmentId: "pigment_violet", initialCharge: 15, railId: "rail_top", connections: ["P2", "P3"] }),
        Object.freeze({ id: "P2", label: "P2", x: 860, y: 200, radius: 22, pigmentId: "pigment_green", initialCharge: 55, railId: "rail_top", connections: ["P1", "P4"] }),
        Object.freeze({ id: "P3", label: "P3", x: 420, y: 296, radius: 22, pigmentId: "pigment_yellow", initialCharge: 35, railId: "rail_mid", connections: ["P1", "P4", "P5"] }),
        Object.freeze({ id: "P4", label: "P4", x: 860, y: 296, radius: 22, pigmentId: "pigment_blue", initialCharge: 70, railId: "rail_mid", connections: ["P2", "P3", "P6"] }),
        Object.freeze({ id: "P5", label: "P5", x: 420, y: 392, radius: 22, pigmentId: "pigment_blue", initialCharge: 45, railId: "rail_bottom", connections: ["P3", "P6"] }),
        Object.freeze({ id: "P6", label: "P6", x: 860, y: 392, radius: 22, pigmentId: "pigment_yellow", initialCharge: 90, railId: "rail_bottom", connections: ["P4", "P5"] }),
      ]),
      rails: Object.freeze([
        Object.freeze({ id: "rail_top", label: "Top Rail", y: 200 }),
        Object.freeze({ id: "rail_mid", label: "Mid Rail", y: 296 }),
        Object.freeze({ id: "rail_bottom", label: "Bottom Rail", y: 392 }),
      ]),
      bridgeTargets: Object.freeze({
        B1: Object.freeze({ targetAlignment: 0, targetWidth: 16, widthTolerance: 3, alignmentTolerance: 0.2, connectedNodeIds: ["P1", "P2"], connectedRailIds: ["rail_top"] }),
        B2: Object.freeze({ targetAlignment: 0, targetWidth: 16, widthTolerance: 3, alignmentTolerance: 0.2, connectedNodeIds: ["P5", "P6"], connectedRailIds: ["rail_bottom"] }),
        B3: Object.freeze({ targetAlignment: 0, targetWidth: 16, widthTolerance: 3, alignmentTolerance: 0.2, connectedNodeIds: ["P1", "P2", "P3", "P4", "P5", "P6"], connectedRailIds: ["rail_top", "rail_mid", "rail_bottom"] }),
      }),
      marbleStarts: Object.freeze([
        Object.freeze({ id: "S1", label: "S1", x: 256, y: 200, radius: 26 }),
        Object.freeze({ id: "S2", label: "S2", x: 256, y: 392, radius: 26 }),
      ]),
      destinations: Object.freeze([
        Object.freeze({ id: "D1", label: "D1", x: 1024, y: 200, radius: 28 }),
        Object.freeze({ id: "D2", label: "D2", x: 1024, y: 392, radius: 28 }),
      ]),
      predatorTiming: Object.freeze({ hidden: 2.2, watching: 1.5, warning: 0.8, active: 1.2, dangerRate: 18 }),
      ambientDangerRate: 2.0,
      dangerThreshold: 100,
      hints: Object.freeze([
        "Finale: Maintain strict charge uniqueness across all 3 interconnected rails.",
        "Align bridges B1, B2 & B3 tightly before the predator warning window closes.",
        "Deliver both marbles (M1 & M2) to claim overall victory!",
      ]),
      completion: Object.freeze({ requiredDeliveredMarbles: 2, requireValidRails: true, requireValidRoute: true }),
    }),
  ]);

  function getLevelConfig(levelNumber) {
    const idx = Math.min(Math.max(Math.round(Number(levelNumber) || 1), 1), LEVEL_CONFIGS.length) - 1;
    return LEVEL_CONFIGS[idx];
  }

  function getAllLevels() {
    return LEVEL_CONFIGS;
  }

  /**
   * Data-driven level loader. Initializes nodes, rails, bridges, routes,
   * marbles, predators, danger threshold, and completion conditions from
   * LEVEL_CONFIGS without hardcoded per-level gameplay branches.
   */
  function loadLevel(levelNumber, layout) {
    const cfg = getLevelConfig(levelNumber);

    const nodes = CM.pigments
      ? CM.pigments.createNodesFromLayout(cfg.nodes)
      : [];

    const rails = CM.rails
      ? CM.rails.createRailsForNodes(nodes, cfg.rails)
      : [];

    const bridgeSpecs = (layout && Array.isArray(layout.bridges) ? layout.bridges : [])
      .filter((b) => !Array.isArray(cfg.activeBridgeIds) || cfg.activeBridgeIds.includes(b.id))
      .map((b) => {
        const override = cfg.bridgeTargets && cfg.bridgeTargets[b.id] ? cfg.bridgeTargets[b.id] : {};
        return { ...b, ...override };
      });
    const bridges = CM.bridges
      ? CM.bridges.createBridgesFromLayout(bridgeSpecs)
      : [];

    const routeLayout = {
      marbleStarts: cfg.marbleStarts,
      destinations: cfg.destinations,
      bridges,
    };
    const routes = CM.routes
      ? CM.routes.createRoutesFromLayout(routeLayout)
      : [];

    const marbles = CM.marbles
      ? CM.marbles.createMarblesFromLayout(cfg.marbleStarts, cfg.destinations)
      : [];

    const predators = CM.predators && layout && Array.isArray(layout.predatorEyes)
      ? layout.predatorEyes.map((eye, idx) =>
          CM.predators.createPredatorEye({ ...eye, phaseOffset: idx * 1.1 }, cfg.predatorTiming)
        )
      : [];

    return {
      config: cfg,
      nodes,
      rails,
      bridges,
      routes,
      marbles,
      predators,
      dangerThreshold: cfg.dangerThreshold,
      ambientDangerRate: cfg.ambientDangerRate,
      targetMarbles: cfg.completion.requiredDeliveredMarbles,
      completion: { ...cfg.completion },
    };
  }

  CM.LEVEL_CONFIGS = LEVEL_CONFIGS;
  CM.levels = Object.freeze({
    LIST: LEVEL_CONFIGS,
    getAllLevels,
    getLevelConfig,
    loadLevel,
  });
})(window);
