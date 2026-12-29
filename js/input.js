(function (global) {
  "use strict";

  const CM = (global.ChameleonMicrometer = global.ChameleonMicrometer || {});

  const SCROLL_BLOCK_CODES = new Set([
    "ArrowLeft",
    "ArrowRight",
    "ArrowUp",
    "ArrowDown",
    "Space",
  ]);

  const ROTATE_LEFT_CODES = new Set(["ArrowLeft", "KeyA"]);
  const ROTATE_RIGHT_CODES = new Set(["ArrowRight", "KeyD"]);

  function isTextInputTarget(target) {
    if (!target || typeof target !== "object") {
      return false;
    }
    const tag = (target.tagName || "").toUpperCase();
    return (
      tag === "INPUT" ||
      tag === "TEXTAREA" ||
      tag === "SELECT" ||
      Boolean(target.isContentEditable)
    );
  }

  function isInteractiveControl(target) {
    if (!target || typeof target !== "object") {
      return false;
    }
    const tag = (target.tagName || "").toUpperCase();
    if (tag === "BUTTON" || tag === "A" || tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") {
      return true;
    }
    if (typeof target.closest === "function") {
      return Boolean(target.closest("button, a, input, select, textarea, [role='button']"));
    }
    return false;
  }

  /**
   * Dedicated input manager for pointer/mouse coordinates, clicks, movement,
   * and keyboard state mapped to high-level Chameleon Micrometer actions.
   * Keeps gameplay controls isolated from menu buttons and prevents browser
   * scrolling on gameplay keys.
   */
  function createInputManager(canvasManager, options) {
    const opts = options || {};
    const canvas = canvasManager.canvas;
    const getScreen = typeof opts.getScreen === "function" ? opts.getScreen : () => "PLAYING";
    const screens = opts.screens || {
      MENU: "MENU",
      PLAYING: "PLAYING",
      PAUSED: "PAUSED",
      LEVEL_COMPLETE: "LEVEL_COMPLETE",
      GAME_OVER: "GAME_OVER",
      GAME_WON: "GAME_WON",
    };

    const heldKeys = new Set();
    const pressedThisFrame = new Set();
    const actionQueue = {
      confirm: false,
      pause: false,
      restart: false,
      startFromTitle: false,
    };

    const pointer = {
      screenX: 0,
      screenY: 0,
      x: 0,
      y: 0,
      deltaX: 0,
      deltaY: 0,
      insideCanvas: false,
      insidePlayArea: false,
      isDown: false,
      button: -1,
      justPressed: false,
      justReleased: false,
      lastClick: null,
    };

    let lastLogicalX = null;
    let lastLogicalY = null;
    let bound = false;

    function updatePointerPosition(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const screenX = clientX - rect.left;
      const screenY = clientY - rect.top;
      const logical = canvasManager.screenToLogical(clientX, clientY);

      if (lastLogicalX !== null && lastLogicalY !== null) {
        pointer.deltaX += logical.x - lastLogicalX;
        pointer.deltaY += logical.y - lastLogicalY;
      }

      lastLogicalX = logical.x;
      lastLogicalY = logical.y;
      pointer.screenX = screenX;
      pointer.screenY = screenY;
      pointer.x = logical.x;
      pointer.y = logical.y;
      pointer.insideCanvas =
        screenX >= 0 && screenX <= rect.width && screenY >= 0 && screenY <= rect.height;
      pointer.insidePlayArea = canvasManager.isInsidePlayArea(logical.x, logical.y);
    }

    function blurActiveUiButton() {
      const active = document.activeElement;
      if (active && active !== canvas && isInteractiveControl(active) && typeof active.blur === "function") {
        active.blur();
      }
    }

    function handlePointerMove(event) {
      updatePointerPosition(event.clientX, event.clientY);
    }

    function handlePointerDown(event) {
      // Only respond to primary clicks originating directly on the canvas element
      // and ignore duplicate pointerdown events while already pressed.
      if (event.target !== canvas || event.button !== 0 || pointer.isDown) {
        return;
      }

      // Ignore canvas gameplay pointer presses outside active PLAYING state
      if (getScreen() !== screens.PLAYING) {
        return;
      }

      blurActiveUiButton();
      updatePointerPosition(event.clientX, event.clientY);

      pointer.isDown = true;
      pointer.button = event.button;
      pointer.justPressed = true;

      if (typeof canvas.focus === "function") {
        canvas.focus({ preventScroll: true });
      }
    }

    function handlePointerUp(event) {
      if (!pointer.isDown || event.button !== pointer.button) {
        return;
      }

      updatePointerPosition(event.clientX, event.clientY);

      const releasedOnCanvas = event.target === canvas && pointer.insideCanvas;
      pointer.isDown = false;
      pointer.button = -1;
      pointer.justReleased = true;

      if (releasedOnCanvas) {
        pointer.lastClick = {
          x: pointer.x,
          y: pointer.y,
          insidePlayArea: pointer.insidePlayArea,
          button: event.button,
        };
      }
    }

    function handlePointerCancel() {
      pointer.isDown = false;
      pointer.button = -1;
      pointer.justReleased = false;
    }

    function handlePointerLeave() {
      pointer.insideCanvas = false;
      pointer.insidePlayArea = false;
    }

    function handleKeyDown(event) {
      const code = event.code || "";
      const hasModifier = event.ctrlKey || event.metaKey || event.altKey;
      const onTextField = isTextInputTarget(event.target);
      const onUiControl = isInteractiveControl(event.target);
      const currentScreen = getScreen();

      // Never intercept browser shortcuts (e.g., Ctrl+R reload) or text input typing
      if (hasModifier || onTextField) {
        return;
      }

      // Prevent browser scrolling for arrow keys and Space (unless Space activates a focused UI control)
      if (SCROLL_BLOCK_CODES.has(code)) {
        const allowNativeUiSpace = code === "Space" && onUiControl;
        if (!allowNativeUiSpace) {
          event.preventDefault();
        }
      }

      // Menu screen: only Enter (when not already on a focused button) starts PLAYING.
      // Do not pollute heldKeys with inactive gameplay keys (e.g. R) while on MENU.
      if (currentScreen === screens.MENU) {
        if (!event.repeat && code === "Enter" && !onUiControl) {
          event.preventDefault();
          actionQueue.startFromTitle = true;
        }
        return;
      }

      const isFirstPress = !heldKeys.has(code) && !event.repeat;
      heldKeys.add(code);
      if (isFirstPress) {
        pressedThisFrame.add(code);
      }

      // Pause toggle via Escape works ONLY in PLAYING and PAUSED states
      if (
        isFirstPress &&
        code === "Escape" &&
        (currentScreen === screens.PLAYING || currentScreen === screens.PAUSED)
      ) {
        event.preventDefault();
        actionQueue.pause = true;
        return;
      }

      // Restart via R works when appropriate (never on MENU)
      if (isFirstPress && code === "KeyR") {
        event.preventDefault();
        actionQueue.restart = true;
        return;
      }

      // Active gameplay confirmation via Space / Enter — isolated from focused menu buttons
      if (
        currentScreen === screens.PLAYING &&
        isFirstPress &&
        (code === "Space" || code === "Enter") &&
        !onUiControl
      ) {
        event.preventDefault();
        actionQueue.confirm = true;
      }
    }

    function handleKeyUp(event) {
      const code = event.code || "";
      heldKeys.delete(code);
    }

    function clearAllHeld() {
      heldKeys.clear();
      pressedThisFrame.clear();
      actionQueue.confirm = false;
      actionQueue.pause = false;
      actionQueue.restart = false;
      actionQueue.startFromTitle = false;
      pointer.isDown = false;
      pointer.button = -1;
      pointer.justPressed = false;
      pointer.justReleased = false;
      pointer.deltaX = 0;
      pointer.deltaY = 0;
    }

    function handleVisibilityChange() {
      if (document.hidden) {
        clearAllHeld();
      }
    }

    function isKeyDown(code) {
      return heldKeys.has(code);
    }

    function wasKeyPressed(code) {
      return pressedThisFrame.has(code);
    }

    function getRotationAxis() {
      let left = false;
      let right = false;
      for (const code of ROTATE_LEFT_CODES) {
        if (heldKeys.has(code)) {
          left = true;
          break;
        }
      }
      for (const code of ROTATE_RIGHT_CODES) {
        if (heldKeys.has(code)) {
          right = true;
          break;
        }
      }
      if (left && !right) {
        return -1;
      }
      if (right && !left) {
        return 1;
      }
      return 0;
    }

    /**
     * Returns a read-only snapshot of the current input state and edge triggers.
     */
    function getSnapshot() {
      const screen = getScreen();
      const gameplayActive = screen === screens.PLAYING;
      const rotationAxis = gameplayActive ? getRotationAxis() : 0;

      return {
        pointer: {
          screenX: pointer.screenX,
          screenY: pointer.screenY,
          x: pointer.x,
          y: pointer.y,
          deltaX: pointer.deltaX,
          deltaY: pointer.deltaY,
          insideCanvas: pointer.insideCanvas,
          insidePlayArea: pointer.insidePlayArea,
          isDown: pointer.isDown,
          justPressed: pointer.justPressed,
          justReleased: pointer.justReleased,
          lastClick: pointer.lastClick ? { ...pointer.lastClick } : null,
        },
        rotationAxis,
        rotateLeft: rotationAxis < 0,
        rotateRight: rotationAxis > 0,
        actions: {
          confirm: actionQueue.confirm,
          pause: actionQueue.pause,
          restart: actionQueue.restart,
          startFromTitle: actionQueue.startFromTitle,
        },
        heldKeyCount: heldKeys.size,
      };
    }

    /**
     * Consumes per-frame edge flags after game.update() finishes processing them.
     */
    function endFrame() {
      pressedThisFrame.clear();
      actionQueue.confirm = false;
      actionQueue.pause = false;
      actionQueue.restart = false;
      actionQueue.startFromTitle = false;
      pointer.justPressed = false;
      pointer.justReleased = false;
      pointer.deltaX = 0;
      pointer.deltaY = 0;
    }

    /**
     * Clears queued actions and held states on screen transitions (prevents bleed-through).
     */
    function resetActions() {
      actionQueue.confirm = false;
      actionQueue.pause = false;
      actionQueue.restart = false;
      actionQueue.startFromTitle = false;
      pressedThisFrame.clear();
      pointer.justPressed = false;
      pointer.justReleased = false;
      pointer.deltaX = 0;
      pointer.deltaY = 0;
    }

    function bind() {
      if (bound) {
        return;
      }
      bound = true;
      canvas.addEventListener("pointermove", handlePointerMove);
      canvas.addEventListener("pointerdown", handlePointerDown);
      canvas.addEventListener("pointerleave", handlePointerLeave);
      window.addEventListener("pointerup", handlePointerUp);
      window.addEventListener("pointercancel", handlePointerCancel);
      window.addEventListener("keydown", handleKeyDown);
      window.addEventListener("keyup", handleKeyUp);
      window.addEventListener("blur", clearAllHeld);
      document.addEventListener("visibilitychange", handleVisibilityChange);
    }

    function destroy() {
      if (!bound) {
        return;
      }
      bound = false;
      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("pointerdown", handlePointerDown);
      canvas.removeEventListener("pointerleave", handlePointerLeave);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerCancel);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", clearAllHeld);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      clearAllHeld();
    }

    return {
      bind,
      destroy,
      isKeyDown,
      wasKeyPressed,
      getRotationAxis,
      getSnapshot,
      endFrame,
      resetActions,
      clearAllHeld,
    };
  }

  CM.createInputManager = createInputManager;
})(window);
