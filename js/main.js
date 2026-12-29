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
    const renderer = CM.createRenderer(canvasManager, CM.CONFIG, puzzleLayout);

    let game = null;
    const inputManager = CM.createInputManager(canvasManager, {
      screens: CM.CONFIG.screens,
      getScreen: () => (game ? game.getState().screen : CM.CONFIG.screens.TITLE),
    });

    game = CM.createGame(CM.CONFIG, canvasManager, renderer, inputManager);

    // Expose minimal handles for inspection or future phase integration
    CM.layout = puzzleLayout;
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
