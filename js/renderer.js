(function (global) {
  "use strict";

  const CM = (global.ChameleonMicrometer = global.ChameleonMicrometer || {});

  /**
   * Stateless layered Canvas 2D renderer for Chameleon Micrometer.
   * Uses reusable procedural drawing helpers (no external images) and keeps
   * the central play area clear and readable for rails, bridges, nodes, and
   * the micrometer in upcoming phases.
   */
  function createRenderer(canvasManager, config, puzzleLayout, micrometerComponent) {
    const {
      ctx,
      logicalWidth: W,
      logicalHeight: H,
      worldBounds,
      playArea,
    } = canvasManager;
    const layout =
      puzzleLayout ||
      (typeof CM.createPuzzleLayout === "function"
        ? CM.createPuzzleLayout(playArea)
        : null);
    const micrometer = micrometerComponent || null;
    const P = config.palette;

    /* ---------------------------------------------------------------------- */
    /* Reusable botanical & environment primitives                            */
    /* ---------------------------------------------------------------------- */

    function drawPointedLeaf(x, y, length, width, angle, color, veinColor) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(length * 0.42, -width, length, 0);
      ctx.quadraticCurveTo(length * 0.42, width, 0, 0);
      ctx.closePath();
      ctx.fill();

      if (veinColor) {
        ctx.strokeStyle = veinColor;
        ctx.lineWidth = Math.max(1.2, length * 0.012);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(length * 0.05, 0);
        ctx.quadraticCurveTo(length * 0.5, -width * 0.05, length * 0.9, 0);
        ctx.stroke();

        // Subtle side veins
        ctx.lineWidth = Math.max(0.8, length * 0.006);
        for (const t of [0.28, 0.46, 0.64]) {
          const vx = length * t;
          const span = width * Math.sin(t * Math.PI) * 0.58;
          ctx.beginPath();
          ctx.moveTo(vx, 0);
          ctx.lineTo(vx + length * 0.09, -span);
          ctx.moveTo(vx, 0);
          ctx.lineTo(vx + length * 0.09, span);
          ctx.stroke();
        }
      }

      ctx.restore();
    }

    /**
     * Draws a stylized split tropical monstera leaf with fanned lobe notches.
     */
    function drawMonsteraLeaf(x, y, radius, angle, color, veinColor) {
      const lobeCount = 4;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-radius * 0.12, 0);
      ctx.quadraticCurveTo(radius * 0.25, -radius * 0.92, radius * 0.95, 0);
      ctx.quadraticCurveTo(radius * 0.25, radius * 0.92, -radius * 0.12, 0);
      ctx.closePath();
      ctx.fill();

      // Carve stylized dark-edge splits using background-matched notches
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = veinColor || "rgba(195, 240, 130, 0.25)";
      ctx.lineWidth = Math.max(1.4, radius * 0.02);
      ctx.lineCap = "round";

      // Center midrib
      ctx.beginPath();
      ctx.moveTo(-radius * 0.05, 0);
      ctx.lineTo(radius * 0.86, 0);
      ctx.stroke();

      // Lateral ribs
      for (let i = 1; i <= lobeCount; i += 1) {
        const t = i / (lobeCount + 1);
        const rx = radius * (0.1 + t * 0.68);
        const ry = radius * Math.sin(t * Math.PI) * 0.56;
        ctx.beginPath();
        ctx.moveTo(rx - radius * 0.06, 0);
        ctx.lineTo(rx + radius * 0.08, -ry);
        ctx.moveTo(rx - radius * 0.06, 0);
        ctx.lineTo(rx + radius * 0.08, ry);
        ctx.stroke();
      }

      // Outer scalloped dark notch accents to read clearly as monstera splits
      ctx.strokeStyle = "rgba(6, 21, 17, 0.55)";
      ctx.lineWidth = Math.max(3, radius * 0.055);
      for (let i = 1; i <= 3; i += 1) {
        const t = 0.24 + i * 0.17;
        const sx = radius * t;
        const edgeY = radius * Math.sin(t * Math.PI) * 0.66;
        ctx.beginPath();
        ctx.moveTo(sx + radius * 0.06, -edgeY);
        ctx.lineTo(sx - radius * 0.04, -edgeY * 0.34);
        ctx.moveTo(sx + radius * 0.06, edgeY);
        ctx.lineTo(sx - radius * 0.04, edgeY * 0.34);
        ctx.stroke();
      }

      ctx.restore();
    }

    /**
     * Draws an arching palm frond made of paired fanning leaflets along a stem.
     */
    function drawPalmFrond(x, y, length, angle, curvature, leafletCount, color, stemColor) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);

      const cpX = length * 0.5;
      const cpY = curvature;
      const endX = length;
      const endY = curvature * 0.35;

      // Rachis stem
      ctx.strokeStyle = stemColor || color;
      ctx.lineWidth = Math.max(2.2, length * 0.018);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(cpX, cpY, endX, endY);
      ctx.stroke();

      // Fanning leaflets along curve
      ctx.fillStyle = color;
      for (let i = 1; i <= leafletCount; i += 1) {
        const t = i / (leafletCount + 1);
        const inv = 1 - t;
        const px = inv * inv * 0 + 2 * inv * t * cpX + t * t * endX;
        const py = inv * inv * 0 + 2 * inv * t * cpY + t * t * endY;
        const dx = 2 * inv * cpX + 2 * t * (endX - cpX);
        const dy = 2 * inv * cpY + 2 * t * (endY - cpY);
        const tangent = Math.atan2(dy, dx);
        const leafLen = length * (0.28 + 0.14 * Math.sin(t * Math.PI)) * (1 - t * 0.32);
        const leafW = Math.max(4, leafLen * 0.16);

        for (const side of [-1, 1]) {
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(tangent + side * (0.92 - t * 0.28));
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(leafLen * 0.52, -side * leafW, leafLen, side * leafW * 0.2);
          ctx.quadraticCurveTo(leafLen * 0.42, side * leafW * 0.55, 0, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      ctx.restore();
    }

    /**
     * Draws a delicate fern sprig with tapering paired pinnae.
     */
    function drawFernSprig(x, y, length, angle, color, stemColor) {
      drawPalmFrond(x, y, length, angle, -length * 0.08, 9, color, stemColor);
    }

    /**
     * Draws a curved jungle branch with bark highlight, optional fork twig, and moss pads.
     */
    function drawBranch(opts) {
      const {
        startX,
        startY,
        cpX,
        cpY,
        endX,
        endY,
        thickness,
        color,
        highlightColor,
        mossColor,
        fork,
      } = opts;

      ctx.save();
      ctx.lineCap = "round";

      // Main bough shadow outline
      ctx.strokeStyle = P.branchDark;
      ctx.lineWidth = thickness + 5;
      ctx.beginPath();
      ctx.moveTo(startX, startY + 2);
      ctx.quadraticCurveTo(cpX, cpY + 2, endX, endY + 2);
      ctx.stroke();

      // Main bough body
      ctx.strokeStyle = color || P.branchMain;
      ctx.lineWidth = thickness;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo(cpX, cpY, endX, endY);
      ctx.stroke();

      // Upper warm bark highlight
      ctx.strokeStyle = highlightColor || P.branchHighlight;
      ctx.lineWidth = Math.max(2, thickness * 0.26);
      ctx.beginPath();
      ctx.moveTo(startX, startY - thickness * 0.24);
      ctx.quadraticCurveTo(cpX, cpY - thickness * 0.26, endX, endY - thickness * 0.18);
      ctx.stroke();

      // Optional fork twig
      if (fork) {
        ctx.strokeStyle = color || P.branchMain;
        ctx.lineWidth = Math.max(4, thickness * 0.45);
        ctx.beginPath();
        ctx.moveTo(fork.x, fork.y);
        ctx.quadraticCurveTo(fork.cpX, fork.cpY, fork.endX, fork.endY);
        ctx.stroke();
      }

      // Soft moss cushions along the upper curve
      if (mossColor) {
        ctx.fillStyle = mossColor;
        for (const t of [0.3, 0.56]) {
          const inv = 1 - t;
          const mx = inv * inv * startX + 2 * inv * t * cpX + t * t * endX;
          const my = inv * inv * startY + 2 * inv * t * cpY + t * t * endY - thickness * 0.42;
          ctx.beginPath();
          ctx.ellipse(mx, my, thickness * 0.85, thickness * 0.28, -0.06, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }

    /**
     * Draws a gently swaying hanging vine with alternating leaf pairs and a curled tip.
     */
    function drawHangingVine(x, startY, length, swayAmp, swayFreq, phase, time, leafPairs) {
      const sway = Math.sin(time * swayFreq + phase) * swayAmp;
      const midX = x + sway * 0.65;
      const midY = startY + length * 0.5;
      const endX = x + sway * 1.15;
      const endY = startY + length;

      ctx.save();
      ctx.lineCap = "round";

      // Shadow strand
      ctx.strokeStyle = P.vineDark;
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(x, startY);
      ctx.quadraticCurveTo(midX, midY, endX, endY);
      ctx.stroke();

      // Lighter vine highlight
      ctx.strokeStyle = P.vineMid;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x - 0.5, startY);
      ctx.quadraticCurveTo(midX - 0.5, midY, endX - 0.5, endY);
      ctx.stroke();

      // Small alternating leaves along vine
      for (let i = 1; i <= leafPairs; i += 1) {
        const t = i / (leafPairs + 1);
        const inv = 1 - t;
        const lx = inv * inv * x + 2 * inv * t * midX + t * t * endX;
        const ly = inv * inv * startY + 2 * inv * t * midY + t * t * endY;
        const side = i % 2 === 0 ? 1 : -1;
        const angle = side > 0 ? 0.52 + sway * 0.008 : Math.PI - 0.52 + sway * 0.008;
        drawPointedLeaf(lx, ly, 16 + (i % 2) * 5, 6.5, angle, P.vineLeaf, P.foliageVeinSoft);
      }

      // Curled tendril at tip
      ctx.strokeStyle = P.vineMid;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(endX + (sway >= 0 ? 5 : -5), endY + 5, 6, 0, Math.PI * 1.45);
      ctx.stroke();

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

    function drawMistyRidge(baseY, peaks, color, hazeTopColor) {
      ctx.save();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, baseY);
      for (let i = 0; i < peaks.length; i += 1) {
        const peak = peaks[i];
        ctx.quadraticCurveTo(peak.cpX, peak.cpY, peak.x, peak.y);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      if (hazeTopColor) {
        const haze = ctx.createLinearGradient(0, baseY - 110, 0, baseY + 120);
        haze.addColorStop(0, "rgba(182, 232, 198, 0)");
        haze.addColorStop(0.55, hazeTopColor);
        haze.addColorStop(1, "rgba(182, 232, 198, 0)");
        ctx.fillStyle = haze;
        ctx.fillRect(0, baseY - 110, W, 230);
      }
      ctx.restore();
    }

    function drawSilhouettePalm(baseX, baseY, height, leanX, crownRadius, color) {
      ctx.save();
      const topX = baseX + leanX;
      const topY = baseY - height;

      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(6, height * 0.045);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.quadraticCurveTo(baseX + leanX * 0.45, baseY - height * 0.55, topX, topY);
      ctx.stroke();

      // Fanning crown silhouettes
      const angles = [-2.55, -2.05, -1.52, -0.98, -0.45, 0.05];
      for (const ang of angles) {
        drawPointedLeaf(topX, topY, crownRadius, crownRadius * 0.16, ang, color, null);
      }
      ctx.restore();
    }

    function drawSunbeam(topX, width, slant, alpha) {
      ctx.save();
      const grad = ctx.createLinearGradient(topX, 0, topX + slant * 0.7, H);
      grad.addColorStop(0, `rgba(255, 244, 186, ${alpha})`);
      grad.addColorStop(0.55, `rgba(176, 230, 118, ${alpha * 0.42})`);
      grad.addColorStop(1, "rgba(255, 244, 186, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(topX, 0);
      ctx.lineTo(topX + width, 0);
      ctx.lineTo(topX + width + slant, H);
      ctx.lineTo(topX + slant * 0.55, H);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function drawDappledLightSpot(x, y, radius, alpha, tint) {
      ctx.save();
      const grad = ctx.createRadialGradient(x, y, 2, x, y, radius);
      grad.addColorStop(0, `rgba(${tint}, ${alpha})`);
      grad.addColorStop(1, `rgba(${tint}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    /* ---------------------------------------------------------------------- */
    /* Layered scene composition                                              */
    /* ---------------------------------------------------------------------- */

    function drawSkyLayer(time) {
      const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
      skyGrad.addColorStop(0, P.skyTop);
      skyGrad.addColorStop(0.52, P.skyMid);
      skyGrad.addColorStop(1, P.skyLow);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, W, H);

      // Slow ambient chromatic light pools for vibrant jungle depth
      const driftA = Math.sin(time * 0.25) * 65;
      const driftB = Math.cos(time * 0.19) * 52;

      drawDappledLightSpot(W * 0.5 + driftB * 0.5, H * 0.14, 420, 0.22, "255, 232, 138");
      drawDappledLightSpot(W * 0.16 + driftA, H * 0.26, 380, 0.22, "45, 212, 191");
      drawDappledLightSpot(W * 0.84 - driftA * 0.8, H * 0.22, 370, 0.19, "167, 224, 85");
      drawDappledLightSpot(W * 0.14 - driftB * 0.4, H * 0.82, 320, 0.13, "179, 125, 255");
      drawDappledLightSpot(W * 0.86 + driftB * 0.4, H * 0.8, 320, 0.13, "255, 107, 107");

      // Volumetric angled canopy sunbeams
      const beamSway = Math.sin(time * 0.34) * 18;
      drawSunbeam(180 + beamSway * 0.6, 120, 220, 0.085);
      drawSunbeam(490 - beamSway * 0.4, 190, 250, 0.105);
      drawSunbeam(860 + beamSway * 0.5, 135, 215, 0.08);
    }

    function drawDistantFoliageLayer() {
      // Far atmospheric ridge
      drawMistyRidge(
        430,
        [
          { cpX: 190, cpY: 325, x: 420, y: 418 },
          { cpX: 660, cpY: 300, x: 920, y: 406 },
          { cpX: 1120, cpY: 332, x: W, y: 398 },
        ],
        P.ridgeFar,
        P.hazeBand
      );

      // Far palm & canopy silhouettes (subtle depth behind mid ridges)
      drawSilhouettePalm(96, 465, 210, 26, 74, P.silhouetteFar);
      drawSilhouettePalm(W - 108, 455, 195, -24, 70, P.silhouetteFar);
      drawSilhouettePalm(235, 490, 145, 16, 56, P.silhouetteMid);
      drawSilhouettePalm(W - 245, 480, 150, -18, 56, P.silhouetteMid);

      // Mid misty ridge
      drawMistyRidge(
        512,
        [
          { cpX: 250, cpY: 425, x: 520, y: 504 },
          { cpX: 790, cpY: 410, x: 1040, y: 496 },
          { cpX: 1185, cpY: 462, x: W, y: 502 },
        ],
        P.ridgeMid,
        "rgba(167, 224, 140, 0.05)"
      );

      // Soft lower canopy bank
      drawMistyRidge(
        604,
        [
          { cpX: 300, cpY: 545, x: 640, y: 598 },
          { cpX: 980, cpY: 542, x: W, y: 594 },
        ],
        P.ridgeNear,
        null
      );
    }

    function drawMidgroundBranchesAndVines(time) {
      // Top-left sweeping branch framing outer corner
      drawBranch({
        startX: -24,
        startY: 58,
        cpX: 88,
        cpY: 82,
        endX: 176,
        endY: 36,
        thickness: 16,
        mossColor: P.branchMoss,
        fork: { x: 96, y: 72, cpX: 120, cpY: 116, endX: 146, endY: 142 },
      });

      // Top-right sweeping branch
      drawBranch({
        startX: W + 24,
        startY: 52,
        cpX: W - 94,
        cpY: 86,
        endX: W - 182,
        endY: 34,
        thickness: 16,
        mossColor: P.branchMoss,
        fork: { x: W - 104, y: 74, cpX: W - 128, cpY: 118, endX: W - 150, endY: 146 },
      });

      // Bottom-left mossy anchor branch
      drawBranch({
        startX: -26,
        startY: H - 62,
        cpX: 72,
        cpY: H - 108,
        endX: 158,
        endY: H - 72,
        thickness: 15,
        mossColor: P.branchMoss,
      });

      // Bottom-right perch branch (holds the Stage mascot chameleon outside playArea)
      drawBranch({
        startX: W + 28,
        startY: H - 78,
        cpX: W - 64,
        cpY: H - 128,
        endX: W - 152,
        endY: H - 102,
        thickness: 15,
        mossColor: P.branchMoss,
      });

      // Hanging vines strictly inside left/right outer margins (x < 148 or x > 1132)
      drawHangingVine(54, -8, 250, 9, 0.85, 0.2, time, 4);
      drawHangingVine(118, -8, 178, 11, 0.72, 1.4, time, 3);
      drawHangingVine(W - 58, -8, 265, 9, 0.8, 2.3, time, 4);
      drawHangingVine(W - 122, -8, 192, 10, 0.68, 3.8, time, 3);
    }

    function drawTropicalFramingFoliage(time) {
      const sway = Math.sin(time * 0.9) * 0.022;

      // Top-left cluster (kept in outer margin)
      drawPalmFrond(-14, 18, 172, 0.28 + sway, 26, 6, P.foliageDeep, P.foliageDark);
      drawMonsteraLeaf(-6, 74, 96, 0.42 + sway * 0.8, P.foliageMid, P.foliageVeinLight);
      drawPointedLeaf(16, -6, 134, 42, 1.02 - sway * 0.6, P.foliageBright, P.foliageVeinSoft);
      drawFernSprig(-8, 178, 128, 0.34 + sway * 0.5, P.foliageEmerald, P.foliageMid);

      // Top-right cluster
      drawPalmFrond(W + 14, 16, 174, Math.PI - 0.28 - sway, -26, 6, P.foliageDeep, P.foliageDark);
      drawMonsteraLeaf(W + 6, 78, 94, Math.PI - 0.44 - sway * 0.8, P.foliageMid, P.foliageVeinLight);
      drawPointedLeaf(W - 18, -6, 132, 42, Math.PI - 1.0 + sway * 0.6, P.foliageBright, P.foliageVeinSoft);
      drawFernSprig(W + 8, 186, 126, Math.PI - 0.32 - sway * 0.5, P.foliageEmerald, P.foliageMid);

      // Bottom-left cluster
      drawMonsteraLeaf(-12, H - 14, 124, -0.46 + sway * 0.6, P.foliageDark, P.foliageVeinLight);
      drawPalmFrond(-18, H + 4, 188, -0.78 - sway * 0.4, -22, 6, P.foliageMid, P.foliageDark);
      drawFernSprig(42, H + 8, 138, -1.12 + sway * 0.6, P.foliageBright, P.foliageMid);
      drawPointedLeaf(96, H + 6, 112, 34, -1.35 - sway * 0.5, P.foliageLime, P.foliageVeinSoft);

      // Bottom-right cluster
      drawMonsteraLeaf(W + 12, H - 12, 124, Math.PI + 0.48 - sway * 0.6, P.foliageDark, P.foliageVeinLight);
      drawPalmFrond(W + 18, H + 6, 188, Math.PI + 0.8 + sway * 0.4, 22, 6, P.foliageMid, P.foliageDark);
      drawFernSprig(W - 44, H + 8, 138, Math.PI + 1.14 - sway * 0.6, P.foliageBright, P.foliageMid);
      drawPointedLeaf(W - 96, H + 6, 110, 32, Math.PI + 1.38 + sway * 0.5, P.foliageLime, P.foliageVeinSoft);

      // Vibrant jungle blossoms placed safely outside the central play area
      drawBlossom(84, 116, 12, P.blossomCoral, P.blossomGold);
      drawBlossom(54, 246, 9, P.blossomGold, P.blossomCoral);
      drawBlossom(W - 86, 124, 11, P.blossomViolet, P.blossomGold);
      drawBlossom(W - 52, 268, 9, P.blossomCoral, P.blossomGold);
      drawBlossom(118, H - 78, 11, P.blossomGold, P.blossomCoral);
      drawBlossom(W - 124, H - 166, 10, P.blossomViolet, P.blossomGold);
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

    function drawLightingLayer(time) {
      const shimmer = 0.03 + 0.02 * Math.sin(time * 0.8);

      // Soft dappled warm canopy glints along outer upper canopy
      drawDappledLightSpot(190, 96, 120, 0.08 + shimmer, "255, 232, 138");
      drawDappledLightSpot(W - 210, 104, 130, 0.075 + shimmer, "255, 232, 138");
      drawDappledLightSpot(W * 0.5, 48, 220, 0.09, "255, 244, 186");

      // Subtle edge vignette keeps eye focused on the crisp central puzzle area
      const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.28, W * 0.5, H * 0.5, W * 0.68);
      vig.addColorStop(0, "rgba(6, 21, 17, 0)");
      vig.addColorStop(1, "rgba(6, 21, 17, 0.34)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
    }

    function drawMascotChameleon(cx, cy, scale, time, includeBranch) {
      const bob = Math.sin(time * 1.8) * 3;
      const tailShift = (Math.sin(time * 0.7) + 1) * 0.5;

      ctx.save();
      ctx.translate(cx, cy + bob);
      ctx.scale(scale, scale);

      if (includeBranch) {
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

        drawPointedLeaf(115, 22, 48, 16, -0.5, P.foliageLime, P.foliageVeinSoft);
      }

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

    /* ---------------------------------------------------------------------- */
    /* Temporary puzzle layout marker renderers (reads pure data from layout) */
    /* ---------------------------------------------------------------------- */

    function drawMarkerTag(text, x, y, color) {
      ctx.save();
      ctx.font = "700 10px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
      ctx.restore();
    }

    function drawRailMarkers(rails, railValidation) {
      const conflictRailSet = new Set(
        railValidation && Array.isArray(railValidation.conflictingRailIds)
          ? railValidation.conflictingRailIds
          : []
      );
      const conflictTop = conflictRailSet.has("rail_top");
      const conflictBottom = conflictRailSet.has("rail_bottom");

      ctx.save();
      for (const rail of rails) {
        const isBottomRail = rail.id === "R4" || rail.id === "R5a" || rail.id === "R5b" || rail.id === "R6";
        const isConflict = isBottomRail ? conflictBottom : conflictTop;
        const mainColor = isConflict ? "#fb7185" : P.markerRail;
        const fillTint = isConflict ? "rgba(251, 113, 133, 0.28)" : "rgba(45, 212, 191, 0.22)";
        const edgeTint = isConflict ? "rgba(251, 113, 133, 0.85)" : "rgba(45, 212, 191, 0.56)";

        // Outer corridor
        ctx.strokeStyle = fillTint;
        ctx.lineWidth = rail.width;
        ctx.lineCap = "butt";
        ctx.beginPath();
        ctx.moveTo(rail.x1, rail.y1);
        ctx.lineTo(rail.x2, rail.y2);
        ctx.stroke();

        // Crisp rail centerline guide
        ctx.setLineDash([8, 6]);
        ctx.strokeStyle = mainColor;
        ctx.lineWidth = isConflict ? 2.5 : 2;
        ctx.beginPath();
        ctx.moveTo(rail.x1, rail.y1);
        ctx.lineTo(rail.x2, rail.y2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Rail edge guide lines
        const isHorizontal = rail.y1 === rail.y2;
        ctx.strokeStyle = edgeTint;
        ctx.lineWidth = isConflict ? 1.8 : 1.25;
        ctx.beginPath();
        if (isHorizontal) {
          const half = rail.width / 2;
          ctx.moveTo(rail.x1, rail.y1 - half);
          ctx.lineTo(rail.x2, rail.y2 - half);
          ctx.moveTo(rail.x1, rail.y1 + half);
          ctx.lineTo(rail.x2, rail.y2 + half);
        } else {
          const half = rail.width / 2;
          ctx.moveTo(rail.x1 - half, rail.y1);
          ctx.lineTo(rail.x2 - half, rail.y2);
          ctx.moveTo(rail.x1 + half, rail.y1);
          ctx.lineTo(rail.x2 + half, rail.y2);
        }
        ctx.stroke();

        // Label above/beside rail
        const midX = (rail.x1 + rail.x2) / 2;
        const midY = (rail.y1 + rail.y2) / 2;
        drawMarkerTag(
          isConflict ? `${rail.label}!` : rail.label,
          midX,
          midY - rail.width / 2 - 7,
          isConflict ? "#fb7185" : "rgba(45, 212, 191, 0.85)"
        );
      }
      ctx.restore();
    }

    function drawBridgeMarkers(bridges) {
      ctx.save();
      for (const bridge of bridges) {
        const status = bridge.status || "valid";
        const isBlocked = status === "blocked";
        const isMisaligned = status === "misaligned";

        const fillColor = isBlocked
          ? "rgba(251, 113, 133, 0.28)"
          : isMisaligned
            ? "rgba(251, 146, 60, 0.24)"
            : "rgba(56, 211, 111, 0.26)";
        const strokeColor = isBlocked
          ? "#fb7185"
          : isMisaligned
            ? "#fb923c"
            : "#a7e055";
        const hatchColor = isBlocked
          ? "rgba(251, 113, 133, 0.72)"
          : isMisaligned
            ? "rgba(251, 146, 60, 0.65)"
            : "rgba(167, 224, 85, 0.62)";

        const offsetPx = isMisaligned ? (bridge.alignment || 0) * 6 : 0;
        const bx = bridge.orientation === "vertical" ? bridge.x + offsetPx : bridge.x;
        const by = bridge.orientation === "horizontal" ? bridge.y + offsetPx : bridge.y;

        ctx.fillStyle = fillColor;
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = isBlocked ? 2.5 : 2;
        if (isMisaligned) {
          ctx.setLineDash([6, 4]);
        }
        ctx.beginPath();
        ctx.roundRect(bx, by, bridge.width, bridge.height, 4);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        // Vine plank hatches (crossed X-pattern when blocked)
        ctx.strokeStyle = hatchColor;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        if (bridge.orientation === "horizontal") {
          for (let px = bx + 14; px < bx + bridge.width - 4; px += 14) {
            ctx.moveTo(px, by + 2);
            ctx.lineTo(px, by + bridge.height - 2);
          }
          if (isBlocked) {
            ctx.moveTo(bx + 6, by + 2);
            ctx.lineTo(bx + bridge.width - 6, by + bridge.height - 2);
            ctx.moveTo(bx + 6, by + bridge.height - 2);
            ctx.lineTo(bx + bridge.width - 6, by + 2);
          }
        } else {
          for (let py = by + 14; py < by + bridge.height - 4; py += 14) {
            ctx.moveTo(bx + 2, py);
            ctx.lineTo(bx + bridge.width - 2, py);
          }
          if (isBlocked) {
            ctx.moveTo(bx + 2, by + 6);
            ctx.lineTo(bx + bridge.width - 2, by + bridge.height - 6);
            ctx.moveTo(bx + bridge.width - 2, by + 6);
            ctx.lineTo(bx + 2, by + bridge.height - 6);
          }
        }
        ctx.stroke();

        const suffix = isBlocked ? " !" : isMisaligned ? " ~" : "";
        if (bridge.orientation === "horizontal") {
          drawMarkerTag(`${bridge.label}${suffix}`, bx + bridge.width / 2, by - 7, strokeColor);
        } else {
          drawMarkerTag(`${bridge.label}${suffix}`, bx + bridge.width + 18, by + bridge.height / 2 + 4, strokeColor);
        }
      }
      ctx.restore();
    }

    function drawVineConnections(stateNodes, selectedNodeId) {
      if (!CM.pigments || !Array.isArray(stateNodes) || stateNodes.length === 0) {
        return;
      }
      const edges = CM.pigments.getNodeConnections(stateNodes);
      if (edges.length === 0) {
        return;
      }

      ctx.save();
      ctx.lineCap = "round";

      for (const edge of edges) {
        const isHighlighted =
          Boolean(selectedNodeId) &&
          (edge.fromId === selectedNodeId || edge.toId === selectedNodeId);
        const mx = (edge.from.x + edge.to.x) / 2;
        const my = (edge.from.y + edge.to.y) / 2;
        const dx = edge.to.x - edge.from.x;
        const dy = edge.to.y - edge.from.y;
        const dist = Math.hypot(dx, dy) || 1;
        const nx = -dy / dist;
        const ny = dx / dist;
        const curveOffset = Math.abs(dy) > Math.abs(dx) ? 20 : -14;
        const cpX = mx + nx * curveOffset;
        const cpY = my + ny * curveOffset;

        // Soft glow for vines connected to the selected node
        if (isHighlighted) {
          ctx.strokeStyle = "rgba(255, 212, 92, 0.34)";
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.moveTo(edge.from.x, edge.from.y);
          ctx.quadraticCurveTo(cpX, cpY, edge.to.x, edge.to.y);
          ctx.stroke();
        }

        // Base woody vine strand
        ctx.strokeStyle = isHighlighted ? "#67d972" : "rgba(42, 112, 74, 0.72)";
        ctx.lineWidth = isHighlighted ? 4.2 : 3;
        ctx.beginPath();
        ctx.moveTo(edge.from.x, edge.from.y);
        ctx.quadraticCurveTo(cpX, cpY, edge.to.x, edge.to.y);
        ctx.stroke();

        // Small decorative vine leaf accents near curve midpoint
        const lx = 0.25 * edge.from.x + 0.5 * cpX + 0.25 * edge.to.x;
        const ly = 0.25 * edge.from.y + 0.5 * cpY + 0.25 * edge.to.y;
        const tangent = Math.atan2(edge.to.y - edge.from.y, edge.to.x - edge.from.x);
        drawPointedLeaf(
          lx,
          ly,
          isHighlighted ? 14 : 11,
          isHighlighted ? 5.5 : 4.2,
          tangent - 0.85,
          isHighlighted ? "#a7e055" : "#3f9c58",
          null
        );
      }

      ctx.restore();
    }

    function drawPigmentNodeMarkers(layoutNodes, stateNodes, selectedNodeId, railValidation) {
      const nodeMap = new Map();
      if (Array.isArray(stateNodes)) {
        for (const sn of stateNodes) {
          if (sn && sn.id) {
            nodeMap.set(sn.id, sn);
          }
        }
      }

      const conflictNodeSet = new Set(
        railValidation && Array.isArray(railValidation.conflictingNodeIds)
          ? railValidation.conflictingNodeIds
          : []
      );

      const connectedSet = new Set();
      if (selectedNodeId && CM.pigments && Array.isArray(stateNodes)) {
        const neighbors = CM.pigments.getConnectedNodes(stateNodes, selectedNodeId);
        for (const nb of neighbors) {
          connectedSet.add(nb.id);
        }
      }

      ctx.save();
      for (const spec of layoutNodes) {
        const live = nodeMap.get(spec.id) || spec;
        const isSelected = Boolean(selectedNodeId) && spec.id === selectedNodeId;
        const isNeighbor = !isSelected && connectedSet.has(spec.id);
        const isConflict = conflictNodeSet.has(spec.id);
        const pigment =
          CM.pigments && typeof CM.pigments.getPigmentById === "function"
            ? CM.pigments.getPigmentById(live.pigmentId)
            : null;
        const tint = pigment ? pigment.displayColor : (P[spec.tintKey] || P.markerNode);
        const pigmentCode = pigment ? pigment.code : "?";

        const charge = typeof live.charge === "number"
          ? live.charge
          : (typeof spec.initialCharge === "number" ? spec.initialCharge : 0);
        const minC = Number.isFinite(live.minCharge) ? live.minCharge : 0;
        const maxC = Number.isFinite(live.maxCharge) ? live.maxCharge : 100;
        const ratio = maxC > minC ? Math.min(Math.max((charge - minC) / (maxC - minC), 0), 1) : 0;

        // Selection / conflict / connected-neighbor highlight rings
        if (isConflict) {
          ctx.fillStyle = "rgba(251, 113, 133, 0.2)";
          ctx.beginPath();
          ctx.arc(spec.x, spec.y, spec.radius + 14, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = "#fb7185";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(spec.x, spec.y, spec.radius + 12, 0, Math.PI * 2);
          ctx.stroke();
        } else if (isSelected) {
          ctx.fillStyle = "rgba(255, 212, 92, 0.16)";
          ctx.beginPath();
          ctx.arc(spec.x, spec.y, spec.radius + 13, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = "#ffd45c";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(spec.x, spec.y, spec.radius + 11, 0, Math.PI * 2);
          ctx.stroke();
        } else if (isNeighbor) {
          ctx.setLineDash([5, 4]);
          ctx.strokeStyle = "rgba(167, 224, 85, 0.85)";
          ctx.lineWidth = 2.25;
          ctx.beginPath();
          ctx.arc(spec.x, spec.y, spec.radius + 10, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Dark socket backdrop
        ctx.fillStyle = "rgba(8, 28, 23, 0.94)";
        ctx.beginPath();
        ctx.arc(spec.x, spec.y, spec.radius, 0, Math.PI * 2);
        ctx.fill();

        // Separate charge gauge track (white/slate ring independent from pigment fill)
        ctx.strokeStyle = "rgba(255, 248, 232, 0.2)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(spec.x, spec.y, spec.radius + 4, 0, Math.PI * 2);
        ctx.stroke();

        // Charge progress arc (always ivory-gold, visually distinct from pigment colour)
        if (ratio > 0) {
          ctx.strokeStyle = "#ffd45c";
          ctx.lineWidth = 4;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.arc(
            spec.x,
            spec.y,
            spec.radius + 4,
            -Math.PI / 2,
            -Math.PI / 2 + ratio * Math.PI * 2
          );
          ctx.stroke();
        }

        // Pigment ring
        ctx.strokeStyle = isSelected ? "#fff8e8" : tint;
        ctx.lineWidth = isSelected ? 3 : 2.25;
        ctx.beginPath();
        ctx.arc(spec.x, spec.y, spec.radius, 0, Math.PI * 2);
        ctx.stroke();

        // Inner pigment identity core + code letter
        ctx.fillStyle = tint;
        ctx.beginPath();
        ctx.arc(spec.x, spec.y, spec.radius * 0.62, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#081c17";
        ctx.font = "800 12px 'Trebuchet MS', 'Segoe UI', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(pigmentCode, spec.x, spec.y + 0.5);
        ctx.textBaseline = "alphabetic";

        // Separate label (node id + charge readout)
        drawMarkerTag(
          isConflict ? `${spec.label} !` : spec.label,
          spec.x,
          spec.y - spec.radius - 13,
          isConflict ? "#fb7185" : isSelected ? "#ffd45c" : tint
        );
        drawMarkerTag(
          `${Math.round(charge)}%`,
          spec.x,
          spec.y + spec.radius + 19,
          isConflict ? "#fb7185" : "#ffd45c"
        );
      }
      ctx.restore();
    }

    function drawMarbleStartMarkers(starts) {
      ctx.save();
      for (const start of starts) {
        ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
        ctx.strokeStyle = P.markerStart;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(start.x, start.y, start.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Inner launch marble dot & rightward arrow hint
        ctx.fillStyle = P.markerStart;
        ctx.beginPath();
        ctx.arc(start.x - 4, start.y, 7, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = P.creamText;
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(start.x + 5, start.y - 6);
        ctx.lineTo(start.x + 12, start.y);
        ctx.lineTo(start.x + 5, start.y + 6);
        ctx.stroke();

        drawMarkerTag(start.label, start.x, start.y - start.radius - 8, P.markerStart);
      }
      ctx.restore();
    }

    function drawDestinationMarkers(destinations) {
      ctx.save();
      for (const dest of destinations) {
        ctx.fillStyle = "rgba(251, 191, 36, 0.14)";
        ctx.strokeStyle = P.markerDest;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(dest.x, dest.y, dest.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Concentric target rings
        ctx.lineWidth = 1.75;
        ctx.beginPath();
        ctx.arc(dest.x, dest.y, dest.radius * 0.62, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = P.markerDest;
        ctx.beginPath();
        ctx.arc(dest.x, dest.y, dest.radius * 0.28, 0, Math.PI * 2);
        ctx.fill();

        drawMarkerTag(dest.label, dest.x, dest.y - dest.radius - 8, P.markerDest);
      }
      ctx.restore();
    }

    function drawPredatorEyeMarkers(eyes) {
      ctx.save();
      for (const eye of eyes) {
        // Stylized almond eye silhouette
        ctx.fillStyle = "rgba(251, 113, 133, 0.16)";
        ctx.strokeStyle = P.markerEye;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(eye.x - eye.rx, eye.y);
        ctx.quadraticCurveTo(eye.x, eye.y - eye.ry * 1.45, eye.x + eye.rx, eye.y);
        ctx.quadraticCurveTo(eye.x, eye.y + eye.ry * 1.45, eye.x - eye.rx, eye.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Vertical slit pupil marker (static placeholder — no tracking AI yet)
        ctx.fillStyle = P.markerEye;
        ctx.beginPath();
        ctx.ellipse(eye.x, eye.y, 4.5, eye.ry * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();

        drawMarkerTag(eye.label, eye.x, eye.y + eye.ry + 16, P.markerEye);
      }
      ctx.restore();
    }

    function drawMicrometerMarkers(micro) {
      ctx.save();

      // Dock container
      ctx.fillStyle = "rgba(8, 28, 23, 0.78)";
      ctx.strokeStyle = P.markerMicro;
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.roundRect(micro.x, micro.y, micro.width, micro.height, 14);
      ctx.fill();
      ctx.stroke();

      // Sub-zones: readout & handle containers
      const boxes = [micro.readout, micro.handle];
      for (const box of boxes) {
        ctx.fillStyle = "rgba(11, 36, 29, 0.85)";
        ctx.strokeStyle = "rgba(255, 212, 92, 0.42)";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.roundRect(box.x, box.y, box.width, box.height, 10);
        ctx.fill();
        ctx.stroke();
      }

      if (micrometer) {
        const dialState = micrometer.getState();
        const calText = dialState.calibrationValue.toFixed(1).padStart(5, "0");
        const stepText = `S${String(dialState.selectedStep).padStart(2, "0")}/${dialState.stepCount}`;
        const statusText = dialState.hasPendingChange ? "PENDING" : "CONFIRMED";
        const statusColor = dialState.hasPendingChange ? "#ffd45c" : "#a7e055";

        // Left readout panel: live selected pigment swatch, calibration value & status
        ctx.fillStyle = dialState.selectedPigment.color;
        ctx.beginPath();
        ctx.arc(micro.readout.x + 22, micro.readout.y + 24, 8, 0, Math.PI * 2);
        ctx.fill();

        ctx.textAlign = "left";
        ctx.fillStyle = P.creamText;
        ctx.font = "700 13px 'Trebuchet MS', 'Segoe UI', sans-serif";
        ctx.fillText(dialState.selectedPigment.name.toUpperCase(), micro.readout.x + 38, micro.readout.y + 28);

        ctx.textAlign = "right";
        ctx.fillStyle = "rgba(255, 248, 232, 0.56)";
        ctx.font = "600 9px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillText(stepText, micro.readout.x + micro.readout.width - 12, micro.readout.y + 27);

        ctx.textAlign = "left";
        ctx.fillStyle = "#ffd45c";
        ctx.font = "700 18px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillText(calText, micro.readout.x + 14, micro.readout.y + 54);

        ctx.textAlign = "right";
        ctx.fillStyle = statusColor;
        ctx.font = "700 9px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillText(statusText, micro.readout.x + micro.readout.width - 12, micro.readout.y + 53);

        // Right confirm cue panel
        drawMarkerTag(
          "CONFIRM",
          micro.handle.x + micro.handle.width / 2,
          micro.handle.y + 30,
          "rgba(255, 248, 232, 0.72)"
        );
        drawMarkerTag(
          "SPACE",
          micro.handle.x + micro.handle.width / 2,
          micro.handle.y + 49,
          "#ffd45c"
        );
        drawMarkerTag(
          "/ ENTER",
          micro.handle.x + micro.handle.width / 2,
          micro.handle.y + 64,
          "rgba(255, 212, 92, 0.75)"
        );

        // Draw the circular micrometer dial clearly centered inside the track zone
        micrometer.draw(ctx);
      } else {
        // Fallback placeholder track box if no micrometer instance was supplied
        ctx.setLineDash([6, 5]);
        ctx.fillStyle = "rgba(255, 212, 92, 0.06)";
        ctx.strokeStyle = "rgba(255, 212, 92, 0.45)";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.roundRect(micro.track.x, micro.track.y, micro.track.width, micro.track.height, 10);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        drawMarkerTag(
          "READOUT",
          micro.readout.x + micro.readout.width / 2,
          micro.readout.y + micro.readout.height / 2 + 2,
          "rgba(255, 212, 92, 0.8)"
        );
        drawMarkerTag(
          "MICROMETER TRACK",
          micro.track.x + micro.track.width / 2,
          micro.track.y + micro.track.height / 2 + 2,
          "rgba(255, 212, 92, 0.8)"
        );
        drawMarkerTag(
          "HANDLE",
          micro.handle.x + micro.handle.width / 2,
          micro.handle.y + micro.handle.height / 2 + 2,
          "rgba(255, 212, 92, 0.8)"
        );
      }

      ctx.restore();
    }

    function drawMarbles(marbles) {
      if (!Array.isArray(marbles) || marbles.length === 0) {
        return;
      }
      ctx.save();
      for (const m of marbles) {
        const pigment =
          CM.pigments && typeof CM.pigments.getPigmentById === "function"
            ? CM.pigments.getPigmentById(m.pigmentId)
            : null;
        const color = pigment ? pigment.displayColor : "#fff8e8";

        // Soft drop shadow
        ctx.fillStyle = "rgba(4, 15, 11, 0.52)";
        ctx.beginPath();
        ctx.arc(m.x + 2, m.y + 3, m.radius, 0, Math.PI * 2);
        ctx.fill();

        // Marble sphere
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
        ctx.fill();

        // Specular highlight
        ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
        ctx.beginPath();
        ctx.arc(m.x - m.radius * 0.3, m.y - m.radius * 0.32, m.radius * 0.3, 0, Math.PI * 2);
        ctx.fill();

        // Distinct outline by movement state
        const rimColor = m.state === "falling"
          ? "#fb7185"
          : m.state === "stopped"
            ? "#fb923c"
            : m.state === "delivered"
              ? "#ffd45c"
              : "#fff8e8";
        ctx.strokeStyle = rimColor;
        ctx.lineWidth = m.state === "delivered" ? 2.5 : 1.75;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawRouteConnections(routes) {
      if (!Array.isArray(routes) || routes.length === 0) {
        return;
      }
      ctx.save();
      ctx.lineCap = "round";
      for (const route of routes) {
        if (!Array.isArray(route.waypoints) || route.waypoints.length < 2) {
          continue;
        }
        const isOpen = route.valid === true;
        ctx.strokeStyle = isOpen ? "rgba(56, 211, 111, 0.42)" : "rgba(251, 113, 133, 0.42)";
        ctx.lineWidth = isOpen ? 3 : 2.5;
        if (!isOpen) {
          ctx.setLineDash([6, 6]);
        }
        ctx.beginPath();
        ctx.moveTo(route.waypoints[0].x, route.waypoints[0].y);
        for (let i = 1; i < route.waypoints.length; i += 1) {
          ctx.lineTo(route.waypoints[i].x, route.waypoints[i].y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    function drawLayoutLegend(legend, networkArea) {
      ctx.save();
      const itemCount = legend.length;
      const span = networkArea.width - 40;
      const startX = networkArea.x + 20;
      const y = networkArea.y + 20;
      const step = span / itemCount;

      ctx.font = "600 10px system-ui, -apple-system, 'Segoe UI', sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";

      for (let i = 0; i < itemCount; i += 1) {
        const item = legend[i];
        const ix = startX + i * step;
        const color = P[item.colorKey] || P.creamText;

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(ix + 5, y, 4.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "rgba(255, 248, 232, 0.78)";
        ctx.fillText(item.label, ix + 14, y + 0.5);
      }

      ctx.restore();
    }

    /**
     * Renders the unobstructed central puzzle area with clean contrast and
     * optional temporary markers driven strictly by puzzleLayout data.
     */
    function drawReservedPuzzleArea(state) {
      const { x, y, width, height, left, top, right, bottom, cornerRadius } = playArea;
      const cell = config.gridCellSize;

      ctx.save();

      // Calm translucent shadow halo separating the readable puzzle plane from the jungle
      ctx.shadowColor = P.playAreaGlow;
      ctx.shadowBlur = 22;
      ctx.fillStyle = "rgba(7, 25, 21, 0.82)";
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, cornerRadius);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Clip interior cleanly
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, cornerRadius);
      ctx.clip();

      // Clean, low-noise chromatic emerald surface for high puzzle legibility
      const surfaceGrad = ctx.createLinearGradient(left, top, right, bottom);
      surfaceGrad.addColorStop(0, "rgba(15, 58, 48, 0.92)");
      surfaceGrad.addColorStop(0.5, "rgba(10, 42, 37, 0.95)");
      surfaceGrad.addColorStop(1, "rgba(14, 42, 49, 0.93)");
      ctx.fillStyle = surfaceGrad;
      ctx.fillRect(x, y, width, height);

      // Subtle logical 80px grid (12 x 7)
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

      if (layout) {
        const net = layout.networkArea;

        // Central network area boundary
        ctx.strokeStyle = P.zoneStroke;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(net.x, net.y, net.width, net.height, 16);
        ctx.stroke();

        if (config.showLayoutMarkers) {
          // Draw order: rails -> bridges -> vines -> nodes/starts/destinations -> eyes -> legend
          drawRailMarkers(layout.rails, state && state.railValidation);
          drawBridgeMarkers(
            state && Array.isArray(state.bridges) && state.bridges.length > 0
              ? state.bridges
              : layout.bridges
          );
          drawVineConnections(state && state.nodes, state && state.selectedNodeId);
          drawPigmentNodeMarkers(
            layout.pigmentNodes,
            state && state.nodes,
            state && state.selectedNodeId,
            state && state.railValidation
          );
          drawMarbleStartMarkers(layout.marbleStarts);
          drawDestinationMarkers(layout.destinations);
          drawRouteConnections(state && state.routes);
          drawMarbles(state && state.marbles);
          if (CM.predators && state && Array.isArray(state.predators) && state.predators.length > 0) {
            CM.predators.drawPredators(ctx, state.predators);
            CM.predators.drawDangerMeter(ctx, state.danger || 0, state.maxDanger || 100, playArea);
          } else {
            drawPredatorEyeMarkers(layout.predatorEyes);
          }
          // Step-by-step guided hint banner inside Level 1 clearing
          if (state && state.levelConfig && Array.isArray(state.levelConfig.hints) && state.levelConfig.hints.length > 0) {
            const stepIdx = state.deliveredMarbles > 0
              ? 2
              : (state.confirmCount > 0 ? 2 : (CM.micrometer && CM.micrometer.hasPendingChange() ? 1 : 0));
            const hintText = state.levelConfig.hints[Math.min(stepIdx, state.levelConfig.hints.length - 1)];
            drawMarkerTag(hintText, layout.networkArea.x + layout.networkArea.width / 2, layout.networkArea.y + layout.networkArea.height - 16, "#ffd45c");
          }
          drawLayoutLegend(layout.legend, net);
        }

        // Always render the micrometer dock & live circular micrometer dial
        drawMicrometerMarkers(layout.micrometer);
      }

      // Corner coordinate indicators
      ctx.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillStyle = "rgba(255, 212, 92, 0.45)";
      ctx.textAlign = "left";
      ctx.fillText(`(${left}, ${top})`, left + 18, top + 16);
      ctx.textAlign = "right";
      ctx.fillText(`(${right}, ${bottom})`, right - 18, bottom - 8);

      ctx.restore(); // end clip

      // Crisp golden boundary outline
      ctx.strokeStyle = P.playAreaBorder;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, cornerRadius);
      ctx.stroke();

      // Edge ruler ticks along play-area perimeter
      ctx.strokeStyle = "rgba(255, 212, 92, 0.46)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let gx = left + cell; gx < right; gx += cell) {
        ctx.moveTo(gx, top);
        ctx.lineTo(gx, top + 7);
        ctx.moveTo(gx, bottom);
        ctx.lineTo(gx, bottom - 7);
      }
      for (let gy = top + cell; gy < bottom; gy += cell) {
        ctx.moveTo(left, gy);
        ctx.lineTo(left + 7, gy);
        ctx.moveTo(right, gy);
        ctx.lineTo(right - 7, gy);
      }
      ctx.stroke();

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

    function render(state) {
      const time = state.ambientTime !== undefined ? state.ambientTime : state.elapsedSeconds;

      // Clear physical backing canvas (handles letterbox/pillarbox margins)
      canvasManager.resetTransform();
      ctx.fillStyle = P.letterboxFill;
      ctx.fillRect(0, 0, canvasManager.canvas.width, canvasManager.canvas.height);

      // Apply uniform fixed logical transform (1280 x 720 centered & HiDPI-scaled)
      canvasManager.applyLogicalTransform();

      ctx.save();
      ctx.beginPath();
      ctx.rect(worldBounds.left, worldBounds.top, worldBounds.width, worldBounds.height);
      ctx.clip();

      // Layer 1: Sky & volumetric canopy sunbeams
      drawSkyLayer(time);

      // Layer 2: Distant ridges, haze & palm silhouettes
      drawDistantFoliageLayer();

      // Layer 3: Midground branches & swaying hanging vines
      drawMidgroundBranchesAndVines(time);

      // Layer 4: Ambient drifting pollen/firefly motes
      drawAmbientMotes(state.motes);

      // Layer 5: Central puzzle clearing (non-MENU states) or mascot framing (MENU)
      if (state.screen !== config.screens.MENU) {
        drawReservedPuzzleArea(state);
      } else {
        drawMascotChameleon(W - 210, H - 150, 0.72, time, true);
      }

      // Layer 6: Foreground tropical framing foliage & Stage mascot on outer branch
      drawTropicalFramingFoliage(time);
      if (state.screen !== config.screens.MENU) {
        // Perched on outer lower-right branch, strictly outside the 960x560 playArea
        drawMascotChameleon(W - 84, H - 118, 0.44, time, false);
      }

      // Layer 7: Subtle canopy lighting, vignette & frame markings
      drawLightingLayer(time);
      drawMicrometerBorderMotif();
      drawWorldBoundaryFrame();

      ctx.restore();
    }

    return {
      render,
      primitives: {
        drawPointedLeaf,
        drawMonsteraLeaf,
        drawPalmFrond,
        drawFernSprig,
        drawBranch,
        drawHangingVine,
        drawBlossom,
        drawMistyRidge,
        drawSilhouettePalm,
        drawSunbeam,
        drawDappledLightSpot,
      },
    };
  }

  CM.createRenderer = createRenderer;
})(window);
