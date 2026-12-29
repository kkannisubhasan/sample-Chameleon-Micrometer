(function (global) {
  "use strict";

  const CM = (global.ChameleonMicrometer = global.ChameleonMicrometer || {});

  /**
   * Builds deterministic ambient pollen/firefly motes for gentle life on the canvas.
   */
  function createAmbientMotes(count, width, height) {
    const motes = [];
    for (let i = 0; i < count; i += 1) {
      // Deterministic pseudo-random distribution keeps startup visuals consistent
      const seedA = Math.sin((i + 1) * 12.9898) * 43758.5453;
      const seedB = Math.sin((i + 1) * 78.233) * 19341.123;
      const seedC = Math.sin((i + 1) * 39.425) * 28471.91;
      const rA = seedA - Math.floor(seedA);
      const rB = seedB - Math.floor(seedB);
      const rC = seedC - Math.floor(seedC);

      motes.push({
        baseX: rA * width,
        baseY: rB * height,
        radius: 1.8 + rC * 3.4,
        speed: 0.28 + rA * 0.45,
        driftX: 14 + rB * 28,
        driftY: 10 + rC * 22,
        phase: rB * Math.PI * 2,
        tint: i % 3 === 0 ? "#ffd45c" : i % 3 === 1 ? "#a7e055" : "#2dd4bf",
      });
    }
    return motes;
  }

  /**
   * Renders the colourful jungle backdrop, decorative micrometer scale motif,
   * perched mascot chameleon, and minimal placeholder clearing for Stage mode.
   */
  function createRenderer(canvasManager, config) {
    const { ctx, logicalWidth: W, logicalHeight: H } = canvasManager;
    const P = config.palette;
    const motes = createAmbientMotes(config.ambientMoteCount, W, H);

    function drawSkyAndSunbeams(time) {
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, P.skyTop);
      sky.addColorStop(0.55, P.skyMid);
      sky.addColorStop(1, P.foliageDark);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Warm sunlit canopy glow
      const sunGlow = ctx.createRadialGradient(W * 0.5, H * 0.22, 30, W * 0.5, H * 0.22, W * 0.48);
      sunGlow.addColorStop(0, "rgba(255, 228, 130, 0.42)");
      sunGlow.addColorStop(0.45, "rgba(167, 224, 85, 0.16)");
      sunGlow.addColorStop(1, "rgba(20, 72, 58, 0)");
      ctx.fillStyle = sunGlow;
      ctx.fillRect(0, 0, W, H);

      // Soft angled sunbeams
      const sway = Math.sin(time * 0.35) * 14;
      const beams = [
        { x: 250 + sway * 0.6, w: 120, alpha: 0.08 },
        { x: 540 - sway * 0.4, w: 170, alpha: 0.1 },
        { x: 840 + sway * 0.5, w: 130, alpha: 0.07 },
      ];

      ctx.save();
      for (const beam of beams) {
        const beamGrad = ctx.createLinearGradient(beam.x, 0, beam.x + 140, H);
        beamGrad.addColorStop(0, `rgba(255, 240, 170, ${beam.alpha})`);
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
      ctx.restore();
    }

    function drawDistantHills() {
      // Far ridge
      ctx.fillStyle = P.mistFar;
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, 440);
      ctx.quadraticCurveTo(210, 350, 440, 430);
      ctx.quadraticCurveTo(680, 320, 920, 415);
      ctx.quadraticCurveTo(1120, 345, W, 405);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      // Closer lush ridge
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
        ctx.arc(Math.cos(angle) * radius * 0.68, Math.sin(angle) * radius * 0.68, radius * 0.52, 0, Math.PI * 2);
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

      // Hanging vines on left and right
      ctx.save();
      ctx.strokeStyle = P.vineDark;
      ctx.lineWidth = 5;
      ctx.lineCap = "round";

      ctx.beginPath();
      ctx.moveTo(118, -10);
      ctx.quadraticCurveTo(106 + Math.sin(time * 0.8) * 10, 120, 134 + Math.sin(time * 0.8) * 12, 235);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(W - 140, -10);
      ctx.quadraticCurveTo(W - 122 + Math.cos(time * 0.7) * 9, 130, W - 154 + Math.cos(time * 0.7) * 11, 255);
      ctx.stroke();
      ctx.restore();

      // Top-left foliage cluster
      drawLeaf(-18, 28, 210, 74, 0.28 + sway, P.foliageDark, "rgba(155, 224, 83, 0.25)");
      drawLeaf(-12, 84, 180, 62, 0.58 + sway * 0.8, P.foliageMid, "rgba(155, 224, 83, 0.32)");
      drawLeaf(40, -8, 175, 58, 0.92 - sway * 0.6, P.foliageBright, "rgba(255, 248, 232, 0.22)");

      // Top-right foliage cluster
      drawLeaf(W + 18, 24, 215, 76, Math.PI - 0.3 - sway, P.foliageDark, "rgba(155, 224, 83, 0.25)");
      drawLeaf(W + 10, 88, 185, 62, Math.PI - 0.62 - sway * 0.7, P.foliageMid, "rgba(155, 224, 83, 0.3)");
      drawLeaf(W - 44, -8, 170, 56, Math.PI - 0.95 + sway * 0.6, P.foliageBright, "rgba(255, 248, 232, 0.22)");

      // Bottom-left lush leaves
      drawLeaf(-24, H - 10, 260, 88, -0.34 + sway * 0.6, P.foliageDark, "rgba(155, 224, 83, 0.25)");
      drawLeaf(36, H + 12, 220, 72, -0.78 - sway * 0.5, P.foliageMid, "rgba(155, 224, 83, 0.32)");
      drawLeaf(98, H + 8, 165, 52, -1.16 + sway * 0.7, P.foliageBright, "rgba(255, 248, 232, 0.22)");

      // Bottom-right lush leaves
      drawLeaf(W + 24, H - 12, 260, 88, Math.PI + 0.35 - sway * 0.6, P.foliageDark, "rgba(155, 224, 83, 0.25)");
      drawLeaf(W - 40, H + 12, 220, 72, Math.PI + 0.8 + sway * 0.5, P.foliageMid, "rgba(155, 224, 83, 0.32)");
      drawLeaf(W - 102, H + 8, 165, 52, Math.PI + 1.18 - sway * 0.7, P.foliageBright, "rgba(255, 248, 232, 0.22)");

      // Colourful jungle blossom accents
      drawBlossom(94, 118, 13, P.blossomCoral, P.blossomGold);
      drawBlossom(W - 110, 126, 12, P.blossomViolet, P.blossomGold);
      drawBlossom(174, H - 72, 11, P.blossomGold, P.blossomCoral);
      drawBlossom(W - 182, H - 68, 12, P.blossomCoral, P.blossomGold);
    }

    function drawAmbientMotes(time) {
      ctx.save();
      for (const mote of motes) {
        const x = mote.baseX + Math.sin(time * mote.speed + mote.phase) * mote.driftX;
        const y = mote.baseY + Math.cos(time * mote.speed * 0.85 + mote.phase) * mote.driftY;
        const pulse = 0.45 + 0.55 * Math.sin(time * 2.1 + mote.phase);

        ctx.globalAlpha = 0.22 + pulse * 0.48;
        ctx.fillStyle = mote.tint;
        ctx.beginPath();
        ctx.arc(x, y, mote.radius * (0.8 + pulse * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    /**
     * Draws a decorative micrometer-inspired ruler along the lower canvas margin.
     * Visual motif only — no measurement mechanic is implemented in Phase 1.
     */
    function drawMicrometerBorderMotif() {
      const startX = 240;
      const endX = W - 240;
      const y = H - 28;
      const span = endX - startX;
      const divisions = 40;

      ctx.save();
      ctx.strokeStyle = P.scaleGold;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(startX, y);
      ctx.lineTo(endX, y);
      ctx.stroke();

      for (let i = 0; i <= divisions; i += 1) {
        const x = startX + (span * i) / divisions;
        const isMajor = i % 10 === 0;
        const isMid = i % 5 === 0 && !isMajor;
        const tickH = isMajor ? 14 : isMid ? 9 : 5;

        ctx.strokeStyle = isMajor ? P.scaleGold : P.scaleTick;
        ctx.lineWidth = isMajor ? 2 : 1.25;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y - tickH);
        ctx.stroke();
      }
      ctx.restore();
    }

    /**
     * Draws a simple geometric mascot chameleon perched on a branch.
     */
    function drawMascotChameleon(cx, cy, scale, time) {
      const bob = Math.sin(time * 1.8) * 3;
      const hueShift = (Math.sin(time * 0.7) + 1) * 0.5;

      ctx.save();
      ctx.translate(cx, cy + bob);
      ctx.scale(scale, scale);

      // Curved branch beneath the chameleon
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

      // Leaf sprout on branch
      drawLeaf(115, 22, 48, 16, -0.5, P.foliageLime, "rgba(255,255,255,0.28)");

      // Curled tail
      ctx.strokeStyle = hueShift > 0.5 ? P.chameleonBody : P.chameleonStripe;
      ctx.lineWidth = 14;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(-86, -4, 30, Math.PI * 0.15, Math.PI * 1.85);
      ctx.stroke();

      // Body arc
      const bodyGrad = ctx.createLinearGradient(-70, -45, 70, 25);
      bodyGrad.addColorStop(0, P.chameleonStripe);
      bodyGrad.addColorStop(0.55, P.chameleonBody);
      bodyGrad.addColorStop(1, P.foliageBright);

      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(-6, -12, 68, 38, -0.08, 0, Math.PI * 2);
      ctx.fill();

      // Subtle belly arc
      ctx.fillStyle = P.chameleonBelly;
      ctx.beginPath();
      ctx.ellipse(-6, 10, 48, 13, -0.06, 0, Math.PI);
      ctx.fill();

      // Decorative stripes
      ctx.fillStyle = "rgba(255, 212, 92, 0.45)";
      for (const sx of [-36, -14, 8, 28]) {
        ctx.beginPath();
        ctx.roundRect(sx, -42, 8, 28, 4);
        ctx.fill();
      }

      // Feet gripping branch
      ctx.strokeStyle = P.chameleonBody;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(-26, 12);
      ctx.lineTo(-26, 26);
      ctx.moveTo(28, 8);
      ctx.lineTo(30, 24);
      ctx.stroke();

      // Head and crest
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

      // Friendly chameleon eye turret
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

      // Eye shine
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(77.5, -21.5, 1.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    /**
     * Draws a clean, empty framed clearing inside the canvas for the Stage state.
     * Acts as the future mount region for puzzle levels and micrometer tools.
     */
    function drawStagePlaceholder(time) {
      const boxW = 860;
      const boxH = 420;
      const boxX = (W - boxW) / 2;
      const boxY = 148;

      ctx.save();
      ctx.fillStyle = P.clearingSurface;
      ctx.strokeStyle = P.clearingBorder;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, 28);
      ctx.fill();
      ctx.stroke();

      // Subtle dashed inner guide frame
      ctx.setLineDash([10, 10]);
      ctx.strokeStyle = "rgba(255, 212, 92, 0.34)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(boxX + 22, boxY + 22, boxW - 44, boxH - 44, 18);
      ctx.stroke();
      ctx.setLineDash([]);

      drawMascotChameleon(W / 2, boxY + 228, 1.15, time);

      ctx.fillStyle = P.creamText;
      ctx.font = "700 22px 'Trebuchet MS', 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Puzzle Canvas Area", W / 2, boxY + 342);

      ctx.fillStyle = "rgba(255, 248, 232, 0.72)";
      ctx.font = "500 15px system-ui, -apple-system, 'Segoe UI', sans-serif";
      ctx.fillText("Ready for gameplay, levels, and micrometer mechanics in the next phase.", W / 2, boxY + 370);

      ctx.restore();
    }

    function render(state) {
      const time = state.elapsedSeconds;

      ctx.clearRect(0, 0, W, H);
      drawSkyAndSunbeams(time);
      drawDistantHills();
      drawAmbientMotes(time);

      if (state.screen === config.screens.STAGE) {
        drawStagePlaceholder(time);
      } else {
        // Place mascot subtly along lower-right peeking beside the title overlay
        drawMascotChameleon(W - 230, H - 148, 0.72, time);
      }

      drawCanopyFraming(time);
      drawMicrometerBorderMotif();
    }

    return { render };
  }

  CM.createRenderer = createRenderer;
})(window);
