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
    const microBox = puzzleLayout.micrometer;
    const micrometer = CM.createMicrometer({
      x: microBox.track.x + microBox.track.width / 2,
      y: microBox.y + microBox.height / 2,
      radius: Math.min(48, Math.floor(microBox.height / 2) - 8),
      pigments: [
        { id: "lime", name: "Lime", color: CM.CONFIG.palette.nodeLime },
        { id: "teal", name: "Teal", color: CM.CONFIG.palette.nodeTeal },
        { id: "coral", name: "Coral", color: CM.CONFIG.palette.nodeCoral },
        { id: "violet", name: "Violet", color: CM.CONFIG.palette.nodeViolet },
      ],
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
      micrometer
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
