# @prnt/dagr-react

## Unreleased

- Fix: `DagrCanvas` threw `bounds have to span a positive area, got 0 by 0` once
  an empty graph's canvas had a size, and with `animate` it failed when a graph
  that was or had become empty was filled. It now waits for a node before it
  frames anything, and `onFrame` reports `bounds` as `null` while the graph is
  empty.
- Fix: `DagrCanvas` failed on a node laid out with no width or height
  (`a.size.width has to be above zero, got 0`), though a layout accepts one. It
  now leaves that node undrawn until it has a size. While the whole layout has
  no area, `onFrame` reports `bounds` as `null` and the canvas frames nothing
  but a group's boundary.
- Fix: `DagrCanvas` failed on a node under 8 units wide or high that had no
  corner radius set (`a.cornerRadius has to be at most half the smaller
  dimension (2.5), got 4`). The default radius, in `toSceneNodes` too, is now at
  most half the node's smaller side. A radius you set is still refused when it
  is larger than that.
- Fix: nodes or edges the renderer refused, such as a `cornerRadius` too big for
  its node, unmounted `DagrCanvas` to the nearest error boundary even with
  `onError` or `fallback` set. They now go to `onError` and `fallback`, and the
  canvas recovers once a later change is accepted. That includes a failed
  animation frame, which used to keep `fallback` up for good.
- With `animate`, `<Html node>` follows its node as drawn on every frame, as
  `nodeTiers` and `groups` do. It used to jump to the node's final box while the
  node was still gliding there, which the docs listed as a limitation. `<Html
  placement>` is unchanged.

## 0.2.0

- `createEdgeHitIndex` builds 3.7 to 6 times faster at 10,000 nodes in Node (one to four segments per edge), and nearly in proportion to its segments: the same answers, from a grid kept in flat typed arrays over the segments' bounds instead of a `Map` of arrays. The cells coarsen if the grid would exceed about four a segment.
- A `DagrCanvas` `fit()` or `focusNode` flight still under way when `inset`, the visual viewport or the canvas size changes works its target out again in the new frame, from where the camera is, and lands when it would have. It used to land where the old frame put it.
- `DagrCanvas` observes the visual viewport and frames in what it leaves, such as the part of the page a software keyboard covers without resizing it: the larger of `inset` and `visualViewportInset` on each side. A change keeps the camera and re-clamps it. Page pinch-zoom takes nothing off. Tested in jsdom and headless Chromium emulation (`bench/browser/visible-frame-check.mjs`), not yet on an iOS or Android device or with a software keyboard.
- Add `inset` to `DagrCanvas`: CSS pixels off each side that something drawn over the canvas covers. The first fit, `fit()`, `focusNode` and the camera limits frame what is left. Changing it keeps the camera and re-clamps it.
- Skip touch hover during a pinch, and allow mouse and pen clicks after a completed pinch.
- Use the shared core pinch gesture in `DagrCanvas`: extra contacts no longer stop the active pair, lost capture on the `DagrCanvas` element itself ends the pair (a `<canvas>` child losing it is a handover), a new primary sequence clears stale contacts, and coincident fingers pan without a zoom spike. Existing navigation and page-scroll modes remain.
- Add `onEdgeClick` and `onEdgeHover` to `DagrCanvas`. Edges are hit on the
  CPU against the edges as drawn, within half the ribbon's width plus the
  pointer's slack, and only where no node is hit. Without either handler a
  click on an edge stays a background click.
- Add an edge kind, `{ kind: 'edge', edgeId }`, to `GraphHitTarget`, so a
  hit provider can answer an edge (for example from `createEdgeHitIndex`) and
  `useGraphInteraction` selects it like a node: press and release on the same
  edge in one displayed revision. `sameGraphHitTarget` never equates an edge
  with a node of the same id. The union is wider, so code that assumes a
  target is a node or a port no longer compiles: reading `nodeId` without
  checking `kind`, a two-way branch such as
  `t.kind === 'node' ? t.nodeId : t.portId`, or an exhaustive `switch` that
  returns from every case or ends in a `never` check. A `switch` that does
  neither still compiles and skips edges. Check for `'edge'` too.
- Add `createEdgeHitIndex`, which tests a point against drawn edge centrelines
  within a tolerance, nearest centreline first, for a host with its own
  surface.
