(function (global) {
  "use strict";

  const CM = (global.ChameleonMicrometer = global.ChameleonMicrometer || {});

  /**
   * Canonical pigment identities.
   *
   * IMPORTANT: Pigment identity (`pigmentId` / `displayColor`) and numeric node
   * `charge` are STRICTLY SEPARATE concepts in Chameleon Micrometer.
   * Two nodes may share the same pigment with different charges, or share the
   * same charge with different pigments. Never derive charge from colour or
   * colour from charge unless an explicit mapping table is supplied by the caller.
   */
  const PIGMENT_LIST = Object.freeze([
    Object.freeze({
      id: "pigment_green",
      key: "green",
      name: "Green",
      code: "G",
      index: 0,
      displayColor: "#38d36f",
      color: "#38d36f",
      glowColor: "rgba(56, 211, 111, 0.36)",
    }),
    Object.freeze({
      id: "pigment_blue",
      key: "blue",
      name: "Blue",
      code: "B",
      index: 1,
      displayColor: "#38bdf8",
      color: "#38bdf8",
      glowColor: "rgba(56, 189, 248, 0.36)",
    }),
    Object.freeze({
      id: "pigment_yellow",
      key: "yellow",
      name: "Yellow",
      code: "Y",
      index: 2,
      displayColor: "#facc15",
      color: "#facc15",
      glowColor: "rgba(250, 204, 21, 0.36)",
    }),
    Object.freeze({
      id: "pigment_violet",
      key: "violet",
      name: "Violet",
      code: "V",
      index: 3,
      displayColor: "#c084fc",
      color: "#c084fc",
      glowColor: "rgba(192, 132, 252, 0.36)",
    }),
  ]);

  const PIGMENT_BY_ID = Object.freeze(
    PIGMENT_LIST.reduce((acc, p) => {
      acc[p.id] = p;
      return acc;
    }, {})
  );

  const PIGMENT_BY_KEY = Object.freeze(
    PIGMENT_LIST.reduce((acc, p) => {
      acc[p.key] = p;
      return acc;
    }, {})
  );

  /**
   * Explicit default pigment shift mapping (clockwise +1, counter-clockwise -1):
   *   pigment_green  --(+1)--> pigment_blue
   *   pigment_blue   --(+1)--> pigment_yellow
   *   pigment_yellow --(+1)--> pigment_violet
   *   pigment_violet --(+1)--> pigment_green
   *
   * Negative steps follow the explicit `prev` edge.
   */
  const DEFAULT_PIGMENT_SHIFT_MAP = Object.freeze({
    pigment_green: Object.freeze({ next: "pigment_blue", prev: "pigment_violet" }),
    pigment_blue: Object.freeze({ next: "pigment_yellow", prev: "pigment_green" }),
    pigment_yellow: Object.freeze({ next: "pigment_violet", prev: "pigment_blue" }),
    pigment_violet: Object.freeze({ next: "pigment_green", prev: "pigment_yellow" }),
  });

  const DEFAULT_PIGMENT_CYCLE = Object.freeze(PIGMENT_LIST.map((p) => p.id));

  /**
   * Explicit default charge rules (independent from pigment colour):
   *   - `charge` is always a finite scalar inside [minCharge, maxCharge].
   *   - Default update modes: "add", "subtract", "set", "reset".
   *   - `byPigmentDelta` is null by default so changing pigment NEVER alters
   *     charge implicitly. Callers must pass an explicit table to opt in.
   */
  const DEFAULT_CHARGE_CONFIG = Object.freeze({
    minCharge: 0,
    maxCharge: 100,
    defaultCharge: 0,
    defaultStep: 25,
    clamp: true,
    allowDecimal: true,
    byPigmentDelta: null,
  });

  /**
   * Explicit dual-channel adjustment mapping (used when applying a confirmed
   * micrometer adjustment to a node).
   *
   *   adjustment = { pigmentId, stepDelta, calibrationValue }
   *
   * Channels are configured independently:
   *   - `pigmentAction`: "none" | "shift" | "set"   (default: "shift")
   *   - `chargeAction`:  "none" | "add" | "set" | "by_mapping"  (default: "none")
   *   - `chargeDeltaByPigment`: explicit lookup table when chargeAction === "by_mapping"
   *     e.g. { pigment_green: +10, pigment_blue: +5, pigment_yellow: -5, pigment_violet: +15 }
   *   - `chargeAmount`: explicit numeric delta/value when chargeAction === "add" | "set"
   *
   * Because `chargeAction` defaults to "none", shifting or setting pigment colour
   * will NOT mutate charge unless the caller explicitly configures it.
   */
  const DEFAULT_ADJUSTMENT_MAPPING = Object.freeze({
    pigmentAction: "shift",
    chargeAction: "none",
    chargeAmount: 0,
    chargeDeltaByPigment: Object.freeze({
      pigment_green: 0,
      pigment_blue: 0,
      pigment_yellow: 0,
      pigment_violet: 0,
    }),
  });

  function resolvePigmentId(idOrKey) {
    if (typeof idOrKey !== "string") {
      return null;
    }
    const trimmed = idOrKey.trim();
    if (Object.prototype.hasOwnProperty.call(PIGMENT_BY_ID, trimmed)) {
      return trimmed;
    }
    const lower = trimmed.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(PIGMENT_BY_KEY, lower)) {
      return PIGMENT_BY_KEY[lower].id;
    }
    if (Object.prototype.hasOwnProperty.call(PIGMENT_BY_ID, lower)) {
      return lower;
    }
    return null;
  }

  function getPigmentList() {
    return PIGMENT_LIST.map((p) => ({ ...p }));
  }

  function getPigmentById(idOrKey) {
    const resolved = resolvePigmentId(idOrKey);
    return resolved ? { ...PIGMENT_BY_ID[resolved] } : null;
  }

  function isValidPigmentId(id) {
    return typeof id === "string" && Object.prototype.hasOwnProperty.call(PIGMENT_BY_ID, id);
  }

  function clampNumber(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function formatChargeValue(value, allowDecimal) {
    if (!allowDecimal) {
      return Math.round(value);
    }
    return Math.round(value * 100) / 100;
  }

  /* ------------------------------------------------------------------------ */
  /* Node factory                                                             */
  /* ------------------------------------------------------------------------ */

  /**
   * Creates a node with strictly separated `pigmentId` and `charge` properties.
   */
  function createNode(spec, options) {
    const input = spec || {};
    const opts = options || {};
    const minCharge = Number.isFinite(input.minCharge)
      ? input.minCharge
      : Number.isFinite(opts.minCharge)
        ? opts.minCharge
        : DEFAULT_CHARGE_CONFIG.minCharge;
    const maxCharge = Number.isFinite(input.maxCharge)
      ? input.maxCharge
      : Number.isFinite(opts.maxCharge)
        ? opts.maxCharge
        : DEFAULT_CHARGE_CONFIG.maxCharge;

    if (maxCharge < minCharge) {
      throw new RangeError(`Invalid charge bounds for node "${input.id}": maxCharge < minCharge.`);
    }

    const resolvedPigment =
      resolvePigmentId(input.pigmentId) ||
      resolvePigmentId(input.pigmentKey) ||
      resolvePigmentId(opts.defaultPigmentId) ||
      DEFAULT_PIGMENT_CYCLE[0];

    const rawCharge = Number.isFinite(input.charge)
      ? input.charge
      : Number.isFinite(input.initialCharge)
        ? input.initialCharge
        : Number.isFinite(opts.defaultCharge)
          ? opts.defaultCharge
          : DEFAULT_CHARGE_CONFIG.defaultCharge;

    const node = {
      id: typeof input.id === "string" && input.id.trim() ? input.id.trim() : "node",
      label: typeof input.label === "string" && input.label.trim() ? input.label.trim() : String(input.id || "node"),
      x: Number.isFinite(input.x) ? input.x : 0,
      y: Number.isFinite(input.y) ? input.y : 0,
      radius: Number.isFinite(input.radius) && input.radius > 0 ? input.radius : 24,
      // Separate state properties: pigment identity vs scalar charge
      pigmentId: resolvedPigment,
      charge: clampNumber(rawCharge, minCharge, maxCharge),
      minCharge,
      maxCharge,
      railId: typeof input.railId === "string" && input.railId.trim() ? input.railId.trim() : null,
      connections: normalizeConnections(input.connections, typeof input.id === "string" ? input.id.trim() : ""),
      locked: Boolean(input.locked),
    };

    return node;
  }

  function normalizeConnections(list, selfId) {
    if (!Array.isArray(list)) {
      return [];
    }
    const seen = new Set();
    const out = [];
    for (const item of list) {
      if (typeof item !== "string") {
        continue;
      }
      const id = item.trim();
      if (!id || id === selfId || seen.has(id)) {
        continue;
      }
      seen.add(id);
      out.push(id);
    }
    return out;
  }

  function createNodesFromLayout(layoutNodes, options) {
    if (!Array.isArray(layoutNodes)) {
      return [];
    }
    return layoutNodes.map((spec) => createNode(spec, options));
  }

  /* ------------------------------------------------------------------------ */
  /* Read helpers                                                             */
  /* ------------------------------------------------------------------------ */

  function getNodePigment(node) {
    if (!node || typeof node !== "object") {
      return null;
    }
    return getPigmentById(node.pigmentId);
  }

  function getNodeCharge(node) {
    if (!node || typeof node !== "object" || typeof node.charge !== "number" || !Number.isFinite(node.charge)) {
      return null;
    }
    return node.charge;
  }

  /**
   * Returns a cloned read-only snapshot of a node with resolved pigment metadata
   * alongside its separate numeric charge value.
   */
  function getNodeState(node) {
    if (!node || typeof node !== "object") {
      return null;
    }
    const pigment = getPigmentById(node.pigmentId);
    const minCharge = Number.isFinite(node.minCharge) ? node.minCharge : DEFAULT_CHARGE_CONFIG.minCharge;
    const maxCharge = Number.isFinite(node.maxCharge) ? node.maxCharge : DEFAULT_CHARGE_CONFIG.maxCharge;
    const chargeRatio = maxCharge > minCharge && Number.isFinite(node.charge)
      ? clampNumber((node.charge - minCharge) / (maxCharge - minCharge), 0, 1)
      : 0;

    return {
      id: node.id,
      label: node.label,
      x: node.x,
      y: node.y,
      radius: node.radius,
      pigmentId: node.pigmentId,
      pigment,
      displayColor: pigment ? pigment.displayColor : null,
      charge: node.charge,
      chargeRatio,
      minCharge,
      maxCharge,
      railId: typeof node.railId === "string" ? node.railId : null,
      connections: Array.isArray(node.connections) ? [...node.connections] : [],
      locked: Boolean(node.locked),
    };
  }

  function getNodeById(nodes, nodeId) {
    if (!Array.isArray(nodes) || typeof nodeId !== "string") {
      return null;
    }
    return nodes.find((n) => n && n.id === nodeId) || null;
  }

  function getConnectedNodes(nodes, nodeId) {
    const source = getNodeById(nodes, nodeId);
    if (!source || !Array.isArray(source.connections)) {
      return [];
    }
    const result = [];
    for (const targetId of source.connections) {
      const target = getNodeById(nodes, targetId);
      if (target) {
        result.push(target);
      }
    }
    return result;
  }

  /**
   * Returns deduplicated undirected edges between related nodes for vine rendering.
   */
  function getNodeConnections(nodes) {
    if (!Array.isArray(nodes)) {
      return [];
    }
    const seen = new Set();
    const edges = [];
    const byId = new Map();
    for (const n of nodes) {
      if (n && typeof n.id === "string") {
        byId.set(n.id, n);
      }
    }
    for (const n of nodes) {
      if (!n || !Array.isArray(n.connections)) {
        continue;
      }
      for (const targetId of n.connections) {
        const target = byId.get(targetId);
        if (!target || target.id === n.id) {
          continue;
        }
        const key = n.id < target.id ? `${n.id}::${target.id}` : `${target.id}::${n.id}`;
        if (seen.has(key)) {
          continue;
        }
        seen.add(key);
        edges.push({ key, fromId: n.id, toId: target.id, from: n, to: target });
      }
    }
    return edges;
  }

  /**
   * Logical hit-test helper for selecting a node with pointer/mouse coordinates.
   */
  function findNodeAtPoint(nodes, x, y, hitPadding) {
    if (!Array.isArray(nodes) || !Number.isFinite(x) || !Number.isFinite(y)) {
      return null;
    }
    const pad = Number.isFinite(hitPadding) ? hitPadding : 6;
    for (let i = nodes.length - 1; i >= 0; i -= 1) {
      const n = nodes[i];
      if (!n || !Number.isFinite(n.x) || !Number.isFinite(n.y)) {
        continue;
      }
      const r = (Number.isFinite(n.radius) ? n.radius : 24) + pad;
      if (Math.hypot(x - n.x, y - n.y) <= r) {
        return n;
      }
    }
    return null;
  }

  /* ------------------------------------------------------------------------ */
  /* Configurable update helpers                                              */
  /* ------------------------------------------------------------------------ */

  /**
   * Sets a node's pigment identity without touching `node.charge`.
   */
  function setNodePigment(node, pigmentIdOrKey, options) {
    const opts = options || {};
    const mutate = opts.mutate !== false;
    const validation = validateNodeState(node, opts);
    if (!validation.valid && !opts.allowInvalidInput) {
      return { ok: false, reason: "invalid-node", errors: validation.errors, node };
    }
    if (node.locked && !opts.ignoreLock) {
      return { ok: false, reason: "node-locked", node };
    }

    const nextPigmentId = resolvePigmentId(pigmentIdOrKey);
    if (!nextPigmentId) {
      return { ok: false, reason: "unknown-pigment", node };
    }

    const target = mutate ? node : { ...node };
    const previousPigmentId = target.pigmentId;
    target.pigmentId = nextPigmentId;

    return {
      ok: true,
      changed: previousPigmentId !== nextPigmentId,
      previousPigmentId,
      pigmentId: nextPigmentId,
      chargeUnchanged: true,
      node: target,
    };
  }

  /**
   * Shifts a node's pigment identity along a configurable mapping or cycle.
   *
   * Supported options:
   *   - `shiftMap`: explicit `{ [pigmentId]: { next, prev } }` graph (defaults to DEFAULT_PIGMENT_SHIFT_MAP)
   *   - `cycle`: optional custom ordered array of pigment IDs/keys (overrides shiftMap if provided)
   *   - `wrap`: whether cycling wraps at boundaries (default: true; applies to `cycle`)
   *   - `mutate`: mutate node in place (default: true) or return a cloned copy
   *   - `ignoreLock`: bypass `node.locked` (default: false)
   *
   * NOTE: Does NOT modify `node.charge`.
   */
  function shiftNodePigment(node, deltaSteps, options) {
    const opts = options || {};
    const mutate = opts.mutate !== false;
    const validation = validateNodeState(node, opts);
    if (!validation.valid && !opts.allowInvalidInput) {
      return { ok: false, reason: "invalid-node", errors: validation.errors, node };
    }
    if (node.locked && !opts.ignoreLock) {
      return { ok: false, reason: "node-locked", node };
    }

    const steps = Number.isFinite(deltaSteps) ? Math.trunc(deltaSteps) : 0;
    const currentId = resolvePigmentId(node.pigmentId);
    if (!currentId) {
      return { ok: false, reason: "unknown-current-pigment", node };
    }

    let nextId = currentId;

    if (steps !== 0) {
      if (Array.isArray(opts.cycle) && opts.cycle.length > 0) {
        const normalizedCycle = opts.cycle.map(resolvePigmentId).filter(Boolean);
        const currIdx = normalizedCycle.indexOf(currentId);
        if (currIdx === -1) {
          return { ok: false, reason: "pigment-not-in-cycle", node };
        }
        const wrap = opts.wrap !== false;
        const rawIdx = currIdx + steps;
        const nextIdx = wrap
          ? ((rawIdx % normalizedCycle.length) + normalizedCycle.length) % normalizedCycle.length
          : clampNumber(rawIdx, 0, normalizedCycle.length - 1);
        nextId = normalizedCycle[nextIdx];
      } else {
        const shiftMap = opts.shiftMap || DEFAULT_PIGMENT_SHIFT_MAP;
        const edge = steps > 0 ? "next" : "prev";
        const count = Math.abs(steps);
        let cursor = currentId;
        for (let i = 0; i < count; i += 1) {
          const entry = shiftMap[cursor];
          if (!entry || !resolvePigmentId(entry[edge])) {
            if (opts.wrap === false) {
              break;
            }
            return { ok: false, reason: "invalid-shift-map-entry", node };
          }
          cursor = resolvePigmentId(entry[edge]);
        }
        nextId = cursor;
      }
    }

    const target = mutate ? node : { ...node };
    target.pigmentId = nextId;

    return {
      ok: true,
      changed: currentId !== nextId,
      previousPigmentId: currentId,
      pigmentId: nextId,
      stepsApplied: steps,
      chargeUnchanged: true,
      node: target,
    };
  }

  /**
   * Sets a node's numeric `charge` directly without altering `node.pigmentId`.
   */
  function setNodeCharge(node, nextCharge, options) {
    const opts = options || {};
    const mutate = opts.mutate !== false;
    const validation = validateNodeState(node, opts);
    if (!validation.valid && !opts.allowInvalidInput) {
      return { ok: false, reason: "invalid-node", errors: validation.errors, node };
    }
    if (node.locked && !opts.ignoreLock) {
      return { ok: false, reason: "node-locked", node };
    }
    if (typeof nextCharge !== "number" || !Number.isFinite(nextCharge)) {
      return { ok: false, reason: "invalid-charge-value", node };
    }

    const minCharge = Number.isFinite(opts.minCharge)
      ? opts.minCharge
      : Number.isFinite(node.minCharge)
        ? node.minCharge
        : DEFAULT_CHARGE_CONFIG.minCharge;
    const maxCharge = Number.isFinite(opts.maxCharge)
      ? opts.maxCharge
      : Number.isFinite(node.maxCharge)
        ? node.maxCharge
        : DEFAULT_CHARGE_CONFIG.maxCharge;
    const shouldClamp = opts.clamp !== undefined ? Boolean(opts.clamp) : DEFAULT_CHARGE_CONFIG.clamp;
    const allowDecimal = opts.allowDecimal !== undefined ? Boolean(opts.allowDecimal) : DEFAULT_CHARGE_CONFIG.allowDecimal;

    if (!shouldClamp && (nextCharge < minCharge || nextCharge > maxCharge)) {
      return { ok: false, reason: "charge-out-of-range", minCharge, maxCharge, node };
    }

    const finalCharge = formatChargeValue(clampNumber(nextCharge, minCharge, maxCharge), allowDecimal);
    const target = mutate ? node : { ...node };
    const previousCharge = target.charge;
    target.charge = finalCharge;

    return {
      ok: true,
      changed: previousCharge !== finalCharge,
      previousCharge,
      charge: finalCharge,
      pigmentUnchanged: true,
      node: target,
    };
  }

  /**
   * Updates a node's numeric `charge` independently of its pigment identity.
   *
   * Supported options:
   *   - `mode`: "add" (default) | "subtract" | "set" | "reset"
   *   - `step`: optional fallback magnitude when `amount` is omitted
   *   - `minCharge` / `maxCharge` / `clamp` / `allowDecimal`
   *   - `mutate`: mutate in place (default: true) or return a cloned copy
   *   - `ignoreLock`: bypass `node.locked` (default: false)
   */
  function updateNodeCharge(node, amount, options) {
    const opts = options || {};
    const mode = opts.mode || "add";
    const step = Number.isFinite(opts.step) ? opts.step : DEFAULT_CHARGE_CONFIG.defaultStep;
    const value = Number.isFinite(amount) ? amount : step;
    const minCharge = Number.isFinite(opts.minCharge)
      ? opts.minCharge
      : Number.isFinite(node && node.minCharge)
        ? node.minCharge
        : DEFAULT_CHARGE_CONFIG.minCharge;

    if (!node || typeof node !== "object") {
      return { ok: false, reason: "invalid-node", node };
    }

    let nextCharge;
    if (mode === "add") {
      nextCharge = node.charge + value;
    } else if (mode === "subtract") {
      nextCharge = node.charge - value;
    } else if (mode === "set") {
      nextCharge = value;
    } else if (mode === "reset") {
      nextCharge = Number.isFinite(opts.resetValue) ? opts.resetValue : minCharge;
    } else {
      return { ok: false, reason: "unknown-charge-mode", mode, node };
    }

    return setNodeCharge(node, nextCharge, opts);
  }

  /**
   * Applies a confirmed adjustment to a node using an EXPLICIT mapping config.
   * Pigment updates and charge updates are evaluated separately and independently.
   *
   * Example mapping config:
   *   {
   *     pigmentAction: "set", // "none" | "shift" | "set"
   *     chargeAction: "by_mapping", // "none" | "add" | "set" | "by_mapping"
   *     chargeDeltaByPigment: {
   *       pigment_green: 15,
   *       pigment_blue: 10,
   *       pigment_yellow: -10,
   *       pigment_violet: 25,
   *     },
   *   }
   */
  function applyAdjustmentToNode(node, adjustment, mappingConfig) {
    const adj = adjustment || {};
    const mapping = { ...DEFAULT_ADJUSTMENT_MAPPING, ...(mappingConfig || {}) };
    const mutate = mapping.mutate !== false;
    const target = mutate ? node : { ...node };

    let pigmentResult = { ok: true, changed: false, skipped: true, node: target };
    let chargeResult = { ok: true, changed: false, skipped: true, node: target };

    // 1. Pigment channel (explicit)
    if (mapping.pigmentAction === "set") {
      pigmentResult = setNodePigment(target, adj.pigmentId, { ...mapping, mutate: true });
    } else if (mapping.pigmentAction === "shift") {
      const steps = Number.isFinite(adj.stepDelta) ? adj.stepDelta : 0;
      pigmentResult = shiftNodePigment(target, steps, { ...mapping, mutate: true });
    } else if (mapping.pigmentAction !== "none") {
      pigmentResult = { ok: false, reason: "unknown-pigment-action", action: mapping.pigmentAction, node: target };
    }

    // 2. Charge channel (explicitly decoupled from pigment identity)
    if (mapping.chargeAction === "add") {
      const delta = Number.isFinite(mapping.chargeAmount)
        ? mapping.chargeAmount
        : Number.isFinite(adj.chargeDelta)
          ? adj.chargeDelta
          : 0;
      chargeResult = updateNodeCharge(target, delta, { ...mapping, mode: "add", mutate: true });
    } else if (mapping.chargeAction === "set") {
      const nextVal = Number.isFinite(mapping.chargeAmount)
        ? mapping.chargeAmount
        : adj.chargeValue;
      chargeResult = setNodeCharge(target, nextVal, { ...mapping, mutate: true });
    } else if (mapping.chargeAction === "by_mapping") {
      const table = mapping.chargeDeltaByPigment || DEFAULT_ADJUSTMENT_MAPPING.chargeDeltaByPigment;
      const key = resolvePigmentId(adj.pigmentId || target.pigmentId);
      const delta = key && Number.isFinite(table[key]) ? table[key] : 0;
      chargeResult = updateNodeCharge(target, delta, { ...mapping, mode: "add", mutate: true });
    } else if (mapping.chargeAction !== "none") {
      chargeResult = { ok: false, reason: "unknown-charge-action", action: mapping.chargeAction, node: target };
    }

    return {
      ok: Boolean(pigmentResult.ok && chargeResult.ok),
      node: target,
      pigmentResult,
      chargeResult,
    };
  }

  /* ------------------------------------------------------------------------ */
  /* Validation helpers                                                       */
  /* ------------------------------------------------------------------------ */

  /**
   * Validates a node's structural integrity and enforces separation between
   * pigment identity (`pigmentId`) and scalar `charge`.
   */
  function validateNodeState(node, options) {
    const opts = options || {};
    const errors = [];
    const warnings = [];

    if (!node || typeof node !== "object" || Array.isArray(node)) {
      return { valid: false, errors: ["node must be a non-null plain object"], warnings };
    }

    if (typeof node.id !== "string" || node.id.trim().length === 0) {
      errors.push("node.id must be a non-empty string");
    }

    if (!isValidPigmentId(node.pigmentId)) {
      errors.push(`node.pigmentId "${String(node.pigmentId)}" is not a registered canonical pigment ID`);
    }

    if (typeof node.charge !== "number" || !Number.isFinite(node.charge)) {
      errors.push("node.charge must be a finite number (not a pigment ID or colour string)");
    }

    const minCharge = node.minCharge !== undefined
      ? node.minCharge
      : Number.isFinite(opts.minCharge)
        ? opts.minCharge
        : DEFAULT_CHARGE_CONFIG.minCharge;
    const maxCharge = node.maxCharge !== undefined
      ? node.maxCharge
      : Number.isFinite(opts.maxCharge)
        ? opts.maxCharge
        : DEFAULT_CHARGE_CONFIG.maxCharge;

    if (typeof minCharge !== "number" || !Number.isFinite(minCharge)) {
      errors.push("node.minCharge must be a finite number");
    }
    if (typeof maxCharge !== "number" || !Number.isFinite(maxCharge)) {
      errors.push("node.maxCharge must be a finite number");
    }
    if (Number.isFinite(minCharge) && Number.isFinite(maxCharge) && maxCharge < minCharge) {
      errors.push(`node.maxCharge (${maxCharge}) cannot be less than node.minCharge (${minCharge})`);
    }
    if (
      typeof node.charge === "number" &&
      Number.isFinite(node.charge) &&
      Number.isFinite(minCharge) &&
      Number.isFinite(maxCharge) &&
      (node.charge < minCharge || node.charge > maxCharge)
    ) {
      errors.push(`node.charge (${node.charge}) is outside [${minCharge}, ${maxCharge}]`);
    }

    if (node.locked !== undefined && typeof node.locked !== "boolean") {
      errors.push("node.locked must be a boolean");
    }

    if (node.x !== undefined && (typeof node.x !== "number" || !Number.isFinite(node.x))) {
      errors.push("node.x must be a finite number");
    }
    if (node.y !== undefined && (typeof node.y !== "number" || !Number.isFinite(node.y))) {
      errors.push("node.y must be a finite number");
    }
    if (node.radius !== undefined && (typeof node.radius !== "number" || !Number.isFinite(node.radius) || node.radius <= 0)) {
      errors.push("node.radius must be a positive number");
    }

    // Warn if caller accidentally conflates display colour with charge
    if (Object.prototype.hasOwnProperty.call(node, "color") && typeof node.color === "number") {
      warnings.push("node.color is numeric — do not store charge under color");
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  function validateNodeCollection(nodes, options) {
    const errors = [];
    const warnings = [];
    const nodeResults = [];

    if (!Array.isArray(nodes)) {
      return {
        valid: false,
        errors: ["nodes collection must be an array"],
        warnings,
        nodeResults,
      };
    }

    const seenIds = new Set();
    for (let i = 0; i < nodes.length; i += 1) {
      const node = nodes[i];
      const result = validateNodeState(node, options);
      nodeResults.push({ index: i, id: node && node.id, ...result });
      for (const err of result.errors) {
        errors.push(`nodes[${i}]: ${err}`);
      }
      for (const warn of result.warnings) {
        warnings.push(`nodes[${i}]: ${warn}`);
      }
      if (node && typeof node.id === "string" && node.id.trim()) {
        if (seenIds.has(node.id)) {
          errors.push(`nodes[${i}]: duplicate node id "${node.id}"`);
        }
        seenIds.add(node.id);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      nodeResults,
    };
  }

  /**
   * Factory producing pre-configured shifter / charge updater functions bound
   * to a custom mapping so levels or subsystems can share explicit rules.
   */
  function createNodeRuleSet(ruleOptions) {
    const opts = ruleOptions || {};
    const shiftConfig = opts.shift || {};
    const chargeConfig = { ...DEFAULT_CHARGE_CONFIG, ...(opts.charge || {}) };
    const adjustmentConfig = { ...DEFAULT_ADJUSTMENT_MAPPING, ...(opts.adjustment || {}) };

    return {
      shiftPigment: (node, deltaSteps, overrides) =>
        shiftNodePigment(node, deltaSteps, { ...shiftConfig, ...(overrides || {}) }),
      setPigment: (node, pigmentId, overrides) =>
        setNodePigment(node, pigmentId, { ...shiftConfig, ...(overrides || {}) }),
      updateCharge: (node, amount, overrides) =>
        updateNodeCharge(node, amount, { ...chargeConfig, ...(overrides || {}) }),
      setCharge: (node, value, overrides) =>
        setNodeCharge(node, value, { ...chargeConfig, ...(overrides || {}) }),
      applyAdjustment: (node, adjustment, overrides) =>
        applyAdjustmentToNode(node, adjustment, { ...adjustmentConfig, ...(overrides || {}) }),
      validate: (node, overrides) =>
        validateNodeState(node, { ...chargeConfig, ...(overrides || {}) }),
    };
  }

  CM.PIGMENTS = PIGMENT_LIST;
  CM.PIGMENT_BY_ID = PIGMENT_BY_ID;
  CM.DEFAULT_PIGMENT_SHIFT_MAP = DEFAULT_PIGMENT_SHIFT_MAP;
  CM.DEFAULT_CHARGE_CONFIG = DEFAULT_CHARGE_CONFIG;
  CM.DEFAULT_ADJUSTMENT_MAPPING = DEFAULT_ADJUSTMENT_MAPPING;

  CM.pigments = Object.freeze({
    LIST: PIGMENT_LIST,
    BY_ID: PIGMENT_BY_ID,
    CYCLE: DEFAULT_PIGMENT_CYCLE,
    SHIFT_MAP: DEFAULT_PIGMENT_SHIFT_MAP,
    CHARGE_CONFIG: DEFAULT_CHARGE_CONFIG,
    ADJUSTMENT_MAPPING: DEFAULT_ADJUSTMENT_MAPPING,
    resolvePigmentId,
    getPigmentList,
    getPigmentById,
    isValidPigmentId,
    createNode,
    createNodesFromLayout,
    getNodePigment,
    getNodeCharge,
    getNodeState,
    getNodeById,
    getConnectedNodes,
    getNodeConnections,
    findNodeAtPoint,
    setNodePigment,
    shiftNodePigment,
    setNodeCharge,
    updateNodeCharge,
    applyAdjustmentToNode,
    validateNodeState,
    validateNodeCollection,
    createNodeRuleSet,
  });
})(window);
