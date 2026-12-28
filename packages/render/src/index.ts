/**
 * `@prnt/dagr-render`: a WebGPU renderer for Dagr, built on three.js.
 *
 * M4.1 was first light: a camera, a way to get a renderer onto a canvas, and one
 * hard-coded quad to prove the pipeline works end to end. M4.2 replaced the quad
 * with six signed-distance-field shapes, and M4.3 drew those in two instanced
 * calls instead of six. Neither added anything callable, because a scene this
 * package chose was a demonstration rather than a feature.
 *
 * **M4.4 is where that ended: this package ships no scene at all now.**
 * `createRenderer` draws an empty one and {@link Renderer.setNodes} is how
 * anything reaches the canvas: an array of {@link SceneNode}, each carrying its
 * own centre, size, shape and colours, with {@link SceneStyle} for the three
 * uniforms every node in a scene shares. A node keeps its instance handle across
 * calls so its instance-buffer identity stays stable while dense slots move.
 * M4.6's springs and M4.8's picking ids are keyed by the caller's node id
 * instead, so both also survive the shape change that replaces a handle.
 *
 * What `setNodes` deliberately does NOT take is a `LayoutResult`. Naming one
 * would make `@prnt/dagr-layout` a dependency of this package, and the y-down to
 * y-up conversion belongs to whoever owns the layout, which `camera.ts` has said
 * since M4.1.
 *
 * Four things stay internal, and the reasons differ:
 *
 * - The TSL nodes, because a TSL node is a three.js type and `types.ts` decided
 *   that no three.js type appears in this package's public surface. Exporting
 *   `roundedRectSDF` would make two copies of three in one consumer's tree a
 *   type error rather than a bundle-size problem.
 * - The instancing machinery (`instance-buffer.ts`, `instance-attributes.ts`,
 *   `instanced-scene.ts`, `scene-nodes.ts`), because `setNodes` is the seam a
 *   caller needs and an instance HANDLE API on top of it would be a guess at
 *   what M4.8's picking pass wants, made before there is a picking pass.
 * - The pure arithmetic in `sdf.ts`, which is the closest call since it has no
 *   three.js in it at all and is exhaustively tested. A public `Arith<T>` would
 *   be a promise to keep nine primitives stable for callers who are not writing
 *   this package's shaders, and nobody has asked.
 * - The pick encoding in `picking.ts` (M4.8a), on `sdf.ts`'s reason and one of
 *   its own. `Renderer.pickNode` answers with a node id, so a caller never
 *   handles the bytes.
 *
 * What the instancing does put on the surface is its ERRORS,
 * {@link UnknownInstanceHandleError} and {@link SceneDisposedError},
 * because an error is the one part of an internal module that arrives in
 * somebody else's `catch` whether or not it was exported, and one that arrives
 * as a bare `Error` gets there with no `code` and failing `instanceof
 * DagrRenderError`.
 *
 * {@link PickIdSpaceExhaustedError} is here on the same rule and ahead of it:
 * `setNodes` throws it once every pick id is spoken for, and it is exported because
 * `DagrRenderErrorCode` is a public union that already names its code, and a
 * code a consumer can switch on whose class they cannot compare against is the
 * worse half of both choices.
 *
 * **M4.11 added the second thing this package can put on screen, and it is not
 * drawn by a GPU at all.** `createHtmlOverlay` positions DOM elements in world
 * coordinates over the canvas and keeps them registered with a `Camera2D`. It
 * is exported where the shape scene is not, and the difference is that the
 * overlay is a feature rather than a demonstration: a caller supplies the
 * elements, so nothing hard-coded becomes part of the contract. It fills this
 * package's text gap without a glyph pipeline, since the GPU draws thousands of
 * shapes and the DOM draws the tens of readable things.
 *
 * The overlay has no three.js in it, which raises a boundary question this
 * package answers deliberately: it lives here rather than in a package of its
 * own, on the option M4.6 named for the spring integrator, and the cost is that
 * a consumer who wants only the overlay still installs the `three` peer. See
 * `specs/2026-08-14-html-overlay-design.md` for the escape hatch and what
 * taking it would cost.
 *
 * **M4.6 took that same option for the springs themselves, which are exported
 * here and touch no GPU at all.** {@link stepSpring} and
 * {@link stepSpring2D} are a critically damped integrator in closed form, and
 * they are exported rather than internal because motion is a feature a caller
 * drives: M4.7a runs them over `LayoutDelta`s, and `@prnt/dagr-react` in M5 wants
 * the same curve for interaction animation that has no graph in it at all. The
 * module imports nothing from this package but the `Vec2` type and the shared
 * validators, so the day a second consumer makes a package of it, the move is a
 * file rather than a rewrite. Its whole surface is five names and two records
 * of numbers, and nothing in it needs a device to be tested.
 *
 * **M4.7a is the first thing here that remembers a frame.** {@link createNodeMotion}
 * holds one spring per node and retargets them from a `LayoutDelta`'s node
 * lists, which is the state a caller cannot supply: a `LayoutResult` says where
 * a node belongs and a spring is about where it currently is on the way there.
 * It is exported for the same reason the springs are, and it still owns no
 * clock. Two things it deliberately does not take are a `LayoutResult` and a
 * `LayoutDelta`: {@link MotionTarget} is a world-space centre, so the y flip
 * stays with whoever owns the layout exactly as `setNodes` already requires,
 * and `@prnt/dagr-layout` stays out of this package's dependencies. The bounds
 * change and the loop that drives every one of these are M4.7c's, below.
 *
 * **M4.7b added the edge half, and it is one decision with a state machine
 * around it.** {@link createEdgeMotion} is {@link createNodeMotion}'s shape for
 * routes, down to the defaults, so one delta's nodes and edges arrive together.
 * What it needed first was a CORRESPONDENCE: an edge is a polyline whose vertex
 * count changes between two routes, so there is nothing to retarget until
 * something says which point becomes which. {@link alignRoutes} is that
 * decision and is exported beside the motion for the same reason `spring.ts`
 * is: a caller animating edges with their own curve or their own clock needs
 * the correspondence before they need anything else, and it is a pure function
 * of two point lists.
 *
 * **M4.7c is where this package finally owns a clock, and it owns as little of
 * one as it can.** {@link createBoundsMotion} is the third half of the delta
 * consumer, the drawing's box sprung as a centre and two half-extents so it
 * never turns inside out on the way. {@link createSceneMotion} drives all three
 * halves from one delta and one clock, and adds the one property no half can
 * have alone: a scene delta is applied across nodes, edges and the box or not at
 * all, which is what the two-phase `planApply` on the halves exists for and why
 * that plan API is not exported. {@link createMotionLoop} is the starting half
 * of the opinion `render.md` has asked for since M4.6: a loop is woken rather
 * than started, stops itself on the frame that says settled, and takes its
 * scheduler as an option so that a caller who already coalesces a frame hands
 * theirs in and there is one loop rather than two. What none of the three does
 * is render, or read a `LayoutDelta`: the conversion and the draw stay with the
 * caller, as they have since M4.1.
 *
 * **M4.9a is the first thing this package says about the machine it is running
 * on.** `createRenderer` takes a `backend` preference and every renderer reports
 * the {@link RendererBackend} it came up on. three's `WebGPURenderer` has always
 * fallen back to WebGL2 by itself; what was missing was any way for a caller to
 * tell, and a fallback nobody can see is a performance cliff a consumer finds
 * first. Naming a backend turns the preference into a requirement and an unmet
 * one into a {@link BackendUnavailableError}. The selection logic is internal,
 * in `backend.ts`, because the seam a caller needs is the option and the
 * property.
 *
 * Not one three.js type appears in anything exported from this file. See
 * `types.ts` for why: three is a peer dependency, so it stays an implementation
 * detail of `webgpu-renderer.ts`.
 *
 * `PKG_NAME` is gone. It was scaffolding from the workspace's first commit,
 * nothing imported it, and an exported constant nobody uses is one more thing a
 * consumer can depend on by accident.
 *
 * The renderer implementation class is not exported either, only
 * {@link createRenderer}, because the factory is the only thing that awaits
 * `init()` and a renderer that exists but cannot draw is not worth being able
 * to construct. `webgpu-renderer.ts` exports the class to its own test, which
 * is a different thing from putting it on the package's surface.
 */

