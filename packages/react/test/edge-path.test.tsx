// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Graph } from '@prnt/dagr-graph';
import { shapeEdgePath } from '@prnt/dagr-render';
import type { SceneEdge } from '@prnt/dagr-render';
vi.mock('@prnt/dagr-render', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  ...(await import('./fake-render.js')),
}));
import { DagrCanvas } from '../src/DagrCanvas.js';
import { lastRenderer, resetFakes } from './fake-render.js';
import { installFrameQueue, runFramesUntilIdle } from './frames.js';
import { flush, mount } from './mount.js';
import type { Mounted } from './mount.js';
import { installResizeObserver } from './resize.js';
let tree: Mounted | null = null;
beforeEach(() => { resetFakes(); installFrameQueue(); installResizeObserver(); });
afterEach(async () => { await tree?.unmount(); tree = null; vi.unstubAllGlobals(); });
it.each([false, true])('changes route style live without rebuilding the renderer, animate=%s', async (animate) => {
  const graph = new Graph();
  graph.addNode('a'); graph.addNode('b'); graph.addNode('c');
  graph.addEdge('a','b'); graph.addEdge('a','c');
  tree = await mount(<DagrCanvas graph={graph} animate={animate} />);
  await runFramesUntilIdle();
  const renderer = lastRenderer();
  const edges = () => renderer.setEdges.mock.lastCall![1] as SceneEdge[];
  const original = edges();
  await tree.rerender(<DagrCanvas graph={graph} animate={animate} edgePath={{style:'orthogonal'}} />);
  await runFramesUntilIdle();
  expect(lastRenderer()).toBe(renderer);
  expect(edges().map(e=>e.id)).toEqual(original.map(e=>e.id));
  expect(edges().some(e=>e.points.length > original.find(o=>o.id===e.id)!.points.length)).toBe(true);
  for (const edge of edges()) {
    for (let i=1; i<edge.points.length; i++) {
      const a=edge.points[i-1]!, b=edge.points[i]!;
      expect(a.x===b.x || a.y===b.y).toBe(true);
    }
  }
  await tree.rerender(<DagrCanvas graph={graph} animate={animate} edgePath={{style:'smooth'}} />);
  await runFramesUntilIdle();
  expect(edges().some(e=>e.points.length > original.find(o=>o.id===e.id)!.points.length)).toBe(true);
  await tree.rerender(<DagrCanvas graph={graph} animate={animate} />);
  await runFramesUntilIdle();
  expect(edges()).toEqual(original);
});
it.each([
  { zoom: 0.02, tolerance: undefined, coarser: true },
  { zoom: 1, tolerance: undefined, coarser: false },
  { zoom: 0.02, tolerance: 0.5, coarser: false },
])('smooths a moving edge no finer than zoom $zoom shows, unless given tolerance $tolerance', async ({ zoom, tolerance, coarser }) => {
  const graph = new Graph();
  for (const id of ['a', 'b', 'c']) graph.addNode(id);
  graph.addEdge('a', 'b'); graph.addEdge('a', 'c');
  tree = await mount(<DagrCanvas graph={graph} config={{ defaultNodeSize: { width: 400, height: 40 } }}
    animate fit={false} cameraLimits={false} edgePath={{ style: 'smooth', tolerance }} />);
  await runFramesUntilIdle();
  const renderer = lastRenderer();
  renderer.camera.setZoom(zoom);
  await flush(() => { graph.addNode('d'); graph.addEdge('a', 'd'); });
  await runFramesUntilIdle();
  const [moving, settled] = renderer.setEdges.mock.calls.slice(-2).map((call) => (call[1] as SceneEdge[])[0]!.points);
  if (coarser) expect(moving!.length).toBeLessThan(settled!.length);
  else expect(moving!.length).toBe(settled!.length);
  expect(settled).toEqual(shapeEdgePath([settled![0]!, settled!.at(-1)!], { style: 'smooth' }));
});
it.each([
  { gap: 100, shaped: true },
  { gap: 5000, shaped: false },
])('shapes a moving edge $gap world units out of view: $shaped, and the settled one always', async ({ gap, shaped }) => {
  const graph = new Graph();
  for (const id of ['a', 'b', 'c']) graph.addNode(id);
  graph.addEdge('a', 'b'); graph.addEdge('a', 'c');
  tree = await mount(<DagrCanvas graph={graph} config={{ defaultNodeSize: { width: 400, height: 40 } }}
    animate fit={false} cameraLimits={false} edgePath={{ style: 'smooth' }} />);
  await runFramesUntilIdle();
  const renderer = lastRenderer();
  const camera = renderer.camera;
  camera.setZoom(1);
  const right = Math.max(...(renderer.setEdges.mock.lastCall![1] as SceneEdge[]).flatMap((edge) => edge.points.map((p) => p.x)));
  camera.setCenter({ x: right + gap + camera.frame.width / 2, y: 0 });
  await flush(() => { graph.addNode('d'); graph.addEdge('a', 'd'); });
  await runFramesUntilIdle();
  const [moving, settled] = renderer.setEdges.mock.calls.slice(-2).map((call) => (call[1] as SceneEdge[])[0]!.points);
  if (shaped) expect(moving!.length).toBe(settled!.length);
  else expect(moving!.length).toBe(2);
  expect(settled!.length).toBeGreaterThan(2);
});
