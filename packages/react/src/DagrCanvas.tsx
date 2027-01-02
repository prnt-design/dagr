/**
 * A graph on a canvas: the component this package exists for.
 *
 * It is the first thing in the workspace that closes the loop. `@prnt/dagr-graph`
 * holds the model, `@prnt/dagr-layout` says where everything goes, `@prnt/dagr-render`
 * draws what it is handed, and until now the code joining those three was
 * `@dagr/campaign-stage`: a private package, written for one dataset, that
 * every host had to copy to draw anything else. `<DagrCanvas>` is that wiring
 * with the campaign taken out of it.
 *
 * **The graph prop is controlled, and controlled here means watched.** An edit
 * reaches the canvas whether it arrives as a new `Graph` on the prop or as a
 * mutation of the one already there, because `useDagr` subscribes to the graph
 * itself. See that file for the one window this leaves open and for the two
 * ways of closing it that cost more than it does.
 *
 * **Three props are read once, at construction, and never again**:
 * `clearColor`, `sceneStyle` and `edgeStyle`. The renderer takes them when it
 * is built, its edge groups are declared at construction in draw order, and
 * rebuilding a device context because a colour changed would drop every
 * instance handle in the scene to honour a prop that nobody animates. A caller
 * who does want to animate one holds the renderer, through `useDagrCanvas`, and
 * `setEdgeStyle` is on it.
 *
 * **The camera fits once, then preserves exploration within content limits.**
 * The default limits update on resize and edits, clamping only when needed.
 * Set `cameraLimits={false}` to manage an unrestricted camera.
 * The first frame that
 * has both a layout and a viewport frames the graph; nothing refits after that,
 * and `fit={false}` skips even the first. Refitting on every edit would be a
 * camera that jumps whenever the graph changes, which is the instability the
 * whole M3 milestone exists to keep out of the layout, reintroduced one level
 * up where no stability metric would ever see it. An animated demo that refits
 * every frame would look impressive and would hide the thing it exists to show,
 * because a drawing that stays put while the camera moves is indistinguishable
 * from a drawing that moves. A caller who does want a following camera has the
 * sprung box on every {@link DagrCanvasProps.onFrame}, and `fitBounds` on it is
 * their line of code.
 *
 * **`animate` is a prop, and the scheduler option is why that is not a fork.**
 * M5.3a asked whether animation should be a prop or a hook. It is a prop, because
 * this component already owns all four things a hook would have to hand back
 * out: the coalesced frame, the renderer, the scene conversions, and the
 * `LayoutDelta` `useDagr` now reports. A hook would make the common caller
 * rewire what is already wired here. What keeps that from foreclosing the other
 * shape is `createMotionLoop`'s scheduler option: a caller who owns their own
 * frame leaves `animate` off, takes the renderer and the layout off
 * `useDagrCanvas`, and drives `createSceneMotion` from their own loop, which is
 * the worked example in the render docs. The component hands the loop ITS OWN
 * `requestDraw`, so there is one frame budget here rather than two.
 *
 * **Nothing springs on the first layout.** A scene motion built from a result
 * has no history to come from, so the first drawing is seeded at rest and drawn
 * where the layout put it. Only an edit glides.
 *
 * **The holder has no size of its own.** The canvas fills it and the renderer
 * is told what the holder measures, so a `<DagrCanvas>` in a container with no
 * height measures zero, draws nothing and says nothing about it. Give it a
 * height, through `style` or `className`, the way any other layout-filling
 * component needs one.
 *
 * **Children do not render until the renderer, the overlay and the layout all
 * exist.** `<Html>` and anything else reading `useDagrCanvas` would otherwise
 * have to handle a half-built canvas, and a nullable field on the handle
 * pushes that check into every consumer forever. A device takes a moment to
 * arrive and there is nothing to draw over until it has, so a caller who wants
 * a spinner in the meantime renders one OUTSIDE the canvas rather than in it.
 */

import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactElement, ReactNode, Ref } from 'react';
import type { Graph } from '@prnt/dagr-graph';
import type { LayoutConfig, LayoutDelta, LayoutResult } from '@prnt/dagr-layout';
import {
  createNodeGroupLayer, nodeGroupBounds, createHtmlOverlay,
  canvasPoint, createPinchGesture, createMotionLoop, createRenderer, createRichNodes, createSceneMotion, fitZoom,
  keyCommand, shapeEdgePath, visualViewportInset, wheelZoomFactor,
} from '@prnt/dagr-render';
import type {
  Camera2D,
  EdgePathOptions,
  FrameInset,
  FrameScheduler,
  HtmlOverlay,
  MotionLoop,
  Renderer,
  RibbonStyle,
  RichNodes,
  RichNodeTier,
  SceneEdge,
  SceneEdgeGroup,
  SceneMotion,
  NodeGroup,
  NodeGroupLayer,
  ContextLostInfo,
  SceneMotionFrame,
  SceneMotionOptions,
  SceneNode,
  SceneStyle,
  WorldBounds,
} from '@prnt/dagr-render';
import { toMotionDelta, toMotionRoster } from './animation.js';
import { createSplitRetarget } from './split-retarget.js';
import type { SplitRetarget } from './split-retarget.js';
import { startCameraFlight } from './camera-flight.js';
import type { CameraFlight, CameraTarget } from './camera-flight.js';
import { DagrCanvasContext, FollowNodeContext } from './canvas-context.js';
import type { DagrCanvasApi, DagrCanvasHandle, FitOptions, FocusNodeOptions, FollowNode } from './canvas-context.js';
import { createEdgeHitIndex } from './edge-hit.js';
import type { EdgeHitIndex } from './edge-hit.js';
import type { GraphHit } from './interaction.js';
import { createNodeHitIndex } from './node-hit.js';
import { createPickedNodeHitProvider } from './picked-hit.js';
import type { PickedNodeHitProvider } from './picked-hit.js';
import { createTierFeed } from './tier-feed.js';
import type { TierFeed } from './tier-feed.js';
import type { NodeHitIndex } from './node-hit.js';
import { useGraphInteraction } from './use-graph-interaction.js';
import { toSceneEdges, toSceneNodes, toWorldBounds } from './scene.js';
import type { EdgeColorOf, NodeAppearanceOf } from './scene.js';
import { useDagr } from './use-dagr.js';

/**
 * The one edge group this component declares.
 *
 * One group, because a group is a draw call with its own material and the
 * component has no way to know what a caller would want to separate. A caller
 * who needs two holds the renderer and calls `setEdges` on a group of their
 * own, which is why the id is exported rather than hidden: theirs must not
 * collide with this one.
 */
export const DEFAULT_EDGE_GROUP_ID = 'dagr-edges';

/** Screen-space slack for a node hit: a finger covers ~44 CSS pixels, a mouse is exact to a few. */
const TOUCH_HIT_PIXELS = 22;
const POINTER_HIT_PIXELS = 4;

/** The zoom a flight will settle on, so its centre is worked out at that zoom and not at one the camera refuses. */
function clampZoom(camera: Renderer['camera'], zoom: number): number {
  return Math.min(camera.maxZoom, Math.max(camera.minZoom, zoom));
}

const INSET_SIDES = ['top', 'right', 'bottom', 'left'] as const;

/** The larger inset on each side, keeping `inset`'s own value where `extra` adds nothing. */
function widestInset(inset: FrameInset, extra: FrameInset): FrameInset {
  const side = (key: (typeof INSET_SIDES)[number]): number | undefined => {
    const own = inset[key];
    const more = extra[key] ?? 0;
    return more > 0 && !(own !== undefined && Number.isFinite(own) && own >= more) ? more : own;
  };
  return { top: side('top'), right: side('right'), bottom: side('bottom'), left: side('left') };
}

/** Whether `element` handles the wheel itself: an editor or something that scrolls. */
function scrollsItself(element: Element, host: Element): boolean {
  for (let node: Element | null = element; node !== null && node !== host; node = node.parentElement) {
    if (node.matches('textarea, [data-dagr-no-zoom], [contenteditable]:not([contenteditable="false"])')) return true;
    const style = getComputedStyle(node);
    if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight) return true;
  }
  return false;
}

/** Whether the unlabelled-navigation warning has been shown in this page. */
let warnedUnlabelled = false;

/** A plain undashed ribbon, thin enough to read at any zoom the fit produces. */
const DEFAULT_EDGE_STYLE: RibbonStyle = { halfWidthPixels: 1 };

/**
 * The handle the motion loop's frame is requested under.
 *
 * The loop takes its scheduler's handle back opaquely, so this only has to be
 * something the `cancel` below can recognise. It is a module constant rather
 * than a counter because there is at most one loop frame outstanding: the
 * component coalesces every reason to draw into one `requestAnimationFrame`,
 * which is the whole reason the loop was given this scheduler.
 */
const LOOP_FRAME = Symbol('dagr-canvas-loop-frame');

/** What `<DagrCanvas>` takes. */
export interface DagrCanvasBaseProps {
  /** Visual boundaries around explicit member IDs. Does not constrain layout or enforce security. */
  readonly groups?: readonly NodeGroup[] | undefined;

  /** The graph to draw. Watched, so an in-place edit redraws. */
  readonly graph: Graph;

  /** The layout configuration. Compared by value; see `useDagr`. */
  readonly config?: LayoutConfig | undefined;

  /**
   * What each node looks like, by id. Compared by IDENTITY, so memoise it.
   *
   * Identity is the only comparison available for a function and it is also the
   * right one: a new appearance callback means a new picture, and there is no
   * way to tell one from an identical one re-created by a render. A caller who
   * passes an unmemoised arrow rebuilds the scene array on every render of the
   * host, which is O(nodes) and one `setNodes`, not a redraw of the device.
   */
  readonly nodeAppearance?: NodeAppearanceOf | undefined;

  /** What colour each edge is, by id. Compared by identity, as above. */
  readonly edgeColor?: EdgeColorOf | undefined;

  /** The three uniforms every node shares. Read once, at construction. */
  readonly sceneStyle?: SceneStyle | undefined;

  /** The canvas background, as `0xRRGGBB`. Read once, at construction. */
  readonly clearColor?: number | undefined;

  /** How the edge ribbons are drawn. Read once, at construction. */
  readonly edgeStyle?: RibbonStyle | undefined;

