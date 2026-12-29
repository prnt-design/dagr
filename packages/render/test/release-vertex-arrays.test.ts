import { describe, expect, it } from 'vitest';
import { releaseVertexArrays } from '../src/release-vertex-arrays.js';

/** three's WebGL fallback as 0.180 to 0.186 ship it, reduced to what the guard reads. */
function fallback(ids: ReadonlyMap<object, number>, vaoCache: Record<string, string>) {
  const calls: string[] = [];
  const live = new Map(ids);
  const backend = {
    vaoCache,
    gl: { deleteVertexArray: (vao: unknown) => calls.push(`delete ${String(vao)}`) },
    get: (attribute: object) => ({ id: live.get(attribute) }),
    destroyAttribute(attribute: object) {
      calls.push('destroy');
      live.delete(attribute);
    },
  };
  return { backend, calls };
}

describe('releaseVertexArrays', () => {
  it('deletes every vertex array that reads a destroyed attribute, and no other', () => {
    const position = {};
    const { backend, calls } = fallback(new Map([[position, 5]]), {
      ':5:6': 'a',
      ':4:5': 'b',
      ':51:15': 'c',
    });
    releaseVertexArrays(backend);

    backend.destroyAttribute(position);

    expect(calls).toEqual(['destroy', 'delete a', 'delete b']);
    expect(backend.vaoCache).toEqual({ ':51:15': 'c' });
  });

  it('deletes a shared vertex array once as its attributes go one by one', () => {
    const position = {};
    const offset = {};
    const { backend, calls } = fallback(new Map([[position, 5], [offset, 6]]), { ':5:6': 'a' });
    releaseVertexArrays(backend);

    backend.destroyAttribute(position);
    backend.destroyAttribute(offset);

    expect(calls).toEqual(['destroy', 'delete a', 'destroy']);
  });

  it('keeps every vertex array when the attribute was never uploaded', () => {
    const { backend, calls } = fallback(new Map(), { ':undefined': 'a' });
    releaseVertexArrays(backend);

    backend.destroyAttribute({});

    expect(calls).toEqual(['destroy']);
  });

  it('leaves a backend without the cache alone', () => {
    const destroyAttribute = (): void => {};
    const backend = { destroyAttribute };
    releaseVertexArrays(backend);
    expect(backend.destroyAttribute).toBe(destroyAttribute);
    expect(() => releaseVertexArrays(undefined)).not.toThrow();
  });
});
