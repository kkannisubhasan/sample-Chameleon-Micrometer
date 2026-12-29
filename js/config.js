(function (global) {
  "use strict";

  const CM = (global.ChameleonMicrometer = global.ChameleonMicrometer || {});

  CM.CONFIG = Object.freeze({
    title: "Chameleon Micrometer",
    logicalWidth: 1280,
    logicalHeight: 720,
    maxDeltaSeconds: 0.05,
    ambientMoteCount: 28,
    screens: Object.freeze({
      TITLE: "title",
      STAGE: "stage",
    }),
    palette: Object.freeze({
      skyTop: "#14483a",
      skyMid: "#2c8a62",
      skyGlow: "#f5dc82",
      mistFar: "#1c5e48",
      mistMid: "#164d3b",
      foliageDark: "#0b2e23",
      foliageMid: "#18593f",
      foliageBright: "#3ea85e",
      foliageLime: "#9be053",
      vineDark: "#244f32",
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
      scaleTick: "rgba(255, 248, 232, 0.55)",
      clearingSurface: "rgba(11, 36, 29, 0.52)",
      clearingBorder: "rgba(167, 224, 85, 0.45)",
      creamText: "#fff8e8",
    }),
  });
})(window);
