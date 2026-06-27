import type {
  ArcRotateCamera,
  EngineContext,
  SceneContext,
} from "@babylonjs/lite";
import type { BareLiteViewer } from "../types.js";

export type BareLiteViewerInternals = {
  requireEngine(): EngineContext;
  requireScene(): SceneContext;
  requireCamera(): ArcRotateCamera;
  registerSceneFeature(apply: (scene: SceneContext) => void): void;
};

const viewerInternals = new WeakMap<BareLiteViewer, BareLiteViewerInternals>();

export function registerBareLiteViewerInternals(
  viewer: BareLiteViewer,
  internals: BareLiteViewerInternals,
): void {
  viewerInternals.set(viewer, internals);
}

export function getBareLiteViewerInternals(
  viewer: BareLiteViewer,
): BareLiteViewerInternals {
  const internals = viewerInternals.get(viewer);

  if (!internals) {
    throw new TypeError("Expected a BareLiteViewer created by createBareLiteViewer().");
  }

  return internals;
}
