import { AttributeNode, BufferAttribute, Color, UniformNode } from 'three/webgpu';
import type { Node, Vector3 } from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import { SceneEdges } from '../src/scene-edges.js';
import type { SceneEdge, SceneEdgeGroup } from '../src/scene-edges.js';
import type { Vec2 } from '../src/types.js';

/**
 * The edge seam, built with no device.
 *
 * Everything here runs the real classes: a `BufferGeometry`, a
 * `MeshBasicNodeMaterial` and a `Mesh` all construct in Node, and the TSL graph
 * the material carries builds without a renderer, exactly as
 * `test/scene-nodes.test.ts` establishes for the instanced path. What no test
 * in this process can see is a pixel, so the assertions here are about the
 * BUFFERS and the wiring: the arithmetic they are filled from is executed in
 * `test/ribbon.test.ts`.
 *
 * The two properties this file exists for, both of which are about the shape of
 * the seam rather than about the picture:
 *
 * - **A group is a mesh**, in declaration order within its layer (M4.3:
 *   slot order within one mesh is not durable). Groups default below nodes
 *   and overlays can opt above them.
 * - **Style is not geometry.** `setStyle` writes uniforms and touches no
 *   buffer, which is what lets a draw loop clamp the width against the zoom
 *   every frame without re-tessellating anything.
 */

const ROUTED = 'routed';
const OVERLAY = 'overlay';

/** The two groups the campaign demo declares: dashed routed edges, solid overlay lines. */
function groups(): SceneEdgeGroup[] {
  return [
    {
      id: ROUTED,
      style: {
        halfWidthPixels: 1.5,
        dash: { periodPixels: 12, duty: 0.55, speedPixelsPerSecond: 24 },
      },
    },
    { id: OVERLAY, style: { halfWidthPixels: 1 }, curve: 'smooth' },
  ];
}

function edge(id: string, points: readonly Vec2[], color = 0xffb703): SceneEdge {
  return { id, points, color };
}

function movingEdges(count: number, shift: number, moving: number, prefix = 'e'): SceneEdge[] {
  return Array.from({ length: count }, (_, i) => {
    const y = i < moving ? shift : 0;
    return edge(`${prefix}${String(i)}`, [{ x: i * 2, y }, { x: i * 2 + 100, y }]);
  });
}

/** A straight two point route, which tessellates to four vertices and two triangles. */
const straight: readonly Vec2[] = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
];

/** Dims a group's first edge, so a one-colour group holds its colours and intensities too. */
function highlight(scene: SceneEdges, groupId: string): void {
  let first = true;
  scene.setEdgeIntensity(groupId, () => {
    const value = first ? 0.5 : 1;
    first = false;
    return value;
  });
}

/** The `BufferAttribute` object itself, for the update range and the version. */
function bufferAttributeOf(scene: SceneEdges, index: number, name: string): BufferAttribute {
  const mesh = scene.meshes[index];
  if (mesh === undefined) throw new Error('unreachable: no mesh at that index');
  const attribute = mesh.geometry.getAttribute(name);
  // Narrowed rather than asserted: `getAttribute` answers with the interleaved
  // kind too, and nothing here interleaves.
  if (!(attribute instanceof BufferAttribute)) throw new Error(`no ${name} attribute`);
  return attribute;
}

/** The attribute array a group's mesh carries, by name. */
function attributeOf(scene: SceneEdges, index: number, name: string): Float32Array {
  const mesh = scene.meshes[index];
  if (mesh === undefined) throw new Error('unreachable: no mesh at that index');
  const attribute = mesh.geometry.getAttribute(name);
  const array = attribute?.array;
  if (!(array instanceof Float32Array)) throw new Error(`no ${name} attribute`);
  return array;
}

/**
 * Every geometry attribute a node graph reads, by name.
 *
 * `Node.traverse` walks the tree three itself walks when it decides which
 * vertex buffers a pipeline binds, which is the same question the attribute
 * table's slot count is an answer to. The name lives on a private field with a
 * public getter that wants a builder, so this reads the getter with an empty
 * one: what it needs is the declared name, and an `AttributeNode` given one
 * returns it without consulting anything.
 */
function attributesIn(node: Node | null): string[] {
  if (node === null) return [];
  const names: string[] = [];
  node.traverse((child) => {
    if (child instanceof AttributeNode) names.push(child.getAttributeName({} as never));
  });
  return names;
}

it('flattens a curve coarser for one call, and in full on the next', () => {
  const scene = new SceneEdges(groups());
  const bent = [edge('e', [{ x: 0, y: 0 }, { x: 40, y: 30 }, { x: 80, y: 0 }])];
  const vertices = (): number => scene.meshes[1]!.geometry.getIndex()!.count;
  scene.setEdges(OVERLAY, bent);
  const full = vertices();
  scene.setEdges(OVERLAY, []);
  scene.setEdges(OVERLAY, bent, { minFlattenToleranceWorld: 3 });
  expect(vertices()).toBeLessThan(full);
  scene.setEdges(OVERLAY, bent);
  expect(vertices()).toBe(full);
});

it('leaves a curve out of view unsmoothed for one call, and smooths it on the next', () => {
  const scene = new SceneEdges(groups());
  const bent = [edge('e', [{ x: 0, y: 0 }, { x: 40, y: 30 }, { x: 80, y: 0 }])];
  const vertices = (): number => scene.meshes[1]!.geometry.getIndex()!.count;
  scene.setEdges(OVERLAY, bent, { smoothNear: { minX: 5000, minY: 0, maxX: 5100, maxY: 100 } });
  const unsmoothed = vertices();
  scene.setEdges(OVERLAY, bent);
  expect(vertices()).toBeGreaterThan(unsmoothed);
});

