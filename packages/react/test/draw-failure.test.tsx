/**
 * @vitest-environment jsdom
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Graph } from '@prnt/dagr-graph';

vi.mock('@prnt/dagr-render', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  ...(await import('./fake-render.js')),
}));

import type { SceneNode } from '@prnt/dagr-render';
import { DagrCanvas } from '../src/DagrCanvas.js';
import type { NodeAppearanceOf } from '../src/scene.js';
import { lastRenderer, resetFakes } from './fake-render.js';
import { flush, mount, mountCatching } from './mount.js';
import type { Mounted } from './mount.js';
import { installFrameQueue, runFrames, runFramesUntilIdle } from './frames.js';
import { installResizeObserver, resizeTo } from './resize.js';

let tree: Mounted | null = null;

beforeEach(() => {
  resetFakes();
  installFrameQueue();
  installResizeObserver();
});

afterEach(async () => {
  await tree?.unmount();
  tree = null;
  vi.unstubAllGlobals();
});

function chain(): Graph {
  const graph = new Graph();
  graph.addNode({ id: 'a' });
  graph.addNode({ id: 'b' });
  graph.addEdge({ id: 'a-b', source: 'a', target: 'b' });
  return graph;
}

/** The renderer refuses a radius this large on any node the default layout sizes. */
const refuse = (...ids: string[]): NodeAppearanceOf => (id) => (ids.includes(id) ? { cornerRadius: 1e6 } : {});
const accept: NodeAppearanceOf = () => ({});
const refuseBad = refuse('bad');

async function settle(): Promise<void> {
  resizeTo(800, 600);
  await flush();
  await runFramesUntilIdle();
}

/** The nodes of the last call the renderer accepted. */
function drawnIds(): string[] {
  const { calls, results } = lastRenderer().setNodes.mock;
  const accepted = calls.filter((_, index) => results[index]?.type === 'return');
  return ((accepted.at(-1)?.[0] ?? []) as SceneNode[]).map((node) => node.id);
}