  /** Visual route shaping, updated live and applied after animation. Default polyline. */
  readonly edgePath?: EdgePathOptions | undefined;

  /**
   * Whether an edit glides to its new layout instead of cutting to it, and how
   * it should feel. Default false.
   *
   * `true` takes `@prnt/dagr-render`'s default half-life and rest tolerance; an
   * object sets either, and setting either is also a way of saying yes. The
   * object is compared BY VALUE, like `config`, because a caller writes it as
   * a literal in their JSX and comparing by identity would rebuild the springs
   * on every render of the host application.
   *
   * Off by default. A drawing that starts springing under a caller who did not
   * ask is not a default this component gets to choose for them, and the whole
   * of the opt-in is one word.
   */
  readonly animate?: boolean | SceneMotionOptions | undefined;

  /**
   * Called on every animated frame, with the scene as the springs have it and
   * the renderer about to draw it, after `setNodes` and `setEdges` and before
   * `render`.
   *
   * This is where a caller follows the drawing's box, in one line:
   * `if (frame.bounds !== null) renderer.camera.fitBounds(frame.bounds)`. The
   * component fits once and never again (see the file docstring), and the
   * sprung box is how that decision stays the caller's to overrule rather than
   * something they have to rebuild the animation to get at. The renderer comes
   * with it so that line needs no ref: taking it off `useDagrCanvas` in a child
   * would be three components to write `fitBounds` once. Called before the draw
   * so a camera moved here moves on this frame rather than the next.
   *
   * Not called at all when `animate` is off, because then there are no frames
   * to be handed: nothing is moving between layouts.
   */
  readonly onFrame?: ((frame: SceneMotionFrame, renderer: Renderer) => void) | undefined;

  /** Whether to frame the graph on the first drawable frame. Default true. */
  readonly fit?: boolean | undefined;

  /** Constrain zoom to overview/detail and pan to content. Default true. */
  readonly cameraLimits?: boolean | undefined;

  /** The margin the fit leaves, as a fraction of the frame `inset` leaves (the whole canvas without one). Default the camera's. */
  readonly fitPadding?: number | undefined;

  /**
   * CSS pixels off each side of the canvas that something drawn over it
   * covers, such as a toolbar or a drawer. The first fit, `fit()`, `focusNode`
   * and the camera limits frame what is left, by `visibleFrame`'s rules (an
   * inset that would leave too little of an axis is ignored on that axis).
   * Drawing and hit testing still cover the whole canvas. A change keeps a
   * camera at rest and only re-clamps it to the new limits. A `fit()` or
   * `focusNode` flight still under way works its target out again in the new
   * frame and lands when it would have, so one started in the same handler as
   * the change ends in the right place. One that lands at once (`durationMs: 0`,
   * or under reduced motion) has nothing to retarget, so to work for everyone
   * call it after the new inset has rendered. The same holds when the canvas
   * resizes. Default none.
   *
   * The canvas also leaves out what the visual viewport hides of it beyond
   * the layout viewport, such as a software keyboard over the bottom of the
   * page, by `visualViewportInset`'s rules, taking the larger of that and
   * this inset on each side. That too keeps the camera, and the page's own
   * pinch-zoom takes nothing off.
   */
  readonly inset?: FrameInset | undefined;

  /**
   * Built-in navigation: wheel and pinch zoom anchored under the cursor, drag
   * to pan, and keyboard control when the canvas has focus (arrows pan, `+`/`-`
   * and Up/Down zoom, `0`/Home fit). Always inside the camera limits. Default
   * false, because a canvas that starts capturing the wheel under a caller who
   * did not ask would trap page scroll.
   */
  readonly navigation?: boolean | undefined;

  /** Accessible name for the canvas region. Only applied when `navigation` is on. */
  readonly label?: string | undefined;

  /**
   * A node was clicked, or activated with Enter/Space on a focused tier element
   * carrying `data-dagr-node-id` (set automatically on every `nodeTiers`
   * element). Hit testing is exact against the node silhouettes on screen.
   */
  readonly onNodeClick?: ((nodeId: string) => void) | undefined;

  /** The node under the pointer changed; `null` when it left every node. */
  readonly onNodeHover?: ((nodeId: string | null) => void) | undefined;

  /** A click that landed on empty canvas. */
  readonly onBackgroundClick?: (() => void) | undefined;

  /**
   * An edge was clicked: press and release on the same edge, on no node.
   * Edges are tested on the CPU against the centrelines as drawn, within half
   * the ribbon's width plus the pointer's slack, in either `hitTesting` mode.
   * Without this or `onEdgeHover`, edges are not hit targets and a click on
   * one is a background click.
   */
  readonly onEdgeClick?: ((edgeId: string) => void) | undefined;

  /** The edge under the pointer changed; `null` when it left every edge or a node covers it. */
  readonly onEdgeHover?: ((edgeId: string | null) => void) | undefined;

  /**
   * How a mouse finds the node under it. Default `'cpu'`: an index of the node
   * silhouettes, exact within a few CSS pixels. `'gpu'` asks
   * `Renderer.pickNode` instead, through `createPickedNodeHitProvider`, so a
   * hover or click is answered only once a pick has settled for that point and
   * that drawing. A press on a point that was not hovered first, a release that
   * moved, or a click while nodes glide is ignored, and hover holds its last
   * answer until the pick at a resting pointer settles. Each draw asks the
   * resting pointer again, so while the drawing or the camera moves under it
   * picks run back to back, one at a time, until it rests. Touch and pen always
   * use the CPU index, touch with its fingertip tolerance: a tap has no hover to
   * pick from. Read at event time.
   */
  readonly hitTesting?: 'cpu' | 'gpu' | undefined;

  /**
   * How touch input drives the camera when `navigation` is on. Default
   * `'drag'`: one finger pans, two fingers pinch (`touch-action: none`, so the
   * canvas owns every touch and the page cannot scroll from it). `'two-finger'`
   * leaves one-finger swipes to the page (`touch-action: pan-x pan-y`) and
   * moves the camera only with two fingers, the right choice for a canvas
   * embedded in a scrolling page. The browser may still claim a two-finger
   * gesture that starts as a scroll; pinch recognition is therefore only
   * guaranteed when both fingers land before either moves.
   */
  readonly touchNavigation?: 'drag' | 'two-finger' | undefined;

  /**
   * Caps the device pixel ratio the canvas renders at. Unset by default (the
   * display's ratio). A lower cap shrinks the drawing buffer at the cost of
   * sharpness; whether that saves time depends on the GPU, and no phone has
   * been measured. Applied on every resize, and the
   * canvas also resizes when the browser's ratio changes (zoom, moving between
   * monitors).
   */
  readonly maxPixelRatio?: number | undefined;

  /**
   * Called when the GPU device or context is lost after drawing began (a driver
   * reset, a GPU process crash, a mobile tab whose GPU memory was reclaimed).
   * The canvas then rebuilds its renderer on its own, up to three times in ten
   * seconds, and after that reports the failure through `onError`. A rebuilt
   * canvas starts from a fresh camera fit.
   */
  readonly onContextLost?: ((info: ContextLostInfo) => void) | undefined;

  /**
   * Shown in place of `children` when the renderer cannot be built, keeps
   * failing or refuses a drawing, or the layout fails, instead of throwing to
   * the nearest error boundary. `onError` still fires. After a failed layout or
   * a refused drawing the children come back once a later change succeeds.
   * Without it a failure is thrown, as before. Use it for a list or static
   * alternative; see `detectBackendSupport()` to choose one up front.
   */
  readonly fallback?: ReactNode | undefined;

  /** Receives the camera API ({@link DagrCanvasApi}) once the canvas is mounted. */
  readonly apiRef?: Ref<DagrCanvasApi> | undefined;

  /** Passed to the element that holds the canvas and the overlay. */
  readonly className?: string | undefined;

  /** Merged into the holder's style. `position` is this component's. */
  readonly style?: CSSProperties | undefined;

  /** Rendered once the canvas is ready, inside its context. */
  readonly children?: ReactNode | undefined;

  /**
   * Called with the layout now on screen, what changed to reach it, and the
   * drawing that change is a difference FROM.
   *
   * The delta is here because the numbers a consumer wants to SHOW about
   * incremental layout are in it and nowhere else: how many nodes moved, how
   * many did not, how much of the drawing an edit disturbed. Calling `useDagr`
   * a second time to reach them would lay the graph out twice.
   *
   * **CALLED ONCE PER COMMIT, NOT ONCE PER LAYOUT, WHICH IS WHY `from` IS HERE
   * TOO.** React renders the latest snapshot of an external store rather than
   * every one, so two mutating calls in one task are two layouts and one call
   * to this. The `delta` you are handed is then measured from `from`, which is
   * a drawing you never saw, and a consumer counting "nodes moved by this edit"
   * off it would count the last hop only. The fourth argument, `continues`,
   * is true only when `from` is the last successful layout committed by this
   * canvas. It is false on a cold run, after a failed layout, or when React
   * skipped an intermediate layout. This works with animation on or off and
   * does not mean the GPU has finished drawing. Count delta changes only when
   * it is true. `graph.batch` avoids skipped intermediate layouts.
   *
   * `delta` and `from` are both `null` for a run that was cold and had nothing
   * to be a difference from. See `DagrLayoutState.delta`.
   *
   * **REPORTED FROM AN EFFECT, SO THE COLD RUN REACHES YOU ON THE FIRST
   * COMMIT**, before any effect of the component that rendered this one: React
   * flushes a child's passive effects before its parent's. A parent that resets
   * per-graph state in its own `[graph]` effect therefore resets it AFTER this
   * has already reported, and will throw away what it was just told. Reset
   * whatever the cold run does not set for you, and nothing it does.
   */
  readonly onLayout?:
    | ((result: LayoutResult, delta: LayoutDelta | null, from: LayoutResult | null, continues: boolean) => void)
    | undefined;

  /**
   * Called instead of throwing, for a layout that failed, a device that never
   * arrived, or nodes or edges the renderer refused to draw.
   *
   * Without it the failure is thrown during render, so the nearest React error
   * boundary catches it. That is the default because the alternative for a
   * component that cannot draw is to render an empty box and say nothing, and
   * an empty box is indistinguishable from an empty graph.
   */
  readonly onError?: ((error: unknown) => void) | undefined;
}

