(function (global) {
  "use strict";

  const CM = (global.ChameleonMicrometer = global.ChameleonMicrometer || {});

  /**
   * Connects the HTML overlay screens (title / stage) to game state transitions.
   */
  function createUIController(config, handlers) {
    const titleOverlay = document.getElementById("titleOverlay");
    const stageOverlay = document.getElementById("stageOverlay");
    const playButton = document.getElementById("playButton");
    const backButton = document.getElementById("backButton");

    if (!titleOverlay || !stageOverlay || !playButton || !backButton) {
      throw new Error("Required UI overlay elements are missing from index.html.");
    }

    function handlePlayClick() {
      handlers.onEnterStage();
    }

    function handleBackClick() {
      handlers.onReturnToTitle();
    }

    function handleKeyDown(event) {
      const current = handlers.getCurrentScreen();

      if (current === config.screens.TITLE && event.key === "Enter") {
        // Avoid double-trigger when focus is already on a button
        if (document.activeElement !== playButton) {
          event.preventDefault();
          handlers.onEnterStage();
        }
      } else if (current === config.screens.STAGE && event.key === "Escape") {
        event.preventDefault();
        handlers.onReturnToTitle();
      }
    }

    function setScreen(screen) {
      const isTitle = screen === config.screens.TITLE;
      titleOverlay.hidden = !isTitle;
      stageOverlay.hidden = isTitle;

      if (isTitle) {
        playButton.focus({ preventScroll: true });
      } else {
        backButton.focus({ preventScroll: true });
      }
    }

    function bind() {
      playButton.addEventListener("click", handlePlayClick);
      backButton.addEventListener("click", handleBackClick);
      window.addEventListener("keydown", handleKeyDown);
    }

    function destroy() {
      playButton.removeEventListener("click", handlePlayClick);
      backButton.removeEventListener("click", handleBackClick);
      window.removeEventListener("keydown", handleKeyDown);
    }

    return { bind, destroy, setScreen };
  }

  CM.createUIController = createUIController;
})(window);
