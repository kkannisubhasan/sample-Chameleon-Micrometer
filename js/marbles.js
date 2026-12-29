(function (global) {
  "use strict";

  const CM = (global.ChameleonMicrometer = global.ChameleonMicrometer || {});

  const MARBLE_STATE = Object.freeze({
    IDLE: "idle",
    ROLLING: "rolling",
    FALLING: "falling",
    STOPPED: "stopped",
    DELIVERED: "delivered",
  });

  const DEFAULT_PHYSICS = Object.freeze({
    gravity: 360,        // px/s^2 downward when falling off an invalid route
    rollSpeed: 120,      // steady target rolling speed along valid rails/bridges (px/s)
    friction: 0.92,      // per-60Hz-step damping factor
    maxDelta: 0.05,      // frame-rate safety clamp (seconds)
  });

  function createMarble(spec) {
    const input = spec || {};
    const x = Number.isFinite(input.x) ? input.x : 0;
    const y = Number.isFinite(input.y) ? input.y : 0;
    return {
      id: typeof input.id === "string" ? input.id : "M1",
      label: typeof input.label === "string" ? input.label : "M1",
      x,
      y,
      startX: x,
      startY: y,
      vx: Number.isFinite(input.vx) ? input.vx : 0,
      vy: Number.isFinite(input.vy) ? input.vy : 0,
      radius: Number.isFinite(input.radius) && input.radius > 0 ? input.radius : 11,
      pigmentId: typeof input.pigmentId === "string" ? input.pigmentId : "pigment_green",
      destinationId: typeof input.destinationId === "string" ? input.destinationId : null,
      state: input.state || MARBLE_STATE.IDLE,
      active: input.active !== false,
    };
  }

  function createMarblesFromLayout(marbleStarts, destinations) {
    if (!Array.isArray(marbleStarts)) {
      return [];
    }
    return marbleStarts.map((start, idx) => {
      const dest = Array.isArray(destinations) ? destinations[idx] : null;
      return createMarble({
        id: `M${idx + 1}`,
        label: `M${idx + 1}`,
        x: start.x,
        y: start.y,
        radius: 11,
        pigmentId: idx === 0 ? "pigment_green" : "pigment_yellow",
        destinationId: dest ? dest.id : null,
        state: MARBLE_STATE.IDLE,
      });
    });
  }

  function resetMarble(marble) {
    if (!marble) {
      return marble;
    }
    marble.x = marble.startX;
    marble.y = marble.startY;
    marble.vx = 0;
    marble.vy = 0;
    marble.state = MARBLE_STATE.IDLE;
    return marble;
  }

  function launchMarble(marble, speed) {
    if (!marble || marble.state === MARBLE_STATE.DELIVERED) {
      return marble;
    }
    marble.vx = Number.isFinite(speed) ? speed : DEFAULT_PHYSICS.rollSpeed;
    marble.vy = 0;
    marble.state = MARBLE_STATE.ROLLING;
    return marble;
  }

  function findBridgeUnderMarble(marble, bridges) {
    if (!Array.isArray(bridges)) {
      return null;
    }
    for (const b of bridges) {
      if (b.orientation !== "horizontal") {
        continue;
      }
      const inY = Math.abs(marble.y - (b.y + b.height / 2)) <= 24;
      const inX = marble.x + marble.radius >= b.x && marble.x - marble.radius <= b.x + b.width;
      if (inY && inX) {
        return b;
      }
    }
    return null;
  }

  /**
   * Advances a single marble using delta time, lightweight gravity, friction,
   * environment boundary collisions, and bridge traversability checks.
   */
  function updateMarble(marble, deltaSeconds, env) {
    if (!marble || !marble.active || marble.state === MARBLE_STATE.DELIVERED || marble.state === MARBLE_STATE.IDLE) {
      return marble;
    }

    const opts = env || {};
    const physics = { ...DEFAULT_PHYSICS, ...(opts.physics || {}) };
    const dt = Math.min(Math.max(Number(deltaSeconds) || 0, 0), physics.maxDelta);
    if (dt === 0) {
      return marble;
    }

    const bounds = opts.playArea || { left: 160, top: 80, right: 1120, bottom: 640 };
    const frictionFactor = Math.pow(physics.friction, dt * 60);

    // Check if approaching or crossing a horizontal narrow bridge
    const lookaheadMarble = { ...marble, x: marble.x + marble.vx * dt };
    const bridge = findBridgeUnderMarble(marble, opts.bridges) || findBridgeUnderMarble(lookaheadMarble, opts.bridges);
    if (bridge && !bridge.traversable && marble.state === MARBLE_STATE.ROLLING) {
      // Stop safely right before an invalid bridge instead of crossing it
      if (marble.x < bridge.x + bridge.width * 0.25) {
        marble.x = Math.min(marble.x, bridge.x - marble.radius);
        marble.vx = 0;
        marble.vy = 0;
        marble.state = MARBLE_STATE.STOPPED;
        return marble;
      }
      // If already on a bridge that becomes invalid mid-crossing, fall safely
      marble.state = MARBLE_STATE.FALLING;
    }

    if (marble.state === MARBLE_STATE.FALLING) {
      marble.vy += physics.gravity * dt;
      marble.vx *= frictionFactor;
      marble.x += marble.vx * dt;
      marble.y += marble.vy * dt;
    } else if (marble.state === MARBLE_STATE.ROLLING) {
      marble.x += marble.vx * dt;
      marble.y += marble.vy * dt;
    } else if (marble.state === MARBLE_STATE.STOPPED) {
      marble.vx *= frictionFactor;
      if (Math.abs(marble.vx) < 1) {
        marble.vx = 0;
      }
      marble.x += marble.vx * dt;
    }

    // Play-area boundary collision checks
    if (marble.x - marble.radius < bounds.left) {
      marble.x = bounds.left + marble.radius;
      marble.vx = 0;
      marble.state = MARBLE_STATE.STOPPED;
    } else if (marble.x + marble.radius > bounds.right) {
      marble.x = bounds.right - marble.radius;
      marble.vx = 0;
      marble.state = MARBLE_STATE.STOPPED;
    }

    if (marble.y - marble.radius < bounds.top) {
      marble.y = bounds.top + marble.radius;
      marble.vy = 0;
    } else if (marble.y + marble.radius > bounds.bottom) {
      marble.y = bounds.bottom - marble.radius;
      marble.vy = 0;
      marble.vx = 0;
      marble.state = MARBLE_STATE.STOPPED;
    }

    // Destination check
    if (Array.isArray(opts.destinations)) {
      const target = opts.destinations.find((d) => d.id === marble.destinationId);
      if (target && Math.hypot(marble.x - target.x, marble.y - target.y) <= target.radius) {
        marble.x = target.x;
        marble.y = target.y;
        marble.vx = 0;
        marble.vy = 0;
        marble.state = MARBLE_STATE.DELIVERED;
      }
    }

    return marble;
  }

  function updateAllMarbles(marbles, deltaSeconds, env) {
    if (!Array.isArray(marbles)) {
      return [];
    }
    for (const m of marbles) {
      updateMarble(m, deltaSeconds, env);
    }
    return marbles;
  }

  CM.MARBLE_STATE = MARBLE_STATE;
  CM.marbles = Object.freeze({
    STATE: MARBLE_STATE,
    DEFAULT_PHYSICS,
    createMarble,
    createMarblesFromLayout,
    resetMarble,
    launchMarble,
    updateMarble,
    updateAllMarbles,
  });
})(window);