- Add `hitTesting` to `DagrCanvas`. `'gpu'` answers mouse hover and clicks
  from `Renderer.pickNode` through `createPickedNodeHitProvider`, primed from
  hover; touch and pen keep the CPU index. The default stays `'cpu'`.
- Add `createPickedNodeHitProvider`, which answers the synchronous
  `GraphHitProvider` contract from asynchronous picks such as
  `Renderer.pickNode`: only from a pick settled for the same world point and
  displayed revision, and stale otherwise.
- Fix: a `DagrCanvas` whose graph started with no edges now draws the edges
  added later. The cause and the fix are in `@prnt/dagr-render`.

## 0.1.4

- Lockstep release with the explorer's drawer-aware camera and icon controls. No runtime API changes in this package.

## 0.1.3

- Add `navigation` (wheel zoom, two-finger touch pinch, drag pan, keyboard) to `DagrCanvas`,
  inside the default camera limits. Off by default.
- Add `onNodeClick`, `onNodeHover` and `onBackgroundClick`, backed by an exact
  CPU hit test of the node silhouettes currently drawn, including mid-animation
  geometry (M5.2b). `createNodeHitIndex` is exported for hosts with their own
  surface. Edges, ports and GPU picking are not hit targets.
- Add `apiRef` and the same methods on `useDagrCanvas()`: `focusNode(id, options)`
  and `fit(options)` fly the camera, interruptibly, and jump under
  `prefers-reduced-motion`.
- Add `nodeTiers` and `nodeData` for level of detail by zoom: HTML tiers gated
  by on-screen node width over the GPU shape, only for nodes in view. Tier
  elements are tagged with `data-dagr-node-id` and activate on Enter or Space.
- `DagrCanvasProps` and `DagrCanvas` gain a defaulted type parameter `T = string`
  for the tier data. `nodeTiers` and `nodeData` are a typed pair: `nodeData` is
  required unless the tiers are `RichNodeTier<string>`. Existing code compiles
  unchanged. `DagrCanvasProps` is now a type alias of `DagrCanvasBaseProps` and
  `DagrNodeTierProps<T>`, all exported. `fit()` returns whether it moved.
  Focus on a tier card survives pooling and tier swaps.
- Add `touchNavigation` (`'drag'` default, or `'two-finger'` to leave one-finger
  scroll to the page), `maxPixelRatio`, `onContextLost` (the canvas rebuilds its
  renderer, up to three times in ten seconds) and `fallback` (rendered instead of
  throwing when the renderer cannot be built).
- Node hits fall back to the nearest centre within 22 CSS pixels for touch and
  4 for a mouse, and the hit grid is sized from the median node.
- Animated frames feed `nodeTiers` only the nodes that moved, call `nodeData`
  once per node, and skip recomputing camera limits when the hull is unchanged.
  Regions that scroll or edit themselves (`textarea`, `contenteditable`,
  overflow, `data-dagr-no-zoom`) keep the wheel and the pointer.
- Re-export the `RichNode` and `RichNodeTier` types.

## 0.1.2

- Add live `edgePath` options for routed, smooth, and orthogonal edges, including animated graphs.
- Add `useGraphInteraction` for revision-safe controlled node and port
  selection, click-versus-pan gestures, pointer cancellation, touch capture,
  native controls, and caller-owned camera movement through a synchronous hit
  provider.

## 0.1.1

- Add content-aware pan and zoom limits: fit the graph at minimum zoom, fit a node at maximum zoom, and keep navigation inside padded bounds. Limits follow resize and content changes. Enabled by default in `DagrCanvas`; opt out with `cameraLimits={false}`.

## 0.1.0

- Add labeled node-group boundaries with camera synchronization and explicit visual membership.


### Added

- `DagrCanvas.onLayout` supplies a fourth argument, `continues`, so consumers
  can count delta changes only when the delta continues the prior committed
  layout. The signal works with animation on or off and resets on cold runs,
  failed layouts, and skipped intermediate layouts. Existing callback handlers
  taking fewer arguments remain compatible.

