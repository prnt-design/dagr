/**
 * A stand-in for the two things in `@prnt/dagr-render` that need a device, so a
 * component test can run without a GPU.
 *
 * A NON-TEST helper. It replaces `createRenderer` and `createHtmlOverlay` and
 * NOTHING ELSE: the mock spreads this file over the real module, so every other
 * export a component reaches for is the real one. M5.3a is why that distinction
 * matters. `<DagrCanvas animate>` drives `createSceneMotion` and
 * `createMotionLoop`, neither of which touches a device, and faking them too
 * would leave a component test asserting that the component calls an API rather
 * than that a node ends up halfway to where it is going.
 *
 * **What that buys and what it costs, stated rather than assumed.** It buys the
 * only thing these tests are about: which calls `DagrCanvas` makes, in what
 * order, with what arguments, and whether it takes them all back on unmount.
 * None of that needs a device, and jsdom cannot provide one. What it costs is
 * that the renderer and the overlay are not exercised at all here: a real
 * `createHtmlOverlay` refuses a parent that is not positioned, a real `resize`
 * refuses a zero viewport, and neither refusal happens on its own against this
 * file. `@prnt/dagr-render`'s own suite covers both, and the two places where this
 * package has to hold up its end of those contracts are asserted directly
 * instead: the container's `position`, and the zero-size viewport guard.
 *
 * ONE HAZARD COMES WITH THE SPREAD: this file's own helpers (`built`,
 * `resetFakes`, `lastRenderer`, `lastOverlay`) land on the mocked module's
 * surface too, so a `@prnt/dagr-render` export that ever takes one of those names
 * would be shadowed here and nowhere else. Nothing in `src/` reaches for them,
 * and the alternative is a pick list that has to be updated every time the
 * component imports something new, which is the failure that is harder to
 * notice.
 *
 * What IS simulated is the SHAPE of those failures rather than their cause.
 * `built.overlayFailure` makes `createHtmlOverlay` throw, because what happens
 * to the renderer when it does is this package's problem and not the
 * overlay's: the renderer already holds a device context at that point and
 * nothing else is left that could take it back.
 */

import { vi } from 'vitest';
import { Camera2D } from '../../render/src/camera.js';
import { requireCornerRadius } from '../../render/src/sdf.js';
import type { Mock } from 'vitest';
import type {
  HtmlOverlay,
  HtmlOverlayOptions,
  OverlayEntry,
  OverlayEntryInit,
  Renderer,
  RendererOptions,
  SceneNode,
} from '@prnt/dagr-render';

/** Real projection for annotation tests, with an observable camera-fit call. */
export interface FakeCamera extends Camera2D {
  readonly fitBounds: Mock<Camera2D['fitBounds']>;
}

/** Every renderer method, recorded. */
export interface FakeRenderer {
  readonly camera: FakeCamera;
  readonly setNodes: Mock<(nodes: readonly unknown[]) => void>;
  readonly setEdges: Mock<(groupId: string, edges: readonly unknown[]) => void>;
  readonly resize: Mock<(viewport: unknown) => void>;
  readonly render: Mock<() => void>;
  readonly pickNode: Mock<(pointer: { readonly x: number; readonly y: number }) => Promise<string | null>>;
  readonly dispose: Mock<() => void>;
  /** The options it was built with, which is where the edge groups are named. */
  readonly options: RendererOptions;
}

/** Every overlay method, recorded, plus the entries still registered. */
export interface FakeOverlay {
  readonly add: Mock<(init: OverlayEntryInit) => OverlayEntry>;
  readonly sync: Mock<() => void>;
  readonly dispose: Mock<() => void>;
  readonly entries: FakeEntry[];
  readonly options: HtmlOverlayOptions;
}

/** One registered entry, and whether it is still registered. */
export interface FakeEntry {
  readonly init: OverlayEntryInit;
  placement: OverlayEntryInit['placement'];
  removed: boolean;
}

/** Everything the fake has been asked to build this test, in creation order. */
export const built: {
  renderers: FakeRenderer[];
  overlays: FakeOverlay[];
  /** Set to reject the next `createRenderer`, for the failure path. */
  rendererFailure: Error | null;
  /** Set to make the next `createHtmlOverlay` throw, as a static parent does. */
  overlayFailure: Error | null;
  /** Set to leave the next `createRenderer` pending, for the unmount-mid-flight path. */
  hold: boolean;
  /** Settles the held promise. Set by `createRenderer` while `hold` is true. */
  release: (() => void) | null;
} = {
  renderers: [],
  overlays: [],
  rendererFailure: null,
  overlayFailure: null,
  hold: false,
  release: null,
};

/** Clears the record between tests. Call it from `beforeEach`. */
export function resetFakes(): void {
  built.renderers = [];
  built.overlays = [];
  built.rendererFailure = null;
  built.overlayFailure = null;
  built.hold = false;
  built.release = null;
}

/** The most recent renderer, which is the one a single-mount test means. */
export function lastRenderer(): FakeRenderer {
  const last = built.renderers.at(-1);
  if (last === undefined) throw new Error('no renderer was created');
  return last;
}

/** The most recent overlay, which is the one a single-mount test means. */
export function lastOverlay(): FakeOverlay {
  const last = built.overlays.at(-1);
  if (last === undefined) throw new Error('no overlay was created');
  return last;
}

export function createRenderer(options: RendererOptions): Promise<Renderer> {
  const camera = new Camera2D({ viewport: { width: 800, height: 600, devicePixelRatio: 1 } });
  const fake: FakeRenderer = {
    camera: Object.assign(camera, { fitBounds: vi.fn(camera.fitBounds.bind(camera)) }),
    setNodes: vi.fn((nodes) => {
      for (const { id, size, shape, cornerRadius = 0 } of nodes as readonly SceneNode[]) {
        requireCornerRadius(shape === 'circle' ? 0 : cornerRadius, size, `${id}.cornerRadius`, `${id}.size`);
      }
    }),
    setEdges: vi.fn(),
    resize: vi.fn((viewport) => camera.setViewport(viewport as Parameters<Camera2D['setViewport']>[0])),
    render: vi.fn(),
    pickNode: vi.fn(() => Promise.resolve(null)),
    dispose: vi.fn(),
    options,
  };
  built.renderers.push(fake);

  const failure = built.rendererFailure;
  if (failure !== null) return Promise.reject(failure);

  // The renderer is cast rather than implemented: `Renderer.camera` is a
  // `Camera2D`, a class with `#private` fields, so nothing outside that file
  // can be one. The cast is the honest version of that fact and it is here,
  // once, rather than at every call site in the tests.
  const renderer = fake as unknown as Renderer;

  if (!built.hold) return Promise.resolve(renderer);
  return new Promise<Renderer>((resolve) => {
    built.release = () => {
      resolve(renderer);
    };
  });
}

export function createHtmlOverlay(options: HtmlOverlayOptions): HtmlOverlay {
  if (built.overlayFailure !== null) throw built.overlayFailure;
  const entries: FakeEntry[] = [];
  const fake: FakeOverlay = {
    add: vi.fn((init: OverlayEntryInit): OverlayEntry => {
      const entry: FakeEntry = { init, placement: init.placement, removed: false };
      entries.push(entry);
      return {
        place(placement): void {
          entry.placement = placement;
        },
        remove(): void {
          entry.removed = true;
        },
      };
    }),
    sync: vi.fn(),
    dispose: vi.fn(),
    entries,
    options,
  };
  built.overlays.push(fake);
  return fake as unknown as HtmlOverlay;
}
