import { beforeEach, describe, expect, it, vi } from "vitest";

const liteMock = vi.hoisted(() => {
  let sceneId = 0;
  let lightId = 0;
  let cameraId = 0;

  const detachFns: Array<ReturnType<typeof vi.fn>> = [];

  return {
    detachFns,
    addToScene: vi.fn((scene, entity) => {
      if (entity.kind === "light") {
        scene.lights.push(entity);
      }

      if (entity.kind === "model") {
        scene.models.push(entity);
      }
    }),
    attachControl: vi.fn(() => {
      const detach = vi.fn();
      detachFns.push(detach);
      return detach;
    }),
    createDefaultCamera: vi.fn((scene) => {
      const camera = { alpha: 0.25, id: ++cameraId, kind: "camera" };
      scene.camera = camera;
      return camera;
    }),
    createEngine: vi.fn(async (canvas) => {
      const engine = {
        canvas,
        disposed: false,
        drawCallCount: 0,
        gpuFrameTimeMs: 0,
        kind: "engine",
        surfaces: [] as unknown[],
      };
      engine.surfaces.push(engine);
      return engine;
    }),
    createHemisphericLight: vi.fn(() => ({
      id: ++lightId,
      kind: "light",
    })),
    createSceneContext: vi.fn((surface) => ({
      id: ++sceneId,
      animationGroups: [],
      camera: null,
      clearColor: undefined,
      fog: null,
      kind: "scene",
      lights: [],
      meshes: [],
      models: [],
      shadowGenerators: [],
      surface,
    })),
    disposeEngine: vi.fn((engine) => {
      engine.disposed = true;
    }),
    disposeScene: vi.fn((scene) => {
      scene.disposed = true;
    }),
    loadGltf: vi.fn(async (_engine, source) => ({
      entities: [],
      kind: "model",
      source,
    })),
    registerScene: vi.fn(async (scene) => {
      scene.registered = true;
    }),
    startEngine: vi.fn(async (engine) => {
      engine.started = true;
    }),
    stopEngine: vi.fn((engine) => {
      engine.started = false;
    }),
    unregisterScene: vi.fn((scene) => {
      scene.registered = false;
    }),
  };
});

vi.mock("@babylonjs/lite", () => liteMock);

