import type {
  ArcRotateCamera,
  EngineContext,
  SceneContext,
} from "@babylonjs/lite";

/**
 * A model source accepted by the bare viewer.
 *
 * Use a URL string for remote `.glb` / `.gltf` files, or pass binary data for
 * local uploads and drag-and-drop workflows.
 */
export type LiteViewerSource = string | ArrayBuffer | Blob;

/**
 * Minimal functional viewer returned by {@link createBareLiteViewer}.
 *
 * The bare viewer owns only the canvas, WebGPU engine, active scene lifecycle,
 * default camera/control setup, and one-model-at-a-time replacement. Optional
 * behavior is provided through feature functions that accept this object as
 * their first argument.
 */
export type BareLiteViewer = {
  /** Canvas used by the WebGPU engine. */
  readonly canvas: HTMLCanvasElement;
  /** Babylon Lite engine context for advanced feature functions. */
  readonly engine: EngineContext;
  /**
   * Returns the active scene.
   *
   * Throws after the viewer has been disposed.
   */
  getScene(): SceneContext;
  /**
   * Returns the active default camera.
   *
   * Throws after the viewer has been disposed.
   */
  getCamera(): ArcRotateCamera;
  /**
   * Replaces the current scene with a fresh scene containing the given model.
   */
  loadModel(source: LiteViewerSource): Promise<void>;
  /**
   * Starts the render loop when it is not already running.
   */
  start(): Promise<void>;
  /**
   * Stops the render loop when it is running.
   */
  stop(): void;
  /**
   * Detaches controls and disposes the active scene and engine.
   *
   * Calling this more than once is safe.
   */
  dispose(): void;
};
