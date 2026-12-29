(function (global) {
  "use strict";

  const CM = (global.ChameleonMicrometer = global.ChameleonMicrometer || {});

  /**
   * Stateless Canvas 2D renderer for Chameleon Micrometer.
   * Reads pre-updated state from game.update() and never mutates simulation state.
   */
  function createRenderer(canvasManager, config) {
    const { ctx, logicalWidth: W, logicalHeight: H, worldBounds, playArea } = canvasManager;
    const P = config.palette;

    function fillChromaticWash(time) {
      // Base vertical jungle gradient
      const baseGrad = ctx.createLinearGradient(0, 0, 0, H);
      baseGrad.addColorStop(0, P.skyTop);
      baseGrad.addColorStop(0.5, P.skyMid);
      baseGrad.addColorStop(1, P.foliageDark);
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, W, H);

      // Slow ambient chromatic light pools for a colourful jungle placeholder backdrop
      const driftA = Math.sin(time * 0.25) * 70;
      const driftB = Math.cos(time * 0.2) * 55;

      const pools = [
        { x: W * 0.2 + driftA, y: H * 0.26, r: 440, color: "rgba(45, 212, 191, 0.24)" },
        { x: W * 0.8 - driftA * 0.8, y: H * 0.24, r: 420, color: "rgba(255, 212, 92, 0.20)" },
        { x: W * 0.5 + driftB, y: H * 0.16, r: 380, color: "rgba(167, 224, 85, 0.20)" },
        { x: W * 0.18 - driftB * 0.6, y: H * 0.78, r: 360, color: "rgba(179, 125, 255, 0.14)" },
        { x: W * 0.82 + driftB * 0.5, y: H * 0.8, r: 360, color: "rgba(255, 107, 107, 0.14)" },
      ];

      for (const pool of pools) {
        const grad = ctx.createRadialGradient(pool.x, pool.y, 18, pool.x, pool.y, pool.r);
        grad.addColorStop(0, pool.color);
        grad.addColorStop(1, "rgba(18, 66, 58, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
      }

      // Angled canopy sunbeams
      const sway = Math.sin(time * 0.35) * 16;
      const beams = [
        { x: 220 + sway * 0.6, w: 120, alpha: 0.08 },
        { x: 520 - sway * 0.4, w: 185, alpha: 0.11 },
        { x: 860 + sway * 0.5, w: 135, alpha: 0.08 },
      ];

      for (const beam of beams) {
        const beamGrad = ctx.createLinearGradient(beam.x, 0, beam.x + 150, H);
        beamGrad.addColorStop(0, `rgba(255, 240, 170, ${beam.alpha})`);
        beamGrad.addColorStop(0.7, `rgba(167, 224, 85, ${beam.alpha * 0.35})`);
        beamGrad.addColorStop(1, "rgba(255, 240, 170, 0)");
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(beam.x, 0);
        ctx.lineTo(beam.x + beam.w, 0);
        ctx.lineTo(beam.x + beam.w + 220, H);
        ctx.lineTo(beam.x + 110, H);
        ctx.closePath();
        ctx.fill();
      }
    }

    function drawDistantHills() {
      ctx.fillStyle = P.mistFar;
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, 440);
      ctx.quadraticCurveTo(210, 345, 440, 428);
      ctx.quadraticCurveTo(680, 318, 920, 412);
      ctx.quadraticCurveTo(1120, 342, W, 405);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = P.mistMid;
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, 520);
      ctx.quadraticCurveTo(260, 435, 520, 515);
      ctx.quadraticCurveTo(790, 420, 1040, 505);
      ctx.quadraticCurveTo(1180, 470, W, 510);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();
    }

    function drawLeaf(x, y, length, width, angle, color, highlightColor) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(length * 0.48, -width, length, 0);
      ctx.quadraticCurveTo(length * 0.48, width, 0, 0);
      ctx.closePath();
      ctx.fill();

      if (highlightColor) {
        ctx.strokeStyle = highlightColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(length * 0.08, 0);
        ctx.quadraticCurveTo(length * 0.5, -width * 0.08, length * 0.88, 0);
        ctx.stroke();
      }

      ctx.restore();
    }

    function drawBlossom(x, y, radius, petalColor, centerColor) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = petalColor;
      for (let i = 0; i < 5; i += 1) {
        const angle = (Math.PI * 2 * i) / 5;
        ctx.beginPath();
        ctx.arc(
          Math.cos(angle) * radius * 0.68,
          Math.sin(angle) * radius * 0.68,
          radius * 0.52,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.fillStyle = centerColor;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawCanopyFraming(time) {
      const sway = Math.sin(time * 0.9) * 0.025;

      // Hanging side vines kept outside the centered play area margins
      ctx.save();
      ctx.strokeStyle = P.vineDark;
      ctx.lineWidth = 5;
      ctx.lineCap = "round";

      ctx.beginPath();
      ctx.moveTo(86, -10);
      ctx.quadraticCurveTo(72 + Math.sin(time * 0.8) * 10, 145, 96 + Math.sin(time * 0.8) * 12, 275);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(W - 92, -10);
      ctx.quadraticCurveTo(W - 76 + Math.cos(time * 0.7) * 9, 150, W - 102 + Math.cos(time * 0.7) * 11, 290);
      ctx.stroke();
      ctx.restore();

      // Top-left foliage cluster
      drawLeaf(-18, 22, 185, 68, 0.28 + sway, P.foliageDark, "rgba(155, 224, 83, 0.24)");
      drawLeaf(-14, 78, 155, 54, 0.6 + sway * 0.8, P.foliageMid, "rgba(155, 224, 83, 0.30)");
      drawLeaf(28, -8, 148, 50, 0.96 - sway * 0.6, P.foliageBright, "rgba(255, 248, 232, 0.22)");

      // Top-right foliage cluster
      drawLeaf(W + 18, 20, 190, 70, Math.PI - 0.3 - sway, P.foliageDark, "rgba(155, 224, 83, 0.24)");
      drawLeaf(W + 12, 82, 158, 55, Math.PI - 0.62 - sway * 0.7, P.foliageMid, "rgba(155, 224, 83, 0.28)");
      drawLeaf(W - 32, -8, 146, 50, Math.PI - 0.96 + sway * 0.6, P.foliageBright, "rgba(255, 248, 232, 0.22)");

      // Bottom-left lush leaves
      drawLeaf(-22, H - 10, 210, 76, -0.34 + sway * 0.6, P.foliageDark, "rgba(155, 224, 83, 0.24)");
      drawLeaf(24, H + 10, 178, 62, -0.82 - sway * 0.5, P.foliageMid, "rgba(155, 224, 83, 0.30)");
      drawLeaf(74, H + 8, 140, 46, -1.18 + sway * 0.7, P.foliageBright, "rgba(255, 248, 232, 0.22)");

      // Bottom-right lush leaves
      drawLeaf(W + 22, H - 12, 210, 76, Math.PI + 0.35 - sway * 0.6, P.foliageDark, "rgba(155, 224, 83, 0.24)");
      drawLeaf(W - 26, H + 10, 178, 62, Math.PI + 0.82 + sway * 0.5, P.foliageMid, "rgba(155, 224, 83, 0.30)");
      drawLeaf(W - 76, H + 8, 140, 46, Math.PI + 1.18 - sway * 0.7, P.foliageBright, "rgba(255, 248, 232, 0.22)");

      // Chromatic jungle blossom accents
      drawBlossom(78, 114, 12, P.blossomCoral, P.blossomGold);
      drawBlossom(W - 84, 120, 11, P.blossomViolet, P.blossomGold);
      drawBlossom(118, H - 72, 11, P.blossomGold, P.blossomCoral);
      drawBlossom(W - 122, H - 68, 12, P.blossomCoral, P.blossomGold);
    }

    function drawAmbientMotes(motes) {
      ctx.save();
      for (const mote of motes) {
        ctx.globalAlpha = mote.alpha;
        ctx.fillStyle = mote.tint;
        ctx.beginPath();
        ctx.arc(mote.x, mote.y, mote.drawRadius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawWorldBoundaryFrame() {
      ctx.save();
      ctx.strokeStyle = P.boundaryOuter;
      ctx.lineWidth = 3;
      ctx.strokeRect(
        worldBounds.left + 1.5,
        worldBounds.top + 1.5,
        worldBounds.width - 3,
        worldBounds.height - 3
      );
      ctx.restore();
    }

    /**
     * Draws a decorative micrometer-inspired rule along the lower world margin.
     */
    function drawMicrometerBorderMotif() {
      const startX = playArea.left + 80;
      const endX = playArea.right - 80;
      const y = H - 18;
      const span = endX - startX;
      const divisions = 40;

      ctx.save();
      ctx.strokeStyle = P.scaleGold;
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.moveTo(startX, y);
      ctx.lineTo(endX, y);
      ctx.stroke();

      for (let i = 0; i <= divisions; i += 1) {
        const x = startX + (span * i) / divisions;
        const isMajor = i % 10 === 0;
        const isMid = i % 5 === 0 && !isMajor;
        const tickH = isMajor ? 11 : isMid ? 7 : 4;

        ctx.strokeStyle = isMajor ? P.scaleGold : P.scaleTick;
        ctx.lineWidth = isMajor ? 2 : 1.2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y - tickH);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawMascotChameleon(cx, cy, scale, time) {
      const bob = Math.sin(time * 1.8) * 3;
      const tailShift = (Math.sin(time * 0.7) + 1) * 0.5;

      ctx.save();
      ctx.translate(cx, cy + bob);
      ctx.scale(scale, scale);

      // Branch
      ctx.strokeStyle = P.branchMain;
      ctx.lineWidth = 18;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-170, 42);
      ctx.quadraticCurveTo(0, 12, 165, 34);
      ctx.stroke();

      ctx.strokeStyle = P.branchHighlight;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-150, 35);
      ctx.quadraticCurveTo(0, 6, 140, 27);
      ctx.stroke();

      drawLeaf(115, 22, 48, 16, -0.5, P.foliageLime, "rgba(255,255,255,0.28)");

      // Curled tail
      ctx.strokeStyle = tailShift > 0.5 ? P.chameleonBody : P.chameleonStripe;
      ctx.lineWidth = 14;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(-86, -4, 30, Math.PI * 0.15, Math.PI * 1.85);
      ctx.stroke();

      // Body
      const bodyGrad = ctx.createLinearGradient(-70, -45, 70, 25);
      bodyGrad.addColorStop(0, P.chameleonStripe);
      bodyGrad.addColorStop(0.55, P.chameleonBody);
      bodyGrad.addColorStop(1, P.foliageBright);

      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(-6, -12, 68, 38, -0.08, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = P.chameleonBelly;
      ctx.beginPath();
      ctx.ellipse(-6, 10, 48, 13, -0.06, 0, Math.PI);
      ctx.fill();

      ctx.fillStyle = "rgba(255, 212, 92, 0.45)";
      for (const sx of [-36, -14, 8, 28]) {
        ctx.beginPath();
        ctx.roundRect(sx, -42, 8, 28, 4);
        ctx.fill();
      }

      // Feet
      ctx.strokeStyle = P.chameleonBody;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(-26, 12);
      ctx.lineTo(-26, 26);
      ctx.moveTo(28, 8);
      ctx.lineTo(30, 24);
      ctx.stroke();

      // Crest & head
      ctx.fillStyle = P.chameleonCrest;
      ctx.beginPath();
      ctx.moveTo(42, -32);
      ctx.lineTo(68, -62);
      ctx.lineTo(80, -24);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = P.chameleonBody;
      ctx.beginPath();
      ctx.ellipse(66, -16, 30, 24, 0.14, 0, Math.PI * 2);
      ctx.fill();

      // Eye turret
      ctx.fillStyle = P.foliageLime;
      ctx.beginPath();
      ctx.arc(72, -20, 12, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = P.creamText;
      ctx.beginPath();
      ctx.arc(74, -20, 7.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#102a22";
      ctx.beginPath();
      ctx.arc(76, -20, 3.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(77.5, -21.5, 1.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    /**
     * Renders the centered single-screen play area with a chromatic jungle
     * placeholder interior, logical coordinate grid, and explicit boundaries.
     */
    function drawPlayArea(time) {
      const { x, y, width, height, left, top, right, bottom, centerX, centerY, cornerRadius } = playArea;
      const cell = config.gridCellSize;

      ctx.save();

      // Outer ambient glow halo around play-area boundary
      ctx.shadowColor = P.playAreaGlow;
      ctx.shadowBlur = 24;
      ctx.fillStyle = "rgba(8, 28, 23, 0.72)";
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, cornerRadius);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Clip interior content strictly to the centered play area bounds
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, cornerRadius);
      ctx.clip();

      // Chromatic jungle placeholder surface gradient
      const surfaceGrad = ctx.createLinearGradient(left, top, right, bottom);
      surfaceGrad.addColorStop(0, "rgba(18, 72, 58, 0.90)");
      surfaceGrad.addColorStop(0.5, "rgba(12, 50, 44, 0.92)");
      surfaceGrad.addColorStop(1, "rgba(16, 44, 52, 0.90)");
      ctx.fillStyle = surfaceGrad;
      ctx.fillRect(x, y, width, height);

      // Gentle chromatic accent wash drifting inside the clearing
      const shift = Math.sin(time * 0.4) * 90;
      const accentGradA = ctx.createRadialGradient(
        centerX - 240 + shift,
        top + 110,
        24,
        centerX - 240 + shift,
        top + 110,
        340
      );
      accentGradA.addColorStop(0, "rgba(167, 224, 85, 0.16)");
      accentGradA.addColorStop(1, "rgba(167, 224, 85, 0)");
      ctx.fillStyle = accentGradA;
      ctx.fillRect(x, y, width, height);

      const accentGradB = ctx.createRadialGradient(
        centerX + 250 - shift * 0.7,
        bottom - 90,
        20,
        centerX + 250 - shift * 0.7,
        bottom - 90,
        320
      );
      accentGradB.addColorStop(0, "rgba(45, 212, 191, 0.16)");
      accentGradB.addColorStop(0.6, "rgba(179, 125, 255, 0.08)");
      accentGradB.addColorStop(1, "rgba(45, 212, 191, 0)");
      ctx.fillStyle = accentGradB;
      ctx.fillRect(x, y, width, height);

      // Subtle logical coordinate grid (12 x 7 cells @ 80px)
      ctx.strokeStyle = P.playAreaGrid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = left + cell; gx < right; gx += cell) {
        ctx.moveTo(gx, top);
        ctx.lineTo(gx, bottom);
      }
      for (let gy = top + cell; gy < bottom; gy += cell) {
        ctx.moveTo(left, gy);
        ctx.lineTo(right, gy);
      }
      ctx.stroke();

      // Subtle crosshair at exact logical center
      ctx.strokeStyle = "rgba(255, 212, 92, 0.22)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(centerX - 18, centerY);
      ctx.lineTo(centerX + 18, centerY);
      ctx.moveTo(centerX, centerY - 18);
      ctx.lineTo(centerX, centerY + 18);
      ctx.stroke();

      // Small mascot chameleon inside placeholder clearing
      drawMascotChameleon(centerX, centerY - 22, 1.08, time);

      // Clear placeholder typography
      ctx.textAlign = "center";
      ctx.fillStyle = P.creamText;
      ctx.font = "700 22px 'Trebuchet MS', 'Segoe UI', sans-serif";
      ctx.fillText("Main Gameplay Play Area", centerX, bottom - 84);

      ctx.fillStyle = P.creamMuted;
      ctx.font = "500 14px system-ui, -apple-system, 'Segoe UI', sans-serif";
      ctx.fillText(
        `Fixed logical bounds: ${width} \u00d7 ${height} inside ${W} \u00d7 ${H} world (12 \u00d7 7 grid)`,
        centerX,
        bottom - 58
      );

      // Subtle corner coordinate markers
      ctx.font = "600 11px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillStyle = "rgba(255, 212, 92, 0.56)";
      ctx.textAlign = "left";
      ctx.fillText(`(${left}, ${top})`, left + 18, top + 24);
      ctx.textAlign = "right";
      ctx.fillText(`(${right}, ${bottom})`, right - 18, bottom - 14);

      ctx.restore(); // end interior clip

      // Crisp play-area boundary stroke
      ctx.strokeStyle = P.playAreaBorder;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, cornerRadius);
      ctx.stroke();

      // Boundary ruler ticks along left/right & top/bottom edges
      ctx.strokeStyle = "rgba(255, 212, 92, 0.48)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let gx = left + cell; gx < right; gx += cell) {
        ctx.moveTo(gx, top);
        ctx.lineTo(gx, top + 8);
        ctx.moveTo(gx, bottom);
        ctx.lineTo(gx, bottom - 8);
      }
      for (let gy = top + cell; gy < bottom; gy += cell) {
        ctx.moveTo(left, gy);
        ctx.lineTo(left + 8, gy);
        ctx.moveTo(right, gy);
        ctx.lineTo(right - 8, gy);
      }
      ctx.stroke();

      ctx.restore();
    }

    function render(state) {
      const time = state.elapsedSeconds;

      // Clear physical backing canvas (handles letterbox/pillarbox margins seamlessly)
      canvasManager.resetTransform();
      ctx.fillStyle = P.letterboxFill;
      ctx.fillRect(0, 0, canvasManager.canvas.width, canvasManager.canvas.height);

      // Apply uniform fixed logical transform (1280 x 720 centered & HiDPI-scaled)
      canvasManager.applyLogicalTransform();

      ctx.save();
      ctx.beginPath();
      ctx.rect(worldBounds.left, worldBounds.top, worldBounds.width, worldBounds.height);
      ctx.clip();

      fillChromaticWash(time);
      drawDistantHills();
      drawAmbientMotes(state.motes);

      if (state.screen === config.screens.STAGE) {
        drawPlayArea(time);
      } else {
        drawMascotChameleon(W - 210, H - 150, 0.72, time);
      }

      drawCanopyFraming(time);
      drawMicrometerBorderMotif();
      drawWorldBoundaryFrame();

      ctx.restore();
    }

    return { render };
  }

  CM.createRenderer = createRenderer;
})(window);
