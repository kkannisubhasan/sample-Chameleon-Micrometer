(function (global) {
  "use strict";

  const CM = (global.ChameleonMicrometer = global.ChameleonMicrometer || {});

  /**
   * Builds deterministic ambient mote state updated inside update(dt).
   */
  function createInitialMotes(count, worldBounds) {
    const motes = [];
    for (let i = 0; i < count; i += 1) {
      const seedA = Math.sin((i + 1) * 12.9898) * 43758.5453;
      const seedB = Math.sin((i + 1) * 78.233) * 19341.123;
      const seedC = Math.sin((i + 1) * 39.425) * 28471.91;
      const rA = seedA - Math.floor(seedA);
      const rB = seedB - Math.floor(seedB);
      const rC = seedC - Math.floor(seedC);

      const baseX = worldBounds.left + rA * worldBounds.width;
      const baseY = worldBounds.top + rB * worldBounds.height;
      const radius = 1.8 + rC * 3.4;

      motes.push({
        baseX,
        baseY,
        x: baseX,
        y: baseY,
        radius,
        drawRadius: radius,
        alpha: 0.45,
        speed: 0.28 + rA * 0.45,
        driftX: 16 + rB * 28,
        driftY: 12 + rC * 22,
        phase: rB * Math.PI * 2,
        tint: i % 4 === 0
          ? "#ffd45c"
          : i % 4 === 1
            ? "#a7e055"
            : i % 4 === 2
              ? "#2dd4bf"
              : "#ff9bb5",
      });
    }
    return motes;
  }

  /**
   * Manages game state, screen transitions, responsive resizing, and a clean
   * rendering loop with strictly separated update(dt) and render() functions.
   */
  function createGame(config, canvasManager, renderer) {
    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const state = {
      screen: config.screens.TITLE,
      elapsedSeconds: 0,
      lastDeltaSeconds: 0,
      frameCount: 0,
      running: false,
      motes: createInitialMotes(config.ambientMoteCount, config.worldBounds),
    };

    let rafId = null;
    let lastTimestamp = 0;
    let resizeObserver = null;

    const ui = CM.createUIController(config, {
      getCurrentScreen: () => state.screen,
      onEnterStage: () => setScreen(config.screens.STAGE),
      onReturnToTitle: () => setScreen(config.screens.TITLE),
    });

    /**
     * Advances simulation state by deltaSeconds (no drawing calls here).
     */
    function update(deltaSeconds) {
      const dt = Math.min(Math.max(deltaSeconds, 0), config.maxDeltaSeconds);
      state.lastDeltaSeconds = dt;
      state.frameCount += 1;

      if (!prefersReducedMotion) {
        state.elapsedSeconds += dt;
      }

      const time = state.elapsedSeconds;
      for (const mote of state.motes) {
        const nextX = mote.baseX + Math.sin(time * mote.speed + mote.phase) * mote.driftX;
        const nextY = mote.baseY + Math.cos(time * mote.speed * 0.85 + mote.phase) * mote.driftY;
        const clamped = canvasManager.clampToWorld(nextX, nextY, mote.radius * 2);
        const pulse = 0.45 + 0.55 * Math.sin(time * 2.1 + mote.phase);

        mote.x = clamped.x;
        mote.y = clamped.y;
        mote.alpha = 0.22 + pulse * 0.48;
        mote.drawRadius = mote.radius * (0.8 + pulse * 0.35);
      }
    }

    /**
     * Renders the current state onto the HTML5 Canvas (no state mutation here).
     */
    function render() {
      renderer.render(state);
    }

    function setScreen(nextScreen) {
      if (state.screen === nextScreen) {
        return;
      }
      state.screen = nextScreen;
      ui.setScreen(nextScreen);
      render();
    }

    function handleResize() {
      canvasManager.resize();
      render();
    }

    function handleVisibilityChange() {
      if (document.hidden) {
        stopLoop();
      } else if (state.running) {
        lastTimestamp = 0;
        startLoop();
      }
    }

    function frame(timestamp) {
      if (!state.running) {
        return;
      }

      if (lastTimestamp === 0) {
        lastTimestamp = timestamp;
      }

      const rawDelta = (timestamp - lastTimestamp) / 1000;
      lastTimestamp = timestamp;

      update(rawDelta);
      render();

      rafId = window.requestAnimationFrame(frame);
    }

    function startLoop() {
      if (rafId !== null) {
        return;
      }
      rafId = window.requestAnimationFrame(frame);
    }

    function stopLoop() {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function start() {
      if (state.running) {
        return;
      }
      state.running = true;
      ui.bind();
      ui.setScreen(state.screen);
      window.addEventListener("resize", handleResize);
      document.addEventListener("visibilitychange", handleVisibilityChange);

      if (typeof window.ResizeObserver === "function" && canvasManager.canvas.parentElement) {
        resizeObserver = new window.ResizeObserver(handleResize);
        resizeObserver.observe(canvasManager.canvas.parentElement);
      }

      canvasManager.resize();
      update(0);
      render();
      startLoop();
    }

    function destroy() {
      state.running = false;
      stopLoop();
      ui.destroy();
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
    }

    return {
      start,
      destroy,
      setScreen,
      update,
      render,
      getState: () => ({
        screen: state.screen,
        elapsedSeconds: state.elapsedSeconds,
        lastDeltaSeconds: state.lastDeltaSeconds,
        frameCount: state.frameCount,
        running: state.running,
        moteCount: state.motes.length,
      }),
    };
  }

  CM.createGame = createGame;
})(window);