/**
 * The pair `nodeTiers` and `nodeData`, typed so the data a tier receives is
 * never a lie. Three legal shapes:
 *
 * - neither: no tiers.
 * - `nodeTiers` alone: tiers over `RichNodeTier<string>`, and `node.data` is the
 *   node id.
 * - `nodeTiers` with `nodeData`: tiers over `RichNodeTier<T>`, where `T` is
 *   whatever `nodeData` returns. `nodeData` is REQUIRED here, so tiers written
 *   for your own data type cannot be handed an id.
 *
 * Level of detail by zoom. Each tier is an HTML presentation of every node,
 * gated by the node's width on screen (`minScreenWidth`/`maxScreenWidth` in
 * CSS pixels, disjoint across tiers). Below the lowest gate the node is just
 * the GPU shape, so a far-out view of thousands of nodes costs no DOM; only
 * nodes in view, up to the overlay's cap, mount elements, and elements are
 * pooled across a pan. `nodeTiers` is compared by identity, so memoise it, and
 * memoise `nodeData` (`useCallback`) so it is not a new function every render.
 * A node whose `nodeData` value is not the same reference as last time is
 * re-rendered.
 */
export type DagrNodeTierProps<T> =
  | { readonly nodeTiers?: undefined; readonly nodeData?: undefined }
  | { readonly nodeTiers: readonly RichNodeTier<string>[]; readonly nodeData?: undefined }
  | {
      readonly nodeTiers: readonly RichNodeTier<T>[];
      readonly nodeData: (nodeId: string) => T;
    };

/** What `<DagrCanvas>` takes. */
export type DagrCanvasProps<T = string> = DagrCanvasBaseProps & DagrNodeTierProps<T>;

/** The renderer and the overlay, which are built together and torn down together. */
interface Stage {
  readonly renderer: Renderer;
  readonly overlay: HtmlOverlay;
  readonly groups: NodeGroupLayer;
}

/** The `animate` prop, normalised, so nothing downstream reads a union. */
interface Animation {
  readonly enabled: boolean;
  readonly options: SceneMotionOptions;
}

const NOT_ANIMATED: Animation = Object.freeze({ enabled: false, options: Object.freeze({}) });

/**
 * Every field of {@link SceneMotionOptions}, so a new one cannot be forgotten
 * in the comparison below.
 *
 * The same guard `use-dagr.ts` puts on `LayoutConfig`, for the same reason and
 * against a worse failure: a field added upstream and not compared here would
 * mean a caller changing it never rebuilds the springs, so the prop would
 * silently stop working with nothing to see. The declaration fails to compile
 * the day `SceneMotionOptions` grows a field this file does not read.
 */
type ComparedAnimationField = 'halfLifeSeconds' | 'restEpsilon';

/** `never` when every option is compared, which is what makes it a check. */
type UncomparedAnimationField = Exclude<keyof SceneMotionOptions, ComparedAnimationField>;

// Fails with "Type 'true' is not assignable to type 'never'" naming the field
// that was added and not compared.
const everyAnimationFieldIsCompared: [UncomparedAnimationField] extends [never] ? true : never =
  true;
void everyAnimationFieldIsCompared;

/** Whether two `animate` props mean the same springs. */
function sameAnimation(a: Animation, b: Animation): boolean {
  return (
    a.enabled === b.enabled &&
    a.options.halfLifeSeconds === b.options.halfLifeSeconds &&
    a.options.restEpsilon === b.options.restEpsilon
  );
}

/**
 * An `Animation` that is stable across renders as long as it keeps meaning the
 * same springs.
 *
 * The same treatment `config` gets in `use-dagr.ts`, and for the same reason:
 * this is a dependency of the effect that builds the motion, so an object
 * literal written in JSX would rebuild the springs, mid-glide, on any render of
 * the host application.
 */
function useStableAnimation(animate: boolean | SceneMotionOptions | undefined): Animation {
  const next: Animation =
    animate === undefined || animate === false
      ? NOT_ANIMATED
      : { enabled: true, options: animate === true ? {} : animate };
  const held = useRef(next);
  if (!sameAnimation(held.current, next)) held.current = next;
  return held.current;
}

/**
 * A frame's worth of nodes, dressed from the layout they came from.
 *
 * The motion reports an id and a centre; everything else a `SceneNode` carries
 * (its size, its shape, its colours) is the layout's and the caller's, so it is
 * looked up by id. A DEPARTING node is why the lookup is a retained map rather
 * than the current scene array: a node removed WHILE IT WAS MOVING is still in
 * the frame until its spring runs down, and it is no longer in the layout that
 * removed it. A node removed while it was standing still is not in the frame at
 * all, because `advance` drops an entry the moment it is departing and not
 * moving, so the common case never reads the map's older half. An id with no
 * dressing at all is skipped rather than drawn from defaults, because a guessed
 * size draws a node the wrong size where skipping draws none.
 *
 * THE ANIMATED PATH IS O(SCENE) PER FRAME, where the delta path is O(change).
 * `motion.ts` refuses to copy a point per node per frame and then this copies a
 * whole node, which is forced rather than chosen: `setNodes` takes whole
 * `SceneNode`s, so a frame's worth of centres has to be dressed into a frame's
 * worth of nodes. It is the same array `setNodes` already walks.
 *
 * SIZES DO NOT SPRING, which is M4.7c's decision and is visible here as the
 * dressing being taken whole from the newest layout: a node that changed size is
 * in the delta as a move, its centre glides, and its box is the new one from the
 * frame the edit landed on. A label that grew measures wider instantly because
 * the text that made it wider changed instantly.
 */
function dressNodes(
  frame: readonly { readonly id: string; readonly center: SceneNode['center'] }[],
  dressing: ReadonlyMap<string, SceneNode>,
): SceneNode[] {
  const drawn: SceneNode[] = [];
  for (const moving of frame) {
    const dressed = dressing.get(moving.id);
    if (dressed !== undefined) drawn.push({ ...dressed, center: moving.center });
  }
  return drawn;
}

/**
 * The smoothing tolerance, in world units, for a frame that the next one
 * replaces: `shapeEdgePath`'s default, or a tenth of a pixel where that is more.
 * Zoomed out, the default is far below a pixel and most of its points are unseen.
 */
function movingTolerance(zoom: number): number {
  return Math.max(0.5, 0.1 / zoom);
}

/**
 * Whether no style can bring this route's path within half a view of what the
 * camera shows. The half view is for a camera that `onFrame` moves before the draw.
 *
 * A path leaves its route's box only when smoothed, and then by at most half its
 * longest segment, which the box's width plus height is never shorter than.
 */
function isFarFromView(points: SceneEdge['points'], view: WorldBounds): boolean {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const { x, y } of points) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  const bulge = (maxX - minX + maxY - minY) / 2;
  const slackX = bulge + (view.maxX - view.minX) / 2;
  const slackY = bulge + (view.maxY - view.minY) / 2;
  return (
    maxX < view.minX - slackX || minX > view.maxX + slackX ||
    maxY < view.minY - slackY || minY > view.maxY + slackY
  );
}

function hasArea(box: WorldBounds): boolean {
  return box.maxX > box.minX && box.maxY > box.minY;
}

/** The nodes the renderer can draw: a layout may give a node no size, which the renderer rejects. */
function drawableNodes(nodes: readonly SceneNode[]): readonly SceneNode[] {
  const drawable = ({ size }: SceneNode): boolean => size.width > 0 && size.height > 0;
  return nodes.every(drawable) ? nodes : nodes.filter(drawable);
}

/** A frame's worth of edges, dressed from the layout they came from. */
function dressEdges(
  frame: readonly { readonly id: string; readonly points: SceneEdge['points'] }[],
  dressing: ReadonlyMap<string, SceneEdge>,
): SceneEdge[] {
  const drawn: SceneEdge[] = [];
  for (const moving of frame) {
    const dressed = dressing.get(moving.id);
    if (dressed !== undefined) drawn.push({ ...dressed, points: moving.points });
  }
  return drawn;
}