- **M5.3b: the `@prnt/dagr-render` types this package's own props are spelled in are
  re-exported**, as types: `Renderer`, `HtmlOverlay`, `RibbonStyle`,
  `SceneStyle`, `SceneMotionOptions`, `SceneMotionFrame`, `SceneNode`,
  `SceneEdge` and `WorldBounds`. A consumer whose only contact with the renderer
  is `<DagrCanvas>` had to depend on `@prnt/dagr-render` to write one type
  annotation: naming an `animate` value needs `SceneMotionOptions`, and a named
  `onFrame` handler needs `SceneMotionFrame` and `Renderer`. The first consumer
  outside this package declared that dependency and never touched it at
  runtime, which is what surfaced this. Re-exported rather than redeclared, so
  they stay the same types; `@prnt/dagr-render` remains a peer dependency and is
  still where anything driving the renderer itself imports from.

- **M5.3a: an edit animates.** `<DagrCanvas animate>` glides a node to its new
  layout instead of cutting to it, and the same prop carries the feel:
  `animate={{ halfLifeSeconds, restEpsilon }}` is `@prnt/dagr-render`'s two numbers,
  compared by value the way `config` is. A prop rather than a hook because the
  component already owns the four things a hook would have to hand back out
  (the coalesced frame, the renderer, the scene conversions, and the delta),
  and `createMotionLoop`'s scheduler option is what keeps that from foreclosing
  the other shape: the loop is given the component's own `requestDraw`, so
  there is one frame budget rather than two and a burst of edits in one task is
  one frame.
- `onFrame` on `<DagrCanvas>`, called with the sprung scene and the renderer
  about to draw it, after `setNodes` and `setEdges` and before `render`. This
  is where a following camera lives: the component still fits once and never
  refits, and `fitBounds` on `frame.bounds` is the caller's line of code.
- `animation.ts`: `toMotionDelta`, `toMotionRoster` and `retarget`, exported on
  `scene.ts`'s precedent, for a caller driving `@prnt/dagr-render`'s scene motion
  themselves. `retarget` is where one decision is written down: a delta is a
  difference from a drawing, a cold run is not, and the second reseats.
- `DagrLayoutState.delta`, the `LayoutDelta` of the edit that produced this
  layout, or `null` for a run that was cold. `null` is a statement rather than a
  missing value: there is no previous drawing to be a difference from.
- `DagrLayoutState.from`, the drawing that delta is a difference FROM. **Apply a
  delta only when this is the result you are already drawing.** React renders
  the latest snapshot of an external store rather than every one, so two mutating
  calls in one task are two layouts and one commit, and a consumer whose effect
  runs per commit is handed a delta measured against a drawing it never drew.
  The motion cannot catch that for you: it refuses a delta naming an id whose
  presence it disagrees about, and a delta naming only ids it holds applies
  cleanly and leaves the drawing wrong in silence. This field makes the check an
  identity comparison. `<DagrCanvas animate>` does it for you.
- `onLayout` takes the delta and its `from` as second and third arguments,
  because the numbers a consumer wants to show about incremental layout (how
  many nodes moved, how many did not) live in the delta and nowhere else, and
  calling `useDagr` again to reach them would lay the graph out twice. It is
  called once per COMMIT, so `from` is not optional care there either: a
  consumer counting an edit's moves off a delta that skipped one would count the
  last hop and show the wrong number.
- **M5.1: the package.** `<DagrCanvas>`, `useDagr`, `<Html>` and
  `useDagrCanvas`, plus the `LayoutResult` to scene conversion the renderer
  deliberately does not own. The package had been a scaffold since the
  workspace's first commit, empty by decision until there was a component to
  provide the context `<Html>` needs.
- `scene.ts`: `toSceneNodes`, `toSceneEdges`, `toWorldBounds`,
  `nodeWorldBounds`, `NodeAppearance` and the two callback types, with
  `DEFAULT_NODE_APPEARANCE` and `DEFAULT_EDGE_COLOR`. Pure, DOM-free, and the
  first place in the workspace to flip y-down layout coordinates into the
  renderer's y-up world. M5.3a's `animation.ts` is the second, for deltas.
- `CanvasContextError`, code `OUTSIDE_CANVAS`. No abstract base yet, on
  `@prnt/dagr-render`'s precedent: a base over a family of one is a family only in
  the sense that a single point is a line.
