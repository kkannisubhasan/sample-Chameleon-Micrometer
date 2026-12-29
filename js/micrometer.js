(function (global) {
  "use strict";

  const CM = (global.ChameleonMicrometer = global.ChameleonMicrometer || {});

  const TAU = Math.PI * 2;
  const TOP_OFFSET = -Math.PI / 2; // 0 rad points straight up (12 o'clock)

  const DEFAULT_PIGMENTS = Object.freeze([
    Object.freeze({ id: "pigment_green", key: "green", name: "Green", code: "G", displayColor: "#38d36f", color: "#38d36f" }),
    Object.freeze({ id: "pigment_blue", key: "blue", name: "Blue", code: "B", displayColor: "#38bdf8", color: "#38bdf8" }),
    Object.freeze({ id: "pigment_yellow", key: "yellow", name: "Yellow", code: "Y", displayColor: "#facc15", color: "#facc15" }),
    Object.freeze({ id: "pigment_violet", key: "violet", name: "Violet", code: "V", displayColor: "#c084fc", color: "#c084fc" }),
  ]);

  function normalizeAngle(angle) {
    const mod = angle % TAU;
    return mod < 0 ? mod + TAU : mod;
  }

  function wrapIndex(index, count) {
    const mod = index % count;
    return mod < 0 ? mod + count : mod;
  }

  function shortestAngleDelta(fromAngle, toAngle) {
    let diff = normalizeAngle(toAngle - fromAngle);
    if (diff > Math.PI) {
      diff -= TAU;
    }
    return diff;
  }

  function angleDistance(a, b) {
    return Math.abs(shortestAngleDelta(a, b));
  }

  /**
   * Reusable circular micrometer dial component with:
   * - Discrete, deterministic calibration steps (CW / CCW)
   * - Relative pointer-drag angle calculation from dial center (seam-safe)
   * - Keyboard tap + steady hold repeat cadence (no duplicate double-steps)
   * - Smooth visual interpolation decoupled from logical selected step
   * - Strict confirm-gating (puzzle data stays untouched until confirm())
   * - Inactive-state input suppression
   */
  function createMicrometer(options) {
    const opts = options || {};
    const pigments = Array.isArray(opts.pigments) && opts.pigments.length > 0
      ? opts.pigments
      : DEFAULT_PIGMENTS;
    const stepCount = Number.isInteger(opts.stepCount) && opts.stepCount >= pigments.length
      ? opts.stepCount
      : pigments.length * 4; // Default: 16 steps (4 steps per pigment)
    const stepAngle = TAU / stepCount;
    const calibrationMin = Number.isFinite(opts.calibrationMin) ? opts.calibrationMin : 0;
    const calibrationMax = Number.isFinite(opts.calibrationMax) ? opts.calibrationMax : 100;
    const tickCount = Number.isInteger(opts.tickCount) && opts.tickCount >= 12
      ? opts.tickCount
      : stepCount * 3; // Default: 48 ticks (3 subdivisions per discrete step)
    const keyRepeatDelay = Number.isFinite(opts.keyRepeatDelay) ? opts.keyRepeatDelay : 0.28;
    const keyRepeatInterval = Number.isFinite(opts.keyRepeatInterval) ? opts.keyRepeatInterval : 0.11;
    const interpolationSpeed = Number.isFinite(opts.interpolationSpeed) ? opts.interpolationSpeed : 16;
    const onConfirm = typeof opts.onConfirm === "function" ? opts.onConfirm : null;

    let x = Number.isFinite(opts.x) ? opts.x : 640;
    let y = Number.isFinite(opts.y) ? opts.y : 560;
    let radius = Number.isFinite(opts.radius) ? opts.radius : 48;

    const componentState = {
      selectedStep: 0,
      rotationAngle: 0,   // Exact logical angle = selectedStep * stepAngle
      visualAngle: 0,     // Smoothly interpolated visual angle for the pointer needle
      selectedIndex: 0,
      calibrationValue: calibrationMin,
      activeDirection: 0, // -1 CCW, 0 idle, +1 CW
      confirmFlash: 0,
      keyHoldAxis: 0,
      keyHoldTimer: 0,
      pointerDragging: false,
      dragLastPointerAngle: 0,
      dragAccumulatedDelta: 0,
      committed: {
        selectedStep: 0,
        rotationAngle: 0,
        selectedIndex: 0,
        calibrationValue: calibrationMin,
      },
    };

    function computeDerivedFromStep(stepIndex) {
      const wrappedStep = wrapIndex(Math.round(stepIndex), stepCount);
      const rotationAngle = normalizeAngle(wrappedStep * stepAngle);
      const ratio = wrappedStep / stepCount;
      const selectedIndex = Math.floor(ratio * pigments.length) % pigments.length;
      const rawCal = calibrationMin + ratio * (calibrationMax - calibrationMin);
      const calibrationValue = Math.round(rawCal * 10) / 10;
      return {
        selectedStep: wrappedStep,
        rotationAngle,
        selectedIndex,
        calibrationValue,
      };
    }

    function applyStep(stepIndex, snapVisual) {
      const next = computeDerivedFromStep(stepIndex);
      componentState.selectedStep = next.selectedStep;
      componentState.rotationAngle = next.rotationAngle;
      componentState.selectedIndex = next.selectedIndex;
      componentState.calibrationValue = next.calibrationValue;
      if (snapVisual) {
        componentState.visualAngle = next.rotationAngle;
      }
      return next;
    }

    function stepBy(deltaSteps) {
      const count = Math.trunc(deltaSteps);
      if (count === 0) {
        return componentState.selectedStep;
      }
      componentState.activeDirection = count > 0 ? 1 : -1;
      applyStep(componentState.selectedStep + count, false);
      return componentState.selectedStep;
    }

    function setStep(stepIndex, snapVisual) {
      return applyStep(stepIndex, Boolean(snapVisual));
    }

    function setAngle(angle, snapVisual) {
      const normalized = normalizeAngle(angle);
      const nearestStep = Math.round(normalized / stepAngle);
      return applyStep(nearestStep, Boolean(snapVisual));
    }

    function hasPendingChange() {
      return componentState.selectedStep !== componentState.committed.selectedStep;
    }

    function getSelectedPigment() {
      return pigments[componentState.selectedIndex] || pigments[0];
    }

    function setPosition(nextX, nextY, nextRadius) {
      if (Number.isFinite(nextX)) {
        x = nextX;
      }
      if (Number.isFinite(nextY)) {
        y = nextY;
      }
      if (Number.isFinite(nextRadius) && nextRadius > 16) {
        radius = nextRadius;
      }
    }

    function clearTransientInput() {
      componentState.pointerDragging = false;
      componentState.dragAccumulatedDelta = 0;
      componentState.keyHoldAxis = 0;
      componentState.keyHoldTimer = 0;
      componentState.activeDirection = 0;
    }

    function reset(initialStepOrAngle) {
      const startStep = Number.isFinite(initialStepOrAngle) ? initialStepOrAngle : 0;
      applyStep(startStep, true);
      componentState.committed = {
        selectedStep: componentState.selectedStep,
        rotationAngle: componentState.rotationAngle,
        selectedIndex: componentState.selectedIndex,
        calibrationValue: componentState.calibrationValue,
      };
      componentState.confirmFlash = 0;
      clearTransientInput();
    }

    /**
     * Commits the current deterministic calibration step and notifies the puzzle layer.
     */
    function confirm() {
      componentState.committed = {
        selectedStep: componentState.selectedStep,
        rotationAngle: componentState.rotationAngle,
        selectedIndex: componentState.selectedIndex,
        calibrationValue: componentState.calibrationValue,
      };
      componentState.confirmFlash = 0.45;

      const payload = {
        selectedStep: componentState.committed.selectedStep,
        stepCount,
        rotationAngle: componentState.committed.rotationAngle,
        selectedIndex: componentState.committed.selectedIndex,
        calibrationValue: componentState.committed.calibrationValue,
        pigment: { ...getSelectedPigment() },
      };

      if (onConfirm) {
        onConfirm(payload);
      }

      return payload;
    }

    function interpolateVisualAngle(dt) {
      const diff = shortestAngleDelta(componentState.visualAngle, componentState.rotationAngle);
      if (Math.abs(diff) <= 0.0005 || dt <= 0) {
        componentState.visualAngle = componentState.rotationAngle;
        return;
      }
      const alpha = 1 - Math.exp(-interpolationSpeed * dt);
      componentState.visualAngle = normalizeAngle(componentState.visualAngle + diff * alpha);
    }

    function processKeyboardInput(dt, axis) {
      if (axis === 0) {
        componentState.keyHoldAxis = 0;
        componentState.keyHoldTimer = 0;
        return 0;
      }

      // Immediate single discrete step on fresh press / direction reversal
      if (axis !== componentState.keyHoldAxis) {
        componentState.keyHoldAxis = axis;
        componentState.keyHoldTimer = keyRepeatDelay;
        stepBy(axis);
        return axis;
      }

      // Steady discrete stepping while key remains held
      componentState.keyHoldTimer -= dt;
      while (componentState.keyHoldTimer <= 0) {
        stepBy(axis);
        componentState.keyHoldTimer += keyRepeatInterval;
      }
      return axis;
    }

    function processPointerDrag(pointer) {
      const dx = pointer.x - x;
      const dy = pointer.y - y;
      const dist = Math.hypot(dx, dy);

      if (pointer.justPressed && dist >= radius * 0.32 && dist <= radius + 18) {
        componentState.pointerDragging = true;
        componentState.dragLastPointerAngle = normalizeAngle(Math.atan2(dy, dx) - TOP_OFFSET);
        componentState.dragAccumulatedDelta = 0;
      }

      if (!pointer.isDown || pointer.justReleased) {
        componentState.pointerDragging = false;
        componentState.dragAccumulatedDelta = 0;
        return 0;
      }

      if (!componentState.pointerDragging || dist < 6) {
        return 0;
      }

      const currAngle = normalizeAngle(Math.atan2(dy, dx) - TOP_OFFSET);
      const delta = shortestAngleDelta(componentState.dragLastPointerAngle, currAngle);
      componentState.dragLastPointerAngle = currAngle;
      componentState.dragAccumulatedDelta += delta;

      let steppedDir = 0;
      if (Math.abs(componentState.dragAccumulatedDelta) >= stepAngle) {
        const steps = componentState.dragAccumulatedDelta > 0
          ? Math.floor(componentState.dragAccumulatedDelta / stepAngle)
          : Math.ceil(componentState.dragAccumulatedDelta / stepAngle);
        if (steps !== 0) {
          stepBy(steps);
          componentState.dragAccumulatedDelta -= steps * stepAngle;
          steppedDir = steps > 0 ? 1 : -1;
        }
      } else if (Math.abs(delta) > 0.002) {
        steppedDir = delta > 0 ? 1 : -1;
      }

      return steppedDir;
    }

    /**
     * Updates discrete logical stepping (keyboard & pointer drag) and smooth
     * visual interpolation. When isActive is false, ignores all input.
     */
    function update(deltaSeconds, inputState, isActive) {
      const dt = Math.max(0, Number(deltaSeconds) || 0);
      const active = isActive !== false;

      if (componentState.confirmFlash > 0 && active) {
        componentState.confirmFlash = Math.max(0, componentState.confirmFlash - dt);
      }

      if (!active) {
        clearTransientInput();
        return;
      }

      let dir = 0;
      if (inputState) {
        const axis = Number.isFinite(inputState.rotationAxis)
          ? Math.sign(inputState.rotationAxis)
          : 0;
        const keyDir = processKeyboardInput(dt, axis);
        if (keyDir !== 0) {
          dir = keyDir;
        }

        if (inputState.pointer) {
          const dragDir = processPointerDrag(inputState.pointer);
          if (dragDir !== 0) {
            dir = dragDir;
          }
        }
      } else {
        componentState.keyHoldAxis = 0;
        componentState.keyHoldTimer = 0;
      }

      componentState.activeDirection = dir;
      interpolateVisualAngle(dt);
    }

    function drawDirectionChevron(ctx, side, isActive) {
      const arcAngle = side < 0 ? Math.PI : 0;
      const dist = radius + 24;
      const cx = x + Math.cos(arcAngle) * dist;
      const cy = y + Math.sin(arcAngle) * dist;
      const glowColor = isActive ? "#ffd45c" : "rgba(255, 248, 232, 0.42)";

      ctx.save();
      ctx.strokeStyle = isActive ? "rgba(255, 212, 92, 0.92)" : "rgba(255, 212, 92, 0.28)";
      ctx.lineWidth = isActive ? 3.2 : 2;
      ctx.lineCap = "round";
      ctx.beginPath();
      if (side < 0) {
        ctx.arc(x, y, radius + 16, Math.PI * 0.72, Math.PI * 1.28);
      } else {
        ctx.arc(x, y, radius + 16, -Math.PI * 0.28, Math.PI * 0.28);
      }
      ctx.stroke();

      ctx.fillStyle = glowColor;
      ctx.beginPath();
      if (side < 0) {
        ctx.moveTo(cx - 7, cy);
        ctx.lineTo(cx + 3, cy - 6);
        ctx.lineTo(cx + 3, cy + 6);
      } else {
        ctx.moveTo(cx + 7, cy);
        ctx.lineTo(cx - 3, cy - 6);
        ctx.lineTo(cx - 3, cy + 6);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    /**
     * Renders the circular micrometer with crisp contrast against the jungle scene.
     * Uses visualAngle for smooth pointer motion and logical rotationAngle for
     * the exact snapped step notch.
     */
    function draw(ctx) {
      const pending = hasPendingChange();
      const selected = getSelectedPigment();
      const flashAlpha = componentState.confirmFlash > 0
        ? Math.min(1, componentState.confirmFlash / 0.45)
        : 0;

      ctx.save();

      // 1. Protective dark halo & drop shadow
      ctx.shadowColor = "rgba(4, 15, 11, 0.72)";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "#081c17";
      ctx.beginPath();
      ctx.arc(x, y, radius + 6, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Confirmation pulse ring
      if (flashAlpha > 0) {
        ctx.strokeStyle = `rgba(167, 224, 85, ${flashAlpha * 0.85})`;
        ctx.lineWidth = 4 + (1 - flashAlpha) * 6;
        ctx.beginPath();
        ctx.arc(x, y, radius + 8 + (1 - flashAlpha) * 14, 0, TAU);
        ctx.stroke();
      }

      // 2. Machined brass/gold outer ring
      const outerGrad = ctx.createLinearGradient(x - radius, y - radius, x + radius, y + radius);
      outerGrad.addColorStop(0, "#ffe89a");
      outerGrad.addColorStop(0.5, "#d89e3c");
      outerGrad.addColorStop(1, "#8f5f1a");
      ctx.fillStyle = outerGrad;
      ctx.beginPath();
      ctx.arc(x, y, radius + 4, 0, TAU);
      ctx.fill();

      ctx.strokeStyle = pending ? "#fff0a6" : "rgba(255, 248, 232, 0.42)";
      ctx.lineWidth = pending ? 2 : 1.25;
      ctx.beginPath();
      ctx.arc(x, y, radius + 4, 0, TAU);
      ctx.stroke();

      // 3. Inner dial recessed face
      const innerR = radius - 3;
      const faceGrad = ctx.createRadialGradient(x, y - innerR * 0.25, 4, x, y, innerR);
      faceGrad.addColorStop(0, "#15463b");
      faceGrad.addColorStop(0.78, "#0b2821");
      faceGrad.addColorStop(1, "#061814");
      ctx.fillStyle = faceGrad;
      ctx.beginPath();
      ctx.arc(x, y, innerR, 0, TAU);
      ctx.fill();

      // 4. Pigment sector arcs
      const sectorSpan = TAU / pigments.length;
      const sectorR = innerR - 4;
      for (let i = 0; i < pigments.length; i += 1) {
        const pigment = pigments[i];
        const a0 = TOP_OFFSET + i * sectorSpan + 0.04;
        const a1 = TOP_OFFSET + (i + 1) * sectorSpan - 0.04;
        const isSelected = i === componentState.selectedIndex;

        ctx.strokeStyle = pigment.color;
        ctx.globalAlpha = isSelected ? 0.96 : 0.34;
        ctx.lineWidth = isSelected ? 5.5 : 3.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(x, y, sectorR, a0, a1);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // 5. Precision radial ticks
      const tickOuter = innerR - 8;
      for (let i = 0; i < tickCount; i += 1) {
        const ang = TOP_OFFSET + (i / tickCount) * TAU;
        const isMajor = i % (tickCount / pigments.length) === 0;
        const isStepTick = i % (tickCount / stepCount) === 0;
        const tickLen = isMajor ? 8.5 : isStepTick ? 5.5 : 3.0;

        ctx.strokeStyle = isMajor
          ? "#fff8e8"
          : isStepTick
            ? "rgba(255, 212, 92, 0.72)"
            : "rgba(255, 248, 232, 0.28)";
        ctx.lineWidth = isMajor ? 2 : 1.1;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(ang) * tickOuter, y + Math.sin(ang) * tickOuter);
        ctx.lineTo(x + Math.cos(ang) * (tickOuter - tickLen), y + Math.sin(ang) * (tickOuter - tickLen));
        ctx.stroke();
      }

      // Highlight exact deterministic selected step notch
      const stepAng = TOP_OFFSET + componentState.rotationAngle;
      ctx.fillStyle = selected.color;
      ctx.beginPath();
      ctx.arc(
        x + Math.cos(stepAng) * (tickOuter + 1),
        y + Math.sin(stepAng) * (tickOuter + 1),
        2.6,
        0,
        TAU
      );
      ctx.fill();

      // Committed marker dot when pending adjustment differs from committed step
      if (pending) {
        const commitAng = TOP_OFFSET + componentState.committed.rotationAngle;
        const mr = tickOuter + 1;
        ctx.fillStyle = "rgba(255, 248, 232, 0.75)";
        ctx.beginPath();
        ctx.arc(x + Math.cos(commitAng) * mr, y + Math.sin(commitAng) * mr, 3, 0, TAU);
        ctx.fill();
      }

      // 6. Smoothly interpolated pointer needle
      const pointerAng = TOP_OFFSET + componentState.visualAngle;
      const tipX = x + Math.cos(pointerAng) * (innerR - 6);
      const tipY = y + Math.sin(pointerAng) * (innerR - 6);
      const perpX = Math.cos(pointerAng + Math.PI / 2);
      const perpY = Math.sin(pointerAng + Math.PI / 2);
      const tailX = x - Math.cos(pointerAng) * 8;
      const tailY = y - Math.sin(pointerAng) * 8;

      ctx.fillStyle = "#fff8e8";
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(x + perpX * 4.5, y + perpY * 4.5);
      ctx.lineTo(tailX, tailY);
      ctx.lineTo(x - perpX * 4.5, y - perpY * 4.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = selected.color;
      ctx.beginPath();
      ctx.arc(tipX, tipY, 3.2, 0, TAU);
      ctx.fill();

      // 7. Selected pigment center jewel display
      const jewelR = Math.max(12, radius * 0.34);
      ctx.fillStyle = "#081b16";
      ctx.beginPath();
      ctx.arc(x, y, jewelR + 2.5, 0, TAU);
      ctx.fill();

      ctx.fillStyle = selected.color;
      ctx.beginPath();
      ctx.arc(x, y, jewelR, 0, TAU);
      ctx.fill();

      ctx.fillStyle = "rgba(255, 255, 255, 0.36)";
      ctx.beginPath();
      ctx.ellipse(x - jewelR * 0.28, y - jewelR * 0.32, jewelR * 0.34, jewelR * 0.18, -0.5, 0, TAU);
      ctx.fill();

      ctx.strokeStyle = pending ? "#ffd45c" : "rgba(255, 248, 232, 0.7)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x, y, jewelR, 0, TAU);
      ctx.stroke();

      // 8. Direction indicators
      drawDirectionChevron(ctx, -1, componentState.activeDirection < 0);
      drawDirectionChevron(ctx, 1, componentState.activeDirection > 0);

      ctx.restore();
    }

    function getState() {
      return {
        x,
        y,
        radius,
        stepCount,
        stepAngle,
        selectedStep: componentState.selectedStep,
        rotationAngle: componentState.rotationAngle,
        visualAngle: componentState.visualAngle,
        selectedIndex: componentState.selectedIndex,
        selectedPigment: { ...getSelectedPigment() },
        calibrationValue: componentState.calibrationValue,
        calibrationMin,
        calibrationMax,
        activeDirection: componentState.activeDirection,
        pointerDragging: componentState.pointerDragging,
        hasPendingChange: hasPendingChange(),
        isVisualSettled: angleDistance(componentState.visualAngle, componentState.rotationAngle) <= 0.0005,
        committed: { ...componentState.committed },
      };
    }

    reset(Number.isFinite(opts.initialStep) ? opts.initialStep : 0);

    return {
      update,
      draw,
      confirm,
      reset,
      stepBy,
      setStep,
      setAngle,
      setPosition,
      clearTransientInput,
      hasPendingChange,
      getSelectedPigment,
      getState,
    };
  }

  CM.createMicrometer = createMicrometer;
})(window);
