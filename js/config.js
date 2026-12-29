(function (global) {
  "use strict";

  const CM = (global.ChameleonMicrometer = global.ChameleonMicrometer || {});

  const LOGICAL_WIDTH = 1280;
  const LOGICAL_HEIGHT = 720;

  // Centered single-screen play area inside the 16:9 (16x9 @ 80px) logical world
  const PLAY_AREA_WIDTH = 960;  // 12 cells @ 80px
  const PLAY_AREA_HEIGHT = 560; // 7 cells @ 80px
  const PLAY_AREA_X = (LOGICAL_WIDTH - PLAY_AREA_WIDTH) / 2;   // 160
  const PLAY_AREA_Y = (LOGICAL_HEIGHT - PLAY_AREA_HEIGHT) / 2; // 80

  // Reserved unobstructed regions inside the play area for upcoming puzzle phases
  const ZONE_INSET = 24;
  const INNER_X = PLAY_AREA_X + ZONE_INSET;                     // 184
  const INNER_WIDTH = PLAY_AREA_WIDTH - ZONE_INSET * 2;         // 912
  const BOARD_Y = PLAY_AREA_Y + ZONE_INSET;                     // 104
  const BOARD_HEIGHT = 384;                                     // 104..488
  const MICROMETER_GAP = 16;
  const MICROMETER_Y = BOARD_Y + BOARD_HEIGHT + MICROMETER_GAP; // 504
  const MICROMETER_HEIGHT = 112;                                // 504..616 (24px above bottom edge)

  CM.CONFIG = Object.freeze({
    title: "Chameleon Micrometer",
    logicalWidth: LOGICAL_WIDTH,
    logicalHeight: LOGICAL_HEIGHT,
    gridCellSize: 80,
    maxDeltaSeconds: 0.05,
    ambientMoteCount: 30,
    worldBounds: Object.freeze({
      x: 0,
      y: 0,
      width: LOGICAL_WIDTH,
      height: LOGICAL_HEIGHT,
      left: 0,
      top: 0,
      right: LOGICAL_WIDTH,
      bottom: LOGICAL_HEIGHT,
    }),
    playArea: Object.freeze({
      x: PLAY_AREA_X,
      y: PLAY_AREA_Y,
      width: PLAY_AREA_WIDTH,
      height: PLAY_AREA_HEIGHT,
      left: PLAY_AREA_X,
      top: PLAY_AREA_Y,
      right: PLAY_AREA_X + PLAY_AREA_WIDTH,
      bottom: PLAY_AREA_Y + PLAY_AREA_HEIGHT,
      centerX: PLAY_AREA_X + PLAY_AREA_WIDTH / 2,
      centerY: PLAY_AREA_Y + PLAY_AREA_HEIGHT / 2,
      cornerRadius: 26,
    }),
    reservedZones: Object.freeze({
      board: Object.freeze({
        x: INNER_X,
        y: BOARD_Y,
        width: INNER_WIDTH,
        height: BOARD_HEIGHT,
        left: INNER_X,
        top: BOARD_Y,
        right: INNER_X + INNER_WIDTH,
        bottom: BOARD_Y + BOARD_HEIGHT,
      }),
      rails: Object.freeze({
        x: INNER_X + 128,
        y: BOARD_Y + 96,
        width: INNER_WIDTH - 256,
        height: 192,
      }),
      leftNodes: Object.freeze({
        x: INNER_X + 16,
        y: BOARD_Y + 28,
        width: 96,
        height: BOARD_HEIGHT - 56,
      }),
      rightNodes: Object.freeze({
        x: INNER_X + INNER_WIDTH - 112,
        y: BOARD_Y + 28,
        width: 96,
        height: BOARD_HEIGHT - 56,
      }),
      micrometer: Object.freeze({
        x: INNER_X,
        y: MICROMETER_Y,
        width: INNER_WIDTH,
        height: MICROMETER_HEIGHT,
        left: INNER_X,
        top: MICROMETER_Y,
        right: INNER_X + INNER_WIDTH,
        bottom: MICROMETER_Y + MICROMETER_HEIGHT,
      }),
    }),
    screens: Object.freeze({
      TITLE: "title",
      STAGE: "stage",
    }),
    palette: Object.freeze({
      letterboxFill: "#061511",
      skyTop: "#12453b",
      skyMid: "#1e7c60",
      skyLow: "#0f4235",
      skyGlow: "#f7e08a",
      hazeBand: "rgba(182, 232, 198, 0.08)",
      ridgeFar: "#1a5b4a",
      ridgeMid: "#144b3c",
      ridgeNear: "#0f3b2f",
      silhouetteFar: "rgba(22, 82, 66, 0.62)",
      silhouetteMid: "rgba(15, 62, 48, 0.78)",
      foliageDark: "#09271f",
      foliageDeep: "#103c2f",
      foliageMid: "#1a5c42",
      foliageBright: "#34a45e",
      foliageEmerald: "#23b26d",
      foliageLime: "#9be053",
      foliageVeinLight: "rgba(195, 240, 130, 0.34)",
      foliageVeinSoft: "rgba(255, 248, 232, 0.22)",
      vineDark: "#1a4630",
      vineMid: "#296944",
      vineLeaf: "#55be6b",
      branchDark: "#3b261a",
      branchMain: "#523624",
      branchHighlight: "#865d3d",
      branchMoss: "#4ea854",
      chameleonBody: "#2dd4bf",
      chameleonStripe: "#a7e055",
      chameleonBelly: "#fef08a",
      chameleonCrest: "#ff8c42",
      blossomCoral: "#ff6b6b",
      blossomGold: "#ffd45c",
      blossomViolet: "#c084fc",
      scaleGold: "rgba(255, 212, 92, 0.74)",
      scaleTick: "rgba(255, 248, 232, 0.50)",
      boundaryOuter: "rgba(255, 212, 92, 0.38)",
      playAreaBorder: "rgba(255, 212, 92, 0.76)",
      playAreaGlow: "rgba(45, 212, 191, 0.24)",
      playAreaGrid: "rgba(255, 248, 232, 0.065)",
      zoneStroke: "rgba(167, 224, 85, 0.22)",
      zoneRailTint: "rgba(45, 212, 191, 0.045)",
      zoneMicroTint: "rgba(255, 212, 92, 0.055)",
      zoneMicroBorder: "rgba(255, 212, 92, 0.32)",
      zoneLabel: "rgba(255, 248, 232, 0.42)",
      creamText: "#fff8e8",
      creamMuted: "rgba(255, 248, 232, 0.72)",
    }),
  });
})(window);
