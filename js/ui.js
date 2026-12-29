(function (global) {
  "use strict";

  const CM = (global.ChameleonMicrometer = global.ChameleonMicrometer || {});

  function formatTime(seconds) {
    const safe = Math.max(0, Number(seconds) || 0);
    const totalTenths = Math.floor(safe * 10);
    const mins = Math.floor(totalTenths / 600);
    const secs = Math.floor((totalTenths % 600) / 10);
    const tenths = totalTenths % 10;
    const secStr = secs < 10 ? `0${secs}` : `${secs}`;
    return `${mins}:${secStr}.${tenths}`;
  }

  /**
   * Manages HTML overlays and HUD metrics for MENU, PLAYING, PAUSED,
   * LEVEL_COMPLETE, GAME_OVER, and GAME_WON. Keyboard input stays centralized
   * in js/input.js so buttons and canvas controls never collide.
   */
  function createUIController(config, handlers) {
    const el = {
      titleOverlay: document.getElementById("titleOverlay"),
      stageOverlay: document.getElementById("stageOverlay"),
      pauseOverlay: document.getElementById("pauseOverlay"),
      levelCompleteOverlay: document.getElementById("levelCompleteOverlay"),
      gameOverOverlay: document.getElementById("gameOverOverlay"),
      gameWonOverlay: document.getElementById("gameWonOverlay"),
      playButton: document.getElementById("playButton"),
      levelSelectButton: document.getElementById("levelSelectButton"),
      howToPlayButton: document.getElementById("howToPlayButton"),
      settingsButton: document.getElementById("settingsButton"),
      levelSelectOverlay: document.getElementById("levelSelectOverlay"),
      howToPlayOverlay: document.getElementById("howToPlayOverlay"),
      settingsOverlay: document.getElementById("settingsOverlay"),
      closeLevelSelectButton: document.getElementById("closeLevelSelectButton"),
      closeHowToPlayButton: document.getElementById("closeHowToPlayButton"),
      closeSettingsButton: document.getElementById("closeSettingsButton"),
      toggleMarkersInput: document.getElementById("toggleMarkersInput"),
      levelGrid: document.getElementById("levelGrid"),
      pauseButton: document.getElementById("pauseButton"),
      stageRestartButton: document.getElementById("stageRestartButton"),
      backButton: document.getElementById("backButton"),
      resumeButton: document.getElementById("resumeButton"),
      restartButton: document.getElementById("restartButton"),
      pauseBackButton: document.getElementById("pauseBackButton"),
      nextLevelButton: document.getElementById("nextLevelButton"),
      levelReplayButton: document.getElementById("levelReplayButton"),
      levelMenuButton: document.getElementById("levelMenuButton"),
      retryButton: document.getElementById("retryButton"),
      gameOverMenuButton: document.getElementById("gameOverMenuButton"),
      playAgainButton: document.getElementById("playAgainButton"),
      gameWonMenuButton: document.getElementById("gameWonMenuButton"),
      hudLevel: document.getElementById("hudLevel"),
      hudPigment: document.getElementById("hudPigment"),
      hudNode: document.getElementById("hudNode"),
      hudRails: document.getElementById("hudRails"),
      hudBridges: document.getElementById("hudBridges"),
      hudScore: document.getElementById("hudScore"),
      hudTime: document.getElementById("hudTime"),
      hudDanger: document.getElementById("hudDanger"),
      hudMarbles: document.getElementById("hudMarbles"),
      levelSummary: document.getElementById("levelSummary"),
      gameOverSummary: document.getElementById("gameOverSummary"),
      gameWonSummary: document.getElementById("gameWonSummary"),
      canvasElement: document.getElementById("gameCanvas"),
    };

    const requiredIds = [
      "titleOverlay",
      "stageOverlay",
      "pauseOverlay",
      "levelCompleteOverlay",
      "gameOverOverlay",
      "gameWonOverlay",
      "playButton",
      "pauseButton",
      "backButton",
      "resumeButton",
      "restartButton",
      "pauseBackButton",
      "nextLevelButton",
      "levelReplayButton",
      "levelMenuButton",
      "retryButton",
      "gameOverMenuButton",
      "playAgainButton",
      "gameWonMenuButton",
    ];

    for (const key of requiredIds) {
      if (!el[key]) {
        throw new Error(`Required UI element "${key}" is missing from index.html.`);
      }
    }

    function stopAndRun(event, fn) {
      if (event && typeof event.stopPropagation === "function") {
        event.stopPropagation();
      }
      fn();
    }

    const onStartClick = (e) => stopAndRun(e, handlers.onStartGame);
    const onPauseClick = (e) => stopAndRun(e, handlers.onTogglePause);
    const onMenuClick = (e) => stopAndRun(e, handlers.onReturnToMenu);
    const onResumeClick = (e) => stopAndRun(e, handlers.onResume);
    const onRestartClick = (e) => stopAndRun(e, handlers.onRestart);
    const onNextLevelClick = (e) => stopAndRun(e, handlers.onNextLevel);

    function hideMenuSubmodals() {
      if (el.levelSelectOverlay) el.levelSelectOverlay.hidden = true;
      if (el.howToPlayOverlay) el.howToPlayOverlay.hidden = true;
      if (el.settingsOverlay) el.settingsOverlay.hidden = true;
    }

    const onOpenLevelSelect = (e) => stopAndRun(e, () => {
      hideMenuSubmodals();
      if (el.levelSelectOverlay) el.levelSelectOverlay.hidden = false;
    });
    const onOpenHowToPlay = (e) => stopAndRun(e, () => {
      hideMenuSubmodals();
      if (el.howToPlayOverlay) el.howToPlayOverlay.hidden = false;
    });
    const onOpenSettings = (e) => stopAndRun(e, () => {
      hideMenuSubmodals();
      if (el.settingsOverlay) el.settingsOverlay.hidden = false;
    });
    const onCloseSubmodal = (e) => stopAndRun(e, () => {
      hideMenuSubmodals();
    });
    const onLevelGridClick = (e) => {
      const target = e && e.target;
      if (!target || typeof target.getAttribute !== "function") return;
      const lvl = Number(target.getAttribute("data-level"));
      if (Number.isFinite(lvl) && lvl >= 1 && typeof handlers.onSelectLevel === "function") {
        hideMenuSubmodals();
        handlers.onSelectLevel(lvl);
      }
    };
    const onToggleMarkers = () => {
      if (el.toggleMarkersInput) {
        config.showLayoutMarkers = Boolean(el.toggleMarkersInput.checked);
      }
    };

    function setText(node, value) {
      if (node && node.textContent !== value) {
        node.textContent = value;
      }
    }

    function updateHUD(snapshot) {
      const levelText = `${snapshot.currentLevel}/${snapshot.totalLevels}`;
      const scoreText = `${snapshot.score}`;
      const timeText = formatTime(snapshot.elapsedTime);
      const dangerText = `${Math.round(snapshot.danger)}%`;
      const marblesText = `${snapshot.deliveredMarbles}/${snapshot.targetMarbles}`;

      setText(el.hudLevel, levelText);
      setText(el.hudPigment, snapshot.selectedPigmentName || "None");
      setText(el.hudNode, snapshot.selectedNodeId || "None");
      setText(el.hudRails, snapshot.railsValid === false ? "CONFLICT" : "VALID");
      setText(el.hudBridges, snapshot.bridgeStatus || "READY");
      setText(el.hudScore, scoreText);
      setText(el.hudTime, timeText);
      setText(el.hudDanger, dangerText);
      setText(el.hudMarbles, marblesText);

      setText(
        el.levelSummary,
        `Level ${levelText} \u00b7 Score ${scoreText} \u00b7 Time ${timeText} \u00b7 Marbles ${marblesText}`
      );
      setText(
        el.gameOverSummary,
        snapshot.failureReason
          ? `${snapshot.failureReason} (Level ${levelText} \u00b7 Score ${scoreText} \u00b7 Marbles ${marblesText})`
          : `Level ${levelText} \u00b7 Score ${scoreText} \u00b7 Danger ${dangerText} \u00b7 Marbles ${marblesText}`
      );
      setText(
        el.gameWonSummary,
        `Final Score ${scoreText} \u00b7 Time ${timeText} \u00b7 Levels ${snapshot.totalLevels}/${snapshot.totalLevels}`
      );

      setText(
        el.nextLevelButton,
        snapshot.currentLevel >= snapshot.totalLevels ? "Finish Run" : "Next Level"
      );
    }

    function setScreen(screen) {
      const { MENU, PLAYING, PAUSED, LEVEL_COMPLETE, GAME_OVER, GAME_WON } = config.screens;
      const isMenu = screen === MENU;
      const isPlaying = screen === PLAYING;
      const isPaused = screen === PAUSED;
      const isLevelComplete = screen === LEVEL_COMPLETE;
      const isGameOver = screen === GAME_OVER;
      const isGameWon = screen === GAME_WON;

      el.titleOverlay.hidden = !isMenu;
      el.stageOverlay.hidden = isMenu;
      el.pauseOverlay.hidden = !isPaused;
      el.levelCompleteOverlay.hidden = !isLevelComplete;
      el.gameOverOverlay.hidden = !isGameOver;
      el.gameWonOverlay.hidden = !isGameWon;
      hideMenuSubmodals();

      // Disable header stage buttons whenever a modal outcome/pause dialog is open
      const modalOpen = !isPlaying;
      if (el.stageRestartButton) el.stageRestartButton.disabled = modalOpen;
      el.pauseButton.disabled = modalOpen;
      el.backButton.disabled = modalOpen;

      if (isMenu) {
        el.playButton.focus({ preventScroll: true });
      } else if (isPaused) {
        el.resumeButton.focus({ preventScroll: true });
      } else if (isLevelComplete) {
        el.nextLevelButton.focus({ preventScroll: true });
      } else if (isGameOver) {
        el.retryButton.focus({ preventScroll: true });
      } else if (isGameWon) {
        el.playAgainButton.focus({ preventScroll: true });
      } else if (el.canvasElement && typeof el.canvasElement.focus === "function") {
        el.canvasElement.focus({ preventScroll: true });
      }
    }

    const bindings = [
      [el.playButton, onStartClick],
      [el.levelSelectButton, onOpenLevelSelect],
      [el.howToPlayButton, onOpenHowToPlay],
      [el.settingsButton, onOpenSettings],
      [el.closeLevelSelectButton, onCloseSubmodal],
      [el.closeHowToPlayButton, onCloseSubmodal],
      [el.closeSettingsButton, onCloseSubmodal],
      [el.levelGrid, onLevelGridClick],
      [el.toggleMarkersInput, onToggleMarkers],
      [el.pauseButton, onPauseClick],
      [el.stageRestartButton, onRestartClick],
      [el.backButton, onMenuClick],
      [el.resumeButton, onResumeClick],
      [el.restartButton, onRestartClick],
      [el.pauseBackButton, onMenuClick],
      [el.nextLevelButton, onNextLevelClick],
      [el.levelReplayButton, onRestartClick],
      [el.levelMenuButton, onMenuClick],
      [el.retryButton, onRestartClick],
      [el.gameOverMenuButton, onMenuClick],
      [el.playAgainButton, onStartClick],
      [el.gameWonMenuButton, onMenuClick],
    ].filter(([node]) => Boolean(node));

    function bind() {
      for (const [node, handler] of bindings) {
        node.addEventListener(node === el.toggleMarkersInput ? "change" : "click", handler);
      }
    }

    function destroy() {
      for (const [node, handler] of bindings) {
        node.removeEventListener(node === el.toggleMarkersInput ? "change" : "click", handler);
      }
    }

    return { bind, destroy, setScreen, updateHUD };
  }

  CM.createUIController = createUIController;
})(window);
