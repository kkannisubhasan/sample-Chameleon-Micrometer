(function (global) {
  "use strict";

  const CM = (global.ChameleonMicrometer = global.ChameleonMicrometer || {});

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  /**
   * Manages a responsive HiDPI HTML5 Canvas with a fixed logical coordinate space
   * (1280 x 720), aspect-preserving centering (letterbox/pillarbox), and explicit
   * boundary and coordinate-conversion helpers for the single-screen play area.
   */
  function createCanvasManager(canvasElement, config) {
    const ctx = canvasElement.getContext("2d");
    if (!ctx) {
      throw new Error("Unable to acquire 2D rendering context.");
    }

    const { logicalWidth, logicalHeight, worldBounds, playArea } = config;

    const viewport = {
      cssWidth: logicalWidth,
      cssHeight: logicalHeight,
      dpr: 1,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
    };

    function resize() {
      const rect = canvasElement.getBoundingClientRect();
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssWidth = Math.max(1, Math.round(rect.width || logicalWidth));
      const cssHeight = Math.max(1, Math.round(rect.height || logicalHeight));
      const pixelWidth = Math.round(cssWidth * nextDpr);
      const pixelHeight = Math.round(cssHeight * nextDpr);

      if (
        canvasElement.width !== pixelWidth ||
        canvasElement.height !== pixelHeight
      ) {
        canvasElement.width = pixelWidth;
        canvasElement.height = pixelHeight;
      }

      // Uniform aspect-preserving scale keeps the 1280x720 world centered and undistorted
      const scale = Math.min(cssWidth / logicalWidth, cssHeight / logicalHeight);
      const renderedWidth = logicalWidth * scale;
      const renderedHeight = logicalHeight * scale;

      viewport.cssWidth = cssWidth;
      viewport.cssHeight = cssHeight;
      viewport.dpr = nextDpr;
      viewport.scale = scale;
      viewport.offsetX = (cssWidth - renderedWidth) / 2;
      viewport.offsetY = (cssHeight - renderedHeight) / 2;
    }

    /**
     * Resets transform to full physical canvas pixels (for clearing/letterboxing).
     */
    function resetTransform() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }

    /**
     * Applies the centered fixed-logical-space transform (with HiDPI scaling).
     */
    function applyLogicalTransform() {
      const effectiveScale = viewport.scale * viewport.dpr;
      const tx = viewport.offsetX * viewport.dpr;
      const ty = viewport.offsetY * viewport.dpr;
      ctx.setTransform(effectiveScale, 0, 0, effectiveScale, tx, ty);
    }

    /**
     * Converts browser client coordinates (e.g. PointerEvent) into logical coordinates.
     */
    function screenToLogical(clientX, clientY) {
      const rect = canvasElement.getBoundingClientRect();
      const localX = clientX - rect.left;
      const localY = clientY - rect.top;
      return {
        x: (localX - viewport.offsetX) / viewport.scale,
        y: (localY - viewport.offsetY) / viewport.scale,
      };
    }

    /**
     * Converts logical coordinates into CSS pixel coordinates relative to the canvas.
     */
    function logicalToScreen(logicalX, logicalY) {
      return {
        x: logicalX * viewport.scale + viewport.offsetX,
        y: logicalY * viewport.scale + viewport.offsetY,
      };
    }

    function clampToBounds(x, y, bounds, margin) {
      const pad = margin || 0;
      return {
        x: clamp(x, bounds.left + pad, bounds.right - pad),
        y: clamp(y, bounds.top + pad, bounds.bottom - pad),
      };
    }

    function isInsideBounds(x, y, bounds) {
      return (
        x >= bounds.left &&
        x <= bounds.right &&
        y >= bounds.top &&
        y <= bounds.bottom
      );
    }

    function clampToWorld(x, y, margin) {
      return clampToBounds(x, y, worldBounds, margin);
    }

    function clampToPlayArea(x, y, margin) {
      return clampToBounds(x, y, playArea, margin);
    }

    function isInsidePlayArea(x, y) {
      return isInsideBounds(x, y, playArea);
    }

    resize();

    return {
      canvas: canvasElement,
      ctx,
      logicalWidth,
      logicalHeight,
      worldBounds,
      playArea,
      resize,
      resetTransform,
      applyLogicalTransform,
      screenToLogical,
      logicalToScreen,
      clampToWorld,
      clampToPlayArea,
      isInsidePlayArea,
      getViewport: () => ({ ...viewport }),
    };
  }

  CM.createCanvasManager = createCanvasManager;
})(window);
