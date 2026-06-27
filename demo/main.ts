import { createBareLiteViewer, type BareLiteViewer, type LiteViewerSource } from "../src/index.js";
import { setClearColor, type LiteViewerClearColor } from "../src/features/clearColor.js";
import "./styles.css";

const DEFAULT_MODEL_URL = "https://playground.babylonjs.com/scenes/BoomBox.glb";
const TRANSPARENT_SCENE_COLOR = { r: 0, g: 0, b: 0, a: 0 };
const DARK_SCENE_COLOR = { r: 0.03, g: 0.035, b: 0.04, a: 1 };
const LIGHT_SCENE_COLOR = { r: 0.72, g: 0.76, b: 0.78, a: 1 };

const canvas = document.querySelector<HTMLCanvasElement>("#viewer-canvas");
const stage = document.querySelector<HTMLElement>(".stage");
const status = document.querySelector<HTMLElement>("#status");
const modelTitle = document.querySelector<HTMLElement>("#model-title");
const modelSelect = document.querySelector<HTMLSelectElement>("#model");
const fileInput = document.querySelector<HTMLInputElement>("#file");
const uploadButton = document.querySelector<HTMLButtonElement>("#upload");
const checkersButton = document.querySelector<HTMLButtonElement>("#checkers-button");
const darkButton = document.querySelector<HTMLButtonElement>("#dark-button");
const lightButton = document.querySelector<HTMLButtonElement>("#light-button");
const transparentSceneButton = document.querySelector<HTMLButtonElement>("#transparent-scene-button");
const darkSceneButton = document.querySelector<HTMLButtonElement>("#dark-scene-button");
const lightSceneButton = document.querySelector<HTMLButtonElement>("#light-scene-button");
const modelSource = document.querySelector<HTMLAnchorElement>("#model-source");

let viewer: BareLiteViewer | undefined;
let currentSource: LiteViewerSource = DEFAULT_MODEL_URL;
let currentLabel = "BoomBox";
let currentSceneColor: LiteViewerClearColor = TRANSPARENT_SCENE_COLOR;

if (
  !canvas ||
  !stage ||
  !status ||
  !modelTitle ||
  !modelSelect ||
  !fileInput ||
  !uploadButton ||
  !checkersButton ||
  !darkButton ||
  !lightButton ||
  !transparentSceneButton ||
  !darkSceneButton ||
  !lightSceneButton ||
  !modelSource
) {
  throw new Error("Demo markup is missing required viewer elements.");
}

modelSelect.addEventListener("change", async () => {
  currentSource = modelSelect.value;
  currentLabel = getSelectedModelLabel();
  updateModelDetails();
  await loadCurrentModel();
});

uploadButton.addEventListener("click", () => {
  fileInput.click();
});

fileInput.addEventListener("change", async () => {
  const file = fileInput.files?.[0];

  if (!file) {
    return;
  }

  currentSource = file;
  currentLabel = file.name;
  modelSelect.selectedIndex = -1;
  updateModelDetails();
  await loadCurrentModel();
});

checkersButton.addEventListener("click", () => {
  delete stage.dataset.background;
});

darkButton.addEventListener("click", () => {
  stage.dataset.background = "dark";
});

lightButton.addEventListener("click", () => {
  stage.dataset.background = "light";
});

transparentSceneButton.addEventListener("click", () => {
  setSceneColor(TRANSPARENT_SCENE_COLOR);
});

darkSceneButton.addEventListener("click", () => {
  setSceneColor(DARK_SCENE_COLOR);
});

lightSceneButton.addEventListener("click", () => {
  setSceneColor(LIGHT_SCENE_COLOR);
});

window.addEventListener("beforeunload", () => {
  viewer?.dispose();
});

updateModelDetails();
void bootViewer();

async function bootViewer(): Promise<void> {
  setStatus(`Loading ${currentLabel}`);
  setLoadingDisabled(true);

  try {
    viewer = await createBareLiteViewer(canvas!, currentSource);
    applySceneColor();
    setStatus("Ready");
  } catch (error) {
    setStatus(getDemoErrorMessage(error));
  } finally {
    setLoadingDisabled(false);
  }
}

async function loadCurrentModel(): Promise<void> {
  if (!viewer) {
    await bootViewer();
    return;
  }

  setStatus(`Loading ${currentLabel}`);
  setLoadingDisabled(true);

  try {
    await viewer.loadModel(currentSource);
    applySceneColor();
    setStatus("Ready");
  } catch (error) {
    setStatus(getDemoErrorMessage(error));
  } finally {
    setLoadingDisabled(false);
  }
}

function setStatus(message: string): void {
  status.textContent = message;
}

function setLoadingDisabled(disabled: boolean): void {
  modelSelect.disabled = disabled;
  uploadButton.disabled = disabled;
}

function setSceneColor(color: LiteViewerClearColor): void {
  currentSceneColor = color;
  applySceneColor();
}

function applySceneColor(): void {
  if (viewer) {
    setClearColor(viewer, currentSceneColor);
  }
}

function updateModelDetails(): void {
  modelTitle.textContent = currentLabel;

  if (typeof currentSource === "string") {
    modelSource.href = currentSource;
    modelSource.textContent = currentSource;
    return;
  }

  modelSource.removeAttribute("href");
  modelSource.textContent = currentSource.name;
}

function getSelectedModelLabel(): string {
  return modelSelect.options[modelSelect.selectedIndex]?.text.trim() || "Model";
}

function getDemoErrorMessage(error: unknown): string {
  if (!navigator.gpu) {
    return "WebGPU is not available in this browser.";
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "The viewer could not start.";
}