export { createBoundsMotion } from './bounds-motion.js';
export type { BoundsMotion, BoundsMotionFrame, BoundsMotionOptions } from './bounds-motion.js';
export type { ContextLostInfo } from './context-loss.js';
export { detectBackendSupport } from './backend-support.js';
export type { BackendProbeEnvironment, BackendSupport } from './backend-support.js';
export { Camera2D, fitZoom } from './camera.js';
export { FIT, ZOOM_IN, ZOOM_OUT, canvasPoint, keyCommand, wheelZoomFactor } from './camera-input.js';
export type { ClientPoint, ClientRect, KeyCommand, WheelLike } from './camera-input.js';
export type { Camera2DInit } from './camera.js';
export {
  BackendUnavailableError,
  DagrRenderError,
  MotionDesyncError,
  OverlayDisposedError,
  OverlayParentError,
  PickIdSpaceExhaustedError,
  RendererDisposedError,
  SceneDisposedError,
  UnknownInstanceHandleError,
} from './errors.js';
export type { DagrRenderErrorCode } from './errors.js';
export { alignRoutes, createEdgeMotion } from './edge-motion.js';
export type {
  AlignedRoutes,
  EdgeMotion,
  EdgeMotionDelta,
  EdgeMotionFrame,
  EdgeMotionOptions,
  EdgeMotionTarget,
  MotionEdge,
} from './edge-motion.js';
export {
  OVERLAY_INV_ZOOM_PROPERTY,
  OVERLAY_ZOOM_PROPERTY,
  createHtmlOverlay,
} from './html-overlay.js';
export type { HtmlOverlay, HtmlOverlayOptions, OverlayEntry, OverlayEntryInit } from './html-overlay.js';
export { measureHtmlSizes } from './measure-html.js';
export { createMotionLoop } from './motion-loop.js';
export type { FrameScheduler, MotionLoop, MotionLoopOptions } from './motion-loop.js';
export {
  DEFAULT_MOTION_HALF_LIFE,
  DEFAULT_MOTION_REST,
  createNodeMotion,
} from './motion.js';
export type {
  MotionFrame,
  MotionNode,
  MotionTarget,
  NodeMotion,
  NodeMotionDelta,
  NodeMotionOptions,
} from './motion.js';
export type { MeasureItem, MeasureOptions } from './measure-html.js';
export { CENTRE_ANCHOR } from './overlay-math.js';
export type { ElementAnchor, OverlayPlacement } from './overlay-math.js';
export { createRichNodes } from './rich-nodes.js';
export type { RichNode, RichNodeTier, RichNodes } from './rich-nodes.js';
export type { SceneStyle } from './instance-attributes.js';
export { advanceDashFlow, ribbonWidthAt } from './ribbon.js';
export type { RibbonDashStyle, RibbonStyle, RibbonWidth, RibbonWidthInput } from './ribbon.js';
export type { EdgeFrameStyle, SceneEdge, SceneEdgeGroup, SetEdgesOptions } from './scene-edges.js';
export { createSceneMotion } from './scene-motion.js';
export type {
  PreparedSceneDelta,
  SceneMotion,
  SceneMotionDelta,
  SceneMotionFrame,
  SceneMotionOptions,
  SceneMotionRoster,
} from './scene-motion.js';
export type { NodeShape, SceneNode } from './scene-nodes.js';
export {
  HALF_LIFE_OMEGA,
  SETTLE_OMEGA_1_PERCENT,
  omegaForHalfLife,
  stepSpring,
  stepSpring2D,
} from './spring.js';
export type { Spring2DState, SpringState } from './spring.js';
export { createRenderer } from './webgpu-renderer.js';
export type {
  BackendPreference,
  OrthoFrustum,
  Renderer,
  RendererBackend,
  RendererOptions,
  Size,
  Vec2,
  ViewportSize,
  WorldBounds,
} from './types.js';
export { createNodeGroupLayer, nodeGroupBounds } from './node-groups.js';
export type { NodeGroup, NodeGroupMember, NodeGroupLayer } from './node-groups.js';

export { shapeEdgePath } from './edge-path.js';
export type { EdgePathOptions } from './edge-path.js';

export { createPinchGesture } from './pinch-gesture.js';
export type { PinchDelta, PinchGesture } from './pinch-gesture.js';

export { clipInset, coverInset, visibleFrame, visualViewportInset } from './visible-frame.js';
export type { FrameInset, ScreenRect, VisibleFrame, VisualViewportBox } from './visible-frame.js';
