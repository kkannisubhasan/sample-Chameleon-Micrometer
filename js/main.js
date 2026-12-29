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
    const pigmentList = CM.pigments.getPigmentList();
    stateManager.state.nodes = CM.pigments.createNodesFromLayout(puzzleLayout.pigmentNodes);
    const microBox = puzzleLayout.micrometer;
    const micrometer = CM.createMicrometer({
      x: microBox.track.x + microBox.track.width / 2,
      y: microBox.y + microBox.height / 2,
      radius: Math.min(48, Math.floor(microBox.height / 2) - 8),
      pigments: pigmentList,
    });
    const renderer = CM.createRenderer(canvasManager, CM.CONFIG, puzzleLayout, micrometer);

    const inputManager = CM.createInputManager(canvasManager, {
      screens: stateManager.STATES,
      getScreen: () => stateManager.state.screen,
    });

    const game = CM.createGame(
      CM.CONFIG,
      canvasManager,
      renderer,
      inputManager,
      stateManager,
      micrometer,
      puzzleLayout
    );

    // Expose minimal handles for inspection or upcoming phase integration
    CM.layout = puzzleLayout;
    CM.state = stateManager;
    CM.micrometer = micrometer;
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
