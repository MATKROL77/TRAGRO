/** Módulos internos de three-gpu-pathtracer que usa el worker del path tracer (sin tipos propios). */
declare module 'three-gpu-pathtracer/src/core/PathTracingSceneGenerator.js' {
  import type { BufferGeometry, Material, Object3D } from 'three';
  import type { MeshBVH } from 'three-mesh-bvh';
  export class PathTracingSceneGenerator {
    constructor(objects?: Object3D | Object3D[]);
    generate(): { geometry: BufferGeometry; bvh: MeshBVH; materials: Material[]; bvhChanged: boolean };
  }
}
declare module 'three-gpu-pathtracer/src/uniforms/AttributesTextureArray.js' {
  import type { BufferAttribute, DataArrayTexture, InterleavedBufferAttribute } from 'three';
  type A = BufferAttribute | InterleavedBufferAttribute | undefined;
  export class AttributesTextureArray extends DataArrayTexture {
    updateFrom(normal: A, tangent: A, uv: A, color: A): void;
  }
}
declare module 'three-gpu-pathtracer/src/utils/CubeToEquirectGenerator.js' {
  import type { WebGLRenderer } from 'three';
  import type { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
  export class CubeToEquirectGenerator {
    constructor(renderer: WebGLRenderer);
    _quad: FullScreenQuad;
  }
}
declare module 'three-gpu-pathtracer/src/uniforms/EquirectHdrInfoUniform.js' {
  import type { DataTexture } from 'three';
  export class EquirectHdrInfoUniform {
    map: DataTexture;
    marginalWeights: DataTexture;
    conditionalWeights: DataTexture;
    totalSum: number;
    updateFrom(hdr: DataTexture): void;
    dispose(): void;
  }
}
declare module 'three-gpu-pathtracer/src/core/utils/sceneUpdateUtils.js' {
  import type { Material, Texture } from 'three';
  export function getTextures(materials: Material[]): Texture[];
}
declare module 'three-gpu-pathtracer/src/uniforms/stratified/StratifiedSampler.js' {
  export class StratifiedSampler {
    constructor(strataCount: number, dimensions: number, random?: () => number);
    samples: Float32Array;
    strataCount: number;
    next(): Float32Array;
    reshuffle(): void;
    reset(): void;
  }
}
declare module 'three-gpu-pathtracer/src/uniforms/RenderTarget2DArray.js' {
  import { WebGLArrayRenderTarget } from 'three';
  export class RenderTarget2DArray extends WebGLArrayRenderTarget {
    constructor(width?: number, height?: number, options?: object);
  }
}
