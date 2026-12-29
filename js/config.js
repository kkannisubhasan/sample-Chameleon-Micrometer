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
    screens: Object.freeze({
      TITLE: "title",
      STAGE: "stage",
    }),
    palette: Object.freeze({
      letterboxFill: "#071713",
      skyTop: "#12423a",
      skyMid: "#1e7a5f",
      skyTeal: "#156d6b",
      skyGlow: "#f5dc82",
      chromaticEmerald: "#23b26d",
      chromaticTeal: "#2dd4bf",
      chromaticLime: "#a7e055",
      chromaticGold: "#ffd45c",
      chromaticCoral: "#ff6b6b",
      chromaticOrchid: "#b37dff",
      mistFar: "#165446",
      mistMid: "#114338",
      foliageDark: "#09261f",
      foliageMid: "#16533c",
      foliageBright: "#38aa61",
      foliageLime: "#9be053",
      vineDark: "#1d4a34",
      branchMain: "#4d3524",
      branchHighlight: "#7a5436",
      chameleonBody: "#2dd4bf",
      chameleonStripe: "#a7e055",
      chameleonBelly: "#fef08a",
      chameleonCrest: "#ff8c42",
      blossomCoral: "#ff6b6b",
      blossomGold: "#ffd45c",
      blossomViolet: "#c084fc",
      scaleGold: "rgba(255, 212, 92, 0.72)",
      scaleTick: "rgba(255, 248, 232, 0.52)",
      boundaryOuter: "rgba(255, 212, 92, 0.42)",
      playAreaBorder: "rgba(255, 212, 92, 0.72)",
      playAreaGlow: "rgba(45, 212, 191, 0.28)",
      playAreaGrid: "rgba(255, 248, 232, 0.08)",
      creamText: "#fff8e8",
      creamMuted: "rgba(255, 248, 232, 0.74)",
    }),
  });
})(window);
