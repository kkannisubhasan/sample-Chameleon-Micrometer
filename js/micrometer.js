(function (global) {
  "use strict";

  const CM = (global.ChameleonMicrometer = global.ChameleonMicrometer || {});

  const TAU = Math.PI * 2;
  const TOP_OFFSET = -Math.PI / 2; // 0 rad points straight up (12 o'clock)

  const DEFAULT_PIGMENTS = Object.freeze([
    Object.freeze({ id: "lime", name: "Lime", color: "#a7e055" }),
    Object.freeze({ id: "teal", name: "Teal", color: "#2dd4bf" }),
    Object.freeze({ id: "coral", name: "Coral", color: "#ff6b6b" }),
    Object.freeze({ id: "violet", name: "Violet", color: "#c084fc" }),
  ]);

  function normalizeAngle(angle) {
    const mod = angle % TAU;
    return mod < 0 ? mod + TAU : mod;
  }

  function angleDistance(a, b) {
    const diff = Math.abs(normalizeAngle(a) - normalizeAngle(b));
    return Math.min(diff, TAU - diff);
  }

  /**
   * Reusable circular micrometer dial component.
   *
   * State tracks pending (live preview) rotationAngle, selectedIndex, and
   * calibrationValue separately from the committed snapshot. Puzzle data is
   * NOT mutated until confirm() is explicitly invoked.
   */
  function createMicrometer(options) {
    const opts = options || {};
    const pigments = Array.isArray(opts.pigments) && opts.pigments.length > 0
      ? opts.pigments
      : DEFAULT_PIGMENTS;
    const calibrationMin = Number.isFinite(opts.calibrationMin) ? opts.calibrationMin : 0;
    const calibrationMax = Number.isFinite(opts.calibrationMax) ? opts.calibrationMax : 100;
    const rotationSpeed = Number.isFinite(opts.rotationSpeed) ? opts.rotationSpeed : 1.9;
    const tickCount = Number.isInteger(opts.tickCount) && opts.tickCount >= 12 ? opts.tickCount : 48;
    const onConfirm = typeof opts.onConfirm === "function" ? opts.onConfirm : null;

    let x = Number.isFinite(opts.x) ? opts.x : 640;
    let y = Number.isFinite(opts.y) ? opts.y : 560;
    let radius = Number.isFinite(opts.radius) ? opts.radius : 48;

    const componentState = {
      rotationAngle: 0,
      selectedIndex: 0,
      calibrationValue: calibrationMin,
      activeDirection: 0, // -1 left, 0 idle, +1 right
      confirmFlash: 0,
      pointerDragging: false,
      committed: {
        rotationAngle: 0,
        selectedIndex: 0,
        calibrationValue: calibrationMin,
      },
    };

    function computeDerived(angle) {
      const normalized = normalizeAngle(angle);
      const ratio = normalized / TAU;
      const sectorCount = pigments.length;
      const selectedIndex = Math.floor(ratio * sectorCount) % sectorCount;
      const rawCal = calibrationMin + ratio * (calibrationMax - calibrationMin);
      const calibrationValue = Math.round(rawCal * 10) / 10;
      return { rotationAngle: normalized, selectedIndex, calibrationValue };
    }

    function applyAngle(angle) {
      const next = computeDerived(angle);
      componentState.rotationAngle = next.rotationAngle;
      componentState.selectedIndex = next.selectedIndex;
      componentState.calibrationValue = next.calibrationValue;
    }

    function hasPendingChange() {
      return angleDistance(componentState.rotationAngle, componentState.committed.rotationAngle) > 0.005;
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

    function setAngle(angle) {
      applyAngle(angle);
    }

    function reset(initialAngle) {
      const startAngle = Number.isFinite(initialAngle) ? initialAngle : 0;
      applyAngle(startAngle);
      componentState.committed = {
        rotationAngle: componentState.rotationAngle,
        selectedIndex: componentState.selectedIndex,
        calibrationValue: componentState.calibrationValue,
      };
      componentState.activeDirection = 0;
      componentState.confirmFlash = 0;
      componentState.pointerDragging = false;
    }

    /**
     * Commits the current dial adjustment and notifies the puzzle layer.
     * Nothing outside the micrometer changes until this method is called.
     */
    function confirm() {
      componentState.committed = {
        rotationAngle: componentState.rotationAngle,
        selectedIndex: componentState.selectedIndex,
        calibrationValue: componentState.calibrationValue,
      };
      componentState.confirmFlash = 0.45;

      const payload = {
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

    /**
     * Updates preview dial rotation, direction indicator state, and optional
     * pointer drag/aiming. Never mutates committed puzzle data.
     */
    function update(deltaSeconds, inputState) {
      const dt = Math.max(0, Number(deltaSeconds) || 0);
      const input = inputState || null;

      if (componentState.confirmFlash > 0) {
        componentState.confirmFlash = Math.max(0, componentState.confirmFlash - dt);
      }

      let dir = 0;

      if (input && Number.isFinite(input.rotationAxis) && input.rotationAxis !== 0) {
        dir = input.rotationAxis < 0 ? -1 : 1;
        applyAngle(componentState.rotationAngle + dir * rotationSpeed * dt);
      }

      // Optional direct pointer interaction on the dial face
      if (input && input.pointer) {
        const p = input.pointer;
        const dx = p.x - x;
        const dy = p.y - y;
        const dist = Math.hypot(dx, dy);

        if (p.justPressed && dist <= radius + 14 && dist >= radius * 0.42) {
          componentState.pointerDragging = true;
        }
        if (!p.isDown) {
          componentState.pointerDragging = false;
        }

        if (componentState.pointerDragging && dist > 6) {
          const targetAngle = normalizeAngle(Math.atan2(dy, dx) - TOP_OFFSET);
          const diff = targetAngle - componentState.rotationAngle;
          if (Math.abs(diff) > 0.002) {
            dir = Math.sin(diff) >= 0 ? 1 : -1;
          }
          applyAngle(targetAngle);
        }
      }

      componentState.activeDirection = dir;
    }

    function drawDirectionChevron(ctx, side, isActive) {
      const arcAngle = side < 0 ? Math.PI : 0;
      const dist = radius + 24;
      const cx = x + Math.cos(arcAngle) * dist;
      const cy = y + Math.sin(arcAngle) * dist;
      const glowColor = isActive ? "#ffd45c" : "rgba(255, 248, 232, 0.42)";

      ctx.save();
      // Curved indicator arc beside outer ring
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

      // Triangular directional arrowhead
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
     */
    function draw(ctx) {
      const pending = hasPendingChange();
      const selected = getSelectedPigment();
      const flashAlpha = componentState.confirmFlash > 0
        ? Math.min(1, componentState.confirmFlash / 0.45)
        : 0;

      ctx.save();

      // 1. Protective dark halo & drop shadow separating dial from jungle background
      ctx.shadowColor = "rgba(4, 15, 11, 0.72)";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "#081c17";
      ctx.beginPath();
      ctx.arc(x, y, radius + 6, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Subtle confirmation pulse ring on confirm()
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

      // Outer bezel rim outline
      ctx.strokeStyle = pending ? "#fff0a6" : "rgba(255, 248, 232, 0.42)";
      ctx.lineWidth = pending ? 2 : 1.25;
      ctx.beginPath();
      ctx.arc(x, y, radius + 4, 0, TAU);
      ctx.stroke();

      // 3. Inner dial recessed face (deep obsidian-emerald for high tick contrast)
      const innerR = radius - 3;
      const faceGrad = ctx.createRadialGradient(x, y - innerR * 0.25, 4, x, y, innerR);
      faceGrad.addColorStop(0, "#15463b");
      faceGrad.addColorStop(0.78, "#0b2821");
      faceGrad.addColorStop(1, "#061814");
      ctx.fillStyle = faceGrad;
      ctx.beginPath();
      ctx.arc(x, y, innerR, 0, TAU);
      ctx.fill();

      // 4. Pigment sector arcs along the outer edge of the inner dial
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

      // 5. Precision radial tick marks
      const tickOuter = innerR - 8;
      for (let i = 0; i < tickCount; i += 1) {
        const ang = TOP_OFFSET + (i / tickCount) * TAU;
        const isMajor = i % (tickCount / pigments.length) === 0;
        const isMid = !isMajor && i % 4 === 0;
        const tickLen = isMajor ? 8.5 : isMid ? 5.5 : 3.2;

        ctx.strokeStyle = isMajor
          ? "#fff8e8"
          : isMid
            ? "rgba(255, 212, 92, 0.72)"
            : "rgba(255, 248, 232, 0.32)";
        ctx.lineWidth = isMajor ? 2 : 1.1;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(ang) * tickOuter, y + Math.sin(ang) * tickOuter);
        ctx.lineTo(x + Math.cos(ang) * (tickOuter - tickLen), y + Math.sin(ang) * (tickOuter - tickLen));
        ctx.stroke();
      }

      // 6. Subtle committed-angle diamond marker when a pending change exists
      if (pending) {
        const commitAng = TOP_OFFSET + componentState.committed.rotationAngle;
        const mr = tickOuter + 1;
        const mx = x + Math.cos(commitAng) * mr;
        const my = y + Math.sin(commitAng) * mr;
        ctx.fillStyle = "rgba(255, 248, 232, 0.65)";
        ctx.beginPath();
        ctx.arc(mx, my, 3, 0, TAU);
        ctx.fill();
      }

      // 7. Pointer needle
      const pointerAng = TOP_OFFSET + componentState.rotationAngle;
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

      // Highlighted tip in active pigment colour
      ctx.fillStyle = selected.color;
      ctx.beginPath();
      ctx.arc(tipX, tipY, 3.2, 0, TAU);
      ctx.fill();

      // 8. Selected pigment center jewel display
      const jewelR = Math.max(12, radius * 0.34);
      ctx.fillStyle = "#081b16";
      ctx.beginPath();
      ctx.arc(x, y, jewelR + 2.5, 0, TAU);
      ctx.fill();

      ctx.fillStyle = selected.color;
      ctx.beginPath();
      ctx.arc(x, y, jewelR, 0, TAU);
      ctx.fill();

      // Crisp specular highlight on the pigment jewel
      ctx.fillStyle = "rgba(255, 255, 255, 0.36)";
      ctx.beginPath();
      ctx.ellipse(x - jewelR * 0.28, y - jewelR * 0.32, jewelR * 0.34, jewelR * 0.18, -0.5, 0, TAU);
      ctx.fill();

      // Jewel ring border
      ctx.strokeStyle = pending ? "#ffd45c" : "rgba(255, 248, 232, 0.7)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x, y, jewelR, 0, TAU);
      ctx.stroke();

      // 9. Direction indicators flanking left/right sides of the outer ring
      drawDirectionChevron(ctx, -1, componentState.activeDirection < 0);
      drawDirectionChevron(ctx, 1, componentState.activeDirection > 0);

      ctx.restore();
    }

    function getState() {
      return {
        x,
        y,
        radius,
        rotationAngle: componentState.rotationAngle,
        selectedIndex: componentState.selectedIndex,
        selectedPigment: { ...getSelectedPigment() },
        calibrationValue: componentState.calibrationValue,
        calibrationMin,
        calibrationMax,
        activeDirection: componentState.activeDirection,
        hasPendingChange: hasPendingChange(),
        committed: { ...componentState.committed },
      };
    }

    // Initialize derived state cleanly
    reset(Number.isFinite(opts.initialAngle) ? opts.initialAngle : 0);

    return {
      update,
      draw,
      confirm,
      reset,
      setAngle,
      setPosition,
      hasPendingChange,
      getSelectedPigment,
      getState,
    };
  }

  CM.createMicrometer = createMicrometer;
})(window);
