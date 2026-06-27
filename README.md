# Babylon Lite Bare Viewer

A small, function-based glTF/GLB viewer built on `@babylonjs/lite` and WebGPU.

## Run the included demo

```sh
npm install
npm run demo
```

The package is currently marked private. The package-style imports below show
the public API to use from a workspace dependency or after publishing.

## Basic usage

Add a canvas to the page:

```html
<canvas id="viewer"></canvas>
```

Give it a size:

```css
#viewer {
  width: 100%;
  height: 500px;
}
```

Create the viewer with an optional initial glTF or GLB model:

```ts
import { createBareLiteViewer } from "@litools/babylon-lite-bare-viewer";

const canvas = document.querySelector<HTMLCanvasElement>("#viewer");

if (!canvas) {
  throw new Error("Viewer canvas was not found.");
}

const viewer = await createBareLiteViewer(canvas, "/models/chair.glb");

// Replace the current model and scene.
await viewer.loadModel("/models/table.glb");

// Release controls, scene resources, and the WebGPU engine.
window.addEventListener("beforeunload", () => viewer.dispose());
```

The viewer starts rendering automatically. Rendering can be controlled later:

```ts
viewer.stop();
await viewer.start();
```

## Clear-color feature

Optional features use separate entry points so unused features can be
tree-shaken:

```ts
import { createBareLiteViewer } from "@litools/babylon-lite-bare-viewer";
import { setClearColor } from
  "@litools/babylon-lite-bare-viewer/features/clearColor";

const canvas = document.querySelector<HTMLCanvasElement>("#viewer")!;
const viewer = await createBareLiteViewer(canvas, "/models/chair.glb");

setClearColor(viewer, {
  r: 0.03,
  g: 0.035,
  b: 0.04,
  a: 1,
});

// Registered features are applied to replacement scenes automatically.
await viewer.loadModel("/models/table.glb");
```

The default clear color is transparent black:

```ts
setClearColor(viewer, { r: 0, g: 0, b: 0, a: 0 });
```

## Loading local files

`loadModel()` accepts a URL, `Blob`, or `ArrayBuffer`. This makes file uploads
possible without creating an object URL:

```ts
const input = document.querySelector<HTMLInputElement>("#model-file")!;

input.addEventListener("change", async () => {
  const file = input.files?.[0];

  if (file) {
    await viewer.loadModel(file);
  }
});
```

Local `Blob` and `ArrayBuffer` sources must be self-contained GLB files, or
glTF files whose resources use data URIs. Use a URL for glTF assets that refer
to external buffers or images.

## Browser requirement

The viewer requires a browser with WebGPU support. Creation throws an error
when WebGPU is unavailable.
