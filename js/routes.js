(function (global) {
  "use strict";

  const CM = (global.ChameleonMicrometer = global.ChameleonMicrometer || {});

  /**
   * Pure route-connection module linking marble starts, bridge endpoints,
   * and destination zones. Supports single-bridge and multi-bridge chains
   * for multiple independent marbles in later levels. Zero DOM/Canvas code.
   */

  function createRoute(spec) {
    const input = spec || {};
    return {
      id: typeof input.id === "string" && input.id.trim() ? input.id.trim() : "route",
      startId: typeof input.startId === "string" ? input.startId : null,
      destinationId: typeof input.destinationId === "string" ? input.destinationId : null,
      bridgeIds: Array.isArray(input.bridgeIds) ? [...input.bridgeIds] : [],
      waypoints: Array.isArray(input.waypoints) ? input.waypoints.map((p) => ({ x: p.x, y: p.y })) : [],
      valid: false,
      blockedBridgeIds: [],
    };
  }

  /**
   * Builds default routes connecting each start (S1, S2, ...) through its
   * matching bridge endpoint chain (B1, B2, ...) to its destination (D1, D2, ...).
   */
  function createRoutesFromLayout(layout) {
    if (!layout || !Array.isArray(layout.marbleStarts) || !Array.isArray(layout.destinations)) {
      return [];
    }
    const bridges = Array.isArray(layout.bridges) ? layout.bridges : [];
    const routes = [];

    for (let i = 0; i < layout.marbleStarts.length; i += 1) {
      const start = layout.marbleStarts[i];
      const dest = layout.destinations[i] || null;
      const bridge = bridges.find((b) => b.orientation === "horizontal" && Math.abs((b.y + b.height / 2) - start.y) <= 24) || null;
      const bridgeIds = bridge ? [bridge.id] : [];
      const waypoints = [{ x: start.x, y: start.y }];

      if (bridge) {
        waypoints.push({ x: bridge.x, y: bridge.y + bridge.height / 2 });
        waypoints.push({ x: bridge.x + bridge.width, y: bridge.y + bridge.height / 2 });
      }
      if (dest) {
        waypoints.push({ x: dest.x, y: dest.y });
      }

      routes.push(
        createRoute({
          id: `route_${i + 1}`,
          startId: start.id,
          destinationId: dest ? dest.id : null,
          bridgeIds,
          waypoints,
        })
      );
    }

    return routes;
  }

  /**
   * Checks whether a marble can travel along `route` through currently
   * calibrated & valid bridges. Disconnected or non-traversable bridges fail.
   */
  function canTraverseRoute(route, bridges) {
    if (!route || !route.destinationId) {
      return { valid: false, blockedBridgeIds: [], reason: "missing-route-or-destination" };
    }
    if (!Array.isArray(route.bridgeIds) || route.bridgeIds.length === 0) {
      return { valid: false, blockedBridgeIds: [], reason: "disconnected-route" };
    }

    const byId = new Map();
    if (Array.isArray(bridges)) {
      for (const b of bridges) {
        if (b && b.id) {
          byId.set(b.id, b);
        }
      }
    }

    const blockedBridgeIds = [];
    for (const bid of route.bridgeIds) {
      const bridge = byId.get(bid);
      if (!bridge || bridge.traversable !== true) {
        blockedBridgeIds.push(bid);
      }
    }

    const valid = blockedBridgeIds.length === 0;
    route.valid = valid;
    route.blockedBridgeIds = blockedBridgeIds;

    return {
      routeId: route.id,
      valid,
      blockedBridgeIds,
      reason: valid ? "ok" : "bridge-invalid-or-disconnected",
    };
  }

  function evaluateAllRoutes(routes, bridges) {
    if (!Array.isArray(routes)) {
      return { allValid: false, results: [] };
    }
    const results = routes.map((r) => canTraverseRoute(r, bridges));
    return {
      allValid: results.every((r) => r.valid),
      results,
    };
  }

  function getRouteForMarble(routes, marble) {
    if (!Array.isArray(routes) || !marble) {
      return null;
    }
    return routes.find((r) => r.destinationId === marble.destinationId) || null;
  }

  CM.routes = Object.freeze({
    createRoute,
    createRoutesFromLayout,
    canTraverseRoute,
    evaluateAllRoutes,
    getRouteForMarble,
  });
})(window);
