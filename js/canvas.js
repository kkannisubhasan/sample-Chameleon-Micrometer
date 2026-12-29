(function (global) {
  "use strict";

  const CM = (global.ChameleonMicrometer = global.ChameleonMicrometer || {});

  /**
   * Manages a HiDPI-aware HTML5 Canvas mapped to a fixed logical coordinate space.
   * Keeps rendering crisp across window resizes and retina displays.
   */
  function createCanvasManager(canvasElement, config) {
    const ctx = canvasElement.getContext("2d");
    if (!ctx) {
      throw new Error("Unable to acquire 2D rendering context.");
    }

    const logicalWidth = config.logicalWidth;
    const logicalHeight = config.logicalHeight;
    let dpr = 1;

    function resize() {
      const rect = canvasElement.getBoundingClientRect();
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);

      // Avoid zero-sized backing buffers during initial layout edge cases
      const cssWidth = Math.max(1, Math.round(rect.width || logicalWidth));
      const cssHeight = Math.max(1, Math.round(rect.height || logicalHeight));
      const pixelWidth = Math.round(cssWidth * nextDpr);
      const pixelHeight = Math.round(cssHeight * nextDpr);

      if (
        canvasElement.width !== pixelWidth ||
        canvasElement.height !== pixelHeight ||
        dpr !== nextDpr
      ) {
        canvasElement.width = pixelWidth;
        canvasElement.height = pixelHeight;
        dpr = nextDpr;
      }

      const scaleX = canvasElement.width / logicalWidth;
      const scaleY = canvasElement.height / logicalHeight;
      ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    }

    resize();

    return {
      canvas: canvasElement,
      ctx,
      logicalWidth,
      logicalHeight,
      resize,
    };
  }

  CM.createCanvasManager = createCanvasManager;
})(window);
