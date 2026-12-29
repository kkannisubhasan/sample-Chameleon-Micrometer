(function (global) {
  "use strict";

  const CM = (global.ChameleonMicrometer = global.ChameleonMicrometer || {});

  /**
   * Coordinates the game loop, screen state transitions, resize updates,
   * and visibility-aware animation pausing.
   */
  function createGame(config, canvasManager, renderer) {
    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const state = {
      screen: config.screens.TITLE,
      elapsedSeconds: 0,
      running: false,
    };

    let rafId = null;
    let lastTimestamp = 0;

    const ui = CM.createUIController(config, {
      getCurrentScreen: () => state.screen,
      onEnterStage: () => setScreen(config.screens.STAGE),
      onReturnToTitle: () => setScreen(config.screens.TITLE),
    });

    function setScreen(nextScreen) {
      if (state.screen === nextScreen) {
        return;
      }
      state.screen = nextScreen;
      ui.setScreen(nextScreen);
      renderer.render(state);
    }

    function handleResize() {
      canvasManager.resize();
      renderer.render(state);
    }

    function handleVisibilityChange() {
      if (document.hidden) {
        stopLoop();
      } else if (state.running) {
        lastTimestamp = 0;
        startLoop();
      }
    }

    function tick(timestamp) {
      if (!state.running) {
        return;
      }

      if (lastTimestamp === 0) {
        lastTimestamp = timestamp;
      }

      const rawDelta = (timestamp - lastTimestamp) / 1000;
      const delta = Math.min(Math.max(rawDelta, 0), config.maxDeltaSeconds);
      lastTimestamp = timestamp;

      if (!prefersReducedMotion) {
        state.elapsedSeconds += delta;
      }

      renderer.render(state);
      rafId = window.requestAnimationFrame(tick);
    }

    function startLoop() {
      if (rafId !== null) {
        return;
      }
      rafId = window.requestAnimationFrame(tick);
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
      canvasManager.resize();
      renderer.render(state);
      startLoop();
    }

    function destroy() {
      state.running = false;
      stopLoop();
      ui.destroy();
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    }

    return {
      start,
      destroy,
      setScreen,
      getState: () => ({ ...state }),
    };
  }

  CM.createGame = createGame;
})(window);