describe.each([false, true])('a drawing the renderer refuses, animate %s', (animate) => {
  it('goes to onError and recovers once the input is valid', async () => {
    const graph = chain();
    const onError = vi.fn();
    const canvas = (look: NodeAppearanceOf) => (
      <DagrCanvas graph={graph} animate={animate} nodeAppearance={look} onError={onError} fallback={<p>plain list</p>}>
        <i>child</i>
      </DagrCanvas>
    );
    tree = await mount(canvas(refuse('a')));
    await settle();

    expect(onError).toHaveBeenCalledOnce();
    expect(String(onError.mock.calls[0]?.[0])).toContain('a.cornerRadius');
    expect(tree.container.textContent).toBe('plain list');

    await tree.rerender(canvas(accept));
    await runFramesUntilIdle();

    expect(drawnIds()).toEqual(['a', 'b']);
    expect(tree.container.textContent).toBe('child');
    expect(onError).toHaveBeenCalledOnce();
  });

  it('reaches the boundary when nobody is listening', async () => {
    const caught = await mountCatching(
      <DagrCanvas graph={chain()} animate={animate} nodeAppearance={refuse('a')} />,
    );
    tree = caught.tree;

    expect(String(caught.errors[0])).toContain('a.cornerRadius');
  });

  it('recovers when the refused node is removed', async () => {
    const graph = chain();
    const onError = vi.fn();
    tree = await mount(
      <DagrCanvas graph={graph} animate={animate} nodeAppearance={refuseBad} onError={onError} fallback={<p>plain list</p>} />,
    );
    await settle();
    await flush(() => { graph.addNode({ id: 'bad' }); });
    await runFramesUntilIdle();
    expect(onError).toHaveBeenCalledOnce();
    expect(tree.container.textContent).toBe('plain list');
    expect(drawnIds()).toEqual(['a', 'b']);

    await flush(() => { graph.removeNode('bad'); });
    await runFramesUntilIdle();

    expect(tree.container.textContent).toBe('');
    expect(onError).toHaveBeenCalledOnce();
  });

  it('reports refused edges, and clears them only once edges are accepted', async () => {
    const graph = chain();
    const onError = vi.fn();
    const canvas = (look: NodeAppearanceOf, color: number) => (
      <DagrCanvas
        graph={graph}
        animate={animate}
        nodeAppearance={look}
        edgeColor={color === 0 ? undefined : () => color}
        onError={onError}
        fallback={<p>plain list</p>}
      />
    );
    tree = await mount(canvas(accept, 0));
    await settle();
    const refused = new Error('edges refused');
    lastRenderer().setEdges.mockImplementation(() => { throw refused; });

    await tree.rerender(canvas(accept, 1));
    await runFramesUntilIdle();
    expect(onError.mock.calls).toEqual([[refused]]);

    await tree.rerender(canvas(() => ({ fillColor: 1 }), 1));
    await runFramesUntilIdle();
    expect(tree.container.textContent).toBe('plain list');

    lastRenderer().setEdges.mockImplementation(() => undefined);
    await tree.rerender(canvas(accept, 2));
    await runFramesUntilIdle();
    expect(tree.container.textContent).toBe('');
  });

  it('does not report a refusal again after a layout failure in between', async () => {
    const graph = chain();
    const onError = vi.fn();
    const canvas = (look: NodeAppearanceOf, nodeSep: number) => (
      <DagrCanvas graph={graph} animate={animate} config={{ nodeSep }} nodeAppearance={look} onError={onError} />
    );
    const refuseA = refuse('a');
    tree = await mount(canvas(refuseA, 50));
    await settle();
    await tree.rerender(canvas(refuseA, -1));
    await runFramesUntilIdle();
    await tree.rerender(canvas(accept, 50));
    await runFramesUntilIdle();

    expect(onError).toHaveBeenCalledTimes(2);
    expect(String(onError.mock.calls[1]?.[0])).toContain('nodeSep');
    expect(drawnIds()).toEqual(['a', 'b']);
  });

  it('does not report refused edges again after a layout failure in between', async () => {
    const graph = chain();
    const onError = vi.fn();
    const canvas = (nodeSep: number, edgeColor?: () => number) => (
      <DagrCanvas graph={graph} animate={animate} config={{ nodeSep }} edgeColor={edgeColor} onError={onError} />
    );
    tree = await mount(canvas(50));
    await settle();
    lastRenderer().setEdges.mockImplementation(() => { throw new Error('edges refused'); });
    const recolor = (): number => 1;
    await tree.rerender(canvas(50, recolor));
    await runFramesUntilIdle();
    await tree.rerender(canvas(-1, recolor));
    await runFramesUntilIdle();
    lastRenderer().setEdges.mockImplementation(() => undefined);
    await tree.rerender(canvas(50, recolor));
    await runFramesUntilIdle();

    expect(onError.mock.calls.map(([cause]) => (cause as Error).name)).toEqual(['Error', 'InvalidConfigError']);
  });
});

it('recovers when a refused node comes and goes before a frame draws it', async () => {
  const graph = chain();
  const onError = vi.fn();
  tree = await mount(
    <DagrCanvas graph={graph} animate nodeAppearance={refuseBad} onError={onError} fallback={<p>plain list</p>} />,
  );
  await settle();
  await flush(() => { graph.addNode({ id: 'bad' }); });
  await flush(() => { graph.removeNode('bad'); });
  await runFramesUntilIdle();

  expect(tree.container.textContent).toBe('');
  expect(drawnIds()).toEqual(['a', 'b']);
});

it('draws the layout when animation is turned off after a refused frame', async () => {
  const graph = chain();
  const canvas = (animate: boolean, look: NodeAppearanceOf) => (
    <DagrCanvas graph={graph} animate={animate} nodeAppearance={look} onError={() => undefined} fallback={<p>plain list</p>} />
  );
  tree = await mount(canvas(true, accept));
  await settle();
  await tree.rerender(canvas(true, refuse('a')));
  await runFrames();
  expect(tree.container.textContent).toBe('plain list');

  await tree.rerender(canvas(false, accept));
  await runFramesUntilIdle();
  expect(tree.container.textContent).toBe('');
});
