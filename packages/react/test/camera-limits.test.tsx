// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Graph } from '@prnt/dagr-graph';
vi.mock('@prnt/dagr-render', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  ...(await import('./fake-render.js')),
}));
import { DagrCanvas } from '../src/DagrCanvas.js';
import type { DagrCanvasProps } from '../src/DagrCanvas.js';
import { lastRenderer, resetFakes } from './fake-render.js';
import { installFrameQueue, runFramesUntilIdle } from './frames.js';
import { flush, mount } from './mount.js';
import type { Mounted } from './mount.js';
import { installResizeObserver, resizeTo } from './resize.js';
let tree: Mounted | null = null;
beforeEach(() => { resetFakes(); installFrameQueue(); installResizeObserver(); });
afterEach(async () => { await tree?.unmount(); tree = null; vi.unstubAllGlobals(); });
const config = { defaultNodeSize: { width: 200, height: 100 } };
function graphOfTwo() {
  const graph = new Graph(); graph.addNode('a'); graph.addNode('b'); graph.addEdge('a', 'b'); return graph;
}
describe('default canvas camera limits', () => {
  it.each([false, true])('tracks edits, groups, resizing and empty content with animate=%s', async (animate) => {
    const graph = graphOfTwo();
    tree = await mount(<DagrCanvas graph={graph} config={config} animate={animate} />);
    await flush(() => resizeTo(800, 600));
    await runFramesUntilIdle();
    const camera = lastRenderer().camera;
    expect(camera.minZoom).toBeGreaterThan(0.1);
    expect(camera.maxZoom).toBeCloseTo(3.6);
    const min = camera.minZoom;
    await tree.rerender(<DagrCanvas graph={graph} config={config} animate={animate} groups={[{id:'boundary',nodeIds:['a','b'],padding:200}]} />);
    await runFramesUntilIdle();
    expect(camera.minZoom).toBeLessThan(min);
    await tree.rerender(<DagrCanvas graph={graph} config={config} animate={animate} />);
    await flush(() => graph.batch(() => { graph.addNode('c'); graph.addEdge('b','c'); }));
    await runFramesUntilIdle();
    expect(camera.minZoom).toBeLessThan(min);
    await flush(() => resizeTo(400, 300));
    expect(camera.maxZoom).toBeCloseTo(1.8);
    camera.setZoom(1e-6);
    camera.panByScreen(1e9, 1e9);
    expect(Math.abs(camera.center.x)).toBeLessThan(1e4);
    await flush(() => graph.batch(() => { for (const id of ['a','b','c']) graph.removeNode(id); }));
    await runFramesUntilIdle();
    expect(camera.minZoom).toBe(Number.MIN_VALUE);
    expect(camera.maxZoom).toBe(Number.MAX_VALUE);
  });

  it.each([false, true])('waits for a node before framing an empty graph with animate=%s', async (animate) => {
    const graph = new Graph();
    const onError = vi.fn();
    tree = await mount(<DagrCanvas graph={graph} config={config} animate={animate} onError={onError} />);
    await flush(() => resizeTo(800, 600));
    await runFramesUntilIdle();
    const { camera } = lastRenderer();
    expect(camera.fitBounds).not.toHaveBeenCalled();
    await flush(() => graph.batch(() => { graph.addNode('a'); graph.addNode('b'); graph.addEdge('a', 'b'); }));
    await runFramesUntilIdle();
    expect(onError).not.toHaveBeenCalled();
    expect(camera.fitBounds).toHaveBeenCalledTimes(1);
    expect(camera.maxZoom).toBeCloseTo(3.6);
  });

  it('reports no box for an emptied graph, and a whole one once it is refilled', async () => {
    const graph = graphOfTwo();
    const onError = vi.fn();
    const widths: (number | null)[] = [];
    tree = await mount(
      <DagrCanvas graph={graph} config={config} animate onError={onError}
        onFrame={({ bounds }) => widths.push(bounds && bounds.maxX - bounds.minX)} />,
    );
    await flush(() => resizeTo(800, 600));
    await runFramesUntilIdle();
    await flush(() => graph.batch(() => { graph.removeNode('a'); graph.removeNode('b'); }));
    await runFramesUntilIdle();
    expect(widths.at(-1)).toBeNull();
    widths.length = 0;
    await flush(() => { graph.addNode('c'); });
    await runFramesUntilIdle();
    expect(onError).not.toHaveBeenCalled();
    expect(widths.filter((width) => width !== null && width !== 200)).toEqual([]);
    expect(widths.at(-1)).toBe(200);
    expect(lastRenderer().camera.maxZoom).toBeCloseTo(3.6);
  });

  it.each([false, true])('waits for a box with an area when nodes are laid out with no size, animate=%s', async (animate) => {
    const graph = graphOfTwo();
    const onError = vi.fn();
    const onFrame: NonNullable<DagrCanvasProps['onFrame']> = ({ bounds }, { camera }) => {
      if (bounds !== null) camera.fitBounds(bounds);
    };
    const props = { graph, animate, onError, onFrame };
    const unsized = { defaultNodeSize: { width: 0, height: 0 } };
    tree = await mount(<DagrCanvas {...props} config={unsized} />);
    await flush(() => resizeTo(800, 600));
    await runFramesUntilIdle();
    const { camera } = lastRenderer();
    expect(camera.fitBounds).not.toHaveBeenCalled();
    await flush(() => graph.batch(() => { graph.addNode('c'); graph.addEdge('b', 'c'); }));
    await runFramesUntilIdle();
    expect(camera.fitBounds).not.toHaveBeenCalled();
    await tree.rerender(<DagrCanvas {...props} config={config} />);
    await runFramesUntilIdle();
    expect(onError).not.toHaveBeenCalled();
    expect(camera.fitBounds).toHaveBeenCalled();
    expect(camera.maxZoom).toBeCloseTo(3.6);
    expect(camera.zoom).toBe(camera.minZoom);
    await tree.rerender(<DagrCanvas {...props} config={unsized} />);
    await runFramesUntilIdle();
    expect(onError).not.toHaveBeenCalled();
    expect(camera.maxZoom).toBe(Number.MAX_VALUE);
  });

  it.each([false, true])('fits once, and stays there, when nodes with no size are given one, animate=%s', async (animate) => {
    const onError = vi.fn();
    const props = { graph: graphOfTwo(), animate, onError };
    tree = await mount(<DagrCanvas {...props} config={{ defaultNodeSize: { width: 0, height: 0 } }} />);
    await flush(() => resizeTo(800, 600));
    await runFramesUntilIdle();
    await tree.rerender(<DagrCanvas {...props} config={config} />);
    await runFramesUntilIdle();
    const { camera } = lastRenderer();
    expect(onError).not.toHaveBeenCalled();
    expect(camera.fitBounds).toHaveBeenCalledTimes(1);
    expect(camera.zoom).toBe(camera.minZoom);
  });

  it.each([false, true])('draws the sized nodes and leaves out one with no size, animate=%s', async (animate) => {
    const onError = vi.fn();
    const sizes = { nodeSize: ({ id }: { id: string }) => ({ width: id === 'a' ? 0 : 200, height: 100 }) };
    tree = await mount(<DagrCanvas graph={graphOfTwo()} config={sizes} animate={animate} onError={onError} />);
    await flush(() => resizeTo(800, 600));
    await runFramesUntilIdle();
    expect(onError).not.toHaveBeenCalled();
    expect(lastRenderer().setNodes).toHaveBeenLastCalledWith([expect.objectContaining({ id: 'b' })]);
  });

  it.each([false, true])('frames a padded group around nodes with no size, animate=%s', async (animate) => {
    const graph = graphOfTwo();
    const onError = vi.fn();
    tree = await mount(
      <DagrCanvas graph={graph} config={{ defaultNodeSize: { width: 0, height: 0 } }} animate={animate}
        onError={onError} groups={[{ id: 'boundary', nodeIds: ['a', 'b'], padding: 20 }]} />,
    );
    await flush(() => resizeTo(800, 600));
    await runFramesUntilIdle();
    await flush(() => graph.batch(() => { graph.addNode('c'); graph.addEdge('b', 'c'); }));
    await runFramesUntilIdle();
    const { camera } = lastRenderer();
    expect(onError).not.toHaveBeenCalled();
    expect(camera.fitBounds).toHaveBeenCalledTimes(1);
    expect(camera.maxZoom).toBeLessThan(Number.MAX_VALUE);
  });

  it('offers an explicit opt-out and re-enables bounds on demand', async () => {
    const graph = graphOfTwo();
    tree = await mount(<DagrCanvas graph={graph} config={config} cameraLimits={false} fit={false} />);
    await flush(() => resizeTo(800, 600));
    const camera = lastRenderer().camera;
    camera.setZoom(100);
    camera.setCenter({x:1e6,y:1e6});
    expect(camera.zoom).toBe(100);
    await tree.rerender(<DagrCanvas graph={graph} config={config} />);
    expect(camera.zoom).toBeCloseTo(3.6);
    expect(Math.abs(camera.center.x)).toBeLessThan(1e4);
    await tree.rerender(<DagrCanvas graph={graph} config={config} cameraLimits={false} />);
    expect(camera.maxZoom).toBe(Number.MAX_VALUE);
  });
});