- `DEFAULT_EDGE_GROUP_ID`, exported so a caller adding a group of their own
  does not collide with the component's.

### Removed

- `PKG_NAME`, as it went from `@prnt/dagr-render` for the same reason: scaffolding
  from the workspace's first commit, imported by nothing, and an exported
  constant nobody uses is one more thing a consumer can depend on by accident.

### Dependencies

- `@prnt/dagr-graph` and `@prnt/dagr-render` are PEER dependencies (plus devDependencies,
  for the workspace link and the topological build order), on the argument
  `@prnt/dagr-layout` already makes about `@prnt/dagr-graph`: both put a class with
  `#private` fields on this package's surface (`Graph`, and `Camera2D` through
  `Renderer.camera`), which makes them nominally typed, so two copies in a
  consumer's tree are not interchangeable.
- `@prnt/dagr-layout` is a plain dependency. Everything it puts on this surface
  (`LayoutResult`, `LayoutConfig`) is a structural interface, so a duplicate
  copy is harmless, and a consumer who only wants a canvas should not have to
  install the layout engine to get one.
- `react` and `react-dom` are peers. `react-dom` is not optional: `<Html>` is a
  portal.

### Changed

- A relayout that fails is REPORTED unless it is an `EngineStateError`, which is
  recovered from with a cold run. Recovering from all of them would make a
  failure reachable only under a warm start invisible: every edit would come
  back cold, undelta'd and unanimated, with nothing saying why. The cost is that
  such a failure now reaches an error boundary rather than degrading quietly to
  a correct but unanimated drawing, which is the same treatment the identical
  failure from a cold run already gets.
- **`useDagr` holds a `createLayout` engine across renders.** An edit is
  `relayout(patch)` rather than a cold `layout()`, which is where the delta
  comes from and what makes the drawing stable under an edit rather than merely
  correct. The engine runs in the graph listener, which is neither render nor an
  effect: `relayout` does not apply its patch, so the patch has to be consumed
  exactly once and in order, and draining a queue during render is a side effect
  concurrent rendering is entitled to discard and run again. There is no queue.
  The engine is disposed when the hook stops watching, and a resubscribe
  rebuilds it and lays the graph out cold, which is the designed recovery for an
  engine and a graph that have fallen out of step.
- Every optional prop on `DagrCanvasProps`, and `UseDagrOptions.config`, is
  declared `?: T | undefined` rather than `?: T`. Under
  `exactOptionalPropertyTypes`, which this repo sets and a careful consumer sets
  too, `?: T` refuses a key that is present holding `undefined`, so
  `animate={reducedMotion ? undefined : feel}` did not compile. `@prnt/dagr-render`
  and `@prnt/dagr-layout` widened their option types for the same reason.
- The first run for a graph is still synchronous and still during render, and
  the whole state object is still referentially stable across a render that
  changed nothing. It is NOT guaranteed to be observed once per layout, which is
  why `from` exists: React renders the latest snapshot of an external store
  rather than every one, so two mutating calls in one task are two layouts and
  one commit, and a consumer applying deltas has to notice.
- **The tarball a consumer installs (M5.4a).** `files` now ships `src`,
  `README.md` and `LICENSE` beside `dist` and `CHANGELOG.md`, and
  `publishConfig.access` is `"public"`. The package has a README for the first
  time, which is what an npm page renders.

  `src` is shipped because the build emits `declarationMap` and `sourceMap`
  against a `files` list that had no `src` in it, so every map this package
  published pointed at a file the tarball did not carry: 128 of them across the
  five published packages, verified by packing rather than by reading the
  manifests. The alternative was to stop emitting the maps, which would have
  closed the door on TypeScript project references, because `composite`
  requires `declaration` and effectively wants `declarationMap`. Shipping the
  source costs about 40% of the tarball and buys go-to-definition landing on
  the real TypeScript rather than on a `.d.ts`.

  THE PUBLISH COMMAND IS `pnpm publish`, NOT `npm publish`. `npm pack` leaves
  pnpm's `workspace:` protocol in the published manifest, where it resolves to
  nothing; `pnpm pack` rewrites it to the sibling's real version, checked on the
  same package in the same tree. The `packaging` workspace member is the gate
  that keeps this true: it packs every published package on every `pnpm test`
  and reads the tarball back.
