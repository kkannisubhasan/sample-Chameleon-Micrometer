(function (global) {
  "use strict";

  const CM = (global.ChameleonMicrometer = global.ChameleonMicrometer || {});

  /**
   * Pure data/logic module for Chameleon Micrometer rail objects and
   * rail-level charge uniqueness validation. Zero DOM/Canvas code.
   */

  function createRail(spec) {
    const input = spec || {};
    const id = typeof input.id === "string" && input.id.trim() ? input.id.trim() : "rail";
    const label = typeof input.label === "string" && input.label.trim() ? input.label.trim() : id;
    const nodeIds = Array.isArray(input.nodeIds)
      ? [...new Set(input.nodeIds.filter((nid) => typeof nid === "string" && nid.trim()))]
      : [];

    return {
      id,
      label,
      y: Number.isFinite(input.y) ? input.y : 0,
      x1: Number.isFinite(input.x1) ? input.x1 : 0,
      x2: Number.isFinite(input.x2) ? input.x2 : 0,
      width: Number.isFinite(input.width) && input.width > 0 ? input.width : 28,
      nodeIds,
    };
  }

  /**
   * Builds logical rail objects (`rail_top`, `rail_bottom`, ...) and assigns
   * every occupying node's ID into the matching rail's `nodeIds`.
   */
  function createRailsForNodes(nodes, specs) {
    const railMap = new Map();

    if (Array.isArray(specs)) {
      for (const spec of specs) {
        const rail = createRail(spec);
        railMap.set(rail.id, rail);
      }
    }

    if (Array.isArray(nodes)) {
      for (const node of nodes) {
        if (!node || typeof node.railId !== "string" || !node.railId.trim()) {
          continue;
        }
        const rid = node.railId.trim();
        if (!railMap.has(rid)) {
          railMap.set(
            rid,
            createRail({
              id: rid,
              label: rid.replace(/_/g, " ").toUpperCase(),
              y: node.y,
            })
          );
        }
        const rail = railMap.get(rid);
        if (!rail.nodeIds.includes(node.id)) {
          rail.nodeIds.push(node.id);
        }
      }
    }

    return [...railMap.values()];
  }

  /**
   * Synchronizes every rail's `nodeIds` list from the current node collection.
   */
  function syncRailOccupancy(rails, nodes) {
    if (!Array.isArray(rails)) {
      return [];
    }
    const byRail = new Map();
    if (Array.isArray(nodes)) {
      for (const node of nodes) {
        if (!node || typeof node.railId !== "string" || !node.railId.trim()) {
          continue;
        }
        const rid = node.railId.trim();
        if (!byRail.has(rid)) {
          byRail.set(rid, []);
        }
        byRail.get(rid).push(node.id);
      }
    }
    for (const rail of rails) {
      rail.nodeIds = byRail.has(rail.id) ? [...byRail.get(rail.id)] : [];
    }
    return rails;
  }

  /**
   * Single reusable rail validation function.
   * Rejects any rail containing two or more nodes with identical charge states.
   *
   * - Empty rail (0 nodes) -> valid
   * - Single-node rail (1 node) -> valid
   * - Multi-node rail (2+ nodes) -> valid iff all occupying nodes have distinct charges
   */
  function validateRailChargeUniqueness(rail, nodes) {
    const railId = rail && typeof rail.id === "string" ? rail.id : "unknown_rail";
    const occupying = [];

    if (Array.isArray(nodes) && rail) {
      const idSet = new Set(Array.isArray(rail.nodeIds) ? rail.nodeIds : []);
      for (const node of nodes) {
        if (!node || typeof node.id !== "string") {
          continue;
        }
        const matchesRail = idSet.has(node.id) || (idSet.size === 0 && node.railId === railId);
        if (matchesRail) {
          occupying.push(node);
        }
      }
    }

    if (occupying.length <= 1) {
      return {
        valid: true,
        railId,
        nodeIds: occupying.map((n) => n.id),
        conflictingNodeIds: [],
        duplicateCharges: [],
        message: "ok",
      };
    }

    const byCharge = new Map();
    for (const node of occupying) {
      const chargeKey = Number.isFinite(node.charge) ? node.charge : String(node.charge);
      if (!byCharge.has(chargeKey)) {
        byCharge.set(chargeKey, []);
      }
      byCharge.get(chargeKey).push(node.id);
    }

    const conflictingNodeIds = [];
    const duplicateCharges = [];

    for (const [chargeValue, ids] of byCharge.entries()) {
      if (ids.length >= 2) {
        duplicateCharges.push({ charge: chargeValue, nodeIds: [...ids] });
        for (const id of ids) {
          if (!conflictingNodeIds.includes(id)) {
            conflictingNodeIds.push(id);
          }
        }
      }
    }

    const valid = conflictingNodeIds.length === 0;
    return {
      valid,
      railId,
      nodeIds: occupying.map((n) => n.id),
      conflictingNodeIds,
      duplicateCharges,
      message: valid
        ? "ok"
        : `Rail "${railId}" has duplicate charge state(s): ${duplicateCharges.map((d) => d.charge).join(", ")}`,
    };
  }

  /**
   * Runs validateRailChargeUniqueness across all rails and aggregates conflicts.
   */
  function validateAllRails(rails, nodes) {
    const railResults = [];
    const conflictingRailIds = [];
    const conflictingNodeIds = [];
    const seenNodeConflicts = new Set();

    if (Array.isArray(rails)) {
      for (const rail of rails) {
        const res = validateRailChargeUniqueness(rail, nodes);
        railResults.push(res);
        if (!res.valid) {
          conflictingRailIds.push(res.railId);
          for (const nid of res.conflictingNodeIds) {
            if (!seenNodeConflicts.has(nid)) {
              seenNodeConflicts.add(nid);
              conflictingNodeIds.push(nid);
            }
          }
        }
      }
    }

    return {
      valid: conflictingRailIds.length === 0,
      railResults,
      conflictingRailIds,
      conflictingNodeIds,
    };
  }

  /**
   * Checks whether placing `node` onto `rail` would keep the rail valid.
   */
  function canPlaceNodeOnRail(rail, node, nodes) {
    if (!rail || !node) {
      return { valid: false, reason: "missing-rail-or-node" };
    }
    const baseNodes = Array.isArray(nodes)
      ? nodes.filter((n) => n && n.id !== node.id)
      : [];
    const candidateNode = { ...node, railId: rail.id };
    const candidateRail = {
      ...rail,
      nodeIds: [...new Set([...(rail.nodeIds || []), node.id])],
    };
    const result = validateRailChargeUniqueness(candidateRail, [...baseNodes, candidateNode]);
    return {
      ...result,
      reason: result.valid ? "ok" : "duplicate-charge-on-rail",
    };
  }

  /**
   * Guard for preventing confirmation when any rail is in an invalid conflict state.
   */
  function canConfirmRailState(rails, nodes) {
    const summary = validateAllRails(rails, nodes);
    return {
      ...summary,
      reason: summary.valid ? "ok" : "rail-charge-conflict",
    };
  }

  CM.rails = Object.freeze({
    createRail,
    createRailsForNodes,
    syncRailOccupancy,
    validateRailChargeUniqueness,
    validateAllRails,
    canPlaceNodeOnRail,
    canConfirmRailState,
  });
})(window);
