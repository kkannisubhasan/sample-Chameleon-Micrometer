(function (global) {
  "use strict";

  const CM = (global.ChameleonMicrometer = global.ChameleonMicrometer || {});

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  const BRIDGE_STATUS = Object.freeze({
    VALID: "valid",
    MISALIGNED: "misaligned",
    BLOCKED: "blocked",
  });

  const DEFAULT_BRIDGE_LINKS = Object.freeze({
    B1: Object.freeze({ connectedNodeIds: ["P1", "P2"], connectedRailIds: ["rail_top"] }),
    B2: Object.freeze({ connectedNodeIds: ["P3", "P4"], connectedRailIds: ["rail_bottom"] }),
    B3: Object.freeze({ connectedNodeIds: ["P1", "P2", "P3", "P4"], connectedRailIds: ["rail_top", "rail_bottom"] }),
  });

  /**
   * Creates a reusable narrow vine bridge object with endpoints, width limits,
   * alignment, connected nodes/rails, and explicit calibration/traversability status.
   * Zero DOM/Canvas code.
   */
  function createBridge(spec) {
    const input = spec || {};
    const id = typeof input.id === "string" && input.id.trim() ? input.id.trim() : "bridge";
    const orientation = input.orientation === "vertical" ? "vertical" : "horizontal";
    const x = Number.isFinite(input.x) ? input.x : 0;
    const y = Number.isFinite(input.y) ? input.y : 0;
    const width = Number.isFinite(input.width) ? input.width : 120;
    const height = Number.isFinite(input.height) ? input.height : 16;

    const endpoints = input.endpoints || (
      orientation === "horizontal"
        ? {
            start: { x, y: y + height / 2 },
            end: { x: x + width, y: y + height / 2 },
          }
        : {
            start: { x: x + width / 2, y },
            end: { x: x + width / 2, y: y + height },
          }
    );

    const minWidth = Number.isFinite(input.minWidth) ? input.minWidth : 10;
    const maxWidth = Number.isFinite(input.maxWidth) ? input.maxWidth : 24;
    const targetWidth = Number.isFinite(input.targetWidth) ? clamp(input.targetWidth, minWidth, maxWidth) : 16;
    const currentWidth = Number.isFinite(input.bridgeWidth) ? clamp(input.bridgeWidth, minWidth, maxWidth) : targetWidth;

    const links = DEFAULT_BRIDGE_LINKS[id] || { connectedNodeIds: [], connectedRailIds: [] };

    return {
      id,
      label: typeof input.label === "string" && input.label.trim() ? input.label.trim() : id,
      orientation,
      x,
      y,
      width,
      height,
      endpoints: {
        start: { x: endpoints.start.x, y: endpoints.start.y },
        end: { x: endpoints.end.x, y: endpoints.end.y },
      },
      connectedNodeIds: Array.isArray(input.connectedNodeIds) ? [...input.connectedNodeIds] : [...links.connectedNodeIds],
      connectedRailIds: Array.isArray(input.connectedRailIds) ? [...input.connectedRailIds] : [...links.connectedRailIds],
      bridgeWidth: currentWidth,
      minWidth,
      maxWidth,
      targetWidth,
      widthTolerance: Number.isFinite(input.widthTolerance) ? input.widthTolerance : 4,
      alignment: Number.isFinite(input.alignment) ? clamp(input.alignment, -1, 1) : 0, // 0 = perfectly aligned
      targetAlignment: Number.isFinite(input.targetAlignment) ? clamp(input.targetAlignment, -1, 1) : 0,
      alignmentTolerance: Number.isFinite(input.alignmentTolerance) ? input.alignmentTolerance : 0.25,
      calibrationValue: Number.isFinite(input.calibrationValue) ? input.calibrationValue : 50,
      status: BRIDGE_STATUS.VALID,
      traversable: true,
    };
  }

  function createBridgesFromLayout(layoutBridges) {
    if (!Array.isArray(layoutBridges)) {
      return [];
    }
    return layoutBridges.map((spec) => createBridge(spec));
  }

  /**
   * Maps a confirmed micrometer calibration value (0..100) to bridge alignment
   * within [-1, 1] and bridge width within [minWidth, maxWidth].
   * Center calibration (50) aligns perfectly at 0 with target width 16.
   */
  function applyCalibrationToBridge(bridge, calibrationValue) {
    if (!bridge) {
      return null;
    }
    const cal = clamp(Number.isFinite(calibrationValue) ? calibrationValue : 0, 0, 100);
    const normalized = (cal - 50) / 50; // -1..+1
    const nextAlignment = Math.round(normalized * 100) / 100;
    const widthDelta = Math.abs(normalized) * (bridge.maxWidth - bridge.targetWidth);
    const nextWidth = clamp(
      Math.round((bridge.targetWidth + (normalized >= 0 ? widthDelta : -widthDelta)) * 10) / 10,
      bridge.minWidth,
      bridge.maxWidth
    );

    bridge.calibrationValue = cal;
    bridge.alignment = nextAlignment;
    bridge.bridgeWidth = nextWidth;
    return bridge;
  }

  /**
   * Evaluates a single bridge's calibration & rail validity.
   * A bridge is traversable ONLY when BOTH calibration AND connected rail rules are valid.
   */
  function evaluateBridgeState(bridge, railValidation) {
    if (!bridge) {
      return { status: BRIDGE_STATUS.BLOCKED, traversable: false, reason: "missing-bridge" };
    }

    const conflictingRails = new Set(
      railValidation && Array.isArray(railValidation.conflictingRailIds)
        ? railValidation.conflictingRailIds
        : []
    );

    const railBlocked = bridge.connectedRailIds.some((rid) => conflictingRails.has(rid));
    const alignmentOk = Math.abs(bridge.alignment - bridge.targetAlignment) <= bridge.alignmentTolerance;
    const widthOk = Math.abs(bridge.bridgeWidth - bridge.targetWidth) <= bridge.widthTolerance;
    const calibrationValid = alignmentOk && widthOk;

    let status = BRIDGE_STATUS.VALID;
    let reason = "ok";
    if (railBlocked) {
      status = BRIDGE_STATUS.BLOCKED;
      reason = "connected-rail-invalid";
    } else if (!calibrationValid) {
      status = BRIDGE_STATUS.MISALIGNED;
      reason = !alignmentOk ? "misaligned" : "width-out-of-tolerance";
    }

    bridge.status = status;
    bridge.traversable = status === BRIDGE_STATUS.VALID;

    return {
      bridgeId: bridge.id,
      status,
      traversable: bridge.traversable,
      calibrationValid,
      railBlocked,
      alignmentOk,
      widthOk,
      reason,
    };
  }

  function evaluateAllBridges(bridges, railValidation) {
    if (!Array.isArray(bridges)) {
      return { allTraversable: true, results: [] };
    }
    const results = bridges.map((b) => evaluateBridgeState(b, railValidation));
    return {
      allTraversable: results.every((r) => r.traversable),
      results,
    };
  }

  CM.BRIDGE_STATUS = BRIDGE_STATUS;
  CM.bridges = Object.freeze({
    STATUS: BRIDGE_STATUS,
    createBridge,
    createBridgesFromLayout,
    applyCalibrationToBridge,
    evaluateBridgeState,
    evaluateAllBridges,
  });
})(window);