describe('SceneEdges', () => {
  it('builds one mesh per group, in declaration order', () => {
    // The order IS the layering: the renderer adds these to the scene in this
    // order and the first is drawn first, which is how dashed routed edges end
    // up under solid overlay lines.
    const scene = new SceneEdges(groups());
    expect(scene.meshes).toHaveLength(2);
    expect(scene.meshes[0]).not.toBe(scene.meshes[1]);
    scene.dispose();
  });

  it('keeps graph edges below nodes and lets an overlay stay above them after geometry updates', () => {
    const scene = new SceneEdges([
      { id: 'graph', style: { halfWidthPixels: 1 } },
      { id: 'under', layer: 'below-nodes', style: { halfWidthPixels: 1 } },
      { id: 'chart', layer: 'above-nodes', style: { halfWidthPixels: 1 } },
    ]);
    expect(scene.meshes.map((mesh) => mesh.renderOrder)).toEqual([0, 0, 1]);
    scene.setEdges('chart', [edge('line', straight)]);
    expect(scene.meshes[2]?.renderOrder).toBe(1);
    expect(scene.meshes.every((mesh) => mesh.material.transparent && !mesh.material.depthWrite)).toBe(true);
    scene.dispose();
  });

  it('rejects an invalid layer before allocating its mesh', () => {
    expect(() => new SceneEdges([
      // @ts-expect-error JavaScript callers can pass an invalid layer.
      { id: 'bad', layer: 'middle', style: { halfWidthPixels: 1 } },
    ])).toThrow(/layer has to be below-nodes or above-nodes/);
  });

  it('draws nothing until it is given edges', () => {
    // A draw range of zero rasterises nothing, so a scene can declare groups it
    // has no edges for yet.
    const scene = new SceneEdges(groups());
    for (const mesh of scene.meshes) {
      expect(mesh.geometry.drawRange.count).toBe(0);
    }
    scene.dispose();
  });

  it('carries its attributes before its edges arrive, so a first frame drawn empty still binds them', () => {
    const scene = new SceneEdges(groups());
    const before = Object.keys(scene.meshes[0]?.geometry.attributes ?? {}).sort();
    expect(scene.meshes[0]?.geometry.index).not.toBeNull();
    scene.setEdges(ROUTED, [edge('e1', straight)]);
    const after = Object.keys(scene.meshes[0]?.geometry.attributes ?? {}).sort();
    expect(after.length).toBeGreaterThan(0);
    expect(before).toEqual(after);
    expect(scene.meshes[0]?.geometry.drawRange.count).toBe(6);
    scene.dispose();
  });

  it('fills a group\'s buffers from its routes', () => {
    const scene = new SceneEdges(groups());
    scene.setEdges(ROUTED, [edge('e1', straight)]);
    // Four vertices and two triangles, which is what `test/ribbon.test.ts`
    // pins for a straight two point route.
    expect(attributeOf(scene, 0, 'ribbonPosition')).toHaveLength(8);
    expect(attributeOf(scene, 0, 'ribbonAcross')).toHaveLength(4);
    expect(scene.meshes[0]?.geometry.drawRange.count).toBe(6);
    scene.dispose();
  });

  it('leaves the other groups alone', () => {
    const scene = new SceneEdges(groups());
    scene.setEdges(ROUTED, [edge('e1', straight)]);
    expect(scene.meshes[1]?.geometry.drawRange.count).toBe(0);
    scene.dispose();
  });

  it('writes each route\'s colour over its own slice, converted to linear', () => {
    // A colour reaching a shader as an ATTRIBUTE is converted by nothing, which
    // M4.3 learned the expensive way: as a uniform three's `Color` does sRGB to
    // linear on the way in. So the assertion is against a real `Color` rather
    // than against a copy of the formula.
    const scene = new SceneEdges(groups());
    scene.setEdges(ROUTED, [edge('e1', straight, 0xffb703), edge('e2', straight, 0x023047)]);
    const colors = attributeOf(scene, 0, 'ribbonColor');
    const amber = new Color(0xffb703);
    const navy = new Color(0x023047);

    // Four vertices each, and the ranges are contiguous and in input order.
    for (let vertex = 0; vertex < 4; vertex += 1) {
      expect(colors[vertex * 3]).toBeCloseTo(amber.r, 6);
      expect(colors[vertex * 3 + 1]).toBeCloseTo(amber.g, 6);
      expect(colors[vertex * 3 + 2]).toBeCloseTo(amber.b, 6);
    }
    for (let vertex = 4; vertex < 8; vertex += 1) {
      expect(colors[vertex * 3]).toBeCloseTo(navy.r, 6);
      expect(colors[vertex * 3 + 1]).toBeCloseTo(navy.g, 6);
      expect(colors[vertex * 3 + 2]).toBeCloseTo(navy.b, 6);
    }
    scene.dispose();
  });

  it('rejects a bad colour after a run of good ones, naming its edge, and keeps the last build', () => {
    const scene = new SceneEdges(groups());
    scene.setEdges(ROUTED, [edge('e1', straight)]);
    const before = scene.meshes[0]?.geometry;
    for (const bad of [0x1000000, -1, 1.5, Number.NaN]) {
      expect(() =>
        scene.setEdges(ROUTED, [edge('e1', straight), edge('e2', straight), edge('e3', straight, bad)]),
      ).toThrow(/edge "e3"\.color/);
    }
    expect(scene.meshes[0]?.geometry).toBe(before);
    expect(() => scene.setEdges(ROUTED, [edge('e1', straight, Number.NaN)])).toThrow(/edge "e1"\.color/);
    expect(() =>
      scene.setEdges(ROUTED, [edge('e1', straight, -1), edge('e2', straight, -1)]),
    ).toThrow(/edge "e1"\.color/);
    scene.dispose();
  });

  it('writes a repeated colour on every edge that shares it', () => {
    const scene = new SceneEdges(groups());
    scene.setEdges(ROUTED, [
      edge('e1', straight, 0x023047),
      edge('e2', straight, 0x023047),
      edge('e3', straight, 0xffb703),
      edge('e4', straight, 0xffb703),
    ]);
    const colors = attributeOf(scene, 0, 'ribbonColor');
    const navy = new Color(0x023047);
    const amber = new Color(0xffb703);
    for (let vertex = 0; vertex < 16; vertex += 1) {
      const expected = vertex < 8 ? navy : amber;
      expect(colors[vertex * 3]).toBeCloseTo(expected.r, 6);
      expect(colors[vertex * 3 + 1]).toBeCloseTo(expected.g, 6);
      expect(colors[vertex * 3 + 2]).toBeCloseTo(expected.b, 6);
    }
    scene.dispose();
  });

  it('writes the whole buffer of a one-colour group as its vertex counts change', () => {
    const zigzag = (points: number): Vec2[] =>
      Array.from({ length: points }, (_, i) => ({ x: i * 20, y: i % 2 === 0 ? 0 : 30 }));
    const scene = new SceneEdges(groups());
    for (const [color, sizes] of [
      [0x023047, [2, 3, 2]],
      [0x023047, [7, 2, 5, 3]],
      [0xffb703, [2, 4]],
    ] as const) {
      scene.setEdges(ROUTED, sizes.map((size, i) => edge(`e${String(i)}`, zigzag(size), color)));
      highlight(scene, ROUTED);
      const { r, g, b } = new Color(color);
      const vertices = attributeOf(scene, 0, 'ribbonAcross').length;
      const expected = Float32Array.from({ length: vertices * 3 }, (_, i) => [r, g, b][i % 3]!);
      expect(attributeOf(scene, 0, 'ribbonColor')).toEqual(expected);
    }
    scene.dispose();
  });

  it('keeps the colour and intensity buffers while every route moves', () => {
    const zigzag = (dy: number, points: number): Vec2[] =>
      Array.from({ length: points }, (_, i) => ({ x: i * 20, y: i % 2 === 0 ? dy : 30 }));
    const fan = (dy: number, longer: number): SceneEdge[] =>
      Array.from({ length: 400 }, (_, i) => edge(`e${String(i)}`, zigzag(dy, i < longer ? 4 : 3)));
    const scene = new SceneEdges(groups());
    scene.setEdges(ROUTED, fan(0, 0));
    scene.setEdges(ROUTED, fan(1, 5));
    highlight(scene, ROUTED);
    const buffers = (): ArrayBufferLike[] =>
      ['ribbonColor', 'ribbonIntensity'].map((name) => attributeOf(scene, 0, name).buffer);
    const [colors, intensity] = buffers();
    for (const [dy, longer, dimmed] of [
      [2, 9, true],
      [3, 0, false],
      [4, 12, false],
    ] as const) {
      if (dimmed) scene.setEdgeIntensity(ROUTED, () => 0.25);
      scene.setEdges(ROUTED, fan(dy, longer));
      highlight(scene, ROUTED);
      expect(buffers()[0] === colors, 'colours').toBe(true);
      expect(buffers()[1] === intensity, 'intensity').toBe(true);
      const fresh = new SceneEdges(groups());
      fresh.setEdges(ROUTED, fan(dy, longer));
      highlight(fresh, ROUTED);
      for (const name of ['ribbonColor', 'ribbonIntensity']) {
        expect(attributeOf(scene, 0, name), name).toEqual(attributeOf(fresh, 0, name));
      }
      fresh.dispose();
    }
    scene.dispose();
  });

  it('refills a one-colour group that changes colour at the same size', () => {
    const scene = new SceneEdges(groups());
    const fresh = new SceneEdges(groups());
    scene.setEdges(ROUTED, [edge('a', straight, 0x023047)]);
    scene.setEdges(ROUTED, [edge('a', straight, 0x219ebc)]);
    fresh.setEdges(ROUTED, [edge('a', straight, 0x219ebc)]);
    for (const each of [scene, fresh]) highlight(each, ROUTED);
    expect(attributeOf(scene, 0, 'ribbonColor')).toEqual(attributeOf(fresh, 0, 'ribbonColor'));
    scene.dispose();
    fresh.dispose();
  });

  it('never writes a mixed build into colours the live geometry still draws', () => {
    const scene = new SceneEdges(groups());
    for (const shift of [0, 1, 2]) scene.setEdges(ROUTED, movingEdges(1200, shift, 200));
    highlight(scene, ROUTED);
    const live = attributeOf(scene, 0, 'ribbonColor');
    const mixed = movingEdges(1200, 3, 200).map((e, i) => (i % 2 === 0 ? e : { ...e, color: 0x219ebc }));
    scene.setEdges(ROUTED, mixed);
    expect(attributeOf(scene, 0, 'ribbonColor').buffer === live.buffer).toBe(false);
    const fresh = new SceneEdges(groups());
    fresh.setEdges(ROUTED, mixed);
    expect(Array.from(attributeOf(scene, 0, 'ribbonColor'))).toEqual(Array.from(attributeOf(fresh, 0, 'ribbonColor')));
    scene.dispose();
    fresh.dispose();
  });

  it('gives a route that cannot be drawn an empty slice rather than a wrong colour', () => {
    // A self loop is two identical points, which tessellates to nothing. The
    // colours of the routes AFTER it must still land on their own vertices: a
    // colour walk that counted routes rather than reading their ranges would
    // put every colour one route out from here on.
    const scene = new SceneEdges(groups());
    scene.setEdges(ROUTED, [
      edge('loop', [
        { x: 5, y: 5 },
        { x: 5, y: 5 },
      ]),
      edge('e2', straight, 0x023047),
    ]);
    const colors = attributeOf(scene, 0, 'ribbonColor');
    const navy = new Color(0x023047);
    expect(colors).toHaveLength(12);
    for (let vertex = 0; vertex < 4; vertex += 1) {
      expect(colors[vertex * 3 + 2]).toBeCloseTo(navy.b, 6);
    }
    scene.dispose();
  });

  it('replaces a group\'s edges rather than appending to them', () => {
    const scene = new SceneEdges(groups());
    scene.setEdges(ROUTED, [edge('e1', straight), edge('e2', straight)]);
    expect(attributeOf(scene, 0, 'ribbonAcross')).toHaveLength(8);
    scene.setEdges(ROUTED, [edge('e1', straight)]);
    expect(attributeOf(scene, 0, 'ribbonAcross')).toHaveLength(4);
    scene.dispose();
  });

  it('draws edges after a previous set exactly as a fresh group draws them', () => {
    const bent = (dy: number): Vec2[] => [
      { x: 0, y: 0 },
      { x: 40, y: 30 + dy },
      { x: 90, y: 0 },
    ];
    const before = [edge('e1', bent(0)), edge('e2', straight), edge('e3', bent(5), 0x219ebc)];
    const after = [edge('e3', bent(5), 0x219ebc), edge('e1', bent(1)), edge('e4', straight)];
    const reused = new SceneEdges(groups());
    reused.setEdges(OVERLAY, before);
    reused.setEdges(OVERLAY, after);
    const fresh = new SceneEdges(groups());
    fresh.setEdges(OVERLAY, after);

    const drawn = (scene: SceneEdges): Record<string, number[]> => {
      const geometry = scene.meshes[1]?.geometry;
      if (geometry === undefined) throw new Error('unreachable: no overlay mesh');
      const out: Record<string, number[]> = { index: Array.from(geometry.index?.array ?? []) };
      for (const [name, attribute] of Object.entries(geometry.attributes)) {
        out[name] = Array.from(attribute.array);
      }
      return out;
    };
    expect(drawn(reused)).toEqual(drawn(fresh));
    reused.dispose();
    fresh.dispose();
  });

  it('colours a rebuild exactly as a fresh group does, whatever changed at each index', () => {
    const bent = (dy: number): Vec2[] => [
      { x: 0, y: 0 },
      { x: 40, y: 30 + dy },
      { x: 90, y: 0 },
    ];
    const long: Vec2[] = [
      { x: 0, y: 0 },
      { x: 30, y: 60 },
      { x: 60, y: -40 },
      { x: 120, y: 10 },
    ];
    const loop: Vec2[] = [
      { x: 5, y: 5 },
      { x: 5, y: 5 },
    ];
    const before = [
      edge('a', bent(0), 0x023047),
      edge('b', straight, 0x023047),
      edge('c', bent(3), 0xffb703),
      edge('d', straight, 0xffb703),
      edge('e', straight, 0x219ebc),
    ];
    const afters = [
      // One colour changed, every vertex count the same.
      [
        edge('a', bent(0), 0x023047),
        edge('b', straight, 0xffb703),
        edge('c', bent(3), 0xffb703),
        edge('d', straight, 0xffb703),
        edge('e', straight, 0x219ebc),
      ],
      // The first edge grows, so every slice after it starts later.
      [
        edge('a', long, 0x023047),
        edge('b', straight, 0x023047),
        edge('c', bent(3), 0xffb703),
        edge('d', straight, 0xffb703),
        edge('e', straight, 0x219ebc),
      ],
      // Same colour at an index, different vertex count.
      [
        edge('a', bent(0), 0x023047),
        edge('b', long, 0x023047),
        edge('c', straight, 0xffb703),
        edge('d', straight, 0xffb703),
        edge('e', straight, 0x219ebc),
      ],
      // An edge that now draws nothing between two that are copied.
      [
        edge('a', bent(0), 0x023047),
        edge('b', loop),
        edge('c', bent(3), 0xffb703),
        edge('d', straight, 0xffb703),
        edge('e', straight, 0x219ebc),
      ],
      [edge('a', bent(0), 0x023047), edge('b', straight, 0x023047)],
      [...before, edge('f', straight, 0x219ebc), edge('g', bent(1), 0x8ecae6)],
    ];
    const cases: [SceneEdge[], SceneEdge[]][] = afters.map((after) => [before, after]);
    // An edge that drew nothing now draws in a new colour between two that are copied.
    cases.push([
      [edge('a', straight, 0x023047), edge('b', loop, 0x023047), edge('c', straight, 0x023047)],
      [edge('a', straight, 0x023047), edge('b', straight, 0xffb703), edge('c', straight, 0x023047)],
    ]);
    for (const [first, after] of cases) {
      const reused = new SceneEdges(groups());
      reused.setEdges(OVERLAY, first);
      reused.setEdges(OVERLAY, after);
      const fresh = new SceneEdges(groups());
      fresh.setEdges(OVERLAY, after);
      for (const scene of [reused, fresh]) highlight(scene, OVERLAY);
      expect(attributeOf(reused, 1, 'ribbonColor')).toEqual(attributeOf(fresh, 1, 'ribbonColor'));
      reused.dispose();
      fresh.dispose();
    }
  });

  it('rebuilds into the buffers of the build before last, drawing what a fresh group draws', () => {
    const fan = (dy: number, color: (i: number) => number): SceneEdge[] =>
      Array.from({ length: 400 }, (_, i) =>
        edge(`e${String(i)}`, [{ x: i, y: 0 }, { x: i + 20, y: 30 + (i % 5 === 0 ? dy : 0) }, { x: i, y: 60 }], color(i)),
      );
    const third = (i: number): number => (i % 3 === 0 ? 0x219ebc : 0xffb703);
    const fourth = (i: number): number => (i % 7 === 0 ? 0x8ecae6 : third(i));
    const NAMES = ['ribbonPosition', 'ribbonOffset', 'ribbonAcross', 'ribbonArc', 'ribbonColor', 'ribbonIntensity'];
    const buffersOf = (scene: SceneEdges): ArrayBufferLike[] => [
      ...NAMES.map((name) => attributeOf(scene, 1, name).buffer),
      scene.meshes[1]!.geometry.index!.array.buffer,
    ];
    // Booleans rather than `toEqual` and `toBe`, which print every element of
    // arrays and buffers this long when they differ, for minutes.
    const same = (a: ArrayLike<number>, b: ArrayLike<number>): boolean =>
      a.length === b.length && Array.prototype.every.call(a, (value: number, i: number) => Object.is(value, b[i]));

    const reused = new SceneEdges(groups());
    reused.setEdges(OVERLAY, fan(0, () => 0x023047));
    reused.setEdges(OVERLAY, fan(1, () => 0x023047));
    reused.setEdgeIntensity(OVERLAY, () => 0.25);
    const spare = buffersOf(reused);
    reused.setEdges(OVERLAY, fan(2, third));
    reused.setEdgeIntensity(OVERLAY, () => 0.5);
    reused.setEdges(OVERLAY, fan(3, fourth));
    for (const [i, buffer] of buffersOf(reused).entries()) expect(buffer === spare[i], NAMES[i] ?? 'index').toBe(true);

    const fresh = new SceneEdges(groups());
    fresh.setEdges(OVERLAY, fan(3, fourth));
    for (const name of NAMES) {
      expect(same(attributeOf(reused, 1, name), attributeOf(fresh, 1, name)), name).toBe(true);
    }
    expect(same(reused.meshes[1]!.geometry.index!.array, fresh.meshes[1]!.geometry.index!.array)).toBe(true);
    reused.dispose();
    fresh.dispose();
  });

  it('drops the spare and bounds the kept headroom after every route changes', () => {
    const fan = (dy: number, all: boolean): SceneEdge[] =>
      Array.from({ length: 400 }, (_, i) =>
        edge(`e${String(i)}`, [{ x: i, y: 0 }, { x: i + 20, y: 30 + (all || i % 5 === 0 ? dy : 0) }, { x: i, y: 60 }]),
      );
    const scene = new SceneEdges(groups());
    for (const dy of [0, 1, 2]) scene.setEdges(OVERLAY, fan(dy, false));
    scene.setEdges(OVERLAY, fan(3, true));
    scene.setEdges(OVERLAY, fan(4, true));
    const before = attributeOf(scene, 1, 'ribbonPosition').buffer;
    scene.setEdges(OVERLAY, fan(5, true));
    scene.setEdges(OVERLAY, fan(6, true));
    expect(attributeOf(scene, 1, 'ribbonPosition').buffer === before).toBe(false);
    highlight(scene, OVERLAY);
    for (const name of ['ribbonColor', 'ribbonIntensity']) {
      const array = attributeOf(scene, 1, name);
      expect(array.buffer.byteLength, name).toBeLessThanOrEqual(array.byteLength * 1.25);
    }
    scene.dispose();
  });

  it('allocates fresh exact attributes when WeakRef is unavailable', () => {
    const scene = new SceneEdges(groups());
    const fresh = new SceneEdges(groups());
    vi.stubGlobal('WeakRef', undefined);
    try {
      let previous: ArrayBufferLike | undefined;
      for (const shift of [0, 1, 2, 3]) {
        const edges = movingEdges(1200, shift, 200);
        scene.setEdges(OVERLAY, edges);
        const buffer = attributeOf(scene, 1, 'ribbonPosition').buffer;
        expect(buffer === previous).toBe(false);
        previous = buffer;
      }
      fresh.setEdges(OVERLAY, movingEdges(1200, 3, 200));
      for (const each of [scene, fresh]) highlight(each, OVERLAY);
      for (const [name, attribute] of Object.entries(scene.meshes[1]!.geometry.attributes)) {
        expect(Array.from(attribute.array), name).toEqual(Array.from(fresh.meshes[1]!.geometry.getAttribute(name).array));
      }
      for (const name of ['ribbonColor', 'ribbonIntensity']) {
        const array = attributeOf(scene, 1, name);
        expect(array.buffer.byteLength, name).toBe(array.byteLength);
      }
      expect(scene.meshes[1]!.geometry.drawRange).toEqual(fresh.meshes[1]!.geometry.drawRange);
      expect(Array.from(scene.meshes[1]!.geometry.index!.array)).toEqual(Array.from(fresh.meshes[1]!.geometry.index!.array));
    } finally {
      vi.unstubAllGlobals();
      scene.dispose();
      fresh.dispose();
    }
  });

  it('resumes reuse after full motion and rebuilds topology, shrink, empty and regrow correctly', () => {
    const scene = new SceneEdges(groups());
    const check = (edges: SceneEdge[]): void => {
      scene.setEdges(OVERLAY, edges);
      const fresh = new SceneEdges(groups());
      fresh.setEdges(OVERLAY, edges);
      for (const each of [scene, fresh]) highlight(each, OVERLAY);
      for (const [name, attribute] of Object.entries(scene.meshes[1]!.geometry.attributes)) {
        expect(Array.from(attribute.array), name).toEqual(Array.from(fresh.meshes[1]!.geometry.getAttribute(name).array));
      }
      expect(Array.from(scene.meshes[1]!.geometry.index!.array)).toEqual(Array.from(fresh.meshes[1]!.geometry.index!.array));
      fresh.dispose();
    };
    for (const shift of [0, 1, 2]) check(movingEdges(1200, shift, 1200));
    for (const shift of [3, 4]) check(movingEdges(1200, shift, 200));
    const spare = attributeOf(scene, 1, 'ribbonPosition').buffer;
    for (const shift of [5, 6]) check(movingEdges(1200, shift, 200));
    expect(attributeOf(scene, 1, 'ribbonPosition').buffer === spare).toBe(true);
    check(movingEdges(1200, 7, 200, 'new'));
    check(movingEdges(1200, 8, 200, 'other'));
    for (const name of ['ribbonColor', 'ribbonIntensity']) {
      const array = attributeOf(scene, 1, name);
      expect(array.buffer.byteLength, name).toBe(array.byteLength);
    }
    check(movingEdges(12, 9, 2));
    check([]);
    check(movingEdges(1200, 10, 200));
    scene.dispose();
  });

  it('keeps the partial-motion cache policy when a fully changed rebuild fails', () => {
    const scene = new SceneEdges(groups());
    scene.setEdges(OVERLAY, movingEdges(1200, 0, 200));
    scene.setEdges(OVERLAY, movingEdges(1200, 1, 200));
    const spare = attributeOf(scene, 1, 'ribbonPosition').buffer;
    scene.setEdges(OVERLAY, movingEdges(1200, 2, 200));
    const live = scene.meshes[1]!.geometry;
    const bad = movingEdges(1200, 3, 1200);
    bad[1199] = { ...bad[1199]!, color: -1 };
    expect(() => scene.setEdges(OVERLAY, bad)).toThrow();
    expect(scene.meshes[1]!.geometry === live).toBe(true);
    const next = movingEdges(1200, 4, 200);
    scene.setEdges(OVERLAY, next);
    expect(attributeOf(scene, 1, 'ribbonPosition').buffer === spare).toBe(true);
    const fresh = new SceneEdges(groups());
    fresh.setEdges(OVERLAY, next);
    for (const [name, attribute] of Object.entries(scene.meshes[1]!.geometry.attributes)) {
      expect(Array.from(attribute.array), name).toEqual(Array.from(fresh.meshes[1]!.geometry.getAttribute(name).array));
    }
    scene.dispose();
    fresh.dispose();
  });

  it('rebuilds correctly when GC has discarded the spare', () => {
    const scene = new SceneEdges(groups());
    const before = [edge('a', straight), edge('b', straight, 0x219ebc)];
    scene.setEdges(ROUTED, before);
    scene.setEdges(ROUTED, before);
    const discarded = vi.spyOn(WeakRef.prototype, 'deref').mockReturnValue(undefined);
    const fresh = new SceneEdges(groups());
    try {
      const after = [edge('b', straight, 0x219ebc), edge('a', straight, 0x023047)];
      scene.setEdges(ROUTED, after);
      fresh.setEdges(ROUTED, after);
      for (const [name, attribute] of Object.entries(scene.meshes[0]!.geometry.attributes)) {
        expect(Array.from(attribute.array), name).toEqual(Array.from(fresh.meshes[0]!.geometry.getAttribute(name).array));
      }
      expect(Array.from(scene.meshes[0]!.geometry.index!.array)).toEqual(Array.from(fresh.meshes[0]!.geometry.index!.array));
    } finally {
      discarded.mockRestore();
      scene.dispose();
      fresh.dispose();
    }
  });

  it('keeps live geometry intact when a rebuild into a spare rejects a colour', () => {
    const fan = (dy: number, lastColor = 0xffb703): SceneEdge[] =>
      Array.from({ length: 400 }, (_, i) =>
        edge(`e${String(i)}`, [{ x: i, y: 0 }, { x: i + 20, y: 30 + (i % 5 === 0 ? dy : 0) }, { x: i, y: 60 }], i === 399 ? lastColor : 0x219ebc),
      );
    const scene = new SceneEdges(groups());
    for (const dy of [0, 1, 2]) scene.setEdges(OVERLAY, fan(dy));
    scene.setEdgeIntensity(OVERLAY, () => 0.25);
    const mesh = scene.meshes[1]!;
    const live = mesh.geometry;
    const attributes = Object.fromEntries(
      Object.entries(live.attributes).map(([name, attribute]) => [name, Array.from(attribute.array)]),
    );
    const index = Array.from(live.index!.array);
    let disposals = 0;
    live.addEventListener('dispose', () => { disposals += 1; });

    expect(() => scene.setEdges(OVERLAY, fan(3, -1))).toThrow();
    expect(mesh.geometry === live).toBe(true);
    expect(disposals).toBe(0);
    for (const [name, values] of Object.entries(attributes)) {
      expect(Array.from(live.getAttribute(name).array), name).toEqual(values);
    }
    expect(Array.from(live.index!.array)).toEqual(index);

    const after = fan(4);
    scene.setEdges(OVERLAY, after);
    expect(disposals).toBe(1);
    const fresh = new SceneEdges(groups());
    fresh.setEdges(OVERLAY, after);
    for (const [name, attribute] of Object.entries(mesh.geometry.attributes)) {
      expect(Array.from(attribute.array), name).toEqual(Array.from(fresh.meshes[1]!.geometry.getAttribute(name).array));
    }
    expect(Array.from(mesh.geometry.index!.array)).toEqual(Array.from(fresh.meshes[1]!.geometry.index!.array));
    scene.dispose();
    fresh.dispose();
  });

  it('colours a rebuild after a rejected one exactly as a fresh group does', () => {
    const before = [edge('a', straight, 0x023047), edge('b', straight, 0xffb703)];
    const after = [edge('a', straight, 0x023047), edge('b', straight, 0x219ebc)];
    const reused = new SceneEdges(groups());
    reused.setEdges(ROUTED, before);
    expect(() => reused.setEdges(ROUTED, [edge('a', straight, 0x219ebc), edge('b', straight, -1)])).toThrow();
    reused.setEdges(ROUTED, after);
    const fresh = new SceneEdges(groups());
    fresh.setEdges(ROUTED, after);
    expect(attributeOf(reused, 0, 'ribbonColor')).toEqual(attributeOf(fresh, 0, 'ribbonColor'));
    reused.dispose();
    fresh.dispose();
  });

  it('disposes the geometry it replaces, rather than leaking its buffers', () => {
    // three keys a GPU buffer to the attribute OBJECT and frees buffers on the
    // GEOMETRY's dispose event, for the attributes it holds at that moment.
    // Replacing attributes in place therefore leaves five buffers alive per
    // rebuild with nothing referencing them, on a call made at every re-layout
    // and every recolour. `instanced-scene.ts` documents the same hazard and
    // builds a new geometry for the same reason.
    const scene = new SceneEdges(groups());
    scene.setEdges(ROUTED, [edge('e1', straight)]);
    const first = scene.meshes[0]?.geometry;
    if (first === undefined) throw new Error('unreachable');

    let disposals = 0;
    first.addEventListener('dispose', () => {
      disposals += 1;
    });
    scene.setEdges(ROUTED, [edge('e1', straight), edge('e2', straight)]);

    expect(disposals).toBe(1);
    expect(scene.meshes[0]?.geometry).not.toBe(first);
    scene.dispose();
  });

  it('takes a style without touching a buffer, which is the per-frame path', () => {
    // The property the whole split exists for: a draw loop clamps the width
    // against the zoom on every frame, and re-tessellating 7,100 routes to
    // change a uniform is the thing that would make that unaffordable.
    const scene = new SceneEdges(groups());
    scene.setEdges(ROUTED, [edge('e1', straight)]);
    const before = attributeOf(scene, 0, 'ribbonPosition');
    scene.setStyle(ROUTED, { halfWidthPixels: 4, alpha: 0.5, dashFlowPixels: 30 });
    expect(attributeOf(scene, 0, 'ribbonPosition')).toBe(before);
    scene.dispose();
  });

  it('rejects a group it never declared, naming it', () => {
    const scene = new SceneEdges(groups());
    expect(() => scene.setEdges('nope', [])).toThrow(/"nope"/);
    expect(() =>
      scene.setStyle('nope', { halfWidthPixels: 1, alpha: 1 }),
    ).toThrow(/"nope"/);
    scene.dispose();
  });

  it('rejects two groups with one id, because the second would be unaddressable', () => {
    expect(
      () => new SceneEdges([...groups(), { id: ROUTED, style: { halfWidthPixels: 2 } }]),
    ).toThrow(/"routed"/);
  });

  it('rejects a style a ribbon cannot be drawn with, naming the group', () => {
    expect(() => new SceneEdges([{ id: 'thin', style: { halfWidthPixels: 0.1 } }])).toThrow(
      /group "thin"\.style\.halfWidthPixels/,
    );
  });

  it('is idempotent on dispose, and refuses use afterwards', () => {
    const scene = new SceneEdges(groups());
    scene.dispose();
    scene.dispose();
    expect(() => scene.setEdges(ROUTED, [])).toThrow(/setEdges/);
    expect(() =>
      scene.setStyle(ROUTED, { halfWidthPixels: 1, alpha: 1 }),
    ).toThrow(/setStyle/);
  });

  it('hides a group faded to nothing rather than rasterising it', () => {
    // At the campaign's fitted zoom the overlay group's alpha is zero, and
    // that is 3,137 smooth routes transformed every frame to write nothing.
    // The buffers stay, so coming back is a uniform write.
    const scene = new SceneEdges(groups());
    scene.setEdges(ROUTED, [edge('e1', straight)]);
    expect(scene.meshes[0]?.visible).toBe(true);
    scene.setStyle(ROUTED, { halfWidthPixels: 2, alpha: 0 });
    expect(scene.meshes[0]?.visible).toBe(false);
    scene.setStyle(ROUTED, { halfWidthPixels: 2, alpha: 0.2 });
    expect(scene.meshes[0]?.visible).toBe(true);
    scene.dispose();
  });

  it('floors a frame\'s width where a declared style is floored', () => {
    // A frame asking for 0.01 would otherwise walk straight through the check
    // the group's own style had to pass.
    const scene = new SceneEdges(groups());
    expect(() => scene.setStyle(ROUTED, { halfWidthPixels: 0.1, alpha: 1 })).toThrow(
      /halfWidthPixels/,
    );
    expect(() => scene.setStyle(ROUTED, { halfWidthPixels: 2, alpha: 1.5 })).toThrow(/alpha/);
    expect(() => scene.setStyle(ROUTED, { halfWidthPixels: 2, alpha: -0.1 })).toThrow(/alpha/);
    scene.dispose();
  });

  it('takes the pixels per world unit from the renderer, not from a caller', () => {
    // The uniform a caller would otherwise have to re-derive from a camera the
    // renderer already holds, with a default that draws at world scale and so
    // shows nothing while raising nothing.
    const scene = new SceneEdges(groups());
    scene.setEdges(ROUTED, [edge('e1', straight)]);
    expect(() => scene.setPixelsPerWorldUnit(2.5)).not.toThrow();
    scene.dispose();
    expect(() => scene.setPixelsPerWorldUnit(2.5)).toThrow(/setPixelsPerWorldUnit/);
  });

  it('reads the intensity in BOTH stages, which no buffer assertion can see', () => {
    // The one claim in this file that is about the SHADER rather than the
    // buffers, and it is here because the failure it catches is silent: an
    // intensity wired into the alpha and not the width dims an edge without
    // thinning it, which is exactly the half-feature the channel exists to
    // avoid, and every test above would still pass. A structural check in the
    // spirit of `test/ribbon-nodes.test.ts`: the attribute has to be reachable
    // from the vertex position AND from the opacity.
    const scene = new SceneEdges(groups());
    scene.setEdges(ROUTED, [edge('e1', straight), edge('e2', straight, 0x219ebc)]);
    const material = scene.meshes[0]?.material;
    if (material === undefined) throw new Error('unreachable: no material');
    expect(attributesIn(material.positionNode)).toContain('ribbonIntensity');
    expect(attributesIn(material.opacityNode)).toContain('ribbonIntensity');
    // And the sanity check that the walk finds anything at all, so a broken
    // traversal cannot make the two assertions above vacuous.
    expect(attributesIn(material.positionNode)).toContain('ribbonPosition');
    scene.dispose();
  });

  it('starts every edge at full intensity, which is the group\'s own drawing', () => {
    // A group nobody has highlighted draws exactly as it did before the channel
    // existed: the shader multiplies width and alpha by this, so anything but
    // one here would change every scene in the package.
    const scene = new SceneEdges(groups());
    scene.setEdges(ROUTED, [edge('e1', straight), edge('e2', straight, 0x219ebc)]);
    const intensity = attributeOf(scene, 0, 'ribbonIntensity');
    expect(intensity).toHaveLength(8);
    expect([...intensity]).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
    scene.dispose();
  });

  it('draws a one-colour group without per-edge colours or intensities, from a linear uniform', () => {
    const scene = new SceneEdges(groups());
    for (const color of [0xffb703, 0x219ebc]) {
      scene.setEdges(ROUTED, [edge('e1', straight, color), edge('e2', straight, color)]);
      const { geometry, material } = scene.meshes[0]!;
      const read = [material.positionNode, material.colorNode, material.opacityNode].flatMap(attributesIn);
      for (const name of ['ribbonColor', 'ribbonIntensity']) {
        expect(geometry.hasAttribute(name), name).toBe(false);
        expect(read).not.toContain(name);
      }
      if (!(material.colorNode instanceof UniformNode)) throw new Error('no uniform colour');
      const { r, g, b } = new Color(color);
      const { x, y, z } = material.colorNode.value as Vector3;
      expect([x, y, z]).toEqual([r, g, b]);
    }
    scene.dispose();
  });

  it('moves a one-colour group to per-edge attributes on its first highlight, and back on a rebuild', () => {
    const scene = new SceneEdges(groups());
    const edges = [edge('e1', straight), edge('e2', straight)];
    scene.setEdges(ROUTED, edges);
    const mesh = scene.meshes[0]!;
    const { geometry: plain, material } = mesh;
    let disposals = 0;
    plain.addEventListener('dispose', () => { disposals += 1; });

    scene.setEdgeIntensity(ROUTED, () => 1);
    expect(mesh.geometry).toBe(plain);

    scene.setEdgeIntensity(ROUTED, (id) => (id === 'e1' ? 1 : 0.5));
    const highlighted = mesh.geometry;
    expect(highlighted).not.toBe(plain);
    expect(disposals).toBe(1);
    expect(mesh.material).not.toBe(material);
    expect(highlighted.drawRange).toEqual(plain.drawRange);
    expect([...attributeOf(scene, 0, 'ribbonIntensity')]).toEqual([1, 1, 1, 1, 0.5, 0.5, 0.5, 0.5]);

    scene.setEdgeIntensity(ROUTED, () => 0.25);
    expect(mesh.geometry).toBe(highlighted);

    scene.setEdges(ROUTED, edges);
    expect(mesh.material).toBe(material);
    expect(mesh.geometry.hasAttribute('ribbonIntensity')).toBe(false);
    scene.dispose();
  });

  it('disposes both of a group\'s materials, whichever it was drawing with', () => {
    const scene = new SceneEdges(groups());
    const mesh = scene.meshes[0]!;
    const disposed: string[] = [];
    mesh.material.addEventListener('dispose', () => { disposed.push('one colour'); });
    scene.setEdges(ROUTED, [edge('e1', straight), edge('e2', straight, 0x219ebc)]);
    mesh.material.addEventListener('dispose', () => { disposed.push('per edge'); });
    scene.dispose();
    expect(disposed.sort()).toEqual(['one colour', 'per edge']);
  });

  it('writes one intensity over one edge\'s own vertices', () => {
    // The whole feature: a highlight is a SLICE write, keyed by the id the
    // caller already has, into the ranges the tessellator returned.
    const scene = new SceneEdges(groups());
    scene.setEdges(ROUTED, [edge('e1', straight), edge('e2', straight)]);
    scene.setEdgeIntensity(ROUTED, (id) => (id === 'e1' ? 1 : 0.25));
    expect([...attributeOf(scene, 0, 'ribbonIntensity')]).toEqual([
      1, 1, 1, 1, 0.25, 0.25, 0.25, 0.25,
    ]);
    scene.dispose();
  });

  it('touches no other buffer, which is what makes a hover affordable', () => {
    // The same property `setStyle` has and for the same reason: at 7,100 routes
    // a highlight that rebuilt geometry would re-tessellate the scene on every
    // pointer move.
    const scene = new SceneEdges(groups());
    scene.setEdges(ROUTED, [edge('e1', straight), edge('e2', straight, 0x219ebc)]);
    const position = attributeOf(scene, 0, 'ribbonPosition');
    const color = attributeOf(scene, 0, 'ribbonColor');
    scene.setEdgeIntensity(ROUTED, () => 0.5);
    expect(attributeOf(scene, 0, 'ribbonPosition')).toBe(position);
    expect(attributeOf(scene, 0, 'ribbonColor')).toBe(color);
    scene.dispose();
  });

  it('uploads one merged range covering only what changed', () => {
    // Two integers and one range, which is the lesson M4.3 paid for:
    // `addUpdateRange` pushes a record per call and neither backend merges
    // them, so a range per edge is worse than no ranges at all.
    const scene = new SceneEdges(groups());
    scene.setEdges(ROUTED, [edge('e1', straight), edge('e2', straight, 0x219ebc), edge('e3', straight)]);
    const mesh = scene.meshes[0];
    if (mesh === undefined) throw new Error('unreachable');
    const attribute = bufferAttributeOf(scene, 0, 'ribbonIntensity');

    // The middle edge alone: vertices 4 to 7 of twelve.
    const version = attribute.version;
    scene.setEdgeIntensity(ROUTED, (id) => (id === 'e2' ? 0.5 : 1));
    mesh.onBeforeRender(
      ...([] as unknown as Parameters<typeof mesh.onBeforeRender>),
    );
    expect(attribute.updateRanges).toEqual([{ start: 4, count: 4 }]);
    // `needsUpdate` is write-only on a `BufferAttribute` and bumps `version`,
    // which is what three compares once per frame to decide on an upload.
    expect(attribute.version).toBe(version + 1);
    scene.dispose();
  });

  it('uploads nothing the second time at a value float32 cannot hold exactly', () => {
    // The case the first version of this got wrong, and the one the campaign
    // demo actually dims with: 0.2 comes back out of a `Float32Array` as
    // 0.20000000298023224, so a comparison against the caller's double is never
    // equal and every dimmed edge re-marks itself on every hover. The other
    // values in this file (1, 0.25, 0.5) are all exact in float32 and cannot
    // see it.
    const scene = new SceneEdges(groups());
    scene.setEdges(ROUTED, [edge('e1', straight), edge('e2', straight, 0x219ebc)]);
    const mesh = scene.meshes[0];
    if (mesh === undefined) throw new Error('unreachable');
    const attribute = bufferAttributeOf(scene, 0, 'ribbonIntensity');
    const dim = (id: string): number => (id === 'e1' ? 1 : 0.2);

    scene.setEdgeIntensity(ROUTED, dim);
    mesh.onBeforeRender(...([] as unknown as Parameters<typeof mesh.onBeforeRender>));
    expect(attribute.updateRanges).toEqual([{ start: 4, count: 4 }]);

    // The VERSION and not the range list, because a backend clears ranges after
    // an upload and no backend has run here: a second flush that found nothing
    // dirty leaves the first flush's range in place, so the range list cannot
    // tell the two cases apart. `needsUpdate` bumps the version, and a second
    // upload is exactly what must not happen.
    const version = attribute.version;
    scene.setEdgeIntensity(ROUTED, dim);
    mesh.onBeforeRender(...([] as unknown as Parameters<typeof mesh.onBeforeRender>));
    expect(attribute.version).toBe(version);
    scene.dispose();
  });

  it('uploads nothing when the values did not change', () => {
    // A pointer moving between two nodes leaves most edges exactly where they
    // were, and at 7,100 edges the alternative is a full upload per move.
    const scene = new SceneEdges(groups());
    scene.setEdges(ROUTED, [edge('e1', straight), edge('e2', straight, 0x219ebc)]);
    const mesh = scene.meshes[0];
    if (mesh === undefined) throw new Error('unreachable');
    const attribute = bufferAttributeOf(scene, 0, 'ribbonIntensity');
    scene.setEdgeIntensity(ROUTED, () => 1);
    mesh.onBeforeRender(
      ...([] as unknown as Parameters<typeof mesh.onBeforeRender>),
    );
    expect(attribute.updateRanges).toEqual([]);
    scene.dispose();
  });

  it('resets a highlight when the edges are replaced', () => {
    // The ids and their vertex counts both changed, so a carried-over highlight
    // would land on whatever edge now occupies those vertices.
    const scene = new SceneEdges(groups());
    const edges = [edge('e1', straight), edge('e2', straight, 0x219ebc)];
    scene.setEdges(ROUTED, edges);
    scene.setEdgeIntensity(ROUTED, () => 0.25);
    scene.setEdges(ROUTED, edges);
    expect([...attributeOf(scene, 0, 'ribbonIntensity')]).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
    scene.dispose();
  });

  it('has nothing to write for a group whose edges have not arrived', () => {
    // Not an error: the ids a caller would name do not exist yet, so there is
    // nothing it could have got wrong.
    const scene = new SceneEdges(groups());
    expect(() => scene.setEdgeIntensity(ROUTED, () => 0.5)).not.toThrow();
    scene.dispose();
  });

  it('rejects an intensity a ribbon cannot be drawn at, naming the edge', () => {
    // The range matters more here than for an alpha: this one scales the WIDTH,
    // and a negative value would fold a ribbon's two sides through each other
    // rather than clamping somewhere invisible.
    const scene = new SceneEdges(groups());
    scene.setEdges(ROUTED, [edge('e1', straight)]);
    expect(() => scene.setEdgeIntensity(ROUTED, () => -0.1)).toThrow(/"e1"/);
    expect(() => scene.setEdgeIntensity(ROUTED, () => 1.5)).toThrow(/\[0, 1\]/);
    expect(() => scene.setEdgeIntensity(ROUTED, () => Number.NaN)).toThrow(/"e1"/);
    expect(() => scene.setEdgeIntensity('nope', () => 1)).toThrow(/"nope"/);
    scene.dispose();
    expect(() => scene.setEdgeIntensity(ROUTED, () => 1)).toThrow(/setEdgeIntensity/);
  });

  it('opts its meshes out of frustum culling', () => {
    // A ribbon is drawn up to its half width outside its centreline, in PIXELS,
    // which no bounding sphere knows. The alternative to opting out is edges
    // vanishing at the frame's edge before their centreline does.
    const scene = new SceneEdges(groups());
    for (const mesh of scene.meshes) expect(mesh.frustumCulled).toBe(false);
    scene.dispose();
  });
});
