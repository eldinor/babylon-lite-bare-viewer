import {
  addToScene,
  attachControl,
  createDefaultCamera,
  createEngine,
  createHemisphericLight,
  createSceneContext,
  disposeEngine,
  disposeScene,
  loadGltf,
  registerScene,
  startEngine,
  stopEngine,
  unregisterScene,
} from "@babylonjs/lite";
import type {
  ArcRotateCamera,
  EngineContext,
  SceneContext,
} from "@babylonjs/lite";
import {
  registerBareLiteViewerInternals,
  type BareLiteViewerInternals,
} from "./internal/bareLiteViewerInternals.js";
import type {
  BareLiteViewer,
  LiteViewerSource,
} from "./types.js";

const TRANSPARENT_CLEAR_COLOR = {
  r: 0,
  g: 0,
  b: 0,
  a: 0,
};
const LEFT_HANDED_CAMERA_ALPHA_COMPENSATION = Math.PI;

type PreparedViewerScene = {
  scene: SceneContext;
  camera: ArcRotateCamera;
  detach: () => void;
};

type SceneFeature = (scene: SceneContext) => void;

/**
 * Creates a minimal Babylon Lite viewer for a single canvas.
 *
 * The viewer starts rendering immediately, creates one transparent scene with
 * a default light and ArcRotate camera, and optionally loads an initial model.
 * Later calls to `loadModel()` replace the whole scene to avoid stale scene
 * state from the previous asset.
 *
 * @param canvas - Canvas element that WebGPU should render into.
 * @param source - Optional initial model URL, `ArrayBuffer`, or `Blob`.
 * @returns A bare viewer object for lifecycle control and feature functions.
 */
export async function createBareLiteViewer(
  canvas: HTMLCanvasElement,
  source?: LiteViewerSource,
): Promise<BareLiteViewer> {
  validateCanvas(canvas);
  validateWebGpu();

  const engine = await createEngine(canvas, { alphaMode: "premultiplied" });
  let scene: SceneContext | undefined;
  let camera: ArcRotateCamera | undefined;
  let detachCameraControl: (() => void) | undefined;
  let disposed = false;
  let running = false;
  let sceneRegistered = false;
  const sceneFeatures = new Set<SceneFeature>();

  const throwIfDisposed = (): void => {
    if (disposed) {
      throw new Error("BareLiteViewer has been disposed.");
    }
  };

  const cleanupActiveScene = (): void => {
    detachCameraControl?.();
    detachCameraControl = undefined;

    if (scene) {
      if (sceneRegistered) {
        unregisterScene(scene);
        sceneRegistered = false;
      }

      disposeScene(scene);
      scene = undefined;
    }

    camera = undefined;
  };

  const createViewerScene = async (
    modelSource?: LiteViewerSource,
  ): Promise<PreparedViewerScene> => {
    const nextScene = createSceneContext(engine);
    let detach: (() => void) | undefined;

    try {
      nextScene.clearColor = { ...TRANSPARENT_CLEAR_COLOR };

      addToScene(nextScene, createHemisphericLight());

      if (modelSource) {
        const model = await loadViewerSource(engine, modelSource);
        addToScene(nextScene, model);
      }

      const nextCamera = createDefaultCamera(nextScene);
      nextCamera.alpha += LEFT_HANDED_CAMERA_ALPHA_COMPENSATION;
      detach = attachControl(nextCamera, canvas, nextScene);

      return {
        scene: nextScene,
        camera: nextCamera,
        detach,
      };
    } catch (error) {
      detach?.();
      disposeScene(nextScene);
      throw error;
    }
  };

  const disposePreparedScene = (
    preparedScene: PreparedViewerScene,
    registered = false,
  ): void => {
    preparedScene.detach();

    if (registered) {
      unregisterScene(preparedScene.scene);
    }

    disposeScene(preparedScene.scene);
  };

  const installScene = async (next: PreparedViewerScene): Promise<void> => {
    let registered = false;

    try {
      throwIfDisposed();
      cleanupActiveScene();

      await registerScene(next.scene);
      registered = true;
      throwIfDisposed();

      for (const applyFeature of sceneFeatures) {
        applyFeature(next.scene);
      }

      scene = next.scene;
      camera = next.camera;
      detachCameraControl = next.detach;
      sceneRegistered = true;
    } catch (error) {
      disposePreparedScene(next, registered);
      throw error;
    }
  };

  const viewer: BareLiteViewer = {
    canvas,
    engine,
    getScene() {
      throwIfDisposed();

      if (!scene) {
        throw new Error("BareLiteViewer scene is not available.");
      }

      return scene;
    },
    getCamera() {
      throwIfDisposed();

      if (!camera) {
        throw new Error("BareLiteViewer camera is not available.");
      }

      return camera;
    },
    async loadModel(modelSource) {
      throwIfDisposed();
      const next = await createViewerScene(modelSource);
      await installScene(next);
    },
    async start() {
      throwIfDisposed();

      if (running) {
        return;
      }

      await startEngine(engine);
      running = true;
    },
    stop() {
      throwIfDisposed();

      if (!running) {
        return;
      }

      stopEngine(engine);
      running = false;
    },
    dispose() {
      if (disposed) {
        return;
      }

      cleanupActiveScene();

      if (running) {
        stopEngine(engine);
        running = false;
      }

      disposeEngine(engine);
      disposed = true;
    },
  };

  const internals: BareLiteViewerInternals = {
    requireEngine() {
      throwIfDisposed();
      return engine;
    },
    requireScene() {
      return viewer.getScene();
    },
    requireCamera() {
      return viewer.getCamera();
    },
    registerSceneFeature(apply) {
      apply(viewer.getScene());
      sceneFeatures.add(apply);
    },
  };

  registerBareLiteViewerInternals(viewer, internals);

  try {
    await installScene(await createViewerScene(source));
    await viewer.start();

    return viewer;
  } catch (error) {
    cleanupActiveScene();
    disposeEngine(engine);
    disposed = true;
    throw error;
  }
}

function validateCanvas(canvas: HTMLCanvasElement): void {
  if (
    typeof HTMLCanvasElement === "undefined" ||
    !(canvas instanceof HTMLCanvasElement)
  ) {
    throw new TypeError("createBareLiteViewer() requires an HTMLCanvasElement.");
  }
}

function validateWebGpu(): void {
  const gpu = (globalThis.navigator as Navigator & { gpu?: unknown } | undefined)
    ?.gpu;

  if (!gpu) {
    throw new Error("WebGPU is not available in this environment.");
  }
}

function loadViewerSource(engine: EngineContext, source: LiteViewerSource) {
  if (typeof source === "string") {
    return loadGltf(engine, source);
  }

  return loadGltf(engine, source);
}
