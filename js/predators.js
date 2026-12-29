(function (global) {
  "use strict";

  const CM = (global.ChameleonMicrometer = global.ChameleonMicrometer || {});

  const PREDATOR_STATE = Object.freeze({
    HIDDEN: "HIDDEN",
    WATCHING: "WATCHING",
    WARNING: "WARNING",
    ACTIVE: "ACTIVE",
  });

  const STATE_ORDER = Object.freeze([
    PREDATOR_STATE.HIDDEN,
    PREDATOR_STATE.WATCHING,
    PREDATOR_STATE.WARNING,
    PREDATOR_STATE.ACTIVE,
  ]);

  const LEVEL_TIMINGS = Object.freeze({
    1: Object.freeze({ hidden: 3.0, watching: 2.2, warning: 1.4, active: 1.6, dangerRate: 18 }),
    2: Object.freeze({ hidden: 2.4, watching: 1.9, warning: 1.2, active: 1.8, dangerRate: 24 }),
    3: Object.freeze({ hidden: 1.9, watching: 1.6, warning: 1.0, active: 2.0, dangerRate: 30 }),
  });

  const DANGER_THRESHOLDS = Object.freeze({
    CAUTION: 40,
    WARNING: 70,
    FAILURE: 100,
  });

  /**
   * Explicit, unambiguous rules for how valid player actions affect danger:
   *  - pause:          Freezes danger completely (no increase, no decay).
   *  - validConfirm:   Confirming a valid micrometer adjustment reduces danger by 8.
   *  - marbleDelivered: Delivering a marble reduces danger by 15.
   *  - calmDecay:      When no eye is WARNING or ACTIVE, danger cools by 2/s.
   */
  const DANGER_PLAYER_RULES = Object.freeze({
    confirmReduction: 8,
    deliveryReduction: 15,
    calmDecayRate: 2,
    pauseFreezesDanger: true,
  });

  function getDangerLevel(danger, failureThreshold) {
    const val = Number(danger) || 0;
    const max = Math.max(1, Number(failureThreshold) || DANGER_THRESHOLDS.FAILURE);
    const pct = (val / max) * 100;
    if (pct >= 100) return "critical";
    if (pct >= DANGER_THRESHOLDS.WARNING) return "warning";
    if (pct >= DANGER_THRESHOLDS.CAUTION) return "caution";
    return "safe";
  }

  function getTimingForLevel(levelNumber) {
    const lvl = Math.max(1, Math.round(Number(levelNumber) || 1));
    return LEVEL_TIMINGS[lvl] || LEVEL_TIMINGS[3];
  }

  function createPredatorEye(spec, timingOverrides) {
    const input = spec || {};
    const timings = { ...getTimingForLevel(1), ...(timingOverrides || {}) };
    const startPhase = Number.isFinite(input.phaseOffset) ? input.phaseOffset : 0;

    return {
      id: typeof input.id === "string" ? input.id : "E1",
      label: typeof input.label === "string" ? input.label : "E1",
      x: Number.isFinite(input.x) ? input.x : 544,
      y: Number.isFinite(input.y) ? input.y : 296,
      rx: Number.isFinite(input.rx) ? input.rx : 28,
      ry: Number.isFinite(input.ry) ? input.ry : 14,
      state: PREDATOR_STATE.HIDDEN,
      timer: startPhase,
      blinkAmount: 0, // 0 = open, 1 = closed
      pupilOffsetX: 0,
      timings,
    };
  }

  function createPredatorsFromLayout(layoutEyes, levelNumber) {
    if (!Array.isArray(layoutEyes)) {
      return [];
    }
    const baseTiming = getTimingForLevel(levelNumber);
    return layoutEyes.map((eye, idx) =>
      createPredatorEye(
        { ...eye, phaseOffset: idx * 1.1 },
        baseTiming
      )
    );
  }

  function getDurationForState(eye, stateName) {
    const t = eye.timings;
    if (stateName === PREDATOR_STATE.HIDDEN) return t.hidden;
    if (stateName === PREDATOR_STATE.WATCHING) return t.watching;
    if (stateName === PREDATOR_STATE.WARNING) return t.warning;
    return t.active;
  }

  /**
   * Advances predator eye timers, state transitions, blink cues, and pupil sweeps.
   * Returns `{ dangerDelta, anyActive, anyWarning }`.
   */
  function updatePredators(predators, deltaSeconds) {
    const dt = Math.max(0, Number(deltaSeconds) || 0);
    if (!Array.isArray(predators) || predators.length === 0 || dt === 0) {
      return { dangerDelta: 0, anyActive: false, anyWarning: false };
    }

    let dangerDelta = 0;
    let anyActive = false;
    let anyWarning = false;

    for (const eye of predators) {
      eye.timer += dt;
      let duration = getDurationForState(eye, eye.state);

      while (eye.timer >= duration && duration > 0) {
        eye.timer -= duration;
        const currIdx = STATE_ORDER.indexOf(eye.state);
        eye.state = STATE_ORDER[(currIdx + 1) % STATE_ORDER.length];
        duration = getDurationForState(eye, eye.state);
      }

      const progress = duration > 0 ? eye.timer / duration : 0;

      if (eye.state === PREDATOR_STATE.HIDDEN) {
        eye.blinkAmount = 1;
        eye.pupilOffsetX = 0;
      } else if (eye.state === PREDATOR_STATE.WATCHING) {
        // Gentle blinking cue & slow horizontal scan before warning
        eye.blinkAmount = Math.abs(Math.sin(progress * Math.PI * 2)) > 0.9 ? 0.85 : 0.15;
        eye.pupilOffsetX = Math.sin(progress * Math.PI * 2) * 5;
      } else if (eye.state === PREDATOR_STATE.WARNING) {
        anyWarning = true;
        // Rapid readable pulse/tremor cue before activation
        eye.blinkAmount = Math.sin(progress * Math.PI * 6) > 0.6 ? 0.55 : 0;
        eye.pupilOffsetX = Math.sin(progress * Math.PI * 10) * 3;
      } else {
        anyActive = true;
        eye.blinkAmount = 0;
        eye.pupilOffsetX = 0;
        dangerDelta += eye.timings.dangerRate * dt;
      }
    }

    return { dangerDelta, anyActive, anyWarning };
  }

  /**
   * Renders all predator eyes nestled in the foliage with clear state cues.
   */
  function drawPredators(ctx, predators) {
    if (!ctx || !Array.isArray(predators) || predators.length === 0) {
      return;
    }

    ctx.save();
    for (const eye of predators) {
      const { x, y, rx, ry, state } = eye;
      const openRy = Math.max(2, ry * (1 - eye.blinkAmount * 0.82));

      if (state === PREDATOR_STATE.WARNING || state === PREDATOR_STATE.ACTIVE) {
        ctx.fillStyle = state === PREDATOR_STATE.ACTIVE
          ? "rgba(251, 113, 133, 0.28)"
          : "rgba(251, 146, 60, 0.22)";
        ctx.beginPath();
        ctx.ellipse(x, y, rx + 10, ry + 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      const strokeColor = state === PREDATOR_STATE.ACTIVE
        ? "#fb7185"
        : state === PREDATOR_STATE.WARNING
          ? "#fb923c"
          : state === PREDATOR_STATE.WATCHING
            ? "#facc15"
            : "rgba(148, 163, 184, 0.45)";

      const fillColor = state === PREDATOR_STATE.ACTIVE
        ? "rgba(251, 113, 133, 0.34)"
        : state === PREDATOR_STATE.WARNING
          ? "rgba(251, 146, 60, 0.24)"
          : state === PREDATOR_STATE.WATCHING
            ? "rgba(250, 204, 21, 0.16)"
            : "rgba(8, 28, 23, 0.65)";

      ctx.fillStyle = fillColor;
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = state === PREDATOR_STATE.ACTIVE ? 2.5 : 1.9;
      ctx.beginPath();
      ctx.moveTo(x - rx, y);
      ctx.quadraticCurveTo(x, y - openRy * 1.45, x + rx, y);
      ctx.quadraticCurveTo(x, y + openRy * 1.45, x - rx, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (state !== PREDATOR_STATE.HIDDEN) {
        ctx.fillStyle = strokeColor;
        ctx.beginPath();
        ctx.ellipse(x + eye.pupilOffsetX, y, 4.2, Math.max(1.5, openRy * 0.62), 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.font = "700 9px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = strokeColor;
      ctx.fillText(state, x, y + ry + 15);
    }
    ctx.restore();
  }

  /**
   * Renders a compact visible danger meter bar inside the play area frame.
   */
  function drawDangerMeter(ctx, danger, maxDanger, playArea) {
    if (!ctx || !playArea) {
      return;
    }
    const maxVal = Math.max(1, Number(maxDanger) || 100);
    const ratio = Math.min(Math.max((Number(danger) || 0) / maxVal, 0), 1);
    const barW = 160;
    const barH = 8;
    const x = playArea.right - barW - 24;
    const y = playArea.top + 10;

    ctx.save();
    ctx.fillStyle = "rgba(8, 28, 23, 0.85)";
    ctx.strokeStyle = ratio > 0.7 ? "#fb7185" : "rgba(255, 212, 92, 0.45)";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.roundRect(x, y, barW, barH, 999);
    ctx.fill();
    ctx.stroke();

    if (ratio > 0) {
      ctx.fillStyle = ratio >= DANGER_THRESHOLDS.WARNING / 100
        ? "#fb7185"
        : ratio >= DANGER_THRESHOLDS.CAUTION / 100
          ? "#fb923c"
          : "#facc15";
      ctx.beginPath();
      ctx.roundRect(x, y, Math.max(6, barW * ratio), barH, 999);
      ctx.fill();
    }

    // Threshold tick markers (CAUTION @ 40%, WARNING @ 70%)
    ctx.strokeStyle = "rgba(255, 248, 232, 0.55)";
    ctx.lineWidth = 1;
    for (const pct of [DANGER_THRESHOLDS.CAUTION, DANGER_THRESHOLDS.WARNING]) {
      const tx = x + barW * (pct / 100);
      ctx.beginPath();
      ctx.moveTo(tx, y - 1);
      ctx.lineTo(tx, y + barH + 1);
      ctx.stroke();
    }

    ctx.font = "700 9px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(255, 248, 232, 0.78)";
    ctx.fillText(`DANGER ${Math.round(ratio * 100)}%`, x - 8, y + 7);
    ctx.restore();
  }

  CM.PREDATOR_STATE = PREDATOR_STATE;
  CM.DANGER_THRESHOLDS = DANGER_THRESHOLDS;
  CM.DANGER_PLAYER_RULES = DANGER_PLAYER_RULES;
  CM.predators = Object.freeze({
    STATE: PREDATOR_STATE,
    LEVEL_TIMINGS,
    DANGER_THRESHOLDS,
    DANGER_PLAYER_RULES,
    getDangerLevel,
    getTimingForLevel,
    createPredatorEye,
    createPredatorsFromLayout,
    updatePredators,
    drawPredators,
    drawDangerMeter,
  });
})(window);