describe("createBareLiteViewer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    liteMock.detachFns.length = 0;
    Object.defineProperty(globalThis.navigator, "gpu", {
      configurable: true,
      value: {},
    });
  });

  it("creates a scene, attaches controls, registers, starts, and loads an initial model", async () => {
    const { createBareLiteViewer } = await import("../src/createBareLiteViewer.js");
    const canvas = document.createElement("canvas");

    const viewer = await createBareLiteViewer(canvas, "/chair.glb");

    expect(viewer.canvas).toBe(canvas);
    expect(liteMock.createEngine).toHaveBeenCalledWith(canvas, {
      alphaMode: "premultiplied",
    });
    expect(liteMock.createSceneContext).toHaveBeenCalledWith(viewer.engine);
    expect(liteMock.createHemisphericLight).toHaveBeenCalledTimes(1);
    expect(liteMock.loadGltf).toHaveBeenCalledWith(viewer.engine, "/chair.glb");
    expect(liteMock.addToScene).toHaveBeenCalledTimes(2);
    expect(liteMock.createDefaultCamera).toHaveBeenCalledWith(viewer.getScene());
    expect(viewer.getCamera().alpha).toBeCloseTo(0.25 + Math.PI);
    expect(liteMock.attachControl).toHaveBeenCalledWith(
      viewer.getCamera(),
      canvas,
      viewer.getScene(),
    );
    expect(liteMock.registerScene).toHaveBeenCalledWith(viewer.getScene());
    expect(liteMock.startEngine).toHaveBeenCalledWith(viewer.engine);
  });

  it("replaces the whole scene on model load and detaches old controls", async () => {
    const { createBareLiteViewer } = await import("../src/createBareLiteViewer.js");
    const canvas = document.createElement("canvas");
    const viewer = await createBareLiteViewer(canvas);
    const firstScene = viewer.getScene();
    const firstDetach = liteMock.detachFns[0];

    await viewer.loadModel("/table.glb");

    expect(viewer.getScene()).not.toBe(firstScene);
    expect(liteMock.loadGltf).toHaveBeenLastCalledWith(viewer.engine, "/table.glb");
    expect(firstDetach).toHaveBeenCalledTimes(1);
    expect(liteMock.unregisterScene).toHaveBeenCalledWith(firstScene);
    expect(liteMock.disposeScene).toHaveBeenCalledWith(firstScene);
    expect(liteMock.unregisterScene.mock.invocationCallOrder[0]).toBeLessThan(
      liteMock.disposeScene.mock.invocationCallOrder[0],
    );
    expect(liteMock.startEngine).toHaveBeenCalledTimes(1);
  });

  it("retains the viewer clear color when replacing the scene", async () => {
    const { createBareLiteViewer } = await import("../src/createBareLiteViewer.js");
    const { setClearColor } = await import("../src/features/clearColor.js");
    const viewer = await createBareLiteViewer(document.createElement("canvas"));
    const color = { r: 0.1, g: 0.2, b: 0.3, a: 1 };

    setClearColor(viewer, color);
    expect(viewer.getScene().clearColor).toEqual(color);

    const updatedColor = { r: 0.8, g: 0.7, b: 0.6, a: 0.5 };
    setClearColor(viewer, updatedColor);

    await viewer.loadModel("/table.glb");

    expect(viewer.getScene().clearColor).toEqual(updatedColor);
    expect(viewer.getScene().clearColor).not.toBe(updatedColor);
  });

  it("disposes scene and engine once and guards later operations", async () => {
    const { createBareLiteViewer } = await import("../src/createBareLiteViewer.js");
    const canvas = document.createElement("canvas");
    const viewer = await createBareLiteViewer(canvas);
    const scene = viewer.getScene();
    const detach = liteMock.detachFns[0];

    viewer.dispose();
    viewer.dispose();

    expect(detach).toHaveBeenCalledTimes(1);
    expect(liteMock.unregisterScene).toHaveBeenCalledTimes(1);
    expect(liteMock.unregisterScene).toHaveBeenCalledWith(scene);
    expect(liteMock.disposeScene).toHaveBeenCalledTimes(1);
    expect(liteMock.disposeScene).toHaveBeenCalledWith(scene);
    expect(liteMock.stopEngine).toHaveBeenCalledWith(viewer.engine);
    expect(liteMock.disposeEngine).toHaveBeenCalledTimes(1);
    expect(() => viewer.getScene()).toThrow("disposed");
    await expect(viewer.loadModel("/again.glb")).rejects.toThrow("disposed");

    const { setClearColor } = await import("../src/features/clearColor.js");
    expect(() =>
      setClearColor(viewer, { r: 1, g: 1, b: 1, a: 1 }),
    ).toThrow("disposed");
  });

  it("disposes a prepared replacement scene if the viewer is disposed during load", async () => {
    const { createBareLiteViewer } = await import("../src/createBareLiteViewer.js");
    const canvas = document.createElement("canvas");
    const viewer = await createBareLiteViewer(canvas);
    let resolveLoad: (model: { entities: unknown[]; kind: string; source: string }) => void;

    liteMock.loadGltf.mockImplementationOnce(
      async (_engine, source) =>
        new Promise((resolve) => {
          resolveLoad = resolve;
        }) as Promise<{ entities: unknown[]; kind: string; source: string }>,
    );

    const loadPromise = viewer.loadModel("/slow.glb");

    viewer.dispose();
    resolveLoad!({ entities: [], kind: "model", source: "/slow.glb" });

    await expect(loadPromise).rejects.toThrow("disposed");
    expect(liteMock.registerScene).toHaveBeenCalledTimes(1);
    expect(liteMock.disposeScene).toHaveBeenCalledTimes(2);
    expect(liteMock.detachFns[1]).toHaveBeenCalledTimes(1);
  });

  it("rejects non-canvas inputs and environments without WebGPU", async () => {
    const { createBareLiteViewer } = await import("../src/createBareLiteViewer.js");

    await expect(
      createBareLiteViewer({} as HTMLCanvasElement),
    ).rejects.toThrow("HTMLCanvasElement");

    Object.defineProperty(globalThis.navigator, "gpu", {
      configurable: true,
      value: undefined,
    });

    await expect(
      createBareLiteViewer(document.createElement("canvas")),
    ).rejects.toThrow("WebGPU");
  });
});
