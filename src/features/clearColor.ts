import type { BareLiteViewer } from "../types.js";
import { getBareLiteViewerInternals } from "../internal/bareLiteViewerInternals.js";
import type { SceneContext } from "@babylonjs/lite";

/**
 * Linear RGBA clear color for the viewer.
 */
export type LiteViewerClearColor = {
  /** Red channel, from `0` to `1`. */
  r: number;
  /** Green channel, from `0` to `1`. */
  g: number;
  /** Blue channel, from `0` to `1`. */
  b: number;
  /** Alpha channel, from `0` to `1`. */
  a: number;
};

type ClearColorFeatureState = {
  color: LiteViewerClearColor;
  apply(scene: SceneContext): void;
};

const clearColorState = new WeakMap<BareLiteViewer, ClearColorFeatureState>();

/**
 * Sets the viewer's clear color.
 *
 * The color is retained when `loadModel()` replaces the active scene. The
 * default is transparent black (`{ r: 0, g: 0, b: 0, a: 0 }`).
 *
 * @param viewer - Bare viewer whose active scene should be updated.
 * @param color - Linear RGBA clear color.
 */
export function setClearColor(
  viewer: BareLiteViewer,
  color: LiteViewerClearColor,
): void {
  const internals = getBareLiteViewerInternals(viewer);
  const existing = clearColorState.get(viewer);

  if (existing) {
    existing.color = { ...color };
    existing.apply(internals.requireScene());
    return;
  }

  const state: ClearColorFeatureState = {
    color: { ...color },
    apply(scene) {
      scene.clearColor = { ...state.color };
    },
  };

  internals.registerSceneFeature(state.apply);
  clearColorState.set(viewer, state);
}
