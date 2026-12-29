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
   * Manages game state, screen transitions (title / stage / paused), input
   * integration, responsive resizing, and separated update(dt) / render() loop.
   */
  function createGame(config, canvasManager, renderer, inputManager) {
    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const input =
      inputManager ||
      (typeof CM.createInputManager === "function"
        ? CM.createInputManager(canvasManager, {
            screens: config.screens,
            getScreen: () => state.screen,
          })
        : null);

    const state = {
      screen: config.screens.TITLE,
      elapsedSeconds: 0,
      lastDeltaSeconds: 0,
      frameCount: 0,
      restartCount: 0,
      confirmCount: 0,
      running: false,
      input: {
        rotationAxis: 0,
        pointerX: 0,
        pointerY: 0,
        pointerInsidePlayArea: false,
        lastClick: null,
      },
      motes: createInitialMotes(config.ambientMoteCount, config.worldBounds),
    };

    let rafId = null;
    let lastTimestamp = 0;
    let resizeObserver = null;

    const ui = CM.createUIController(config, {
      getCurrentScreen: () => state.screen,
      onEnterStage: () => setScreen(config.screens.STAGE),
      onTogglePause: () => togglePause(),
      onResume: () => resume(),
      onRestart: () => restart(),
      onReturnToTitle: () => setScreen(config.screens.TITLE),
    });

    function setScreen(nextScreen) {
      if (state.screen === nextScreen) {
        return;
      }
      state.screen = nextScreen;
      if (input) {
        input.resetActions();
      }
      ui.setScreen(nextScreen);
      render();
    }

    function togglePause() {
      if (state.screen === config.screens.STAGE) {
        setScreen(config.screens.PAUSED);
      } else if (state.screen === config.screens.PAUSED) {
        setScreen(config.screens.STAGE);
      }
    }

    function resume() {
      if (state.screen === config.screens.PAUSED) {
        setScreen(config.screens.STAGE);
      }
    }

    function restart() {
      if (state.screen === config.screens.TITLE) {
        return;
      }
      state.elapsedSeconds = 0;
      state.frameCount = 0;
      state.confirmCount = 0;
      state.restartCount += 1;
      state.motes = createInitialMotes(config.ambientMoteCount, config.worldBounds);
      state.input.rotationAxis = 0;
      state.input.lastClick = null;
      state.screen = config.screens.STAGE;

      if (input) {
        input.resetActions();
      }
      ui.setScreen(config.screens.STAGE);
      render();
    }

    function consumeInput() {
      if (!input) {
        return;
      }
      const snapshot = input.getSnapshot();

      state.input.rotationAxis = snapshot.rotationAxis;
      state.input.pointerX = snapshot.pointer.x;
      state.input.pointerY = snapshot.pointer.y;
      state.input.pointerInsidePlayArea = snapshot.pointer.insidePlayArea;
      state.input.lastClick = snapshot.pointer.lastClick;

      if (snapshot.actions.startFromTitle && state.screen === config.screens.TITLE) {
        setScreen(config.screens.STAGE);
        return;
      }

      if (snapshot.actions.pause) {
        togglePause();
        return;
      }

      if (snapshot.actions.restart) {
        restart();
        return;
      }

      if (snapshot.actions.confirm && state.screen === config.screens.STAGE) {
        state.confirmCount += 1;
      }

      input.endFrame();
    }

    /**
     * Advances simulation state by deltaSeconds (no drawing calls here).
     */
    function update(deltaSeconds) {
      const dt = Math.min(Math.max(deltaSeconds, 0), config.maxDeltaSeconds);
      state.lastDeltaSeconds = dt;
      state.frameCount += 1;

      consumeInput();

      // Freeze ambient animation updates while paused
      if (state.screen === config.screens.PAUSED) {
        return;
      }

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
      if (input) {
        input.bind();
      }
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
      if (input) {
        input.destroy();
      }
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
      togglePause,
      resume,
      restart,
      update,
      render,
      getState: () => ({
        screen: state.screen,
        elapsedSeconds: state.elapsedSeconds,
        lastDeltaSeconds: state.lastDeltaSeconds,
        frameCount: state.frameCount,
        restartCount: state.restartCount,
        confirmCount: state.confirmCount,
        running: state.running,
        moteCount: state.motes.length,
        input: { ...state.input },
      }),
    };
  }

  CM.createGame = createGame;
})(window);
