(function (global) {
  "use strict";

  const CM = (global.ChameleonMicrometer = global.ChameleonMicrometer || {});

  const STATES = Object.freeze({
    MENU: "MENU",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    LEVEL_COMPLETE: "LEVEL_COMPLETE",
    GAME_OVER: "GAME_OVER",
    GAME_WON: "GAME_WON",
  });

  const ALLOWED_TRANSITIONS = Object.freeze({
    [STATES.MENU]: Object.freeze([STATES.PLAYING]),
    [STATES.PLAYING]: Object.freeze([
      STATES.PAUSED,
      STATES.LEVEL_COMPLETE,
      STATES.GAME_OVER,
      STATES.GAME_WON,
      STATES.MENU,
    ]),
    [STATES.PAUSED]: Object.freeze([STATES.PLAYING, STATES.MENU]),
    [STATES.LEVEL_COMPLETE]: Object.freeze([
      STATES.PLAYING,
      STATES.GAME_WON,
      STATES.MENU,
    ]),
    [STATES.GAME_OVER]: Object.freeze([STATES.PLAYING, STATES.MENU]),
    [STATES.GAME_WON]: Object.freeze([STATES.PLAYING, STATES.MENU]),
  });

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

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
   * Centralized state initialization, transition validation, update gating,
   * progress metric tracking, and reset helpers for Chameleon Micrometer.
   */
  function createStateManager(config) {
    const totalLevels = Math.max(1, config.totalLevels || 3);
    const maxDanger = Math.max(1, config.maxDanger || 100);
    const defaultTargetMarbles = Math.max(1, config.targetMarbles || 2);

    const state = {
      screen: STATES.MENU,
      previousScreen: null,
      currentLevel: 1,
      totalLevels,
      score: 0,
      elapsedTime: 0,       // Gameplay time (advances strictly in PLAYING)
      ambientTime: 0,       // Visual ambient time (advances in MENU and PLAYING)
      danger: 0,
      maxDanger,
      dangerLevel: "safe",
      failureReason: null,
      deliveredMarbles: 0,
      targetMarbles: defaultTargetMarbles,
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
      nodes: [],
      rails: [],
      bridges: [],
      routes: [],
      marbles: [],
      predators: [],
      railValidation: null,
      selectedNodeId: null,
      motes: createInitialMotes(config.ambientMoteCount, config.worldBounds),
    };

    function canTransition(fromState, toState) {
      if (fromState === toState) {
        return false;
      }
      const allowed = ALLOWED_TRANSITIONS[fromState];
      return Array.isArray(allowed) && allowed.includes(toState);
    }

    function transitionTo(nextState, options) {
      const opts = options || {};
      const from = state.screen;
      if (!Object.prototype.hasOwnProperty.call(STATES, nextState)) {
        return { changed: false, from, to: from, reason: "unknown-state" };
      }
      if (from === nextState) {
        return { changed: false, from, to: from, reason: "same-state" };
      }
      if (!opts.force && !canTransition(from, nextState)) {
        return { changed: false, from, to: from, reason: "disallowed-transition" };
      }

      state.previousScreen = from;
      state.screen = nextState;
      return { changed: true, from, to: nextState, reason: "ok" };
    }

    /**
     * Strict gameplay update gate: ONLY PLAYING advances gameplay timers,
     * progress metrics, and active puzzle controls.
     */
    function isGameplayUpdateAllowed(screen) {
      return (screen || state.screen) === STATES.PLAYING;
    }

    /**
     * Ambient animation gate: freezes visuals in PAUSED, LEVEL_COMPLETE,
     * GAME_OVER, and GAME_WON so paused/completed states stay completely still.
     */
    function isAmbientUpdateAllowed(screen) {
      const current = screen || state.screen;
      return current === STATES.MENU || current === STATES.PLAYING;
    }

    function resetMotes() {
      state.motes = createInitialMotes(config.ambientMoteCount, config.worldBounds);
    }

    /**
     * Resets level-scoped metrics while preserving cumulative score.
     */
    function resetLevel(levelNumber) {
      const nextLevel = levelNumber !== undefined
        ? clamp(Math.round(levelNumber), 1, state.totalLevels)
        : state.currentLevel;

      state.currentLevel = nextLevel;
      state.elapsedTime = 0;
      state.danger = 0;
      state.dangerLevel = "safe";
      state.failureReason = null;
      state.deliveredMarbles = 0;
      state.targetMarbles = defaultTargetMarbles;
      state.confirmCount = 0;
      state.selectedNodeId = null;
      state.input.rotationAxis = 0;
      state.input.lastClick = null;
      resetMotes();
      return state;
    }

    /**
     * Resets the entire run back to Level 1 with zero score and clean metrics.
     */
    function resetRun(options) {
      const opts = options || {};
      state.score = 0;
      state.frameCount = 0;
      state.ambientTime = 0;
      state.restartCount = opts.incrementRestartCount
        ? state.restartCount + 1
        : state.restartCount;
      resetLevel(1);
      return state;
    }

    function setScore(value) {
      state.score = Math.max(0, Math.round(value));
      return state.score;
    }

    function addScore(delta) {
      return setScore(state.score + delta);
    }

    function setDanger(value) {
      state.danger = clamp(value, 0, state.maxDanger);
      return state.danger;
    }

    function addDanger(delta) {
      return setDanger(state.danger + delta);
    }

    function setDeliveredMarbles(count) {
      state.deliveredMarbles = clamp(Math.round(count), 0, state.targetMarbles);
      return state.deliveredMarbles;
    }

    function getSnapshot() {
      return {
        screen: state.screen,
        previousScreen: state.previousScreen,
        currentLevel: state.currentLevel,
        totalLevels: state.totalLevels,
        score: state.score,
        elapsedTime: state.elapsedTime,
        elapsedSeconds: state.ambientTime, // backward-friendly alias for renderer
        danger: state.danger,
        maxDanger: state.maxDanger,
        dangerLevel: state.dangerLevel,
        failureReason: state.failureReason,
        deliveredMarbles: state.deliveredMarbles,
        targetMarbles: state.targetMarbles,
        lastDeltaSeconds: state.lastDeltaSeconds,
        frameCount: state.frameCount,
        restartCount: state.restartCount,
        confirmCount: state.confirmCount,
        running: state.running,
        moteCount: state.motes.length,
        nodeCount: Array.isArray(state.nodes) ? state.nodes.length : 0,
        railCount: Array.isArray(state.rails) ? state.rails.length : 0,
        bridgeCount: Array.isArray(state.bridges) ? state.bridges.length : 0,
        railsValid: state.railValidation ? state.railValidation.valid : true,
        selectedNodeId: state.selectedNodeId,
        input: { ...state.input },
      };
    }

    return {
      STATES,
      ALLOWED_TRANSITIONS,
      state,
      canTransition,
      transitionTo,
      isGameplayUpdateAllowed,
      isAmbientUpdateAllowed,
      resetLevel,
      resetRun,
      resetMotes,
      setScore,
      addScore,
      setDanger,
      addDanger,
      setDeliveredMarbles,
      getSnapshot,
    };
  }

  CM.GAME_STATES = STATES;
  CM.ALLOWED_TRANSITIONS = ALLOWED_TRANSITIONS;
  CM.createStateManager = createStateManager;
})(window);
