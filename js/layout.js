(function (global) {
  "use strict";

  const CM = (global.ChameleonMicrometer = global.ChameleonMicrometer || {});

  /**
   * Builds pure logical-coordinate puzzle layout data from the active playArea.
   * Contains NO Canvas/DOM drawing code so layout data stays strictly separated
   * from rendering and resizes uniformly without distortion.
   */
  function createPuzzleLayout(playArea) {
    const left = playArea.left;
    const top = playArea.top;
    const w = playArea.width;
    const h = playArea.height;

    const pad = Math.round(w * 0.025);                 // 24 @ 960px
    const microGap = Math.round(h * 0.0286);           // 16 @ 560px
    const microHeight = Math.round(h * 0.2);           // 112 @ 560px

    const networkArea = Object.freeze({
      x: left + pad,                                   // 184
      y: top + pad,                                    // 104
      width: w - pad * 2,                              // 912
      height: h - pad * 2 - microGap - microHeight,    // 384
    });

    const netLeft = networkArea.x;
    const netTop = networkArea.y;
    const netRight = netLeft + networkArea.width;
    const netBottom = netTop + networkArea.height;
    const netW = networkArea.width;
    const netH = networkArea.height;
    const centerX = netLeft + netW / 2;                // 640
    const centerY = netTop + netH / 2;                 // 296

    const laneTopY = netTop + netH * 0.25;             // 200
    const laneBotY = netTop + netH * 0.75;             // 392

    const startX = netLeft + 72;                       // 256
    const destX = netRight - 72;                       // 1024
    const nodeLeftX = netLeft + netW * (264 / 912);    // 448
    const nodeRightX = netRight - netW * (264 / 912);  // 832

    const startR = 26;
    const destR = 28;
    const nodeR = 24;
    const railWidth = 28;
    const bridgeThickness = 16;
    const bridgeSpanW = 140;
    const bridgeLeftX = centerX - bridgeSpanW / 2;     // 570
    const bridgeRightX = centerX + bridgeSpanW / 2;    // 710

    const marbleStarts = Object.freeze([
      Object.freeze({ id: "S1", label: "S1", x: startX, y: laneTopY, radius: startR }),
      Object.freeze({ id: "S2", label: "S2", x: startX, y: laneBotY, radius: startR }),
    ]);

    const destinations = Object.freeze([
      Object.freeze({ id: "D1", label: "D1", x: destX, y: laneTopY, radius: destR }),
      Object.freeze({ id: "D2", label: "D2", x: destX, y: laneBotY, radius: destR }),
    ]);

    const pigmentNodes = Object.freeze([
      Object.freeze({
        id: "P1",
        label: "P1",
        x: nodeLeftX,
        y: laneTopY,
        radius: nodeR,
        pigmentId: "pigment_green",
        initialCharge: 0,
        railId: "rail_top",
        connections: Object.freeze(["P2", "P3"]),
      }),
      Object.freeze({
        id: "P2",
        label: "P2",
        x: nodeRightX,
        y: laneTopY,
        radius: nodeR,
        pigmentId: "pigment_blue",
        initialCharge: 25,
        railId: "rail_top",
        connections: Object.freeze(["P1", "P4"]),
      }),
      Object.freeze({
        id: "P3",
        label: "P3",
        x: nodeLeftX,
        y: laneBotY,
        radius: nodeR,
        pigmentId: "pigment_yellow",
        initialCharge: 50,
        railId: "rail_bottom",
        connections: Object.freeze(["P1", "P4"]),
      }),
      Object.freeze({
        id: "P4",
        label: "P4",
        x: nodeRightX,
        y: laneBotY,
        radius: nodeR,
        pigmentId: "pigment_violet",
        initialCharge: 75,
        railId: "rail_bottom",
        connections: Object.freeze(["P2", "P3"]),
      }),
    ]);

    const rails = Object.freeze([
      Object.freeze({ id: "R1", label: "R1", x1: startX + startR, y1: laneTopY, x2: nodeLeftX - nodeR, y2: laneTopY, width: railWidth }),
      Object.freeze({ id: "R2a", label: "R2", x1: nodeLeftX + nodeR, y1: laneTopY, x2: bridgeLeftX, y2: laneTopY, width: railWidth }),
      Object.freeze({ id: "R2b", label: "R2", x1: bridgeRightX, y1: laneTopY, x2: nodeRightX - nodeR, y2: laneTopY, width: railWidth }),
      Object.freeze({ id: "R3", label: "R3", x1: nodeRightX + nodeR, y1: laneTopY, x2: destX - destR, y2: laneTopY, width: railWidth }),
      Object.freeze({ id: "R4", label: "R4", x1: startX + startR, y1: laneBotY, x2: nodeLeftX - nodeR, y2: laneBotY, width: railWidth }),
      Object.freeze({ id: "R5a", label: "R5", x1: nodeLeftX + nodeR, y1: laneBotY, x2: bridgeLeftX, y2: laneBotY, width: railWidth }),
      Object.freeze({ id: "R5b", label: "R5", x1: bridgeRightX, y1: laneBotY, x2: nodeRightX - nodeR, y2: laneBotY, width: railWidth }),
      Object.freeze({ id: "R6", label: "R6", x1: nodeRightX + nodeR, y1: laneBotY, x2: destX - destR, y2: laneBotY, width: railWidth }),
    ]);

    const bridges = Object.freeze([
      Object.freeze({
        id: "B1",
        label: "B1",
        orientation: "horizontal",
        x: bridgeLeftX,
        y: laneTopY - bridgeThickness / 2,
        width: bridgeSpanW,
        height: bridgeThickness,
      }),
      Object.freeze({
        id: "B2",
        label: "B2",
        orientation: "horizontal",
        x: bridgeLeftX,
        y: laneBotY - bridgeThickness / 2,
        width: bridgeSpanW,
        height: bridgeThickness,
      }),
      Object.freeze({
        id: "B3",
        label: "B3",
        orientation: "vertical",
        x: centerX - bridgeThickness / 2,
        y: laneTopY + bridgeThickness / 2,
        width: bridgeThickness,
        height: laneBotY - laneTopY - bridgeThickness,
      }),
    ]);

    const predatorEyes = Object.freeze([
      Object.freeze({
        id: "E1",
        label: "E1",
        x: (nodeLeftX + centerX) / 2, // 544
        y: centerY,                   // 296
        rx: 28,
        ry: 14,
      }),
      Object.freeze({
        id: "E2",
        label: "E2",
        x: (nodeRightX + centerX) / 2, // 736
        y: centerY,                    // 296
        rx: 28,
        ry: 14,
      }),
    ]);

    const microY = netBottom + microGap; // 504
    const microX = netLeft;              // 184
    const microW = netW;                 // 912

    const micrometer = Object.freeze({
      x: microX,
      y: microY,
      width: microW,
      height: microHeight,
      readout: Object.freeze({
        x: microX + 24,
        y: microY + 20,
        width: 164,
        height: microHeight - 40,
      }),
      track: Object.freeze({
        x: microX + 212,
        y: microY + 28,
        width: microW - 348,
        height: microHeight - 56,
      }),
      handle: Object.freeze({
        x: microX + microW - 112,
        y: microY + 16,
        width: 88,
        height: microHeight - 32,
      }),
    });

    const legend = Object.freeze([
      Object.freeze({ label: "Start", colorKey: "markerStart" }),
      Object.freeze({ label: "Destination", colorKey: "markerDest" }),
      Object.freeze({ label: "Pigment Node", colorKey: "markerNode" }),
      Object.freeze({ label: "Rail", colorKey: "markerRail" }),
      Object.freeze({ label: "Bridge", colorKey: "markerBridge" }),
      Object.freeze({ label: "Predator Eye", colorKey: "markerEye" }),
      Object.freeze({ label: "Micrometer", colorKey: "markerMicro" }),
    ]);

    return Object.freeze({
      playArea: Object.freeze({ left, top, width: w, height: h, right: left + w, bottom: top + h }),
      networkArea,
      marbleStarts,
      destinations,
      pigmentNodes,
      rails,
      bridges,
      predatorEyes,
      micrometer,
      legend,
    });
  }

  CM.createPuzzleLayout = createPuzzleLayout;
})(window);
