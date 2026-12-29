(function (global) {
  "use strict";

  const CM = (global.ChameleonMicrometer = global.ChameleonMicrometer || {});

  /**
   * Manages HTML overlay visibility and button callbacks for Title, Stage,
   * and Pause screens. Keyboard handling is centralized inside js/input.js
   * so menu buttons and canvas controls never double-trigger each other.
   */
  function createUIController(config, handlers) {
    const titleOverlay = document.getElementById("titleOverlay");
    const stageOverlay = document.getElementById("stageOverlay");
    const pauseOverlay = document.getElementById("pauseOverlay");
    const playButton = document.getElementById("playButton");
    const pauseButton = document.getElementById("pauseButton");
    const backButton = document.getElementById("backButton");
    const resumeButton = document.getElementById("resumeButton");
    const restartButton = document.getElementById("restartButton");
    const pauseBackButton = document.getElementById("pauseBackButton");
    const canvasElement = document.getElementById("gameCanvas");

    if (
      !titleOverlay ||
      !stageOverlay ||
      !pauseOverlay ||
      !playButton ||
      !pauseButton ||
      !backButton ||
      !resumeButton ||
      !restartButton ||
      !pauseBackButton
    ) {
      throw new Error("Required UI overlay elements are missing from index.html.");
    }

    function stopAndRun(event, fn) {
      if (event && typeof event.stopPropagation === "function") {
        event.stopPropagation();
      }
      fn();
    }

    const onPlayClick = (e) => stopAndRun(e, handlers.onEnterStage);
    const onPauseClick = (e) => stopAndRun(e, handlers.onTogglePause);
    const onBackClick = (e) => stopAndRun(e, handlers.onReturnToTitle);
    const onResumeClick = (e) => stopAndRun(e, handlers.onResume);
    const onRestartClick = (e) => stopAndRun(e, handlers.onRestart);

    function setScreen(screen) {
      const { TITLE, STAGE, PAUSED } = config.screens;
      const isTitle = screen === TITLE;
      const isPaused = screen === PAUSED;

      titleOverlay.hidden = !isTitle;
      stageOverlay.hidden = isTitle;
      pauseOverlay.hidden = !isPaused;

      // Prevent background stage buttons from remaining tabbable while paused
      pauseButton.disabled = isPaused;
      backButton.disabled = isPaused;

      if (isTitle) {
        playButton.focus({ preventScroll: true });
      } else if (isPaused) {
        resumeButton.focus({ preventScroll: true });
      } else if (canvasElement && typeof canvasElement.focus === "function") {
        // Focus the canvas on entering Stage so Space/Enter confirm goes to gameplay,
        // never accidentally re-triggering a header button.
        canvasElement.focus({ preventScroll: true });
      }
    }

    function bind() {
      playButton.addEventListener("click", onPlayClick);
      pauseButton.addEventListener("click", onPauseClick);
      backButton.addEventListener("click", onBackClick);
      resumeButton.addEventListener("click", onResumeClick);
      restartButton.addEventListener("click", onRestartClick);
      pauseBackButton.addEventListener("click", onBackClick);
    }

    function destroy() {
      playButton.removeEventListener("click", onPlayClick);
      pauseButton.removeEventListener("click", onPauseClick);
      backButton.removeEventListener("click", onBackClick);
      resumeButton.removeEventListener("click", onResumeClick);
      restartButton.removeEventListener("click", onRestartClick);
      pauseBackButton.removeEventListener("click", onBackClick);
    }

    return { bind, destroy, setScreen };
  }

  CM.createUIController = createUIController;
})(window);