export function DagrCanvas<T = string>(props: DagrCanvasProps<T>): ReactElement {
  const { graph, config, children, className, style } = props;
  // `{ config }` rather than a conditional spread: `UseDagrOptions.config` is
  // declared `?: T | undefined`, which is what that declaration is for.
  const layout = useDagr(graph, { config });
  const { result, error } = layout;
  const animation = useStableAnimation(props.animate);

  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<Stage | null>(null);
  const frameRef = useRef<number | null>(null);
  /** Set by the hover effect while it is attached: asks a resting mouse's GPU pick again. */
  const hoverAgainRef = useRef<(() => void) | null>(null);
  const viewportRef = useRef(false);
  const fittedRef = useRef(false);
  const [stage, setStage] = useState<Stage | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  // What the renderer refused to draw. Each is cleared by the next drawing it
  // accepts, unlike `failure`. An animated frame that failed sets both.
  const [nodesRefused, setNodesRefused] = useState<unknown>(null);
  const [edgesRefused, setEdgesRefused] = useState<unknown>(null);
  // Bumped to rebuild the renderer after a lost context.
  const [epoch, setEpoch] = useState(0);
  const lossesRef = useRef<number[]>([]);

  // The animation, all of which lives in refs: the loop's frame runs outside
  // React entirely, and a render between two frames is not a reason to rebuild
  // a spring. `motionRef` being null is also the ONE test for "is this
  // component animating", so the effects below cannot disagree about it.
  const motionRef = useRef<SceneMotion | null>(null);
  const splitRef = useRef<SplitRetarget | null>(null);
  const drawnNodesRef = useRef<readonly SceneNode[]>([]);
  const drawnEdgesRef = useRef<readonly SceneEdge[]>([]);
  const edgeHalfWidthRef = useRef(DEFAULT_EDGE_STYLE.halfWidthPixels);
  const loopRef = useRef<MotionLoop | null>(null);
  const loopFrameRef = useRef<((nowMs: number) => void) | null>(null);
  const dressedNodesRef = useRef(new Map<string, SceneNode>());
  const dressedEdgesRef = useRef(new Map<string, SceneEdge>());
  /**
   * The layout state whose change `splitRef` has already been handed.
   *
   * Compared by identity, which is what makes it work: `useDagr` hands back the
   * same state object until the next layout, so this is "has this delta been
   * applied" without a counter and without reading the delta. A motion that has
   * just been built records the state it was seeded from, so the effect below
   * does not then apply that state's delta on top of a scene that already
   * reflects it.
   */
  const appliedRef = useRef<typeof layout | null>(null);
  // Commit continuity is independent of whether a renderer or animation exists.
  const reportedRef = useRef<LayoutResult | null>(null);
  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  // Read in effects, never in a dependency list. `use-campaign-scene.ts` set
  // this precedent for the same reason: a caller writes these as inline arrows
  // and an effect keyed on one would tear the renderer down and build it again
  // on any re-render that had nothing to do with it.
  const latest = useRef(props);
  latest.current = props;

  const sceneNodes = useMemo(
    () => (result === null ? null : toSceneNodes(result, props.nodeAppearance)),
    [result, props.nodeAppearance],
  );
  const sceneEdges = useMemo(
    () => (result === null ? null : toSceneEdges(result, props.edgeColor)),
    [result, props.edgeColor],
  );
  // The layout gives an empty graph a zero box at the origin, which no camera can frame.
  const bounds = useMemo(
    () => (result === null || result.nodes.size === 0 ? null : toWorldBounds(result.bounds)),
    [result],
  );
  const boundsRef = useRef<WorldBounds | null>(bounds);
  boundsRef.current = bounds;
  const sceneNodesRef = useRef<SceneNode[] | null>(sceneNodes);
  sceneNodesRef.current = sceneNodes;
  const sceneEdgesRef = useRef<SceneEdge[] | null>(sceneEdges);
  sceneEdgesRef.current = sceneEdges;

  /** `moving` is the camera of a frame that the next one replaces, and is left out otherwise. */
  const shapeEdges = useCallback((edges: readonly SceneEdge[], moving?: Camera2D): readonly SceneEdge[] => {
    const options = latest.current.edgePath;
    if (!options) return edges;
    const shape = { ...options, tolerance: options.tolerance ?? (moving && movingTolerance(moving.zoom)) };
    const view = moving?.visibleWorldBounds();
    // Out of view, an edge keeps its route's few points: shaping and uploading
    // the path is most of what a frame costs, and nobody sees it.
    return edges.map((edge) =>
      view !== undefined && isFarFromView(edge.points, view)
        ? edge
        : { ...edge, points: shapeEdgePath(edge.points, shape) },
    );
  }, []);

  const drawEdges = useCallback((renderer: Renderer, edges: readonly SceneEdge[], moving?: Camera2D): void => {
    const drawn = shapeEdges(edges, moving);
    renderer.setEdges(DEFAULT_EDGE_GROUP_ID, drawn);
    drawnEdgesRef.current = drawn;
  }, [shapeEdges]);

  const drawLayoutEdges = useCallback((renderer: Renderer, edges: readonly SceneEdge[]): void => {
    try {
      drawEdges(renderer, edges);
    } catch (cause: unknown) {
      setEdgesRefused(cause);
      return;
    }
    setEdgesRefused(null);
  }, [drawEdges]);

  /** The drawing as the layout has it, which is what a reseat is measured from. */
  const rosterNow = useCallback(
    () => toMotionRoster(
      sceneNodesRef.current ?? [], sceneEdgesRef.current ?? [],
      // Seeded with no area, the box would grow from nothing and its limits would zoom the camera in.
      boundsRef.current !== null && hasArea(boundsRef.current) ? boundsRef.current : null,
    ),
    [],
  );

  /**
   * The rich-node tiers bound to the overlay, or null when no `nodeTiers` prop.
   * Kept in a ref because the animated frame feeds it outside React.
   */
  const richRef = useRef<RichNodes<unknown> | null>(null);

  /**
   * A camera flight in progress, stepped from the coalesced frame below, and
   * how to work its target out again when the frame changes under it.
   */
  const flightRef = useRef<{ readonly flight: CameraFlight; readonly aim: () => CameraTarget } | null>(null);
  /** A two-finger pinch happened in the current touch sequence. */
  const pinchedRef = useRef(false);

  /**
   * The node whose tier element last held focus. A focused card is removed or
   * returned to its pool when it leaves the view or its tier gives way to
   * another, and the browser then drops focus to the body; this lets the next
   * frame put it back on that node's new element, or on the canvas itself when
   * the node has none.
   */
  const focusedNodeRef = useRef<string | null>(null);
  const restoreFocus = useCallback((): void => {
    const id = focusedNodeRef.current;
    const host = hostRef.current;
    if (id === null || host === null) return;
    const active = document.activeElement;
    if (active instanceof Element && active !== document.body && !host.contains(active)) {
      focusedNodeRef.current = null; // the user moved on deliberately
      return;
    }
    const owner = active instanceof Element ? active.closest<HTMLElement>('[data-dagr-node-id]') : null;
    if (owner !== null && owner.dataset.dagrNodeId === id) return;
    const next = Array.from(host.querySelectorAll<HTMLElement>('[data-dagr-node-id]')).find(
      (element) => element.dataset.dagrNodeId === id,
    );
    (next ?? host).focus({ preventScroll: true });
  }, []);

  /** Feeds the tiers, see `tier-feed.ts`. `step` moves only what moved. */
  const feedRef = useRef<TierFeed | null>(null);
  const syncTiers = useCallback((nodes: readonly SceneNode[], mode: 'full' | 'step' = 'full'): void => {
    const feed = feedRef.current;
    if (feed === null) return;
    if (mode === 'full') feed.full(nodes);
    else feed.step(nodes);
  }, []);

  const followersRef = useRef(new Map<string, Set<(bounds: WorldBounds) => void>>());
  const follow = useCallback<FollowNode>((nodeId, place) => {
    const followers = followersRef.current;
    const places = followers.get(nodeId) ?? new Set();
    followers.set(nodeId, places.add(place));
    return () => {
      places.delete(place);
      if (places.size === 0) followers.delete(nodeId);
    };
  }, []);
  const placeFollowers = useCallback((nodes: readonly SceneNode[]): void => {
    const followers = followersRef.current;
    if (followers.size === 0) return;
    for (const { id, center, size } of nodes) {
      const places = followers.get(id);
      if (places === undefined) continue;
      const bounds = {
        minX: center.x - size.width / 2,
        maxX: center.x + size.width / 2,
        minY: center.y - size.height / 2,
        maxY: center.y + size.height / 2,
      };
      for (const place of places) place(bounds);
    }
  }, []);

  const drawLayoutNodes = useCallback((current: Stage, nodes: readonly SceneNode[]): void => {
    try {
      current.renderer.setNodes(drawableNodes(nodes));
    } catch (cause: unknown) {
      setNodesRefused(cause);
      return;
    }
    setNodesRefused(null);
    drawnNodesRef.current = nodes;
    if (latest.current.groups?.length) current.groups.setNodes(nodes);
    syncTiers(nodes);
    placeFollowers(nodes);
  }, [syncTiers, placeFollowers]);

  /**
   * The one queued frame, the only place `requestAnimationFrame` is called, and
   * the function on the canvas handle.
   *
   * A frame can be wanted for two reasons at once: something changed and the
   * canvas should redraw, and the motion loop wants to step. THE LOOP'S FRAME
   * WINS, because stepping the motion redraws as part of its work, so running
   * both would be drawing the same frame twice. A loop frame that has been
   * cancelled leaves the plain draw, which is what a cancel means here: the
   * loop has stopped, the canvas still has a reason to draw.
   */
  const requestDraw = useCallback((): void => {
    if (frameRef.current !== null) return;
    frameRef.current = requestAnimationFrame((nowMs) => {
      frameRef.current = null;
      const flying = flightRef.current;
      if (flying !== null) {
        const camera = stageRef.current?.renderer.camera;
        if (camera === undefined || flying.flight.step(nowMs)) flightRef.current = null;
        else requestDraw();
      }
      const loopFrame = loopFrameRef.current;
      loopFrameRef.current = null;
      if (loopFrame !== null) {
        loopFrame(nowMs);
        return;
      }
      const current = stageRef.current;
      if (current === null) return;
      current.renderer.render();
      current.groups.sync();
      current.overlay.sync();
      restoreFocus();
      hoverAgainRef.current?.();
    });
  }, [restoreFocus]);

  const limitsOwnedRef = useRef(false);
  const limitsKeyRef = useRef<{
    nodes: number; minX: number; minY: number; maxX: number; maxY: number;
    width: number; height: number; cameraLimits: boolean | undefined;
    fitPadding: number | undefined; groups: readonly NodeGroup[] | undefined; owned: boolean;
  } | null>(null);
  const syncCameraLimits = useCallback((nodes = sceneNodesRef.current, box = boundsRef.current): void => {
    const current = stageRef.current;
    if (!current || !viewportRef.current) return;
    const camera = current.renderer.camera;
    // Unchanged hull, node count, viewport and options: the limits would come
    // out the same, and recomputing them walks and allocates for every node.
    // An animated frame is the caller, with a new array each time.
    const key = limitsKeyRef.current;
    const { cameraLimits, fitPadding, groups } = latest.current;
    if (
      key !== null && box !== null && key.nodes === (nodes?.length ?? 0) &&
      key.minX === box.minX && key.minY === box.minY && key.maxX === box.maxX && key.maxY === box.maxY &&
      key.width === camera.frame.width && key.height === camera.frame.height &&
      key.cameraLimits === cameraLimits && key.fitPadding === fitPadding && key.groups === groups &&
      key.owned === limitsOwnedRef.current
    ) return;
    limitsKeyRef.current = box === null ? null : {
      nodes: nodes?.length ?? 0, minX: box.minX, minY: box.minY, maxX: box.maxX, maxY: box.maxY,
      width: camera.frame.width, height: camera.frame.height, cameraLimits, fitPadding, groups,
      owned: limitsOwnedRef.current,
    };
    if (latest.current.cameraLimits === false || !nodes?.length || !box) {
      if (limitsOwnedRef.current) camera.setContentBounds(null);
      limitsOwnedRef.current = false;
      return;
    }
    let framed = box;
    for (const group of latest.current.groups ?? []) {
      const groupBox = nodeGroupBounds(nodes, group);
      if (groupBox) framed = {
        minX: Math.min(framed.minX, groupBox.minX), minY: Math.min(framed.minY, groupBox.minY),
        maxX: Math.max(framed.maxX, groupBox.maxX), maxY: Math.max(framed.maxY, groupBox.maxY),
      };
    }
    if (!hasArea(framed)) {
      if (limitsOwnedRef.current) camera.setContentBounds(null);
      limitsOwnedRef.current = false;
      return;
    }
    // The smallest fitting node sets the ceiling, so every node can be inspected.
    let detail = { width: 160, height: 80 };
    let max = 0;
    for (const node of nodes) {
      if (node.size.width <= 0 || node.size.height <= 0) continue;
      const zoom = fitZoom({ minX: 0, minY: 0, maxX: node.size.width, maxY: node.size.height }, camera.frame);
      if (zoom > max) { max = zoom; detail = node.size; }
    }
    const regions = nodes.filter((node) => node.size.width > 0 && node.size.height > 0).map((node) => ({
      minX: node.center.x - node.size.width / 2, maxX: node.center.x + node.size.width / 2,
      minY: node.center.y - node.size.height / 2, maxY: node.center.y + node.size.height / 2,
    }));
    camera.setContentBounds(framed, detail, latest.current.fitPadding, regions);
    limitsOwnedRef.current = true;
  }, []);

  /**
   * The loop's scheduler, which is this component's own coalesced frame.
   *
   * `createMotionLoop` takes this as an option precisely so a caller who
   * already has a frame does not end up with two: two loops would be two frame
   * budgets and a frame of skew between the drawing and the HTML overlay, which
   * `HtmlOverlay.sync` already refuses on its own account.
   */
  const scheduler = useMemo<FrameScheduler>(
    () => ({
      request(callback: (nowMs: number) => void): unknown {
        loopFrameRef.current = callback;
        requestDraw();
        return LOOP_FRAME;
      },
      cancel(handle: unknown): void {
        if (handle === LOOP_FRAME) loopFrameRef.current = null;
      },
    }),
    [requestDraw],
  );

  /**
   * One animated frame: step the springs, draw what they say, and report
   * whether anything is still moving.
   *
   * The failure path returns `settled` rather than rethrowing. A throw would
   * leave the `requestAnimationFrame` callback, where React cannot see it and
   * where the next frame would throw again; the state takes it to the same
   * place a renderer that could not be built goes, which is `onError` or the
   * nearest boundary. An edit still waiting may be the one that fixes the
   * drawing, so it is taken at once and given a frame of its own.
   */
  const runAnimationFrame = useCallback(
    (motion: SceneMotion, split: SplitRetarget, dtSeconds: number): boolean => {
      const current = stageRef.current;
      if (current === null) return true;
      let settled: boolean;
      try {
        split.beginFrame();
        const stepped = motion.advance(dtSeconds);
        // At rest on the old layout is not settled while a new one waits.
        const frame =
          stepped.settled && split.outstanding ? { ...stepped, settled: false } : stepped;
        const drawn = dressNodes(frame.nodes, dressedNodesRef.current);
        // Nodes can have moved within an unchanged box, which the key does not see.
        if (frame.settled) limitsKeyRef.current = null;
        syncCameraLimits(drawn, frame.bounds ?? boundsRef.current);
        current.renderer.setNodes(drawableNodes(drawn));
        drawnNodesRef.current = drawn;
        if (latest.current.groups?.length) current.groups.setNodes(drawn);
        syncTiers(drawn, frame.settled ? 'full' : 'step');
        placeFollowers(drawn);
        // The settled frame shapes every edge in full: nothing reshapes it on a pan or zoom.
        const moving = frame.settled ? undefined : current.renderer.camera;
        drawEdges(current.renderer, dressEdges(frame.edges, dressedEdgesRef.current), moving);
        // Before the draw, so a camera the caller moves from the sprung box
        // moves on this frame rather than on the next one.
        latest.current.onFrame?.(frame, current.renderer);
        current.renderer.render();
        current.groups.sync();
        current.overlay.sync();
        restoreFocus();
        if (frame.settled) {
          // The departed are gone: the dressing is whatever the layout holds
          // now. Done on settling rather than per frame because that is the one
          // frame on which no node is mid-departure.
          //
          // A settling frame that lands while the LAST RUN FAILED keeps what it
          // has rather than emptying the maps. Nothing can currently draw from
          // an emptied one (the retarget effect only wakes the loop for a result
          // that exists, and a result that exists means the dressing effect has
          // refilled first), so this is belt and braces, and it is cheaper than
          // the two-effect argument a reader would otherwise have to reconstruct.
          // What it costs is that a departed node stays in the map for as long
          // as the failure lasts, which is bounded by the failure and reachable
          // only behind an `onError` that keeps the canvas mounted.
          if (sceneNodesRef.current !== null) {
            dressedNodesRef.current = new Map(
              sceneNodesRef.current.map((node) => [node.id, node]),
            );
          }
          if (sceneEdgesRef.current !== null) {
            dressedEdgesRef.current = new Map(
              sceneEdgesRef.current.map((edge) => [edge.id, edge]),
            );
          }
        }
        split.endFrame();
        settled = frame.settled;
      } catch (cause: unknown) {
        setNodesRefused(cause);
        setEdgesRefused(cause);
        if (!split.outstanding) return true;
        split.retarget(null);
        return false;
      }
      setNodesRefused(null);
      setEdgesRefused(null);
      // Outside the try: a throwing hover handler is not an animation failure.
      hoverAgainRef.current?.();
      return settled;
    },
    [syncCameraLimits, drawEdges, syncTiers, placeFollowers, restoreFocus],
  );

  /** The box a fit frames: the layout plus any group boundaries, or null when that has no area. */
  const framedBounds = useCallback((): WorldBounds | null => {
    let framed = boundsRef.current;
    if (framed === null) return null;
    for (const group of latest.current.groups ?? []) {
      const box = nodeGroupBounds(sceneNodesRef.current ?? [], group);
      if (box) framed = {
        minX: Math.min(framed.minX, box.minX), minY: Math.min(framed.minY, box.minY),
        maxX: Math.max(framed.maxX, box.maxX), maxY: Math.max(framed.maxY, box.maxY),
      };
    }
    return hasArea(framed) ? framed : null;
  }, []);

  const retargetFlight = useCallback((): void => {
    const flying = flightRef.current;
    if (flying !== null) flying.flight.retarget(flying.aim());
  }, []);

  const insetRef = useRef<FrameInset | null>(null);
  const syncInset = useCallback((): void => {
    const current = stageRef.current;
    const host = hostRef.current;
    if (current === null || host === null) return;
    const visual = window.visualViewport;
    const root = document.documentElement;
    const hidden = visual
      ? visualViewportInset(host.getBoundingClientRect(), { width: root.clientWidth, height: root.clientHeight }, visual)
      : {};
    const next = widestInset(latest.current.inset ?? {}, hidden);
    const last = insetRef.current;
    if (last !== null && INSET_SIDES.every((side) => Object.is(last[side], next[side]))) return;
    insetRef.current = next;
    current.renderer.camera.setInset(next);
    syncCameraLimits();
    retargetFlight();
    requestDraw();
  }, [requestDraw, syncCameraLimits, retargetFlight]);

  const fitOnce = useCallback((): void => {
    const current = stageRef.current;
    if (current === null || fittedRef.current || !viewportRef.current) return;
    const { fit: wanted = true, fitPadding: padding } = latest.current;
    if (!wanted) return;
    const framed = framedBounds();
    if (framed === null) return;
    current.renderer.camera.fitBounds(framed, padding);
    fittedRef.current = true;
    requestDraw();
  }, [requestDraw, framedBounds]);

  // Camera flights. One at a time; any navigation input cancels it. The
  // component's coalesced frame steps it, so it shares drawing's frame budget.
  const cancelFlight = useCallback((): void => {
    flightRef.current = null;
  }, []);
  const flyTo = useCallback(
    (aim: () => CameraTarget, options: FitOptions | undefined): void => {
      const current = stageRef.current;
      if (current === null) return;
      const reduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const duration = options?.durationMs ?? (reduced ? 0 : 450);
      const flight = startCameraFlight(current.renderer.camera, aim(), duration);
      if (duration > 0) {
        flightRef.current = { flight, aim };
      } else {
        flightRef.current = null;
        flight.step(0);
      }
      requestDraw();
    },
    [requestDraw],
  );

  const api = useMemo<DagrCanvasApi>(
    () => ({
      fit(options?: FitOptions): boolean {
        const current = stageRef.current;
        const framed = framedBounds();
        if (current === null || framed === null || !viewportRef.current) return false;
        const camera = current.renderer.camera;
        const middle = { x: (framed.minX + framed.maxX) / 2, y: (framed.minY + framed.maxY) / 2 };
        flyTo(() => {
          const zoom = clampZoom(camera, fitZoom(framed, camera.frame, latest.current.fitPadding));
          return { center: camera.centerFor(middle, zoom), zoom };
        }, options);
        return true;
      },
      focusNode(nodeId: string, options?: FocusNodeOptions): boolean {
        const current = stageRef.current;
        if (current === null || !viewportRef.current) return false;
        const node =
          drawnNodesRef.current.find((n) => n.id === nodeId) ??
          sceneNodesRef.current?.find((n) => n.id === nodeId);
        if (node === undefined || !(node.size.width > 0) || !(node.size.height > 0)) return false;
        const camera = current.renderer.camera;
        const box = { minX: 0, minY: 0, maxX: node.size.width, maxY: node.size.height };
        const zoomFor = (): number => options?.zoom ?? fitZoom(box, camera.frame, 0.25);
        const zoom = zoomFor();
        if (!(Number.isFinite(zoom) && zoom > 0)) return false;
        flyTo(() => {
          const at = zoomFor();
          return { center: camera.centerFor(node.center, clampZoom(camera, at)), zoom: at };
        }, options);
        return true;
      },
    }),
    [framedBounds, flyTo],
  );
  useImperativeHandle(props.apiRef, () => api, [api]);

  // Exact node hits against the nodes as drawn this frame. The index is cached
  // by the identity of the drawn array, which is also the displayed revision.
  const hitCacheRef = useRef<{ nodes: readonly SceneNode[]; index: NodeHitIndex; at: number } | null>(null);
  /**
   * `maxAgeMs` lets hover reuse an index a few frames old while nodes glide:
   * rebuilding for every animated frame would cost O(n) a frame to refine a
   * highlight that is moving anyway. Clicks pass nothing and always get the
   * index of the nodes as drawn, which is what makes them exact.
   */
  const hitIndex = (maxAgeMs = 0): { nodes: readonly SceneNode[]; index: NodeHitIndex } => {
    const nodes = drawnNodesRef.current;
    const cached = hitCacheRef.current;
    const now = performance.now();
    if (cached !== null && (cached.nodes === nodes || (now - cached.at < maxAgeMs && cached.nodes.length === nodes.length))) {
      return cached;
    }
    hitCacheRef.current = { nodes, index: createNodeHitIndex(nodes), at: now };
    return hitCacheRef.current;
  };
  const edgeHitCacheRef = useRef<{ edges: readonly SceneEdge[]; index: EdgeHitIndex; at: number } | null>(null);
  /** The edge index of the edges as drawn, with the same `maxAgeMs` reuse as {@link hitIndex}. */
  const edgeHitIndex = (maxAgeMs = 0): EdgeHitIndex => {
    const edges = drawnEdgesRef.current;
    const cached = edgeHitCacheRef.current;
    const now = performance.now();
    if (cached !== null && (cached.edges === edges || (now - cached.at < maxAgeMs && cached.edges.length === edges.length))) {
      return cached.index;
    }
    edgeHitCacheRef.current = { edges, index: createEdgeHitIndex(edges), at: now };
    return edgeHitCacheRef.current.index;
  };
  const wantsEdges = (): boolean =>
    latest.current.onEdgeClick !== undefined || latest.current.onEdgeHover !== undefined;
  /** What kind of pointer last touched the canvas; sets the hit tolerance. */
  const pointerKindRef = useRef('mouse');
  /** Hit tolerance in CSS pixels: a fingertip is not a mouse cursor. */
  const slackPixels = (): number => (pointerKindRef.current === 'touch' ? TOUCH_HIT_PIXELS : POINTER_HIT_PIXELS);
  const toleranceWorld = (): number => slackPixels() / (stageRef.current?.renderer.camera.zoom ?? 1);
  /** Half the ribbon, which is in device pixels, plus the pointer's slack, in world units. */
  const edgeToleranceWorld = (): number => {
    const camera = stageRef.current?.renderer.camera;
    const ratio = camera?.viewport.devicePixelRatio ?? 1;
    return (edgeHalfWidthRef.current / ratio + slackPixels()) / (camera?.zoom ?? 1);
  };
  /** The edge under a world point once nodes have missed, or null when edges are not targets. */
  const edgeAt = (world: { readonly x: number; readonly y: number }, maxAgeMs = 0): string | null =>
    wantsEdges() ? edgeHitIndex(maxAgeMs).hit(world, edgeToleranceWorld()) : null;
  // One provider per renderer, so a rebuilt renderer never answers from a pick
  // the lost one settled.
  const picked = useMemo<PickedNodeHitProvider<readonly SceneNode[]> | null>(
    () =>
      stage === null
        ? null
        : createPickedNodeHitProvider({
            pick: (css) => stage.renderer.pickNode(css),
            onPicked: () => hoverAgainRef.current?.(),
          }),
    [stage],
  );
  const pickedRef = useRef(picked);
  pickedRef.current = picked;
  // Mouse only: a pen that does not report hover would tap points nothing picked.
  const gpuHits = (): PickedNodeHitProvider<readonly SceneNode[]> | null =>
    latest.current.hitTesting === 'gpu' && pointerKindRef.current === 'mouse' ? pickedRef.current : null;

  const wantsPointer =
    props.navigation === true ||
    props.onNodeClick !== undefined ||
    props.onEdgeClick !== undefined ||
    props.onBackgroundClick !== undefined;
  const noSurfaceRef = useRef<HTMLDivElement | null>(null);
  useGraphInteraction<readonly SceneNode[]>({
    surfaceRef: wantsPointer ? hostRef : noSurfaceRef,
    // Read at event time (the hook keeps the options object), not at render:
    // an animated frame changes the drawing without re-rendering this component.
    get displayedRevision() {
      return drawnNodesRef.current;
    },
    get devicePixelRatio() {
      return window.devicePixelRatio;
    },
    screenToWorld: (css) => {
      const camera = stageRef.current?.renderer.camera;
      return camera === undefined ? { x: 0, y: 0 } : camera.screenToWorld(css);
    },
    hitTarget: (query) => {
      const gpu = gpuHits();
      let hit: GraphHit<readonly SceneNode[]>;
      if (gpu !== null) {
        hit = gpu.hitTarget(query);
      } else {
        const { nodes, index } = hitIndex();
        const id = index.hit(query.world, toleranceWorld());
        hit = { target: id === null ? null : { kind: 'node', nodeId: id }, displayedRevision: nodes };
      }
      if (hit.target !== null) return hit;
      const edgeId = edgeAt(query.world);
      return edgeId === null ? hit : { target: { kind: 'edge', edgeId }, displayedRevision: hit.displayedRevision };
    },
    selection: null,
    onSelectionChange: (target) => {
      if (pinchedRef.current) return;
      if (target === null) latest.current.onBackgroundClick?.();
      else if (target.kind === 'node') latest.current.onNodeClick?.(target.nodeId);
      else if (target.kind === 'edge') latest.current.onEdgeClick?.(target.edgeId);
    },
    onPanStart: cancelFlight,
    onPanBy: ({ x, y }) => {
      const current = stageRef.current;
      if (current === null || latest.current.navigation !== true || pinchedRef.current) return;
      // In two-finger mode a single touch belongs to the page's scrolling.
      if (latest.current.touchNavigation === 'two-finger' && pointerKindRef.current === 'touch') return;
      current.renderer.camera.panByScreen(x, y);
      requestDraw();
    },
  });

  const navigation = props.navigation === true;
  useEffect(() => {
    if (!navigation || props.label !== undefined || warnedUnlabelled) return;
    const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
    if (env?.NODE_ENV === 'production') return;
    warnedUnlabelled = true;
    console.warn(
      '<DagrCanvas navigation> is focusable but has no accessible name. Pass `label` so assistive technology can announce it.',
    );
  }, [navigation, props.label]);

  // Wheel zoom, keyboard camera control, hover and keyboard activation.
  useEffect(() => {
    const host = hostRef.current;
    if (stage === null || host === null) return;
    const camera = stage.renderer.camera;
    let hovered: string | null = null;

    const wheel = (event: WheelEvent): void => {
      // Content that scrolls itself (a textarea, or anything marked
      // `data-dagr-no-zoom`) keeps the wheel.
      if (event.target instanceof Element && scrollsItself(event.target, host)) return;
      event.preventDefault();
      cancelFlight();
      camera.zoomAtScreen(canvasPoint(event, host.getBoundingClientRect()), wheelZoomFactor(event));
      requestDraw();
    };
    const keydown = (event: KeyboardEvent): void => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target instanceof Element ? event.target : null;
      const owner = target?.closest('[data-dagr-node-id]');
      const NATIVE = 'button, a[href], input, select, textarea, summary, [contenteditable]';
      const control = target?.closest(NATIVE) ?? null;
      // A native control inside the card (or the tagged element itself) keeps
      // its own Enter and Space behavior.
      if (
        owner instanceof HTMLElement &&
        latest.current.onNodeClick !== undefined &&
        (event.key === 'Enter' || event.key === ' ') &&
        (control === null || !owner.contains(control)) &&
        !owner.matches(NATIVE)
      ) {
        event.preventDefault();
        const id = owner.dataset.dagrNodeId;
        if (id !== undefined) latest.current.onNodeClick?.(id);
        return;
      }
      if (!navigation || event.target !== host) return;
      const command = keyCommand(event.key, event.shiftKey);
      if (command === null) return;
      event.preventDefault();
      cancelFlight();
      if (command.kind === 'fit') api.fit();
      else if (command.kind === 'pan') camera.panByScreen(command.dx, command.dy);
      else camera.zoomAtScreen({ x: camera.frame.x + camera.frame.width / 2, y: camera.frame.y + camera.frame.height / 2 }, command.factor);
      requestDraw();
    };
    // Two-finger pinch: zoom about the midpoint and pan with it. Touch only;
    // a mouse or pen has one pointer. While two touches are down the single
    // pointer pan and any click are suppressed (`pinchedRef`), and the flag is
    // cleared when the next fresh sequence begins, after the release handlers.
    const touches = createPinchGesture();
    const touchDown = (event: PointerEvent): void => {
      if (event.pointerType !== 'touch') return;
      // A new primary starts a fresh sequence even if old releases were lost.
      if (event.isPrimary) touches.reset();
      if (touches.size === 0) pinchedRef.current = false;
      touches.down(event.pointerId, canvasPoint(event, host.getBoundingClientRect()));
      if (touches.size >= 2) pinchedRef.current = true;
    };
    const touchMove = (event: PointerEvent): void => {
      if (!touches.has(event.pointerId)) return;
      const change = touches.move(event.pointerId, canvasPoint(event, host.getBoundingClientRect()));
      if (change === null) return;
      camera.panByScreen(change.pan.x, change.pan.y);
      camera.zoomAtScreen(change.anchor, change.factor);
      requestDraw();
    };
    const touchEnd = (event: PointerEvent): void => {
      touches.up(event.pointerId);
    };
    // A child losing a touch's implicit capture to the host when a pan starts
    // is a handover, not the end of the contact.
    const touchLost = (event: PointerEvent): void => {
      if (event.target === host) touchEnd(event);
    };
    const press = (event: PointerEvent): void => {
      cancelFlight();
      pointerKindRef.current = event.pointerType || 'mouse';
      if (event.pointerType !== 'touch' && touches.size < 2) pinchedRef.current = false;
    };
    // A region marked `data-dagr-no-zoom` is the card's alone: no pan, pinch
    // or selection starts inside it. Capture phase, so it runs before the
    // gesture hook's own pointerdown listener on the same element.
    const claim = (event: PointerEvent): void => {
      if (event.target instanceof Element && event.target.closest('[data-dagr-no-zoom]')) {
        event.stopPropagation();
      }
    };
    const focusin = (event: FocusEvent): void => {
      const target = event.target instanceof Element ? event.target : null;
      const owner = target?.closest<HTMLElement>('[data-dagr-node-id]');
      if (owner) focusedNodeRef.current = owner.dataset.dagrNodeId ?? null;
      else if (target !== host) focusedNodeRef.current = null;
    };
    const focusout = (event: FocusEvent): void => {
      const target = event.target;
      // A removed element is the overlay recycling it, and keeps its claim;
      // an element that is still attached lost focus because the user moved it.
      queueMicrotask(() => {
        if (target instanceof Element && target.isConnected) focusedNodeRef.current = null;
      });
    };
    let resting: { x: number; y: number } | null = null;
    let hoveredEdge: string | null = null;
    const tracksHover = (): boolean => {
      const { onNodeHover, onNodeClick, onBackgroundClick, onEdgeClick } = latest.current;
      // A GPU press is answered only from a hover pick, so any click handler primes picks.
      const primes = (onBackgroundClick !== undefined || onEdgeClick !== undefined) && gpuHits() !== null;
      return onNodeHover !== undefined || onNodeClick !== undefined || wantsEdges() || primes;
    };
    const hover = (css: { x: number; y: number }): void => {
      if (!tracksHover()) return;
      if (host.dataset.dagrDragging === 'true') {
        resting = null;
        return;
      }
      const { onNodeHover, onNodeClick, onEdgeHover, onEdgeClick } = latest.current;
      const gpu = gpuHits();
      const world = camera.screenToWorld(css);
      let id: string | null;
      if (gpu === null) {
        resting = null;
        id = hitIndex(100).index.hit(world, toleranceWorld());
      } else {
        resting = css;
        const displayedRevision = drawnNodesRef.current;
        const hit = gpu.hitTarget({ css, world, devicePixelRatio: window.devicePixelRatio, displayedRevision });
        if (!Object.is(hit.displayedRevision, displayedRevision)) return;
        id = hit.target?.kind === 'node' ? hit.target.nodeId : null;
      }
      const edgeId = id === null ? edgeAt(world, 100) : null;
      if (id === hovered && edgeId === hoveredEdge) return;
      const nodeChanged = id !== hovered;
      const edgeChanged = edgeId !== hoveredEdge;
      hovered = id;
      hoveredEdge = edgeId;
      const clickable = (id !== null && onNodeClick !== undefined) || (edgeId !== null && onEdgeClick !== undefined);
      host.style.cursor = clickable ? 'pointer' : '';
      // Clear before set, so a caller tracking one hovered thing never holds two.
      if (edgeChanged && edgeId === null) onEdgeHover?.(null);
      if (nodeChanged) onNodeHover?.(id);
      if (edgeChanged && edgeId !== null) onEdgeHover?.(edgeId);
    };
    const move = (event: PointerEvent): void => {
      if (event.pointerType === 'touch' && touches.size >= 2) return;
      pointerKindRef.current = event.pointerType || 'mouse';
      if (tracksHover()) hover(canvasPoint(event, host.getBoundingClientRect()));
    };
    // After every draw and every settled pick, since a zoom, a flight or a glide
    // changes what is under a mouse that has not moved.
    hoverAgainRef.current = () => {
      if (resting !== null && gpuHits() !== null) hover(resting);
    };
    const leave = (): void => {
      resting = null;
      if (hovered === null && hoveredEdge === null) return;
      host.style.cursor = '';
      if (hovered !== null) latest.current.onNodeHover?.(null);
      if (hoveredEdge !== null) latest.current.onEdgeHover?.(null);
      hovered = null;
      hoveredEdge = null;
    };

    if (navigation) host.addEventListener('wheel', wheel, { passive: false });
    host.addEventListener('keydown', keydown);
    host.addEventListener('pointerdown', claim, true);
    host.addEventListener('pointerdown', press, true);
    host.addEventListener('focusin', focusin);
    host.addEventListener('focusout', focusout);
    if (navigation) {
      host.addEventListener('pointerdown', touchDown);
      window.addEventListener('pointermove', touchMove);
      window.addEventListener('pointerup', touchEnd);
      window.addEventListener('pointercancel', touchEnd);
      window.addEventListener('lostpointercapture', touchLost);
    }
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerleave', leave);
    return () => {
      host.removeEventListener('wheel', wheel);
      host.removeEventListener('keydown', keydown);
      host.removeEventListener('pointerdown', claim, true);
      host.removeEventListener('pointerdown', press, true);
      host.removeEventListener('focusin', focusin);
      host.removeEventListener('focusout', focusout);
      host.removeEventListener('pointerdown', touchDown);
      window.removeEventListener('pointermove', touchMove);
      window.removeEventListener('pointerup', touchEnd);
      window.removeEventListener('pointercancel', touchEnd);
      window.removeEventListener('lostpointercapture', touchLost);
      touches.reset();
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerleave', leave);
      hoverAgainRef.current = null;
      host.style.cursor = '';
      cancelFlight();
      // The listeners are gone, so tell the caller the hover ended.
      if (hovered !== null) latest.current.onNodeHover?.(null);
      if (hoveredEdge !== null) latest.current.onEdgeHover?.(null);
    };
  }, [stage, navigation, api, cancelFlight, requestDraw]);

  // The tiers: built when the stage or the `nodeTiers` prop changes, and fed
  // the nodes as drawn. Each element is tagged with its node id so keyboard
  // activation and host-side lookups can find the node from a DOM target.
  useEffect(() => {
    const tiers: readonly RichNodeTier<unknown>[] | undefined = props.nodeTiers;
    if (stage === null || tiers === undefined || tiers.length === 0) return;
    const tagged = tiers.map((tier) => ({
      ...tier,
      update(element: HTMLElement, node: Parameters<RichNodeTier<unknown>['update']>[1]): void {
        element.dataset.dagrNodeId = node.id;
        // A clickable node should be reachable and announced as a control, but
        // only where the tier did not choose its own semantics.
        if (latest.current.onNodeClick !== undefined) {
          if (!element.hasAttribute('role')) element.setAttribute('role', 'button');
          if (!element.hasAttribute('tabindex')) element.tabIndex = 0;
        }
        tier.update(element, node);
      },
    }));
    const rich = createRichNodes<unknown>({ overlay: stage.overlay, tiers: tagged });
    richRef.current = rich;
    feedRef.current = createTierFeed(rich, () => latest.current.nodeData);
    syncTiers(drawnNodesRef.current);
    requestDraw();
    return () => {
      rich.dispose();
      richRef.current = null;
      feedRef.current = null;
    };
  }, [stage, props.nodeTiers, syncTiers, requestDraw]);

  // New data for the same tiers: a changed `nodeData` re-renders what changed.
  useEffect(() => {
    if (feedRef.current === null) return;
    feedRef.current.invalidate();
    syncTiers(drawnNodesRef.current);
    requestDraw();
  }, [props.nodeData, syncTiers, requestDraw]);

  // Built once per mount. The renderer is async, so the cleanup has two jobs:
  // stop the one that has arrived, and refuse the one still coming.
  useEffect(() => {
    const canvas = canvasRef.current;
    const host = hostRef.current;
    if (canvas === null || host === null) return;

    const { clearColor, sceneStyle, edgeStyle } = latest.current;
    const group: SceneEdgeGroup = {
      id: DEFAULT_EDGE_GROUP_ID,
      style: edgeStyle ?? DEFAULT_EDGE_STYLE,
      curve: 'polyline',
    };
    edgeHalfWidthRef.current = group.style.halfWidthPixels;

    let live = true;
    let made: Stage | null = null;
    const abort = new AbortController();
    if (epoch > 0) setFailure(null);

    createRenderer({
      canvas,
      signal: abort.signal,
      onContextLost: (info) => {
        if (!live) return;
        latest.current.onContextLost?.(info);
        const now = Date.now();
        const recent = lossesRef.current.filter((at) => now - at < 10_000);
        recent.push(now);
        lossesRef.current = recent;
        if (recent.length > 3) {
          setFailure(new Error(`the GPU ${info.backend} context was lost ${String(recent.length)} times in ten seconds: ${info.reason}`));
          return;
        }
        setEpoch((value) => value + 1);
      },
      edgeGroups: [group],
      ...(clearColor === undefined ? {} : { clearColor }),
      ...(sceneStyle === undefined ? {} : { sceneStyle }),
    })
      .then((renderer) => {
        if (!live) {
          // The component went away while the device was being acquired. There
          // is no overlay yet, because it is built from this renderer's camera.
          renderer.dispose();
          return;
        }
        // The overlay refuses a parent it cannot mount into, and a throw here
        // would otherwise leave a live renderer holding a device context with
        // nothing left that could dispose it: `made` is still null, so the
        // cleanup below has nothing to take back.
        let overlay;
        let groups;
        try {
          groups = createNodeGroupLayer({ parent: host, camera: renderer.camera });
          overlay = createHtmlOverlay({ parent: host, camera: renderer.camera });
        } catch (cause: unknown) {
          groups?.dispose();
          renderer.dispose();
          throw cause;
        }
        made = { renderer, overlay, groups };
        stageRef.current = made;
        setStage(made);
      })
      .catch((cause: unknown) => {
        if (live) setFailure(cause);
      });

    return () => {
      live = false;
      abort.abort();
      limitsKeyRef.current = null;
      insetRef.current = null;
      flightRef.current = null;
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
      // The overlay first: it holds elements inside the host, and disposing the
      // renderer does not know about them.
      made?.overlay.dispose();
      made?.groups.dispose();
      drawnNodesRef.current = [];
      drawnEdgesRef.current = [];
      made?.renderer.dispose();
      made = null;
      stageRef.current = null;
      fittedRef.current = false;
      viewportRef.current = false;
      setStage(null);
    };
  }, [epoch]);

  const { top: insetTop, right: insetRight, bottom: insetBottom, left: insetLeft } = props.inset ?? {};
  useEffect(() => {
    if (stage === null) return;
    syncInset();
    // The page's own scroll is not observed: `visualViewportInset` leaves out
    // what the layout viewport hides, so it moves the frame only under a
    // visual viewport smaller than the page.
    const visual = window.visualViewport;
    visual?.addEventListener('resize', syncInset);
    visual?.addEventListener('scroll', syncInset);
    return () => {
      visual?.removeEventListener('resize', syncInset);
      visual?.removeEventListener('scroll', syncInset);
    };
  }, [stage, insetTop, insetRight, insetBottom, insetLeft, syncInset]);

  useEffect(() => {
    if (stage === null) return;
    const host = hostRef.current;
    if (host === null) return;

    const measure = (): void => {
      const box = host.getBoundingClientRect();
      // A container inside a collapsed panel or a hidden tab measures zero, and
      // a zero viewport is a `RangeError` from the camera rather than a small
      // picture. Nothing is drawn until it has an area.
      if (box.width <= 0 || box.height <= 0) return;
      stage.renderer.resize({
        width: box.width,
        height: box.height,
        devicePixelRatio: Math.min(window.devicePixelRatio, latest.current.maxPixelRatio ?? Number.POSITIVE_INFINITY),
      });
      viewportRef.current = true;
      syncInset();
      syncCameraLimits();
      retargetFlight();
      fitOnce();
      requestDraw();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    // The ratio changes with browser zoom and when the window moves between
    // monitors, with no resize of the host. A resolution query fires once per
    // change; re-arm it for the new value each time.
    let query: MediaQueryList | null = null;
    const watchRatio = (): void => {
      query?.removeEventListener('change', onRatio);
      query =
        typeof window.matchMedia === 'function'
          ? window.matchMedia(`(resolution: ${String(window.devicePixelRatio)}dppx)`)
          : null;
      query?.addEventListener('change', onRatio);
    };
    function onRatio(): void {
      measure();
      watchRatio();
    }
    watchRatio();
    return () => {
      observer.disconnect();
      query?.removeEventListener('change', onRatio);
    };
  }, [stage, fitOnce, requestDraw, syncCameraLimits, syncInset, retargetFlight, props.maxPixelRatio]);

  useEffect(() => {
    if (stage === null) return;
    syncCameraLimits();
    stage.groups.setGroups(props.groups ?? []);
    stage.groups.setNodes(props.groups?.length ? drawnNodesRef.current : []);
    requestDraw();
  }, [stage, props.groups, props.cameraLimits, props.fitPadding, requestDraw, syncCameraLimits]);

  /**
   * The dressing an animated frame draws from, kept up to date only while
   * something is animating.
   *
   * ONLY WHILE ANIMATING, because the map is written to per layout and pruned
   * on the frame that settles: a component that is not animating never reaches
   * that frame, so an hour of edits would leave it holding every node the graph
   * has ever had. A motion built later seeds both maps from the layout as it
   * then stands, so there is nothing to carry across.
   *
   * The wake is for a node that changed how it looks without changing where it
   * is. That moves no spring, so nothing else would ask for the frame that
   * redraws it, and one wake on a settled motion is exactly one frame.
   */
  useEffect(() => {
    // A layout that failed dresses nothing, and a wake would only draw a refused frame again.
    if (motionRef.current === null || sceneNodes === null || sceneEdges === null) return;
    for (const node of sceneNodes) dressedNodesRef.current.set(node.id, node);
    for (const edge of sceneEdges) dressedEdgesRef.current.set(edge.id, edge);
    loopRef.current?.wake();
  }, [sceneNodes, sceneEdges]);

  useEffect(() => {
    if (stage === null || sceneNodes === null) {
      setNodesRefused(null);
      return;
    }
    if (motionRef.current === null) syncCameraLimits();
    fitOnce();
    // The loop draws the nodes while it is running, from the springs rather
    // than from the layout, and setting them here as well would cut to the
    // layout on the frame the animation was supposed to begin.
    if (motionRef.current !== null) return;
    drawLayoutNodes(stage, sceneNodes);
    requestDraw();
  }, [stage, sceneNodes, fitOnce, requestDraw, syncCameraLimits, drawLayoutNodes]);

  useEffect(() => {
    if (stage === null || sceneEdges === null) {
      setEdgesRefused(null);
      return;
    }
    if (motionRef.current !== null) { loopRef.current?.wake(); return; }
    drawLayoutEdges(stage.renderer, sceneEdges);
    requestDraw();
  }, [stage, sceneEdges, props.edgePath, requestDraw, drawLayoutEdges]);

  /**
   * The springs and the loop, built together and torn down together.
   *
   * The motion is SEEDED HERE, from the drawing as it stands, which is what
   * makes the first layout appear where the layout put it rather than springing
   * in from nowhere. It also records the layout state that seeding reflects, so
   * the effect below does not then apply that state's delta on top of it.
   */
  useEffect(() => {
    if (stage === null || !animation.enabled) return;

    const motion = createSceneMotion(animation.options);
    motion.resync(rosterNow());
    const split = createSplitRetarget(motion, rosterNow);
    appliedRef.current = layoutRef.current;
    // Seeded from the layout as it stands, so the maps hold what the scene
    // holds and nothing older. See the dressing effect above.
    dressedNodesRef.current = new Map((sceneNodesRef.current ?? []).map((node) => [node.id, node]));
    dressedEdgesRef.current = new Map((sceneEdgesRef.current ?? []).map((edge) => [edge.id, edge]));
    const loop = createMotionLoop({
      frame: (dtSeconds) => runAnimationFrame(motion, split, dtSeconds),
      scheduler,
    });
    motionRef.current = motion;
    splitRef.current = split;
    loopRef.current = loop;

    return () => {
      loop.dispose();
      loopRef.current = null;
      motionRef.current = null;
      splitRef.current = null;
      appliedRef.current = null;
      // Back to the layout, exactly, for a caller who turned animation off
      // while something was still moving: the springs are gone and whatever
      // half-way positions they were reporting are not the drawing. Skipped
      // when the stage has already gone, which is the unmount case: that
      // cleanup runs first and takes the renderer with it.
      const current = stageRef.current;
      if (current === null) return;
      if (sceneNodesRef.current !== null) drawLayoutNodes(current, sceneNodesRef.current);
      if (sceneEdgesRef.current !== null) drawLayoutEdges(current.renderer, sceneEdgesRef.current);
      requestDraw();
    };
  }, [stage, animation, scheduler, rosterNow, runAnimationFrame, requestDraw, drawLayoutNodes, drawLayoutEdges]);

  /**
   * One commit, one retarget, one wake.
   *
   * ONE COMMIT, NOT ONE LAYOUT, AND THE DIFFERENCE IS THE WHOLE OF THIS EFFECT.
   * The state changes once per layout; this effect runs once per COMMIT, and
   * React is obliged to render the latest snapshot of an external store rather
   * than every one. Two mutating calls in one task are two layouts and one
   * commit, so the first delta never arrives here at all.
   *
   * So the delta is applied only when it is a difference from the drawing this
   * component is actually holding, which is what `DagrLayoutState.from` is for,
   * and reseated otherwise. Leaving that to the motion does not work: it refuses
   * a delta naming an id whose presence it disagrees about, which catches some
   * of these and not the ones that name only live ids or name nothing at all.
   * An attribute edit in the same task as a structural one produces exactly
   * that, applies cleanly, and would leave the drawing wrong for good, because
   * the `setNodes` effect above stands down while the loop is drawing.
   *
   * The identity check on `layout` is belt and braces beside that: a re-render
   * that changed something else (the stage arriving, say) would fail the
   * continuity test anyway, since the state it last applied IS this one, so it
   * would reseat rather than apply twice. The check saves that redundant
   * reseat.
   */
  useEffect(() => {
    const split = splitRef.current;
    if (stage === null || split === null || appliedRef.current === layout) return;
    const held = appliedRef.current;
    appliedRef.current = layout;
    // A run that failed moved nothing. `from` is null on the next good state
    // after one, so that state reseats: conservative in the direction that
    // costs a reseat rather than a wrong picture.
    if (layout.result === null) return;
    const continues = held !== null && held.result !== null && held.result === layout.from;
    // A layout with no area to frame reseats, because a delta can only aim the box, not take it away.
    // So does one after a refused drawing: a delta waits a frame, which would draw the refused nodes again.
    const applies =
      continues && nodesRefused === null && edgesRefused === null &&
      boundsRef.current !== null && hasArea(boundsRef.current);
    try {
      split.retarget(applies && layout.delta !== null ? toMotionDelta(layout.delta) : null);
    } catch (cause: unknown) {
      setFailure(cause);
      return;
    }
    loopRef.current?.wake();
  }, [stage, layout]);

  useEffect(() => {
    const previous = reportedRef.current;
    reportedRef.current = layout.result;
    if (layout.result === null) return;
    const continues = previous !== null && previous === layout.from;
    latest.current.onLayout?.(layout.result, layout.delta, layout.from, continues);
  }, [layout]);

  const trouble = failure ?? error ?? nodesRefused ?? edgesRefused;
  useEffect(() => {
    if (trouble !== null) latest.current.onError?.(trouble);
  }, [trouble]);

  const handle = useMemo<DagrCanvasHandle | null>(
    () =>
      stage === null || result === null
        ? null
        : { renderer: stage.renderer, overlay: stage.overlay, result, requestDraw, ...api },
    [stage, result, requestDraw, api],
  );

  // Thrown during render rather than from the effect above, so a React error
  // boundary is what catches it: an effect that threw would land outside the
  // render React is tracking and take the whole root down instead. BELOW every
  // hook, so a boundary that resets and rerenders this component finds the same
  // hook sequence it saw last time rather than a shorter one.
  if (trouble !== null && props.onError === undefined && props.fallback === undefined) throw trouble;

  return (
    <div
      ref={hostRef}
      className={className}
      // `position` is not the caller's to set: `createHtmlOverlay` refuses a
      // parent that is not positioned, because its two absolute divs would
      // resolve against whatever positioned ancestor happens to be further up
      // the page and cover the document with labels.
      style={{ ...style, position: 'relative', ...(navigation ? { touchAction: props.touchNavigation === 'two-finger' ? 'pan-x pan-y' : 'none' } : {}) }}
      {...(navigation ? { tabIndex: 0 } : {})}
      {...(navigation || props.label !== undefined ? { role: 'group' } : {})}
      {...(props.label !== undefined ? { 'aria-label': props.label } : {})}
    >
      <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%' }} />
      {trouble !== null && props.fallback !== undefined ? (
        props.fallback
      ) : handle === null ? null : (
        <DagrCanvasContext.Provider value={handle}>
          <FollowNodeContext.Provider value={follow}>{children}</FollowNodeContext.Provider>
        </DagrCanvasContext.Provider>
      )}
    </div>
  );
}
