(function (global) {
  "use strict";

  const CM = (global.ChameleonMicrometer = global.ChameleonMicrometer || {});

  function bootstrap() {
    const canvasElement = document.getElementById("gameCanvas");
    if (!canvasElement) {
      throw new Error("Game canvas element (#gameCanvas) was not found.");
    }

    const canvasManager = CM.createCanvasManager(canvasElement, CM.CONFIG);
    const puzzleLayout = CM.createPuzzleLayout(CM.CONFIG.playArea);
    const stateManager = CM.createStateManager(CM.CONFIG);
    const renderer = CM.createRenderer(canvasManager, CM.CONFIG, puzzleLayout);

    const inputManager = CM.createInputManager(canvasManager, {
      screens: stateManager.STATES,
      getScreen: () => stateManager.state.screen,
    });

    const game = CM.createGame(
      CM.CONFIG,
      canvasManager,
      renderer,
      inputManager,
      stateManager
    );

    // Expose minimal handles for inspection or upcoming phase integration
    CM.layout = puzzleLayout;
    CM.state = stateManager;
    CM.input = inputManager;
    CM.instance = game;
    game.start();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap, { once: true });
  } else {
    bootstrap();
  }
})(window);
