/** The parts of three's WebGL fallback backend the guard reads. */
interface VertexArrayCache {
  readonly gl: { deleteVertexArray(vao: unknown): void };
  /** Vertex arrays by the ids of the attributes they read, as `:5:6:7`. */
  readonly vaoCache: Record<string, unknown>;
  get(attribute: object): { readonly id?: number };
  destroyAttribute(attribute: object): void;
}

/**
 * Deletes a WebGL vertex array when an attribute it reads is destroyed.
 *
 * three 0.180 to 0.186 keep every vertex array the fallback makes until the
 * renderer goes, and WebGL keeps a deleted buffer's memory while a vertex array
 * still names it. Every rebuilt geometry, which is every frame while edges
 * move, would strand its buffers. three 0.187 deletes them itself and has no
 * `vaoCache`, so there, and on WebGPU, this does nothing.
 */
export function releaseVertexArrays(backend: object | null | undefined): void {
  if ((backend as Partial<VertexArrayCache> | null | undefined)?.vaoCache === undefined) return;
  const target = backend as VertexArrayCache;
  const { gl, vaoCache } = target;
  const destroy = target.destroyAttribute.bind(target);
  target.destroyAttribute = (attribute) => {
    const { id } = target.get(attribute);
    destroy(attribute);
    if (id === undefined) return;
    for (const key of Object.keys(vaoCache)) {
      if (!key.split(':').includes(String(id))) continue;
      gl.deleteVertexArray(vaoCache[key]);
      delete vaoCache[key];
    }
  };
}
