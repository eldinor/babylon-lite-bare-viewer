# Add a union overload for `loadGltf`

## Problem

`loadGltf` supports both URLs and local data:

```ts
loadGltf(engine, url: string);
loadGltf(engine, data: ArrayBuffer | Blob);
```

However, a value typed as the complete supported union cannot be passed directly:

```ts
const source: string | ArrayBuffer | Blob = getSource();

loadGltf(engine, source);
// Error: No overload matches this call
```

Although the implementation accepts this union, TypeScript does not expose the
implementation signature to callers.

## Current workaround

Consumers must narrow the source manually:

```ts
function loadViewerSource(
  engine: EngineContext,
  source: string | ArrayBuffer | Blob,
) {
  if (typeof source === "string") {
    return loadGltf(engine, source);
  }

  return loadGltf(engine, source);
}
```

## Proposed solution

Add a public union overload:

```ts
export function loadGltf(
  engine: EngineContext,
  source: string | ArrayBuffer | Blob,
): Promise<AssetContainer>;
```

This would allow callers to pass any supported source without redundant runtime
narrowing.
