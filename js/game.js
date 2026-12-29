(function (global) {
  "use strict";

  const CM = (global.ChameleonMicrometer = global.ChameleonMicrometer || {});

  /**
   * Coordinates Chameleon Micrometer's centralized state machine (MENU, PLAYING,
   * PAUSED, LEVEL_COMPLETE, GAME_OVER, GAME_WON), update gating, input polling,
   * responsive resizing, and a strictly single requestAnimationFrame loop.
   */
  function createGame(config, canvasManager, renderer, inputManager, stateManager, micrometerComponent, puzzleLayout) {
    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const manager =
      stateManager ||
      CM.createStateManager(config);
    const { STATES, state } = manager;
    const micrometer = micrometerComponent || null;
    const layout = puzzleLayout || null;

    function refreshRailValidation() {
      if (CM.rails && Array.isArray(state.rails) && Array.isArray(state.nodes)) {
        CM.rails.syncRailOccupancy(state.rails, state.nodes);
        state.railValidation = CM.rails.validateAllRails(state.rails, state.nodes);
      } else {
        state.railValidation = { valid: true, railResults: [], conflictingRailIds: [], conflictingNodeIds: [] };
      }
      if (CM.bridges && Array.isArray(state.bridges)) {
        CM.bridges.evaluateAllBridges(state.bridges, state.railValidation);
      }
      if (CM.routes && Array.isArray(state.routes)) {
        CM.routes.evaluateAllRoutes(state.routes, state.bridges);
      }
      return state.railValidation;
    }

    function resetNodesFromLayout() {
      if (CM.levels && typeof CM.levels.loadLevel === "function") {
        const loaded = CM.levels.loadLevel(state.currentLevel, layout);
        state.levelConfig = loaded.config;
        state.nodes = loaded.nodes;
        state.rails = loaded.rails;
        state.bridges = loaded.bridges;
        state.routes = loaded.routes;
        state.marbles = loaded.marbles;
        state.predators = loaded.predators;
        state.maxDanger = loaded.dangerThreshold;
        state.targetMarbles = loaded.targetMarbles;
        state.ambientDangerRate = loaded.ambientDangerRate;
        refreshRailValidation();
        return;
      }
      if (layout && CM.pigments && typeof CM.pigments.createNodesFromLayout === "function") {
        state.nodes = CM.pigments.createNodesFromLayout(layout.pigmentNodes);
      }
      if (CM.rails && typeof CM.rails.createRailsForNodes === "function") {
        state.rails = CM.rails.createRailsForNodes(state.nodes);
      }
      if (layout && CM.bridges && typeof CM.bridges.createBridgesFromLayout === "function") {
        state.bridges = CM.bridges.createBridgesFromLayout(layout.bridges);
      }
      if (layout && CM.routes && typeof CM.routes.createRoutesFromLayout === "function") {
        state.routes = CM.routes.createRoutesFromLayout(layout);
      }
      if (layout && CM.marbles && typeof CM.marbles.createMarblesFromLayout === "function") {
        state.marbles = CM.marbles.createMarblesFromLayout(layout.marbleStarts, layout.destinations);
      }
      if (layout && CM.predators && typeof CM.predators.createPredatorsFromLayout === "function") {
        state.predators = CM.predators.createPredatorsFromLayout(layout.predatorEyes, state.currentLevel);
      }
      refreshRailValidation();
    }

    if ((!Array.isArray(state.nodes) || state.nodes.length === 0) && layout) {
      resetNodesFromLayout();
    }

    if (!state.confirmedCalibration && micrometer) {
      const initial = micrometer.getState().committed;
      state.confirmedCalibration = {
        selectedStep: initial.selectedStep,
        rotationAngle: initial.rotationAngle,
        selectedIndex: initial.selectedIndex,
        calibrationValue: initial.calibrationValue,
        pigment: micrometer.getSelectedPigment(),
      };
    }

    const input =
      inputManager ||
      (typeof CM.createInputManager === "function"
        ? CM.createInputManager(canvasManager, {
            screens: STATES,
            getScreen: () => state.screen,
          })
        : null);

    let rafId = null;
    let lastTimestamp = 0;
    let resizeObserver = null;

    const ui = CM.createUIController(config, {
      getCurrentScreen: () => state.screen,
      onStartGame: () => startNewGame(),
      onSelectLevel: (levelNumber) => startAtLevel(levelNumber),
      onTogglePause: () => togglePause(),
      onResume: () => resume(),
      onRestart: () => restartLevel(),
      onNextLevel: () => nextLevel(),
      onReturnToMenu: () => returnToMenu(),
    });

    function getHudSnapshot() {
      const base = manager.getSnapshot();
      const dialPigment = micrometer ? micrometer.getSelectedPigment() : null;
      const bridgeList = Array.isArray(state.bridges) ? state.bridges : [];
      const anyBlocked = bridgeList.some((b) => b.status === "blocked");
      const anyMisaligned = bridgeList.some((b) => b.status === "misaligned");
      const bridgeStatus = anyBlocked ? "BLOCKED" : anyMisaligned ? "MISALIGNED" : "READY";

      return {
        ...base,
        selectedPigmentName: dialPigment ? dialPigment.name : "None",
        railsValid: state.railValidation ? state.railValidation.valid : true,
        bridgeStatus,
      };
    }

    function syncUI() {
      ui.setScreen(state.screen);
      ui.updateHUD(getHudSnapshot());
    }

    /**
     * Centralized state transition gate. Rejects invalid transitions cleanly.
     */
    function setScreen(nextScreen, options) {
      const result = manager.transitionTo(nextScreen, options);
      if (!result.changed) {
        return result;
      }

      lastTimestamp = 0;
      if (input) {
        input.resetActions();
      }
      syncUI();
      render();
      return result;
    }

    function resetMicrometerToDefault() {
      if (!micrometer) {
        return;
      }
      micrometer.reset(0);
      const committed = micrometer.getState().committed;
      state.confirmedCalibration = {
        selectedStep: committed.selectedStep,
        rotationAngle: committed.rotationAngle,
        selectedIndex: committed.selectedIndex,
        calibrationValue: committed.calibrationValue,
        pigment: micrometer.getSelectedPigment(),
      };
    }

    function startNewGame() {
      manager.resetRun({ incrementRestartCount: false });
      resetNodesFromLayout();
      resetMicrometerToDefault();
      return setScreen(STATES.PLAYING);
    }

    function startAtLevel(levelNumber) {
      manager.resetRun({ incrementRestartCount: false });
      manager.resetLevel(levelNumber);
      resetNodesFromLayout();
      resetMicrometerToDefault();
      return setScreen(STATES.PLAYING);
    }

    function togglePause() {
      if (state.screen === STATES.PLAYING) {
        return setScreen(STATES.PAUSED);
      }
      if (state.screen === STATES.PAUSED) {
        return setScreen(STATES.PLAYING);
      }
      return { changed: false, from: state.screen, to: state.screen, reason: "disallowed-transition" };
    }

    function resume() {
      if (state.screen === STATES.PAUSED) {
        return setScreen(STATES.PLAYING);
      }
      return { changed: false, from: state.screen, to: state.screen, reason: "disallowed-transition" };
    }

    function restartLevel() {
      if (state.screen === STATES.MENU) {
        return { changed: false, from: state.screen, to: state.screen, reason: "disallowed-transition" };
      }

      if (state.screen === STATES.GAME_WON) {
        manager.resetRun({ incrementRestartCount: true });
      } else {
        state.restartCount += 1;
        manager.resetLevel(state.currentLevel);
      }
      resetNodesFromLayout();
      resetMicrometerToDefault();

      const result = setScreen(STATES.PLAYING);
      if (!result.changed) {
        lastTimestamp = 0;
        if (input) {
          input.resetActions();
        }
        syncUI();
        render();
      }
      return result;
    }

    function nextLevel() {
      if (state.screen !== STATES.LEVEL_COMPLETE) {
        return { changed: false, from: state.screen, to: state.screen, reason: "disallowed-transition" };
      }
      if (state.currentLevel >= state.totalLevels) {
        return setScreen(STATES.GAME_WON);
      }
      manager.resetLevel(state.currentLevel + 1);
      resetNodesFromLayout();
      resetMicrometerToDefault();
      return setScreen(STATES.PLAYING);
    }

    function completeLevel() {
      if (state.screen !== STATES.PLAYING) {
        return { changed: false, from: state.screen, to: state.screen, reason: "disallowed-transition" };
      }
      const next = state.currentLevel >= state.totalLevels
        ? STATES.GAME_WON
        : STATES.LEVEL_COMPLETE;
      return setScreen(next);
    }

    function triggerGameOver(reason) {
      state.failureReason = typeof reason === "string" && reason.trim()
        ? reason.trim()
        : "Predator danger threshold reached!";
      return setScreen(STATES.GAME_OVER);
    }

    function triggerGameWon() {
      return setScreen(STATES.GAME_WON);
    }

    function returnToMenu() {
      manager.resetRun({ incrementRestartCount: false });
      resetNodesFromLayout();
      resetMicrometerToDefault();
      return setScreen(STATES.MENU);
    }

    function commitMicrometerAdjustment() {
      if (!micrometer) {
        return null;
      }
      const railCheck = refreshRailValidation();
      if (!railCheck.valid) {
        return { ok: false, reason: "rail-charge-conflict", validation: railCheck };
      }
      const committed = micrometer.confirm();
      state.confirmedCalibration = {
        selectedStep: committed.selectedStep,
        rotationAngle: committed.rotationAngle,
        selectedIndex: committed.selectedIndex,
        calibrationValue: committed.calibrationValue,
        pigment: committed.pigment,
      };
      if (CM.bridges && Array.isArray(state.bridges)) {
        for (const bridge of state.bridges) {
          CM.bridges.applyCalibrationToBridge(bridge, committed.calibrationValue);
        }
        CM.bridges.evaluateAllBridges(state.bridges, state.railValidation);
      }
      if (CM.routes && Array.isArray(state.routes)) {
        CM.routes.evaluateAllRoutes(state.routes, state.bridges);
      }
      // Valid confirmed calibration reduces danger explicitly
      const reduceAmt = config.dangerActions ? config.dangerActions.reduceOnValidConfirm : 12;
      if (reduceAmt > 0) {
        manager.addDanger(-reduceAmt);
      }
      // Valid confirmation launches any idle marbles whose own route & bridge are currently valid
      if (CM.marbles && Array.isArray(state.marbles)) {
        for (const m of state.marbles) {
          const route = CM.routes ? CM.routes.getRouteForMarble(state.routes, m) : null;
          if (m.state === CM.MARBLE_STATE.IDLE && (!route || CM.routes.canTraverseRoute(route, state.bridges).valid)) {
            CM.marbles.launchMarble(m);
          }
        }
      }
      return state.confirmedCalibration;
    }

    function consumeInput() {
      if (!input) {
        return null;
      }
      const snapshot = input.getSnapshot();

      state.input.rotationAxis = snapshot.rotationAxis;
      state.input.pointerX = snapshot.pointer.x;
      state.input.pointerY = snapshot.pointer.y;
      state.input.pointerInsidePlayArea = snapshot.pointer.insidePlayArea;
      state.input.lastClick = snapshot.pointer.lastClick;

      if (snapshot.actions.startFromTitle && state.screen === STATES.MENU) {
        input.endFrame();
        startNewGame();
        return null;
      }

      if (snapshot.actions.pause) {
        input.endFrame();
        togglePause();
        return null;
      }

      if (snapshot.actions.restart && state.screen !== STATES.MENU) {
        input.endFrame();
        restartLevel();
        return null;
      }

      // Only active PLAYING accepts gameplay confirmation and node selection edges
      if (manager.isGameplayUpdateAllowed(state.screen)) {
        if (snapshot.pointer.justPressed && CM.pigments && Array.isArray(state.nodes)) {
          const hitNode = CM.pigments.findNodeAtPoint(
            state.nodes,
            snapshot.pointer.x,
            snapshot.pointer.y,
            6
          );
          if (hitNode) {
            state.selectedNodeId = hitNode.id;
          } else if (layout && snapshot.pointer.y <= layout.networkArea.y + layout.networkArea.height) {
            state.selectedNodeId = null;
          }
        }
        if (snapshot.actions.confirm) {
          const result = commitMicrometerAdjustment();
          if (result && result.ok !== false) {
            state.confirmCount += 1;
          }
        }
      }

      input.endFrame();
      return snapshot;
    }

    /**
     * Advances state according to centralized update gating (zero draw calls).
     * Gameplay updates (elapsedTime, danger, marble progress, micrometer preview)
     * run ONLY in PLAYING. Ambient updates freeze in PAUSED / outcome states.
     */
    function update(deltaSeconds) {
      const dt = Math.min(Math.max(deltaSeconds, 0), config.maxDeltaSeconds);
      state.lastDeltaSeconds = dt;
      state.frameCount += 1;

      const inputSnapshot = consumeInput();

      // Strict gameplay update gate
      const gameplayActive = manager.isGameplayUpdateAllowed(state.screen);
      if (gameplayActive) {
        state.elapsedTime += dt;
        if (CM.marbles && Array.isArray(state.marbles) && layout) {
          CM.marbles.updateAllMarbles(state.marbles, dt, {
            playArea: layout.playArea,
            bridges: state.bridges,
            destinations: layout.destinations,
          });
          const prevDelivered = state.deliveredMarbles;
          const delivered = state.marbles.filter((m) => m.state === CM.MARBLE_STATE.DELIVERED).length;
          manager.setDeliveredMarbles(delivered);
          if (delivered > prevDelivered) {
            const deliveryBonus = config.dangerActions ? config.dangerActions.reduceOnMarbleDelivery : 20;
            manager.addDanger(-deliveryBonus * (delivered - prevDelivered));
            manager.addScore(100 * (delivered - prevDelivered));
          }
          // Auto-complete level only when target marbles are delivered on valid rails/routes
          const railsOk = !state.railValidation || state.railValidation.valid;
          const routesOk = !Array.isArray(state.routes) || state.routes.every((r) => r.valid);
          if (delivered >= state.targetMarbles && railsOk && routesOk) {
            completeLevel();
            return;
          }
        }
        // Ambient level tension + active predator danger
        const ambientRate = Number.isFinite(state.ambientDangerRate)
          ? state.ambientDangerRate
          : (config.dangerActions && config.dangerActions.ambientRateByLevel
              ? (config.dangerActions.ambientRateByLevel[state.currentLevel] || 2.0)
              : 0);
        let totalDangerDelta = ambientRate * dt;
        let activeEyeTriggered = false;
        if (CM.predators && Array.isArray(state.predators)) {
          const pRes = CM.predators.updatePredators(state.predators, dt);
          totalDangerDelta += pRes.dangerDelta;
          activeEyeTriggered = pRes.anyActive;
        }
        if (totalDangerDelta > 0) {
          manager.addDanger(totalDangerDelta);
        }
        const failThreshold = config.dangerThresholds ? config.dangerThresholds.failure : state.maxDanger;
        if (state.danger >= failThreshold) {
          const reason = activeEyeTriggered
            ? "Spotted by active predator eyes — danger reached failure threshold!"
            : "Canopy tension peaked — danger reached failure threshold!";
          triggerGameOver(reason);
        }
      }
      if (micrometer) {
        micrometer.update(dt, inputSnapshot, gameplayActive);
      }

      // Freeze ambient animation in paused / completed / end states
      if (!manager.isAmbientUpdateAllowed(state.screen)) {
        return;
      }

      if (!prefersReducedMotion) {
        state.ambientTime += dt;
      }

      const time = state.ambientTime;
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

      if (state.screen === STATES.PLAYING) {
        ui.updateHUD(getHudSnapshot());
      }
    }

    /**
     * Renders the current frame strictly from state (zero state mutation).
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
      // Release current frame handle before scheduling the next (prevents stale handle lock)
      rafId = null;
      if (!state.running || document.hidden) {
        return;
      }

      if (lastTimestamp === 0) {
        lastTimestamp = timestamp;
      }

      const rawDelta = (timestamp - lastTimestamp) / 1000;
      lastTimestamp = timestamp;

      update(rawDelta);
      render();

      startLoop();
    }

    /**
     * Single-loop guard: never schedules a second rAF loop if one is already active.
     */
    function startLoop() {
      if (rafId !== null || !state.running || document.hidden) {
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
        startLoop();
        return;
      }
      state.running = true;
      if (input) {
        input.bind();
      }
      ui.bind();
      syncUI();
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
      STATES,
      start,
      destroy,
      setScreen,
      startNewGame,
      startAtLevel,
      togglePause,
      resume,
      restartLevel,
      nextLevel,
      completeLevel,
      triggerGameOver,
      triggerGameWon,
      returnToMenu,
      update,
      render,
      isLoopActive: () => rafId !== null,
      getState: () => ({
        ...manager.getSnapshot(),
        nodes: Array.isArray(state.nodes) && CM.pigments
          ? state.nodes.map((n) => CM.pigments.getNodeState(n))
          : [],
        confirmedCalibration: state.confirmedCalibration
          ? { ...state.confirmedCalibration }
          : null,
      }),
      getNodes: () =>
        Array.isArray(state.nodes) && CM.pigments
          ? state.nodes.map((n) => CM.pigments.getNodeState(n))
          : [],
      getNode: (nodeId) => {
        if (!Array.isArray(state.nodes) || !CM.pigments) {
          return null;
        }
        const match = state.nodes.find((n) => n.id === nodeId);
        return match ? CM.pigments.getNodeState(match) : null;
      },
      selectNode: (nodeId) => {
        if (!Array.isArray(state.nodes) || !CM.pigments) {
          return false;
        }
        const match = CM.pigments.getNodeById(state.nodes, nodeId);
        if (!match) {
          return false;
        }
        state.selectedNodeId = match.id;
        render();
        return true;
      },
      clearNodeSelection: () => {
        state.selectedNodeId = null;
        render();
      },
      getSelectedNodeId: () => state.selectedNodeId,
      getRails: () => (Array.isArray(state.rails) ? state.rails.map((r) => ({ ...r, nodeIds: [...r.nodeIds] })) : []),
      getBridges: () => (Array.isArray(state.bridges) ? state.bridges.map((b) => ({ ...b })) : []),
      getRoutes: () => (Array.isArray(state.routes) ? state.routes.map((r) => ({ ...r, bridgeIds: [...r.bridgeIds], blockedBridgeIds: [...r.blockedBridgeIds] })) : []),
      getMarbles: () => (Array.isArray(state.marbles) ? state.marbles.map((m) => ({ ...m })) : []),
      getPredators: () => (Array.isArray(state.predators) ? state.predators.map((e) => ({ ...e })) : []),
      getLevelConfig: () => (state.levelConfig || null),
      launchMarbles: (speed) => {
        if (CM.marbles && Array.isArray(state.marbles)) {
          for (const m of state.marbles) {
            const route = CM.routes ? CM.routes.getRouteForMarble(state.routes, m) : null;
            if (!route || CM.routes.canTraverseRoute(route, state.bridges).valid) {
              CM.marbles.launchMarble(m, speed);
            }
          }
          render();
        }
      },
      getRailValidation: () => state.railValidation || refreshRailValidation(),
      refreshRailValidation,
      setScore: (v) => {
        const next = manager.setScore(v);
        ui.updateHUD(manager.getSnapshot());
        return next;
      },
      addScore: (d) => {
        const next = manager.addScore(d);
        ui.updateHUD(manager.getSnapshot());
        return next;
      },
      setDanger: (v) => {
        const next = manager.setDanger(v);
        ui.updateHUD(manager.getSnapshot());
        return next;
      },
      addDanger: (d) => {
        const next = manager.addDanger(d);
        ui.updateHUD(manager.getSnapshot());
        return next;
      },
      setDeliveredMarbles: (c) => {
        const next = manager.setDeliveredMarbles(c);
        ui.updateHUD(manager.getSnapshot());
        return next;
      },
    };
  }

  CM.createGame = createGame;
})(window);
