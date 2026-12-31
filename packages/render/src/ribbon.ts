import { fillCoverage } from './sdf.js';
import type { Arith } from './sdf.js';
import type { Vec2, WorldBounds } from './geometry.js';
import { requireAtLeast, requireFinite, requirePositive } from './validate.js';

/**
 * M4.5's arithmetic: a route's control points turned into ribbon geometry, and
 * the coverage the ribbon's fragment shader evaluates.
 *
 * Everything here is plain numbers. `ribbon-nodes.ts` is the TSL half, and it
 * holds no formula of its own, exactly as `sdf-nodes.ts` holds none of
 * `sdf.ts`'s. The split buys the same thing it bought M4.2: the expression tree
 * the shader evaluates is the tree `test/ribbon.test.ts` executes, so a join
 * that pinches or a dash that drifts fails a test in Node rather than a
 * screenshot on somebody's machine.
 *
 * ## The width is in SCREEN space, and that decision is the file
 *
 * A ribbon is `halfWidthPixels` DEVICE pixels from its centreline, at every
 * zoom. The ROADMAP asks for this to be stated because it is visible in every
 * screenshot afterwards, so here is the whole argument.
 *
 * The demo's derived zoom range runs from the whole campaign fitted to its
 * smallest node framed: 0.05 to 19.2 CSS pixels per world unit at 1003x597,
 * both ends moving with the viewport, which is what M4.4 drawing the campaign
 * made of the range P2 built. The ladder it replaced ran 0.45 to 134 on the
 * same canvas, and the argument below was first measured against that.
 * That is a factor of 384 for the campaign and 298 for the ladder, and no
 * world width survives either: one wide enough to see at the floor is a slab
 * across the card it was meant to connect at the ceiling, and one that looks
 * right at the ceiling is under a hundredth of a pixel at the floor, which is
 * the sub-pixel fade M4.2 already documented. A graph that spans decades of zoom
 * is the only kind this engine is for.
 *
 * The campaign's floor has moved DOWN since, and in the direction that makes the
 * argument stronger: D2 raised the demo's node and rank separations, which grows
 * the scene and therefore lowers the derived floor, so the range on its stage is
 * now 0.026 to 19.2 and the factor is 748.
 *
 * The second argument is about what an edge IS. `@prnt/dagr-layout` gives a node a
 * `Size` and gives an edge a polyline and nothing else, so any world width for
 * a ribbon would be invented here rather than laid out there. An edge is a
 * relation between two boxes; its thickness is a property of the drawing, like
 * an outline's, and `sdf.ts` already measures outlines in device pixels for the
 * same reason.
 *
 * **What it costs, stated rather than implied, at both ends of the range.** A
 * ribbon no longer scales with the boxes it joins, so at card zoom a 3 pixel
 * edge meets a node the size of the viewport and reads as a wire rather than
 * as a road. The far end is the worse one, and it is measured: the campaign's
 * edges come to 21.1M world units of centreline, and at the fitted 0.05 device
 * pixels per world unit a 3 pixel width would paint 529% of the viewport, or
 * 176% at 1 pixel. D2's spacing moved both inputs and left the conclusion
 * exactly where it was, which is worth the sentence because it is structural
 * rather than lucky: coverage at a fixed pixel width is centreline times the
 * floor, centreline grows with the separations and the floor falls with them,
 * so on the demo's current 1102 by 598 stage 21.1M at 0.0514 is 165% at one
 * pixel and 42.0M at 0.0257 is 164%. (The 529% and 176% above are the same
 * arithmetic on M4.5's own 1003 by 597 canvas, which is what makes them a
 * comparison against each other and not against these two.) What DOES fall with
 * the spacing is the ink AFTER the fade, which goes as the square of the floor:
 * a quarter of the viewport to an eighth. A drawing cannot be five times its own canvas, so a constant
 * pixel width is the right DEFAULT and not the right answer everywhere. Since
 * the half width is a uniform the remedy costs nothing here: a scene clamps it
 * against the world-space width and fades the alpha below the floor, which
 * {@link ribbonWidthAt} is. M4.5's demo half owes that, and pays it.
 *
 * The geometry also cannot carry world positions for its own boundary, since
 * where the boundary is depends on the zoom: what a vertex carries is a unit
 * OFFSET, and the vertex stage multiplies it by the half width in pixels over
 * the pixels per world unit. That is one multiply and one uniform, and it is
 * the reason nothing here has to be re-tessellated when the camera moves.
 *
 * Three things fall out of the decision, and they are why it is worth taking
 * rather than merely defensible:
 *
 * - **Every join is scale-free.** The miter test below is an angle test, so the
 *   geometry that is correct at one zoom is correct at all of them. A join rule
 *   that compared the width against a segment's length (the usual inner-side
 *   clamp) could not be decided on the CPU at all once the width is in pixels,
 *   because the two are in different spaces until a camera says otherwise.
 * - **The antialiasing width is exactly 1**, because the unit is the device
 *   pixel. {@link ribbonCoverage} needs no `dFdx`, no `dFdy` and no camera: the
 *   whole of `antialiasWidth`'s subject in `sdf-nodes.ts` does not arise here.
 * - **Dashes are in pixels too**, so a dash pattern looks the same and flows at
 *   the same apparent speed at every zoom, which is what makes it read as
 *   direction rather than as a texture that breathes when you scroll.
 *
 * The door is not closed. A world-space ribbon is this same geometry with the
 * half width multiplied by the pixels per world unit before it reaches the
 * shader, which is a change to one uniform's value at one call site. What is
 * decided here is what the shipped material does, not what the arithmetic can
 * express.
 *
 * ## One indexed mesh, not instances
 *
 * M4.3 instances nodes because a node is one shape drawn thousands of times
 * with different attributes. A ribbon is not: every route has its own point
 * count, so the only thing an instance could be is a SEGMENT, and a per-segment
 * instance has to compute its own joins in the vertex shader from the
 * neighbouring points. That moves the join arithmetic into TSL, where no test
 * in this repository can execute it, to save a buffer this file builds in one
 * pass. Measured on this box, 7,100 routes of 2 to 9 points come to 77,000
 * vertices and 2.5 MB of buffers as polylines, rebuilt only when a layout
 * changes; see {@link DEFAULT_FLATTEN_TOLERANCE_FRACTION} for what `'smooth'`
 * costs and why its default is relative.
 *
 * So {@link tessellateRibbons} returns attribute arrays and a triangle index
 * for the whole scene at once, with a {@link RibbonRange} per route so a caller
 * can colour, highlight or drop one edge's vertices without re-tessellating the
 * rest.
 *
 * ## Units, stated once
 *
 * Positions and arc lengths are WORLD units, because they come from a layout.
 * Half widths, dash periods and dash flow are DEVICE pixels, per the decision
 * above. `offset` is in half-width units: a unit vector on a straight run, and
 * longer at a mitred corner by exactly the factor that keeps the boundary
 * parallel to the centreline. `across` is the same quantity normalised to
 * `[-1, 1]` for the fragment stage, which is not the length of `offset` and so
 * cannot be derived from it.
 *
 * Validation is at the boundary and never inside a coverage function, which is
 * the rule `sdf.ts` states and the reason is the same: a coverage function runs
 * once per fragment per frame and cannot throw anywhere a caller would see it.
 * {@link tessellateRibbons} and {@link requireRibbonStyle} are the boundary.
 */

/** How far past the visible edge the geometry is built, in DEVICE pixels. */
export const RIBBON_AA_PADDING_PIXELS = 1;

/**
 * The default miter limit: the longest a corner vertex may travel from the
 * centreline, in half widths, before the join falls back to a fan instead.
 *
 * The miter length is `1 / cos(turn / 2)`, so this is a statement about angles:
 * a right-angle turn costs 1.41 and stays mitred, a 120 degree turn costs
 * exactly 2 and is the last one that does. Past that the spike would be longer
 * than the ribbon is wide, which on a 3 pixel edge is a 6 pixel dart pointing
 * away from the drawing.
 *
 * SVG's default is 4, which is a 151 degree turn. That is the right default for
 * a stroke that might be 20 pixels wide and wants its corners sharp; a graph
 * edge is 2 to 3 pixels wide and its corners are incidental, so the cheaper
 * bevel wins earlier here.
 */
export const DEFAULT_MITER_LIMIT = 2;

/**
 * Segments shorter than this in world units are dropped before anything is
 * tessellated.
 *
 * A zero-length segment has no direction, so its normal is a division by zero
 * and every vertex downstream of it is a `NaN`. That is not hypothetical:
 * `polylineRouteStage` in `@prnt/dagr-layout` documents a self loop as two identical
 * points at one node's centre, so the shortest route in the campaign is exactly
 * this case. The threshold is absolute rather than relative because it exists
 * to keep the squared length out of underflow, and a world unit is a layout
 * coordinate: 1e-9 of one is nothing any camera in this package can resolve.
 */
export const MIN_SEGMENT_WORLD = 1e-9;

/**
 * How far the outer boundary of a fanned corner may fall short of the half
 * width, as a fraction of it.
 *
 * A fan approximates a rounded corner with flat facets, so its boundary is the
 * INSCRIBED polygon: exact at each facet's ends and short by `1 - cos(span / 2)`
 * in the middle. The first version of this fan used one midpoint past 120
 * degrees and nothing else, which left a 179 degree turn a single pair of 89.5
 * degree facets and a boundary at 0.710 of the half width mid-facet, a 29%
 * narrowing at exactly the hairpins the fan exists to serve. Worse, the
 * midpoint's threshold was a hard-coded constant unrelated to the miter limit,
 * so a limit between 1 and 2 bevelled some turns with NO midpoint at all: at a
 * limit of 1.5 a 120 degree turn measured 0.500.
 *
 * The suite missed it because the no-pinch sweep samples VERTICES, where the
 * offset is a unit vector by construction and the boundary is exact whatever
 * the facet count. A tessellation is not its vertices, and a property that
 * holds at every vertex can still fail everywhere between them.
 *
 * 5% is 0.075 of a device pixel on a 3 pixel ribbon, which is under a tenth of
 * the pixel it would show up in. It costs facets: a 179 degree turn is 5 of
 * them where a bound of 10% would be 4 and the old code was 2.
 */
export const FAN_RADIUS_TOLERANCE = 0.05;

/**
 * The widest one facet of a fan may span, derived from
 * {@link FAN_RADIUS_TOLERANCE}: `2 * acos(1 - tolerance)`, which is 36.4
 * degrees at 5%.
 *
 * Derived rather than written down, so the tolerance is the number a reader
 * changes and the angle cannot drift out of agreement with it.
 */
export const MAX_FAN_FACET_RADIANS = 2 * Math.acos(1 - FAN_RADIUS_TOLERANCE);

/**
 * The chord tolerance used when a caller states none: a fraction of the
 * route's own MEAN SEGMENT LENGTH, rather than a number of world units.
 *
 * **The option is absolute and the default is relative, and the split is the
 * point.** An absolute tolerance is the meaningful contract, because the
 * quantity a caller cares about is chord error in world units, which is what
 * turns into pixels of faceting at a given zoom: a flattened curve is within
 * the tolerance of the true curve, so faceting stays under half a device pixel
 * while `tolerance * pixelsPerWorldUnit <= 0.5`. But no absolute NUMBER is
 * right for two scenes at once. The ladder is 2,205 world units across and the
 * campaign is 96,455, with a median gap between crossings near 2,000, so a
 * tolerance calibrated for one is either invisible detail or visible faceting
 * in the other. Measured: at a flat 0.05 world units the campaign's 7,100
 * routes flatten to 2.2 million vertices, 76 MB of buffers and nearly a second
 * of single-threaded work, because 0.05 is 2.5e-5 of a typical span.
 *
 * A fraction of the mean segment is scale free: the sagitta of a span scales
 * with its length, so segments per span comes out the same at every scale.
 * Measured at both scales for the same shape, this default gives 6.0 points per
 * span and a tenth of it gives 17.3, a ratio of 2.9 against the 3.16 the rule
 * predicts. That is the trade to make deliberately,
 * because an adaptive subdivision's segment count grows as the INVERSE square
 * root of the tolerance: a tenth of this tolerance is about three times the
 * points, not a third.
 */
export const DEFAULT_FLATTEN_TOLERANCE_FRACTION = 0.01;

/**
 * The subdivision depth cap on {@link RibbonOptions.curve} `'smooth'`, which
 * bounds one cubic at 2^6 = 64 straight segments however sharp it is.
 *
 * A cap rather than an option: the tolerance is the knob a caller wants, and
 * this is the guard that keeps a pathological control polygon from turning one
 * edge into a megabyte. Reaching it means the curve is faceted at the stated
 * tolerance, which is a drawing that is slightly wrong rather than a tab that
 * stops responding.
 */
export const MAX_FLATTEN_DEPTH = 6;

/**
 * The exponent on segment length in the Catmull-Rom knot spacing: 0.5, which is
 * the CENTRIPETAL parameterisation.
 *
 * Uniform spacing (0) is the textbook Catmull-Rom and produces cusps and self
 * intersections wherever consecutive points are unevenly spaced, which is every
 * route that leaves a wide box and then steps through evenly spaced dummies.
 * Chordal (1) removes those and overshoots instead. Centripetal is the one with
 * a proof that it never cusps and never self-intersects, and it costs one
 * square root per point.
 */
export const CATMULL_ROM_ALPHA = 0.5;

/** One route to draw: an id to hand back, and its centreline control points. */
export interface RibbonRoute {
  /**
   * Echoed on this route's {@link RibbonRange}, and how a later call that is
   * given this build as `previous` finds the route to copy. Uniqueness is the
   * caller's business: two routes sharing an id produce two ranges, in input
   * order, and only the first can be copied by id.
   */
  readonly id: string;

  /**
   * The centreline, in world units, source to target. `RoutedEdge.points` from
   * `@prnt/dagr-layout` is exactly this, and its direction is a contract there, which
   * is what makes {@link ribbonCoverage}'s dash flow mean "towards the target".
   */
  readonly points: readonly Vec2[];
}

/**
 * How {@link tessellateRibbons} treats the points it is given.
 *
 * Every field is declared `?: T | undefined` rather than `?: T`, which under
 * this repo's `exactOptionalPropertyTypes` are different types: the second
 * rejects an explicitly `undefined` value, and a caller threading its own
 * config through has exactly that. `@prnt/dagr-graph` and `@prnt/dagr-layout` settled
 * the same question the same way, `NetworkSimplexOptions` with the argument
 * written out.
 */
export interface RibbonOptions {
  /**
   * `'polyline'`, the default, draws the control points as they are: the route
   * bends where the layout put a dummy, which is where that layer decided the
   * edge should cross it.
   *
   * `'smooth'` runs a centripetal Catmull-Rom spline THROUGH every control
   * point, converts each span to a cubic Bezier and flattens it to
   * {@link RibbonOptions.flattenToleranceWorld}. Through rather than near: a
   * dummy's coordinate is the crossing the order stage chose, so a curve that
   * used the points as a cage and missed them would undo the layout it came
   * from.
   */
  readonly curve?: 'polyline' | 'smooth' | undefined;

  /** See {@link DEFAULT_MITER_LIMIT}. At least 1, where 1 bevels every corner. */
  readonly miterLimit?: number | undefined;

  /**
   * The chord tolerance for `'smooth'`, in WORLD units. Ignored otherwise. See
   * {@link DEFAULT_FLATTEN_TOLERANCE_FRACTION}.
   *
   * The unit is in the name because it is the one quantity on this surface
   * that is not in device pixels, and the screen-space width decision is
   * exactly what makes that worth stating twice: a caller reading `halfWidth`
   * and `period` in pixels has no reason to guess that this one is not.
   */
  readonly flattenToleranceWorld?: number | undefined;

  /**
   * The finest chord tolerance `'smooth'` may use, in WORLD units: a route whose
   * tolerance would be smaller takes this one. For a frame the next one replaces,
   * drawn at a zoom where the usual tolerance is far below a pixel.
   */
  readonly minFlattenToleranceWorld?: number | undefined;

  /**
   * The part of the world `'smooth'` is wanted in: a route whose curve cannot
   * enter it is drawn along its points instead. For a frame the next one replaces,
   * where most routes are out of view.
   */
  readonly smoothNear?: WorldBounds | undefined;
}

/**
 * Where one route's vertices and triangles landed in the geometry.
 *
 * The reason ranges exist rather than one buffer per route: a caller that wants
 * to colour an edge, fade the overlay kinds out at low zoom or highlight a
 * hovered path writes into a slice of one attribute array, and a caller that
 * wants a scene draws one mesh. Both counts are inclusive of nothing else: the
 * next range starts where this one ends.
 *
 * A route whose points collapse to a single distinct position (a self loop, an
 * empty array) gets a range with zero counts rather than being dropped, so a
 * caller walking ranges beside its own edge list stays in step.
 */
export interface RibbonRange {
  readonly id: string;
  /** The first vertex, as an index into the attribute arrays by VERTEX not by float. */
  readonly vertexStart: number;
  readonly vertexCount: number;
  /** The first index, as an offset into {@link RibbonGeometry.index}. Three per triangle. */
  readonly indexStart: number;
  readonly indexCount: number;
}

/**
 * The attribute arrays and the triangle index for a whole scene of ribbons.
 *
 * `Float32Array` throughout, which is what a `BufferGeometry` attribute wants
 * and is enough for the coordinates a layout produces: a campaign 100,000 world
 * units across resolves to about 0.008 of a unit at its far corner, four orders
 * of magnitude under a device pixel at the zoom that would show it.
 *
 * Each array has exactly its counts, but can be a view over a builder buffer up
 * to a quarter longer, which the geometry keeps alive: copying all five was a
 * measurable share of a 13,169-route `setEdges`, and both backends upload a
 * view by its own range. Do not read `.buffer`; it can be longer than the
 * data.
 */
export interface RibbonGeometry {
  /** The centreline point each vertex sits on, world units, 2 floats per vertex. */
  readonly position: Float32Array;

  /**
   * Which way and how far this vertex leaves the centreline, in half widths, 2
   * floats per vertex. Unit length on a straight run; `1 / cos(turn / 2)` long
   * at a mitred corner, which is exactly what keeps the boundary parallel to
   * the centreline through the corner; zero at the centre vertex of a bevel.
   */
  readonly offset: Float32Array;

  /**
   * The same quantity as a signed fraction of the half width, 1 float per
   * vertex: `+1` on the left of the direction of travel, `-1` on the right, `0`
   * on the centreline.
   *
   * Not derivable from {@link offset}, which is longer than 1 at a miter while
   * this stays at 1, and that difference is the point: the PERPENDICULAR
   * distance from the centreline at a miter vertex is exactly one half width,
   * which is what makes an interpolated `across` the true distance across every
   * triangle rather than an approximation of it.
   */
  readonly across: Float32Array;

  /**
   * Distance from this route's first point along its centreline, in world
   * units, 1 float per vertex. Restarts at zero for each route, which keeps the
   * magnitude near the length of one edge rather than the length of a scene:
   * the dash phase is a fraction of this multiplied by the zoom, and a
   * float32 with six digits of headroom left is what keeps a dash from
   * shimmering at the far end of a long ribbon.
   *
   * Both ribs of a bevelled corner carry the SAME arc length, so a dash runs
   * continuously through a join. The wedge between them is therefore at one
   * phase across its whole area: a dash edge that lands exactly on a bevelled
   * corner draws that wedge entirely on or entirely off, which is a notch of a
   * pixel or two at a turn sharper than 120 degrees.
   */
  readonly arc: Float32Array;

  /** Triangles, three indices each, wound counter-clockwise. */
  readonly index: Uint32Array;

  /** One per input route, in input order. See {@link RibbonRange}. */
  readonly ranges: readonly RibbonRange[];

  /** Vertices, not floats. `position.length` is twice this. */
  readonly vertexCount: number;

  /** Indices, not triangles. `index.length` is this. */
  readonly indexCount: number;

  /** Every route's points as given, for the next build to compare against. */
  readonly given: RibbonGiven;

  /** Vertices copied from unchanged routes in the previous build. */
  readonly copiedVertices: number;
}

/**
 * The points each route of a build was given, in its ranges' order.
 *
 * Plain arrays rather than typed ones: a fresh pair of large typed arrays per
 * build raised Node's full collections at 13,169 smooth routes from 8 to 51
 * over 400 builds, which cost more than the reuse saved.
 */
export interface RibbonGiven {
  /** x then y, per point. */
  readonly coordinates: readonly number[];
  /** Route `i`'s coordinates are `starts[i]` up to `starts[i + 1]`. */
  readonly starts: readonly number[];
  /**
   * The tolerance route `i` was flattened to when
   * {@link RibbonOptions.minFlattenToleranceWorld} made it coarser, infinity when
   * {@link RibbonOptions.smoothNear} left it unsmoothed, or 0.
   */
  readonly coarsened: readonly number[];
}

/**
 * The arrays under construction, before they are fitted into a
 * {@link RibbonGeometry}.
 *
 * Typed arrays that double when full, written in place, because
 * `Renderer.setEdges` tessellates on every frame of an animation: accumulating
 * into `number[]` and converting at the end took 13,169 smooth routes 32 ms on
 * an Apple M4, against 18.7 ms for this when it replaced them. A counting pass before the walk would
 * avoid the doubling too, but the count depends on which joins mitre and which
 * fan, so unless it came from the same function that makes those decisions it
 * could disagree with the walk in a way that writes past an end. Growing on
 * demand cannot.
 */
class RibbonBuilder {
  position: Float32Array;
  offset: Float32Array;
  across: Float32Array;
  arc: Float32Array;
  index: Uint32Array;
  vertexCount = 0;
  indexCount = 0;

  constructor(hint: RibbonSizeHint | undefined, spare: RibbonGeometry | undefined) {
    const [leastVertices, mostVertices] = spareWindow(hint?.vertexCount, INITIAL_BUILDER_VERTICES);
    const [leastIndices, mostIndices] = spareWindow(hint?.indexCount, INITIAL_BUILDER_VERTICES * 3);
    const vertices = Math.max(
      Math.ceil((hint?.vertexCount ?? 0) * HINT_HEADROOM),
      INITIAL_BUILDER_VERTICES,
    );
    const indices = Math.max(
      Math.ceil((hint?.indexCount ?? 0) * HINT_HEADROOM),
      INITIAL_BUILDER_VERTICES * 3,
    );
    this.position =
      spareBuffer(spare?.position, leastVertices * 2, mostVertices * 2) ??
      new Float32Array(vertices * 2);
    this.offset =
      spareBuffer(spare?.offset, leastVertices * 2, mostVertices * 2) ??
      new Float32Array(vertices * 2);
    this.across =
      spareBuffer(spare?.across, leastVertices, mostVertices) ?? new Float32Array(vertices);
    this.arc = spareBuffer(spare?.arc, leastVertices, mostVertices) ?? new Float32Array(vertices);
    this.index =
      spareBuffer(spare?.index, leastIndices, mostIndices) ?? new Uint32Array(indices);
  }

  vertex(x: number, y: number, offsetX: number, offsetY: number, across: number, arc: number): number {
    const vertex = this.vertexCount;
    if (vertex === this.across.length) this.#growVertices();
    this.position[vertex * 2] = x;
    this.position[vertex * 2 + 1] = y;
    this.offset[vertex * 2] = offsetX;
    this.offset[vertex * 2 + 1] = offsetY;
    this.across[vertex] = across;
    this.arc[vertex] = arc;
    this.vertexCount = vertex + 1;
    return vertex;
  }

  /**
   * The two boundary vertices at one centreline point, left then right, behind
   * one capacity check. Returns the left one's index; see {@link Rib}.
   */
  rib(x: number, y: number, offsetX: number, offsetY: number, arc: number): Rib {
    const left = this.vertexCount;
    if (left + 2 > this.across.length) this.#growVertices();
    const { position, offset, across } = this;
    position[left * 2] = x;
    position[left * 2 + 1] = y;
    position[left * 2 + 2] = x;
    position[left * 2 + 3] = y;
    offset[left * 2] = offsetX;
    offset[left * 2 + 1] = offsetY;
    offset[left * 2 + 2] = -offsetX;
    offset[left * 2 + 3] = -offsetY;
    across[left] = 1;
    across[left + 1] = -1;
    this.arc[left] = arc;
    this.arc[left + 1] = arc;
    this.vertexCount = left + 2;
    return left;
  }

  /** {@link bridgeRibs}'s two triangles behind one capacity check. */
  quad(previous: Rib, next: Rib): void {
    const at = this.indexCount;
    if (at + 6 > this.index.length) this.index = grown(this.index, this.index.length * 2);
    const index = this.index;
    index[at] = previous;
    index[at + 1] = previous + 1;
    index[at + 2] = next + 1;
    index[at + 3] = previous;
    index[at + 4] = next + 1;
    index[at + 5] = next;
    this.indexCount = at + 6;
  }

  triangle(a: number, b: number, c: number): void {
    const at = this.indexCount;
    if (at + 3 > this.index.length) this.index = grown(this.index, this.index.length * 2);
    this.index[at] = a;
    this.index[at + 1] = b;
    this.index[at + 2] = c;
    this.indexCount = at + 3;
  }

  /**
   * Appends a run of consecutive routes of an earlier build, its indices moved
   * to where it now starts.
   */
  copy(from: RibbonGeometry, run: CopyRun): void {
    const { vertexStart, vertexCount, indexStart, indexCount } = run;
    while (this.vertexCount + vertexCount > this.across.length) this.#growVertices();
    while (this.indexCount + indexCount > this.index.length) {
      this.index = grown(this.index, this.index.length * 2);
    }
    const vertex = this.vertexCount;
    const { position, offset, across, arc, index } = this;
    const shift = vertex - vertexStart;
    const at = this.indexCount;
    const end = vertexStart + vertexCount;
    position.set(from.position.subarray(vertexStart * 2, end * 2), vertex * 2);
    offset.set(from.offset.subarray(vertexStart * 2, end * 2), vertex * 2);
    across.set(from.across.subarray(vertexStart, end), vertex);
    arc.set(from.arc.subarray(vertexStart, end), vertex);
    index.set(from.index.subarray(indexStart, indexStart + indexCount), at);
    if (shift !== 0) {
      for (let i = at; i < at + indexCount; i += 1) index[i] = index[i]! + shift;
    }
    this.vertexCount = vertex + vertexCount;
    this.indexCount = at + indexCount;
  }

  #growVertices(): void {
    const capacity = this.across.length * 2;
    this.position = grown(this.position, capacity * 2);
    this.offset = grown(this.offset, capacity * 2);
    this.across = grown(this.across, capacity);
    this.arc = grown(this.arc, capacity);
  }
}

/** Consecutive routes of an earlier build, copied as one. */
interface CopyRun {
  vertexStart: number;
  vertexCount: number;
  indexStart: number;
  indexCount: number;
}

/**
 * Room for a few hundred routes before the first doubling. Small enough that a
 * group of a handful of edges does not allocate megabytes it never fills.
 */
const INITIAL_BUILDER_VERTICES = 4096;

/**
 * How big the last tessellation of a scene came out, so the next one can start
 * near there.
 *
 * Built fresh at {@link INITIAL_BUILDER_VERTICES}, 13,169 smooth routes doubled
 * every array seven times on every call, and the copies and the garbage they
 * left were about a sixth of `setEdges` in Node. A hint rather than a builder
 * kept between calls, because a kept builder holds its largest size for the
 * life of the group. A caller may keep a second build of about the current
 * size as a spare: see `tessellateRibbons`.
 */
export interface RibbonSizeHint {
  readonly vertexCount: number;
  readonly indexCount: number;
}

/**
 * Room above a hint, because a scene in motion changes size from frame to
 * frame: a smooth route's flattening spends a different number of points as
 * its bend moves, and one vertex past an exact hint doubles every array.
 */
const HINT_HEADROOM = 1.125;

/**
 * How much longer than its data a builder buffer may be and still be returned
 * as a view rather than copied: a hinted call's headroom, with room for a frame
 * that came out a little smaller than the last.
 */
const VIEW_SLACK = 1.25;

/**
 * The first `length` elements of `array`, as a view when the buffer it keeps
 * alive is at most {@link VIEW_SLACK} longer, and as a copy otherwise. An
 * unhinted call doubles its way past the data and can end up nearly twice as
 * long, which is retained heap for as long as the geometry is drawn.
 */
function fitted<T extends Float32Array | Uint32Array>(array: T, length: number): T {
  return (array.length <= length * VIEW_SLACK
    ? array.subarray(0, length)
    : array.slice(0, length)) as T;
}

/**
 * Half of {@link HINT_HEADROOM}, as the least a spare buffer has to hold over a
 * hint: a spare is taken while a scene grows by up to about 6% a build, and one
 * cut to its exact size, which the next larger build would outgrow and double at
 * once, is not.
 */
const SPARE_FLOOR = 1.0625;

/**
 * The sizes a spare buffer is taken at, for a hint. The top is
 * {@link VIEW_SLACK} over the hint, so a build of about the hinted size is
 * still returned as a view of the spare rather than copied out of it.
 */
function spareWindow(hinted: number | undefined, initial: number): [number, number] {
  const least = Math.max(Math.ceil((hinted ?? 0) * SPARE_FLOOR), initial);
  return [least, Math.max(Math.floor((hinted ?? 0) * VIEW_SLACK), least)];
}

/**
 * Whether a build hinted with `hint` would write into `spare`, so a caller
 * holding a spare it would never use can let it go.
 */
export function fitsAsSpare(spare: RibbonGeometry, hint: RibbonSizeHint): boolean {
  const [least, most] = spareWindow(hint.vertexCount, INITIAL_BUILDER_VERTICES);
  return spareBuffer(spare.position, least * 2, most * 2) !== undefined;
}

/**
 * The whole buffer behind `spare`, when it holds between `least` and `most`
 * elements, and `undefined` otherwise.
 *
 * The upper bound is what keeps a spare from pinning memory: a group that
 * shrinks lets its old buffers go rather than drawing a few edges out of
 * megabytes.
 */
export function spareBuffer<T extends Float32Array | Uint32Array>(
  spare: T | undefined,
  least: number,
  most: number,
): T | undefined {
  if (spare === undefined) return undefined;
  const whole = new (spare.constructor as new (buffer: ArrayBufferLike) => T)(spare.buffer);
  return whole.length >= least && whole.length <= most ? whole : undefined;
}

/**
 * `length` elements over {@link spareBuffer}'s buffer when it fits, and over a
 * new one otherwise. Partial-motion builds request {@link HINT_HEADROOM},
 * so a scene whose size moves a little can still use it on the next build.
 */
export function spareFloats(spare: Float32Array | undefined, length: number, headroom: boolean): Float32Array {
  const whole =
    spareBuffer(spare, length, length * VIEW_SLACK) ??
    new Float32Array(headroom ? Math.ceil(length * HINT_HEADROOM) : length);
  return whole.subarray(0, length);
}

/**
 * `length` floats repeating `value`, over the buffer behind `kept` where it
 * fits: a buffer this function filled with the same value, whose spare room
 * holds it too. Only a replacement gets {@link HINT_HEADROOM}, so a scene built
 * once holds no more than it draws.
 */
export function repeatedFloats(
  kept: Float32Array | undefined,
  length: number,
  value: readonly number[],
): Float32Array {
  const whole = spareBuffer(kept, length, length * VIEW_SLACK);
  if (whole !== undefined) return whole.subarray(0, length);
  const replaces = kept !== undefined && kept.length > 0;
  const filled = new Float32Array(replaces ? Math.ceil(length * HINT_HEADROOM) : length);
  filled.set(value.slice(0, filled.length));
  for (let done = value.length; done < filled.length; done *= 2) filled.copyWithin(done, 0, done);
  return filled.subarray(0, length);
}

function grown<T extends Float32Array | Float64Array | Uint32Array>(array: T, length: number): T {
  const next = new (array.constructor as new (length: number) => T)(length);
  next.set(array);
  return next;
}

/**
 * A pair of boundary vertices at one centreline point, as the index of the left
 * one. The right one is always the next vertex, because {@link RibbonBuilder.rib}
 * writes them together.
 */
type Rib = number;

/**
 * A centreline as two coordinate arrays that double when full, reused from one
 * route to the next.
 *
 * Arrays rather than a `Vec2` per point because a smooth route's points pass
 * through cleaning, flattening and the walk, and at 13,169 smooth routes an
 * object per point per step made the garbage collector the largest single cost
 * of a tessellation. A `Float64Array` holds the same doubles an object would,
 * so no coordinate rounds differently.
 */
class Polyline {
  xs = new Float64Array(64);
  ys = new Float64Array(64);
  length = 0;

  push(x: number, y: number): void {
    if (this.length === this.xs.length) {
      this.xs = grown(this.xs, this.xs.length * 2);
      this.ys = grown(this.ys, this.ys.length * 2);
    }
    this.xs[this.length] = x;
    this.ys[this.length] = y;
    this.length += 1;
  }
}

/**
 * Scratch for {@link flattenCubic} and {@link smoothCentreline}: a canvas
 * animating smooth edges calls one of them per edge per frame, so neither may
 * allocate typed arrays of its own.
 */
const ANCHORS = new Polyline();
const CURVE = new Polyline();

/**
 * Whether `points` are exactly the points route `at` of an earlier build was
 * given. Exactly includes the sign of a zero, which float32 keeps.
 */
function givenBefore(given: RibbonGiven, at: number, points: readonly Vec2[]): boolean {
  const start = given.starts[at];
  const end = given.starts[at + 1];
  if (start === undefined || end === undefined || end - start !== points.length * 2) return false;
  const { coordinates } = given;
  for (let i = 0; i < points.length; i += 1) {
    const point = points[i];
    if (point === undefined) return false;
    const x = coordinates[start + i * 2];
    const y = coordinates[start + i * 2 + 1];
    if (point.x !== x || point.y !== y) return false;
    if ((x === 0 && 1 / point.x !== 1 / x) || (y === 0 && 1 / point.y !== 1 / y)) return false;
  }
  return true;
}

/** The earlier build's route of this id, by position first and by id after. */
function previousRoute(
  previous: RibbonGeometry,
  position: number,
  id: string,
  byId: () => Map<string, number>,
): number | undefined {
  if (previous.ranges[position]?.id === id) return position;
  return byId().get(id);
}

/**
 * {@link cleanCentreline} straight from a route's given points, which it also
 * appends to `record`, dropped ones included, since {@link givenBefore}
 * compares against all of them. It rejects a coordinate that is not a finite
 * number BEFORE the typed array converts it: written first, a `null` would
 * become 0 and draw at the origin, and `"5"` would become 5.
 */
function cleanGivenCentreline(
  points: readonly Vec2[],
  field: string,
  out: Polyline,
  record: number[],
): void {
  out.length = 0;
  for (let i = 0; i < points.length; i += 1) {
    const point = points[i]!;
    const x = point.x;
    const y = point.y;
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      requireFinite(x, `${field}[${String(i)}].x`);
      requireFinite(y, `${field}[${String(i)}].y`);
    }
    record.push(x, y);
    const kept = out.length;
    if (kept > 0 && shorterThanMinSegment(x - out.xs[kept - 1]!, y - out.ys[kept - 1]!)) continue;
    out.push(x, y);
  }
}

function appendPoints(out: Vec2[], line: Polyline): Vec2[] {
  for (let i = 0; i < line.length; i += 1) out.push({ x: line.xs[i]!, y: line.ys[i]! });
  return out;
}

/**
 * Appends the two boundary vertices at one centreline point, offset along
 * `(normalX, normalY)` scaled by `scale`.
 *
 * `scale` is 1 for a plain rib and the miter length for a mitred corner. Both
 * vertices keep `across` at exactly `+1` and `-1` whatever the scale is: see
 * {@link RibbonGeometry.across} for why that is the correct distance and not an
 * approximation of one.
 */
function pushRib(
  out: RibbonBuilder,
  x: number,
  y: number,
  normalX: number,
  normalY: number,
  scale: number,
  arc: number,
): Rib {
  return out.rib(x, y, normalX * scale, normalY * scale, arc);
}

/**
 * Fills the quad between two consecutive ribs with two triangles, wound
 * counter-clockwise while the ribbon is narrower on screen than its segments
 * are long.
 *
 * The vertex ORDER is a property of the construction rather than of the data:
 * `left` is the `(-dy, dx)` side of the direction of travel for every rib, so
 * the pair {@link RibbonBuilder.quad} writes is counter-clockwise whichever way
 * the ribbon runs. What is not unconditional is the RESULT, because a mitred
 * rib's vertices sit off the centreline point and can cross the ones before
 * them. See
 * {@link tessellateCentreline} for the bound, which is measured rather than
 * asserted, and for why nothing here can clamp it. The tests check the winding
 * over every triangle of every shape in the suite, at widths inside that
 * bound, because a mesh that is half back-facing is invisible under
 * `FrontSide` in a way that looks like a missing draw call.
 */
function bridgeRibs(out: RibbonBuilder, previous: Rib, next: Rib): void {
  out.quad(previous, next);
}

/**
 * Copies `points` into `out` without the points a tessellator cannot use:
 * non-finite coordinates are rejected, and a point closer to its predecessor
 * than {@link MIN_SEGMENT_WORLD} is discarded.
 *
 * The rejection is here rather than left to arithmetic because a `NaN`
 * coordinate does not produce a wrong drawing, it produces NO drawing: three
 * computes a bounding sphere with a `NaN` radius, the frustum test rejects it,
 * and an entire scene of ribbons disappears with nothing logged anywhere. The
 * message names the route and the index, since a caller with 7,000 routes needs
 * to know which one.
 */
function cleanCentreline(points: Polyline, field: string, out: Polyline): void {
  out.length = 0;
  for (let i = 0; i < points.length; i += 1) {
    const x = points.xs[i]!;
    const y = points.ys[i]!;
    // Tested before the messages are built: two strings per point on every
    // call is measurable on a frame of 13,000 smooth routes.
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      requireFinite(x, `${field}[${String(i)}].x`);
      requireFinite(y, `${field}[${String(i)}].y`);
    }
    const kept = out.length;
    if (kept > 0 && shorterThanMinSegment(x - out.xs[kept - 1]!, y - out.ys[kept - 1]!)) continue;
    out.push(x, y);
  }
}

/**
 * How far a squared length must clear a squared threshold before the square
 * decides a comparison that is specified on `Math.hypot`.
 *
 * `Math.hypot` and `Math.sqrt(x * x + y * y)` disagree in the last bit for
 * about 38% of inputs, so swapping one for the other changes the output,
 * but each is within a few ulps (about 1e-15 relative) of the true length. A
 * margin a million times that means the square only ever answers where
 * `Math.hypot` would have given the same answer; nearer than that, it is asked.
 * The cleaner's test runs on every point of every route, twice on a smooth
 * one, and the flatness test on every subdivision of a smooth one, on every
 * frame, and `Math.hypot` costs several times the square.
 */
const HYPOT_MARGIN = 1e-9;

/**
 * Where a square, or a length scaled by a tolerance, is still a normal double
 * with room for the margin, so neither underflow nor overflow has eaten its
 * precision.
 */
const SAFE_LOW = 1e-280;
const SAFE_HIGH = 1e280;

const MIN_SEGMENT_SQUARE_KEPT = MIN_SEGMENT_WORLD * MIN_SEGMENT_WORLD * (1 + HYPOT_MARGIN);

/**
 * `Math.hypot(dx, dy) < MIN_SEGMENT_WORLD`, answered from the square for every
 * segment clearly longer. A square that overflows is still a keep, and one that
 * underflows falls through to `Math.hypot`.
 */
export function shorterThanMinSegment(dx: number, dy: number): boolean {
  if (dx * dx + dy * dy > MIN_SEGMENT_SQUARE_KEPT) return false;
  return Math.hypot(dx, dy) < MIN_SEGMENT_WORLD;
}

/** Where {@link catmullRomControls} writes its two control points, as `x1, y1, x2, y2`. */
const CONTROLS = new Float64Array(4);

/**
 * The two interior Bezier control points for the span from `p1` to `p2`, from a
 * centripetal Catmull-Rom spline through `p0, p1, p2, p3`, written to
 * {@link CONTROLS}.
 *
 * The non-uniform Catmull-Rom tangents, in the form that reads as what it is:
 * with knots spaced by `|delta|^alpha`, the tangent at `p1` is
 * `(p1 - p0)/(t1 - t0) - (p2 - p0)/(t2 - t0) + (p2 - p1)/(t2 - t1)`, and a cubic
 * Bezier's first control point is a third of the span's knot width along it.
 * Uniform spacing reduces this to the familiar `(p2 - p0) / 2`, which is the
 * cheapest way to read the formula and check it by eye.
 *
 * What the tests can see of it, since this is not exported: the curve passes
 * through every control point, and the direction of travel through one is
 * continuous, which is the property the knot spacing buys. That second one is
 * asserted as a RATE rather than as a bound, because two chords meeting at a
 * knot differ by the curvature times their length even on a perfectly smooth
 * curve: the angle halves when the flattening step halves, where a real corner
 * would hold its angle at every step.
 *
 * `p0` equal to `p1`, or `p3` equal to `p2`, is how the first and last spans of
 * a route arrive: there is no neighbour beyond the end, and the knot width
 * would be zero, so the tangent is taken ONE-SIDED as `(p2 - p1)` over its own
 * knot width. That places the control point a third of the way along the span,
 * which is the straight line, so a two-point route stays exactly straight
 * through `'smooth'` rather than acquiring a curve nobody asked for.
 *
 * `w1`, `w2` and `w3` are the knot widths of `p0 p1`, `p1 p2` and `p2 p3`,
 * passed in because each segment's width is shared by the three spans around it.
 */
function catmullRomControls(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  w1: number,
  w2: number,
  w3: number,
): void {
  // The span's own chord, which every branch below needs.
  const spanX = (x2 - x1) / w2;
  const spanY = (y2 - y1) / w2;

  let startX = spanX;
  let startY = spanY;
  if (w1 > 0) {
    startX = (x1 - x0) / w1 - (x2 - x0) / (w1 + w2) + spanX;
    startY = (y1 - y0) / w1 - (y2 - y0) / (w1 + w2) + spanY;
  }

  let endX = spanX;
  let endY = spanY;
  if (w3 > 0) {
    endX = spanX - (x3 - x1) / (w2 + w3) + (x3 - x2) / w3;
    endY = spanY - (y3 - y1) / (w2 + w3) + (y3 - y2) / w3;
  }

  CONTROLS[0] = x1 + (startX * w2) / 3;
  CONTROLS[1] = y1 + (startY * w2) / 3;
  CONTROLS[2] = x2 - (endX * w2) / 3;
  CONTROLS[3] = y2 - (endY * w2) / 3;
}

/**
 * The distance from `(x, y)` to the infinite line through `(ax, ay)` along
 * `(dx, dy)`, whose length is `length`, or to `(ax, ay)` if that is zero.
 */
function distanceToChord(
  x: number,
  y: number,
  ax: number,
  ay: number,
  dx: number,
  dy: number,
  length: number,
): number {
  if (length === 0) return Math.hypot(x - ax, y - ay);
  return Math.abs(dx * (ay - y) - dy * (ax - x)) / length;
}

/**
 * Whether both interior control points of a cubic are within `toleranceWorld`
 * of its chord, by {@link distanceToChord}.
 *
 * The cross products are the ones {@link distanceToChord} divides, so they are
 * the same doubles, and the chord's `Math.hypot` is only consulted when one of
 * them lands within {@link HYPOT_MARGIN} of the tolerance times the chord, or
 * when the tolerance, the chord's square or their product is outside the safe
 * range (a zero-length chord among them).
 */
export function flatToChord(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  toleranceWorld: number,
): boolean {
  const chordX = x3 - x0;
  const chordY = y3 - y0;
  const square = chordX * chordX + chordY * chordY;
  const reach = toleranceWorld * Math.sqrt(square);
  if (
    toleranceWorld > SAFE_LOW &&
    square > SAFE_LOW &&
    square < SAFE_HIGH &&
    reach > SAFE_LOW &&
    reach < SAFE_HIGH
  ) {
    const first = Math.abs(chordX * (y0 - y1) - chordY * (x0 - x1));
    const second = Math.abs(chordX * (y0 - y2) - chordY * (x0 - x2));
    const beyond = reach * (1 + HYPOT_MARGIN);
    if (first > beyond || second > beyond) return false;
    const within = reach * (1 - HYPOT_MARGIN);
    if (first <= within && second <= within) return true;
  }
  const chord = Math.hypot(chordX, chordY);
  return (
    distanceToChord(x1, y1, x0, y0, chordX, chordY, chord) <= toleranceWorld &&
    distanceToChord(x2, y2, x0, y0, chordX, chordY, chord) <= toleranceWorld
  );
}

/**
 * Appends the flattening of the cubic Bezier in {@link FLATTEN_STACK}'s first
 * entry, written there at depth 0, to `out`, excluding its first point and
 * including its last.
 *
 * The cubic is not passed as arguments because V8 does not inline this call, and
 * boxes every double passed to a call it does not inline: 3.8 MB of garbage a
 * frame at 13,169 smooth routes.
 *
 * De Casteljau subdivision at the midpoint, stopping when both
 * interior control points are within `toleranceWorld` of the chord. That test is
 * conservative in the direction that matters: a cubic lies inside the convex
 * hull of its control points, so a control polygon that is flat to it
 * bounds the curve's own deviation by the same number.
 *
 * Excluding the first point is what lets a caller chain spans without
 * de-duplicating the shared endpoints, and the endpoints are emitted EXACTLY as
 * given rather than as a subdivision of themselves, so a flattened route still
 * passes through the coordinates the layout chose.
 *
 * A loop over {@link FLATTEN_STACK}, not a call per subdivision, because on
 * this path the calls cost about as much as the flatness tests they make.
 * The right half is pushed before the left so that the left is taken first,
 * which is the order the points run in.
 */
function flattenInto(out: Polyline, toleranceWorld: number): void {
  const stack = FLATTEN_STACK;
  let top = 1;
  while (top > 0) {
    top -= 1;
    const at = top * CUBIC_STRIDE;
    const ax = stack[at]!;
    const ay = stack[at + 1]!;
    const bx = stack[at + 2]!;
    const by = stack[at + 3]!;
    const cx = stack[at + 4]!;
    const cy = stack[at + 5]!;
    const dx = stack[at + 6]!;
    const dy = stack[at + 7]!;
    const depth = stack[at + 8]!;
    if (depth >= MAX_FLATTEN_DEPTH || flatToChord(ax, ay, bx, by, cx, cy, dx, dy, toleranceWorld)) {
      out.push(dx, dy);
      continue;
    }

    const x01 = (ax + bx) / 2;
    const y01 = (ay + by) / 2;
    const x12 = (bx + cx) / 2;
    const y12 = (by + cy) / 2;
    const x23 = (cx + dx) / 2;
    const y23 = (cy + dy) / 2;
    const x012 = (x01 + x12) / 2;
    const y012 = (y01 + y12) / 2;
    const x123 = (x12 + x23) / 2;
    const y123 = (y12 + y23) / 2;
    const middleX = (x012 + x123) / 2;
    const middleY = (y012 + y123) / 2;

    writeCubic(stack, at, middleX, middleY, x123, y123, x23, y23, dx, dy, depth + 1);
    writeCubic(stack, at + CUBIC_STRIDE, ax, ay, x01, y01, x012, y012, middleX, middleY, depth + 1);
    top += 2;
  }
}

/** A pending cubic on {@link FLATTEN_STACK}: its eight coordinates, then its depth. */
const CUBIC_STRIDE = 9;

/**
 * The cubics {@link flattenInto} has still to visit. Each split replaces one
 * entry with two a level deeper, so the stack is never more than one entry per
 * level from 0 to {@link MAX_FLATTEN_DEPTH} deep. The size is derived from the
 * cap because a typed array drops a write past its end without a word: one
 * entry short, the loop reads back `undefined` as a depth and never stops.
 */
const FLATTEN_STACK = new Float64Array((MAX_FLATTEN_DEPTH + 1) * CUBIC_STRIDE);

function writeCubic(
  stack: Float64Array,
  at: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  depth: number,
): void {
  stack[at] = x0;
  stack[at + 1] = y0;
  stack[at + 2] = x1;
  stack[at + 3] = y1;
  stack[at + 4] = x2;
  stack[at + 5] = y2;
  stack[at + 6] = x3;
  stack[at + 7] = y3;
  stack[at + 8] = depth;
}

/** {@link flattenInto} over points, for callers outside the tessellator. */
export function flattenCubic(
  out: Vec2[],
  p0: Vec2,
  p1: Vec2,
  p2: Vec2,
  p3: Vec2,
  toleranceWorld: number,
): void {
  CURVE.length = 0;
  writeCubic(FLATTEN_STACK, 0, p0.x, p0.y, p1.x, p1.y, p2.x, p2.y, p3.x, p3.y, 0);
  flattenInto(CURVE, toleranceWorld);
  appendPoints(out, CURVE);
}

/** Segment `k`'s knot width, from point `k` to `k + 1`, as {@link measureSegments} wrote it. */
let KNOT_WIDTHS = new Float64Array(64);

/**
 * Writes every segment's knot width to {@link KNOT_WIDTHS} and returns the mean
 * segment length, which is what {@link DEFAULT_FLATTEN_TOLERANCE_FRACTION} is a
 * fraction of.
 *
 * The mean rather than the total, so the tolerance a route gets does not depend
 * on how many crossings its edge happens to span: two routes stepping the same
 * distance between layers get the same tolerance whether one of them is twice
 * as long. A route with one segment gets that segment.
 */
function measureSegments(line: Polyline): number {
  const { xs, ys, length } = line;
  const segments = length - 1;
  if (KNOT_WIDTHS.length < segments) {
    KNOT_WIDTHS = new Float64Array(Math.max(segments, KNOT_WIDTHS.length * 2));
  }
  let total = 0;
  for (let k = 0; k < segments; k += 1) {
    const segment = hypot(xs[k + 1]! - xs[k]!, ys[k + 1]! - ys[k]!);
    total += segment;
    KNOT_WIDTHS[k] = segment ** CATMULL_ROM_ALPHA;
  }
  return total / segments;
}

/**
 * Writes to `out` a polyline through the same points, bent: the centripetal
 * Catmull-Rom spline through `points`, flattened to `toleranceWorld`, or by
 * default to {@link DEFAULT_FLATTEN_TOLERANCE_FRACTION} of the mean segment, and
 * never finer than `minToleranceWorld`. Returns the tolerance where that minimum
 * made it coarser, and 0 where it did not.
 *
 * Every input point survives into the output, at its own coordinate. Two points
 * come back unchanged, because a one-sided tangent at both ends is the straight
 * line and subdividing it produces its own endpoints. It takes a cleaned
 * centreline: two consecutive identical points make a zero knot width and a
 * `NaN` tangent, which is what {@link cleanGivenCentreline} exists to remove.
 */
function smoothInto(
  points: Polyline,
  toleranceWorld: number | undefined,
  minToleranceWorld: number,
  out: Polyline,
): number {
  out.length = 0;
  const { xs, ys, length } = points;
  if (length < 2) return 0;
  const meanSegment = measureSegments(points);
  const wanted = toleranceWorld ?? DEFAULT_FLATTEN_TOLERANCE_FRACTION * meanSegment;
  const tolerance = Math.max(wanted, minToleranceWorld);
  const widths = KNOT_WIDTHS;
  out.push(xs[0]!, ys[0]!);
  // Span `i` runs from point `i` to point `i + 1`, and its tangents are shaped
  // by the points either side. A missing neighbour at either end is the
  // one-sided case `catmullRomControls` takes as the endpoint repeated, whose
  // knot width is zero.
  for (let i = 0; i + 1 < length; i += 1) {
    const before = i === 0 ? 0 : i - 1;
    const after = i + 2 < length ? i + 2 : i + 1;
    const fromX = xs[i]!;
    const fromY = ys[i]!;
    const toX = xs[i + 1]!;
    const toY = ys[i + 1]!;
    catmullRomControls(
      xs[before]!,
      ys[before]!,
      fromX,
      fromY,
      toX,
      toY,
      xs[after]!,
      ys[after]!,
      i === 0 ? 0 : widths[i - 1]!,
      widths[i]!,
      i + 2 < length ? widths[i + 1]! : 0,
    );
    writeCubic(
      FLATTEN_STACK,
      0,
      fromX,
      fromY,
      CONTROLS[0]!,
      CONTROLS[1]!,
      CONTROLS[2]!,
      CONTROLS[3]!,
      toX,
      toY,
      0,
    );
    flattenInto(out, tolerance);
  }
  return tolerance > wanted ? tolerance : 0;
}

/**
 * {@link smoothInto} over points. Exported for the tests, which assert the
 * curve's properties (through every point, no kink at a join, within tolerance
 * of the curve) on the polyline rather than through the vertices it later
 * becomes, and for `bench/browser/backend-probe.html`, which derives its
 * parity band from the curve the renderer draws.
 */
export function smoothCentreline(points: readonly Vec2[], toleranceWorld: number): Vec2[] {
  ANCHORS.length = 0;
  for (const point of points) ANCHORS.push(point.x, point.y);
  smoothInto(ANCHORS, toleranceWorld, 0, CURVE);
  return appendPoints([], CURVE);
}

/**
 * `Math.hypot(x, y)`, for the walk below, which takes two per point, for
 * {@link measureSegments}, which takes one per segment, and for an edge
 * retarget in `edge-motion.ts`, which takes at least two.
 *
 * Written out because V8 does not inline `Math.hypot`: each call is a builtin
 * that allocates per call. This is V8's own algorithm at two arguments (scale
 * by the larger magnitude, sum the squares, take the root, scale back; its
 * compensated sum never corrects anything at two terms), so in Chrome and Node
 * it returns the same double as `Math.hypot`, including for infinities, `NaN`
 * and zeros. Another engine's `Math.hypot` may round differently in the last
 * bit, as engines already differ from one another.
 */
export function hypot(x: number, y: number): number {
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  const max = ax > ay || ay !== ay ? ax : ay;
  if (max === Infinity) return Infinity;
  if (!(max > 0)) return ax !== ax || ay !== ay ? NaN : 0;
  const a = ax / max;
  const b = ay / max;
  return Math.sqrt(a * a + b * b) * max;
}

/**
 * Walks one cleaned centreline, appending its vertices and triangles.
 *
 * ## The joins, which is what M4.5 is actually about
 *
 * At an interior point the two adjacent segments have unit left normals `a` and
 * `b`. The boundary that stays parallel to both meets at the point
 * `bisector * miter`, where the bisector is the normalised `a + b` and the
 * miter length is `1 / cos(turn / 2)`. That length is `2 / |a + b|`, which is
 * where the arithmetic below comes from: `|a + b|` is `2 cos(turn / 2)` for two
 * unit vectors, so the miter needs no trigonometry and no normalisation of its
 * own, and the test that decides whether to miter at all is the same quantity
 * compared against `2 / miterLimit`.
 *
 * **Under the limit the corner is ONE rib.** Both sides share it, the two
 * quads meeting there share its vertices, and there is no seam and no overlap.
 *
 * **Over the limit the corner is TWO ribs and a fan**, and the shape of that
 * fallback is the whole of "joins that do not pinch". Each segment keeps its
 * own rib, at its own normal, so every boundary vertex stays exactly one half
 * width from ITS OWN segment's centreline: nothing narrows, which is what a
 * pinch is. The outer side of the turn would then be a missing triangle, so the
 * gap is filled from the centreline point out to the two outer vertices. The
 * inner side overlaps instead of gapping, and that is deliberate: a shared
 * inner vertex is the alternative, and at a hairpin it sits far up the bisector
 * inside the ribbon's own doubled-back body, which is exactly the fold the
 * ROADMAP entry names.
 *
 * **The fan gets a midpoint past 120 degrees, and that number is a ramp
 * width.** A flat chord across the corner would be one triangle, and `across`
 * would run from 0 at the centreline to 1 at the chord over a distance of
 * `expand * cos(turn / 2)` rather than `expand`, so the one-pixel coverage
 * ramp of {@link ribbonCoverage} is compressed by that cosine: half a pixel at
 * a 120 degree turn, a sixth of one at 160. On the campaign that is not a
 * corner case, which is what settled it: 43% of its routes contain a join past
 * 120 degrees and 4,952 joins turn past 160, so a flat chord would put a hard
 * aliased edge on thousands of hairpin tips. Splitting the fan so that no
 * facet spans more than 120 degrees holds the ramp at half a pixel or better,
 * and since a turn is under 180 degrees that is at most ONE extra vertex per
 * bevelled corner. Its direction is the normalised bisector, which the miter
 * test has already computed.
 *
 * The fan therefore rounds the corner rather than cutting across it, and the
 * outer boundary sits at one half width all the way round instead of dipping
 * to `cos(turn / 2)` of it in the middle. That is a better join than the bevel
 * this started as, for one vertex.
 *
 * **The overlap costs one pixel and it is worth doing the blending.** Two
 * draws of one colour compose to `1 - (1 - a1)(1 - a2)`, which is at least
 * either alpha alone, so the overlap can only make a fragment MORE opaque.
 * Through most of the wedge one of the two is a fully covered interior fragment
 * and the result is the ribbon's own colour. The exception is where the two
 * antialiased edges cross, which is a spot about a pixel across at the inside
 * of the corner, and there the wedge reads as opaque where a single draw would
 * have read about three quarters. That is the whole of the artefact, against a
 * fold that would be visible at any width.
 *
 * A 180 degree reversal is the degenerate case of the same path: `a + b` is
 * zero, the miter length is infinite, the limit sends it to the fallback, and
 * the fan is skipped because an exact reversal has no turn direction, so
 * neither side is the outside. The result is a butt-ended reversal rather than
 * a `NaN`. No divisor here is ever the zero that produced it: the division by
 * `|a + b|` for the miter happens only on the branch that has established it is
 * at least `2 / miterLimit`, and the fan's midpoint falls back to the direction
 * of travel, which is where the bisector would have pointed had it had a
 * direction.
 *
 * ## Where this mesh stops being well formed, measured
 *
 * A mitred corner moves each of its two vertices ALONG the segments it joins,
 * back along one and forward along the other, by `expand * tan(turn / 2)`.
 * `expand` is the half width the VERTEX STAGE uses, which is the visible half
 * width plus {@link RIBBON_AA_PADDING_PIXELS} and not the visible one.
 *
 * The quad between two joins inverts into a bow tie, one triangle back-facing
 * and so invisible under `FrontSide`, once
 *
 * ```
 * segment length on screen < expand * |tan(turn in / 2) + tan(turn out / 2)|
 * ```
 *
 * **The turns are SIGNED and the sum is taken before the absolute value**,
 * which is the correction a review made to the first version of this
 * paragraph. Two turns the same way add, so they invert soonest; two turns the
 * opposite way subtract, and cancel EXACTLY only when their magnitudes match.
 * A 119 degree turn against a 30 degree one back is 3.57 pixels at
 * `expand` 2.5, not zero. The first version of this claimed opposite turns
 * never invert, and the test pinning it happened to use 90 against 90, which
 * is the one case where the cancellation is exact.
 *
 * The formula is exact rather than an estimate: the tests measure the last
 * length that inverts at four same-way angles and three unequal opposite pairs,
 * to within 0.005 world units. With the default miter limit each term is at
 * most `tan(60 degrees)`, so the worst case is `3.46 * (halfWidth + 1)`
 * pixels, 8.7 for a 3 pixel ribbon. A route's FIRST and LAST segments have a
 * join at one end only, so their bound is the single term.
 *
 * A Sugiyama dummy chain alternates its bends as it steps through the layers,
 * so its turns partly cancel, but the reason it clears the bound is the
 * simpler one: its segments are a rank apart. At `rankSep` 50 and the ladder
 * scene's fitted zoom of about 0.45 CSS pixels per world unit, that is 22
 * pixels against a worst case of 8.7.
 *
 * **Nothing here can clamp it, and that is the screen-space width decision
 * again.** The bound is in pixels, the segment is in world units, and no
 * tessellation knows the zoom. The fix, if a screenshot ever shows a hole, is
 * one more per-vertex float carrying the corner's own cap in world units,
 * `min(previous, next) / (2 * tan(turn / 2))`, and a `min` against it in the
 * vertex stage. That trades the hole for the ribbon narrowing through a tight
 * corner, which is what every line renderer does at this scale, and it costs
 * one attribute and one instruction.
 */
function tessellateCentreline(out: RibbonBuilder, line: Polyline, miterLimit: number): void {
  // `|a + b|` at or above this mitres, below it bevels. The comparison is on
  // the bisector's LENGTH so that the miter length, which is unbounded on the
  // other branch, is never computed there. See the docstring.
  const bisectorFloor = 2 / miterLimit;

  const { xs, ys } = line;
  let previousDx = 0;
  let previousDy = 0;
  let arc = 0;
  let rib: Rib | undefined;
  for (let i = 1; i < line.length; i += 1) {
    // The segment from point `i - 1` to point `i`, as a UNIT direction and the
    // arc length at its start. Its length is above MIN_SEGMENT_WORLD because
    // the centreline was cleaned first, so the division cannot be by zero.
    const fromX = xs[i - 1]!;
    const fromY = ys[i - 1]!;
    const deltaX = xs[i]! - fromX;
    const deltaY = ys[i]! - fromY;
    const length = hypot(deltaX, deltaY);
    const dx = deltaX / length;
    const dy = deltaY / length;
    const arcFrom = arc;
    arc += length;

    if (rib === undefined) {
      rib = pushRib(out, fromX, fromY, -dy, dx, 1, arcFrom);
      previousDx = dx;
      previousDy = dy;
      continue;
    }

    const inX = -previousDy;
    const inY = previousDx;
    const outX = -dy;
    const outY = dx;
    const sumX = inX + outX;
    const sumY = inY + outY;
    const bisector = hypot(sumX, sumY);

    if (bisector >= bisectorFloor) {
      // Mitred: one shared corner at `bisector direction * miter length`, which
      // is `(sum / bisector) * (2 / bisector)` and so needs no normalisation.
      const mitred = pushRib(out, fromX, fromY, sumX, sumY, 2 / (bisector * bisector), arcFrom);
      bridgeRibs(out, rib, mitred);
      rib = mitred;
      previousDx = dx;
      previousDy = dy;
      continue;
    }

    const incoming = pushRib(out, fromX, fromY, inX, inY, 1, arcFrom);
    bridgeRibs(out, rib, incoming);
    const outgoing = pushRib(out, fromX, fromY, outX, outY, 1, arcFrom);
    const cross = previousDx * dy - previousDy * dx;
    if (cross !== 0) {
      // Turning left puts the outside of the corner on the right, so the arc
      // runs along the NEGATIVE normals; turning right mirrors both.
      const side = cross > 0 ? -1 : 1;
      const centre = out.vertex(fromX, fromY, 0, 0, 0, arcFrom);
      const first = cross > 0 ? incoming + 1 : incoming;
      const last = cross > 0 ? outgoing + 1 : outgoing;

      // The turn, signed: the arc runs from the incoming outer normal to the
      // outgoing one the short way round, and its facets are as many as
      // MAX_FAN_FACET_RADIANS allows. Subdividing by ANGLE rather than at a
      // fixed count is what bounds the boundary's dip mid-facet, which is the
      // whole of FAN_RADIUS_TOLERANCE's argument.
      const turn = Math.atan2(cross, previousDx * dx + previousDy * dy);
      const count = Math.max(1, Math.ceil(Math.abs(turn) / MAX_FAN_FACET_RADIANS));
      const step = turn / count;
      const stepCos = Math.cos(step);
      const stepSin = Math.sin(step);

      let from = first;
      let spokeX = side * inX;
      let spokeY = side * inY;
      for (let facet = 1; facet <= count; facet += 1) {
        let to = last;
        if (facet < count) {
          const nextX = spokeX * stepCos - spokeY * stepSin;
          const nextY = spokeX * stepSin + spokeY * stepCos;
          spokeX = nextX;
          spokeY = nextY;
          to = out.vertex(fromX, fromY, spokeX, spokeY, side, arcFrom);
        }
        // Counter-clockwise either way: a left turn walks the right side from
        // the incoming normal round to the outgoing one, a right turn walks
        // the left side the other way.
        if (cross > 0) out.triangle(centre, from, to);
        else out.triangle(centre, to, from);
        from = to;
      }
    }
    rib = outgoing;
    previousDx = dx;
    previousDy = dy;
  }

  if (rib === undefined) return;
  const last = line.length - 1;
  const end = pushRib(out, xs[last]!, ys[last]!, -previousDy, previousDx, 1, arc);
  bridgeRibs(out, rib, end);
}

/** Resolves and validates the options once, so the walk below reads no defaults. */
function requireRibbonOptions(options: RibbonOptions | undefined): {
  readonly smooth: boolean;
  readonly miterLimit: number;
  /** Absolute world units, or undefined to take the relative default per route. */
  readonly flattenToleranceWorld: number | undefined;
  readonly minFlattenToleranceWorld: number;
  readonly smoothNear: WorldBounds | undefined;
} {
  const curve = options?.curve ?? 'polyline';
  if (curve !== 'polyline' && curve !== 'smooth') {
    throw new RangeError(`options.curve has to be "polyline" or "smooth", got ${String(curve)}`);
  }
  const smoothNear = options?.smoothNear;
  if (smoothNear !== undefined) {
    requireFinite(smoothNear.minX, 'options.smoothNear.minX');
    requireFinite(smoothNear.minY, 'options.smoothNear.minY');
    requireFinite(smoothNear.maxX, 'options.smoothNear.maxX');
    requireFinite(smoothNear.maxY, 'options.smoothNear.maxY');
  }
  return {
    smooth: curve === 'smooth',
    miterLimit: requireAtLeast(options?.miterLimit ?? DEFAULT_MITER_LIMIT, 1, 'options.miterLimit'),
    flattenToleranceWorld:
      options?.flattenToleranceWorld === undefined
        ? undefined
        : requirePositive(options.flattenToleranceWorld, 'options.flattenToleranceWorld'),
    minFlattenToleranceWorld:
      options?.minFlattenToleranceWorld === undefined
        ? 0
        : requirePositive(options.minFlattenToleranceWorld, 'options.minFlattenToleranceWorld'),
    smoothNear,
  };
}

/**
 * Whether the smooth curve through these points cannot enter `view`.
 *
 * A centripetal span's inner control points are each within two thirds of its
 * chord of an end, and together weigh at most three quarters, so the curve leaves
 * the points' box by at most half the longest chord. The box's width plus height
 * is never shorter than that chord.
 */
function curveStaysOutside(points: readonly Vec2[], view: WorldBounds): boolean {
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
  return (
    maxX + bulge < view.minX || minX - bulge > view.maxX ||
    maxY + bulge < view.minY || minY - bulge > view.maxY
  );
}

/**
 * Turns routes into one mesh's worth of ribbon geometry.
 *
 * The whole scene in one pass, because the scene is one draw: see the module
 * docstring on why edges are not instanced. Nothing here reads a camera or a
 * zoom, which is the property that makes the result durable, so the only thing
 * that invalidates it is a layout that moved.
 *
 * Order is the caller's order. Vertices are appended route by route, so a
 * range's vertices are contiguous and so are its triangles, and a caller can
 * fill a colour attribute or a picking id over a slice without a lookup table.
 *
 * **One call is one STYLE, not one scene, and that follows from two decisions
 * elsewhere.** Whether there is a dash at all is a material-build branch (see
 * {@link RibbonCoverageInput.dash}), and M4.3 settled that layering has to come
 * from separate meshes drawn in a chosen order rather than from ordering within
 * one draw, because a slot's position is not durable. So a scene that wants
 * dashed routed edges under solid overlay lines, or a highlighted path over
 * dimmed ones, calls this once per group and draws the results in the order it
 * wants them. Sorting routes into groups inside this function would bake a
 * drawing decision into a tessellator.
 *
 * A caller that wants dashes NOT phase locked to each other can offset one
 * route's phase by adding to its slice of {@link RibbonGeometry.arc}, which is
 * what the ranges make cheap: `arc` feeds nothing but the dash, so an offset
 * there is a phase and nothing else. Worth doing, because every route starting
 * at arc zero means every edge leaving a node breaks at the same distance from
 * it, and at one flow speed a whole scene marches in step.
 *
 * @param sizeHint The counts a previous call returned for this scene, which
 * only sizes the arrays: the result is the same with any hint or none.
 * @param previous What a previous call with the same options returned,
 * unmodified: an `arc` offset written into it would be copied too. A
 * route given exactly the points it had there, under the same id, is copied
 * from it rather than tessellated again, which is the same result: a route's
 * vertices depend on nothing but its own points and the options. A scene in
 * which only some edges move then walks only those. Only
 * {@link RibbonOptions.minFlattenToleranceWorld} and
 * {@link RibbonOptions.smoothNear} may differ between the two calls: a route left
 * coarser than this call allows is tessellated again, and a finer one is copied
 * as it is.
 * @param spare An earlier build that nothing reads any more, not `previous`,
 * whose buffers this one may overwrite when they are about the size it needs.
 * At 10,000 smooth nodes a tessellation's arrays are about 10 MB, and allocating them
 * on every frame of motion set off a mark-compact every few frames.
 */
export function tessellateRibbons(
  routes: Iterable<RibbonRoute>,
  options?: RibbonOptions,
  sizeHint?: RibbonSizeHint,
  previous?: RibbonGeometry,
  spare?: RibbonGeometry,
): RibbonGeometry {
  const resolved = requireRibbonOptions(options);
  // Overwriting the build it copies from would copy what it had just written.
  const out = new RibbonBuilder(
    sizeHint,
    spare !== undefined && spare.position.buffer === previous?.position.buffer ? undefined : spare,
  );
  const ranges: RibbonRange[] = [];
  const record: number[] = [];
  const starts: number[] = [];
  const coarsened: number[] = [];
  const cleaned = new Polyline();
  const smoothed = new Polyline();
  const flattened = new Polyline();
  let previousById: Map<string, number> | undefined;
  const byId = (): Map<string, number> => {
    if (previousById === undefined) {
      previousById = new Map();
      for (const [at, range] of (previous?.ranges ?? []).entries()) {
        if (!previousById.has(range.id)) previousById.set(range.id, at);
      }
    }
    return previousById;
  };

  // Copies wait in a run until a route breaks it, so a stretch of unchanged
  // routes is one copy rather than one per route.
  const run: CopyRun = { vertexStart: 0, vertexCount: 0, indexStart: 0, indexCount: 0 };
  const flush = (): void => {
    if (previous === undefined || run.vertexCount + run.indexCount === 0) return;
    out.copy(previous, run);
    run.vertexCount = 0;
    run.indexCount = 0;
  };

  let position = 0;
  let copiedVertices = 0;
  for (const route of routes) {
    let reused: RibbonRange | undefined;
    let coarser = 0;
    const unsmoothed =
      resolved.smooth &&
      resolved.smoothNear !== undefined &&
      curveStaysOutside(route.points, resolved.smoothNear);
    if (previous !== undefined) {
      const before = previousRoute(previous, position, route.id, byId);
      if (
        before !== undefined &&
        previous.given.coarsened[before]! <= (unsmoothed ? Infinity : resolved.minFlattenToleranceWorld) &&
        givenBefore(previous.given, before, route.points)
      ) {
        reused = previous.ranges[before];
        coarser = previous.given.coarsened[before]!;
      }
    }
    position += 1;
    starts.push(record.length);
    if (reused !== undefined) {
      copiedVertices += reused.vertexCount;
      // A build's ranges advance vertices and indices together, so meeting on
      // the vertex is meeting on both.
      if (reused.vertexStart !== run.vertexStart + run.vertexCount) {
        flush();
        run.vertexStart = reused.vertexStart;
        run.indexStart = reused.indexStart;
      }
      ranges.push({
        id: route.id,
        vertexStart: out.vertexCount + run.vertexCount,
        vertexCount: reused.vertexCount,
        indexStart: out.indexCount + run.indexCount,
        indexCount: reused.indexCount,
      });
      run.vertexCount += reused.vertexCount;
      run.indexCount += reused.indexCount;
      for (const point of route.points) record.push(point.x, point.y);
    } else {
      flush();
      const vertexStart = out.vertexCount;
      const indexStart = out.indexCount;
      const field = `route "${route.id}"`;
      cleanGivenCentreline(route.points, field, cleaned, record);
      let centreline = cleaned;
      if (unsmoothed) {
        // Smoothing leaves a route of two points as it is.
        coarser = cleaned.length > 2 ? Infinity : 0;
      } else if (resolved.smooth && cleaned.length >= 2) {
        coarser = smoothInto(
          cleaned,
          resolved.flattenToleranceWorld,
          resolved.minFlattenToleranceWorld,
          smoothed,
        );
        // Flattened points go through the cleaner a second time, which is not
        // belt and braces: the walk divides by a segment's length, and the
        // subdivision of a span shorter than the tolerance can put two of its
        // output points at one place. One zero-length segment there is a `NaN`
        // in every vertex after it, and a `NaN` in a bounding sphere is a scene
        // that does not draw at all.
        cleanCentreline(smoothed, `route "${route.id}" flattened`, flattened);
        centreline = flattened;
      }
      if (centreline.length >= 2) tessellateCentreline(out, centreline, resolved.miterLimit);
      ranges.push({
        id: route.id,
        vertexStart,
        vertexCount: out.vertexCount - vertexStart,
        indexStart,
        indexCount: out.indexCount - indexStart,
      });
    }
    coarsened.push(coarser);
  }
  flush();

  starts.push(record.length);
  return {
    position: fitted(out.position, out.vertexCount * 2),
    offset: fitted(out.offset, out.vertexCount * 2),
    across: fitted(out.across, out.vertexCount),
    arc: fitted(out.arc, out.vertexCount),
    index: fitted(out.index, out.indexCount),
    ranges,
    vertexCount: out.vertexCount,
    indexCount: out.indexCount,
    given: { coordinates: record, starts, coarsened },
    copiedVertices,
  };
}

/**
 * The nine primitives of `sdf.ts` plus `fract`, which is the ONE operation the
 * dash needs and the nine cannot express.
 *
 * A tenth primitive is a cost this file would rather not pay, and it is paid
 * here rather than in `sdf.ts` for a reason worth stating: `Arith` is the
 * interface every shape formula is written over, and widening it would put an
 * operation in `tslArith` that no shape uses and that the shape tests would
 * carry forever. A dash is periodic, periodicity needs a wrap, and a wrap needs
 * a `floor` somewhere. Declaring the extension beside its only consumer keeps
 * `sdf.ts`'s count of nine honest and keeps this one at exactly ten.
 *
 * `fract` rather than `floor` because it is the WGSL intrinsic and the JS
 * definition matches it exactly, including for negative inputs: both are
 * `x - floor(x)`, so a flow that has run backwards past zero wraps the same way
 * on both backends. `x - Math.trunc(x)` does not, which is why the
 * implementation below is spelled out.
 */
export interface DashArith<T> extends Arith<T> {
  /** `x - floor(x)`, in `[0, 1)` for every finite input including negatives. */
  fract(a: T): T;
}

/** The ten primitives on plain numbers: what `test/ribbon.test.ts` runs the dash through. */
export const numberDashArith: DashArith<number> = {
  literal: (value) => value,
  add: (a, b) => a + b,
  sub: (a, b) => a - b,
  mul: (a, b) => a * b,
  div: (a, b) => a / b,
  abs: (a) => Math.abs(a),
  min: (a, b) => Math.min(a, b),
  max: (a, b) => Math.max(a, b),
  sqrt: (a) => Math.sqrt(a),
  fract: (a) => a - Math.floor(a),
};

/** The dash pattern at one fragment. Every field is in DEVICE pixels except {@link duty}. */
export interface RibbonDash<T> {
  /** {@link RibbonGeometry.arc} at this fragment, converted to device pixels. */
  readonly arcPixels: T;

  /** The length of one dash plus one gap. */
  readonly periodPixels: T;

  /** The fraction of the period that is drawn, in `(0, 1)`. See {@link requireRibbonStyle}. */
  readonly duty: T;

  /**
   * How far the pattern has travelled towards the TARGET, in pixels. Advance it
   * with {@link advanceDashFlow}; increasing it moves the dashes along the
   * route's authored direction, which is what makes the animation read as
   * direction and is why this package draws no arrowheads.
   */
  readonly flowPixels: T;
}

/** What a ribbon's fragment stage needs. Both widths are in DEVICE pixels. */
export interface RibbonCoverageInput<T> {
  /**
   * The interpolated {@link RibbonGeometry.across}: `+1` and `-1` at the
   * geometry's own boundary, which is the visible edge plus
   * {@link RIBBON_AA_PADDING_PIXELS}.
   */
  readonly across: T;

  /** Half the ribbon's visible width. */
  readonly halfWidthPixels: T;

  /**
   * The dash pattern, or nothing for a solid ribbon.
   *
   * Omitting it removes the dash arithmetic from the expression tree
   * ENTIRELY, rather than switching it off with a value. That branch is taken
   * when a material is built and never per fragment, so a solid ribbon's
   * shader contains no `fract` and no divide it does not use, and a caller
   * cannot express "solid" as a duty that happens to round to one.
   *
   * `?: T | undefined` rather than `?: T`, as everything optional on this
   * surface is: see {@link RibbonOptions} for the argument.
   */
  readonly dash?: RibbonDash<T> | undefined;
}

/**
 * The signed distance from a fragment to the nearest edge of its dash, in
 * device pixels: negative inside a dash, positive in a gap.
 *
 * **Measured from the middle of the period, which is the whole of the
 * spelling.** `fract` puts the fragment somewhere in `[0, 1)` of the period,
 * subtracting a half centres the dash in it, and the absolute value makes the
 * distance symmetric, so the leading edge of every dash gets the same ramp as
 * its trailing edge. Measured from the START of the period instead, the
 * distance across the wrap belongs to the wrong dash, and every dash's leading
 * edge is a hard step with its ramp only on the trailing side.
 *
 * A gap narrower than a pixel is antialiased as a distance rather than as a
 * coverage, which is the same approximation `outlineCoverage` documents for a
 * hairline band: a gap of a tenth of a pixel dips the alpha to about 0.4 rather
 * than to 0.9. That is the reason {@link requireRibbonStyle} keeps the duty
 * cycle strictly below 1 and asks for a solid ribbon to be spelled as no dash
 * at all, since at a duty of 1 the gap has no width and the dip would be a
 * half-alpha seam once per period along a line that is supposed to be solid.
 */
export function dashDistance<T>(m: DashArith<T>, dash: RibbonDash<T>): T {
  const half = m.literal(0.5);
  const phase = m.div(m.sub(dash.arcPixels, dash.flowPixels), dash.periodPixels);
  const fromCentre = m.abs(m.sub(m.fract(phase), half));
  return m.mul(m.sub(fromCentre, m.mul(dash.duty, half)), dash.periodPixels);
}

/**
 * How much of a device pixel the ribbon covers: the width and the dash pattern
 * as ONE signed distance, put through the same {@link fillCoverage} every shape
 * in this package uses.
 *
 * The whole function is in device pixels, so the `aaWidth` handed to the
 * coverage is the literal 1: one pixel is one unit here by construction. That
 * is the screen-space width decision paying for itself. Nothing in this
 * expression is a derivative, a uniform about the camera, or a fold of the kind
 * `antialiasWidth` exists to route around.
 *
 * Across the ribbon the distance is
 * `|across| * (halfWidth + padding) - halfWidth`: `across` reaches 1 at the
 * geometry's edge, and the geometry is built one pixel proud of the visible
 * one, so the ramp is entirely inside the triangles and never clipped by them.
 * Along the ribbon it is {@link dashDistance}, when there is a dash at all.
 *
 * `max` of the two is the standard distance-field intersection and the same
 * idiom `outlineCoverage` uses. It means the corner where a dash ends at the
 * ribbon's edge is antialiased by ONE ramp: a product of two coverages would
 * read 0.25 there where this reads 0.5, which is a notch at the end of every
 * dash in the drawing.
 *
 * ## The one boundary this does NOT ramp, stated rather than discovered
 *
 * {@link RIBBON_AA_PADDING_PIXELS} pads the geometry ACROSS the ribbon and
 * nothing pads it along, so a route's first and last ribs sit exactly on its
 * endpoints and there is no along-axis term here to fade them. A butt cap is
 * therefore a hard edge, and on a route running at an angle it is a staircase
 * one pixel deep. It is the one boundary in this package that a distance field
 * does not soften. Tolerable because M2.8 attaches both ends of every routed
 * edge to a node's BORDER, so the cap is drawn against the box it arrives at,
 * and the overlay edges stage 2 draws between tiles end the same way. Fixing it
 * needs an along-axis distance, which needs the route's length at every vertex:
 * another attribute, and worth it only if a screenshot says so.
 *
 * A bevel's outer chord used to be the second one, compressing this ramp by
 * `cos(turn / 2)`. {@link tessellateCentreline} fans the corner instead, which
 * holds every facet at 120 degrees or less and the ramp at half a pixel or
 * better, so that deferral is closed rather than outstanding.
 */
export function ribbonCoverage<T>(m: DashArith<T>, input: RibbonCoverageInput<T>): T {
  const expand = m.add(input.halfWidthPixels, m.literal(RIBBON_AA_PADDING_PIXELS));
  const across = m.sub(m.mul(m.abs(input.across), expand), input.halfWidthPixels);
  const distance = input.dash === undefined ? across : m.max(across, dashDistance(m, input.dash));
  return fillCoverage(m, distance, m.literal(1));
}

/** What {@link ribbonWidthAt} needs to decide a frame's width. */
export interface RibbonWidthInput {
  /**
   * How wide the ribbon would be if it DID scale with the scene, as a half
   * width in world units.
   *
   * The quantity a scene actually has an opinion about: an edge between boxes
   * tens of units across is a world unit or two wide, and saying so is what
   * lets the two rules below be arithmetic rather than taste.
   */
  readonly worldHalfWidth: number;

  /** The camera's zoom times the device pixel ratio. */
  readonly pixelsPerWorldUnit: number;

  /** The thinnest the ribbon may be drawn. Below about 0.5 the ramp eats it. */
  readonly minHalfWidthPixels: number;

  /** The widest it may be drawn, which is what stops a deep zoom paving the viewport. */
  readonly maxHalfWidthPixels: number;
}

/** A width to draw at, and the alpha that keeps it honest. See {@link ribbonWidthAt}. */
export interface RibbonWidth {
  readonly halfWidthPixels: number;
  /** A multiplier for the ribbon's own alpha, at most 1. */
  readonly alpha: number;
}

/**
 * The half width and alpha for one frame: a constant pixel width is the right
 * DEFAULT and this is the correction at the two ends where it is wrong.
 *
 * The module docstring records why the width is in screen space and what it
 * costs, and this function is the remedy it names. Both rules are one line:
 *
 * ```
 * halfWidthPixels = clamp(worldHalfWidth * pixelsPerWorldUnit, min, max)
 * alpha           = min(1, ideal / min)
 * ```
 *
 * **The fade is the half that matters, and it conserves ink.** Below the floor
 * the ribbon is being drawn WIDER than the scene says it is, because a ramp
 * needs half a pixel either side and a thinner band would fade out entirely
 * rather than get thinner. Drawing it at the floor and fading its alpha by the
 * same ratio puts the same total coverage on screen as the honest width would
 * have: `halfWidthPixels * alpha` is exactly `ideal` everywhere the fade is
 * engaged. That identity is the test, and it is what stops the far view being
 * a mat of edge ink: the campaign's edges are 21.1M world units of centreline,
 * which at the fitted 0.05 device pixels per world unit is 176% of the viewport
 * at one pixel wide before the fade, and the fix is for each line to carry less
 * ink rather than for any line to disappear. D2's spacing does not change that
 * number, because it doubles the centreline and halves the floor: 164% against
 * 165% on one stage. What it changes is what this fade then makes of it, since
 * the drawn coverage carries a second factor of the floor and so falls with its
 * square, from a quarter of the viewport to an eighth.
 *
 * The ceiling is the duller end and needs no fade: a ribbon that would be forty
 * pixels wide at card zoom is clamped to the maximum and stays opaque, because
 * there is no ink being conserved, only a slab nobody asked for.
 *
 * Nothing here reads a camera: `pixelsPerWorldUnit` is passed in, so this is
 * arithmetic a test can run at every zoom in one loop rather than behaviour
 * that needs a frame.
 */
export function ribbonWidthAt(input: RibbonWidthInput): RibbonWidth {
  requirePositive(input.worldHalfWidth, 'worldHalfWidth');
  requirePositive(input.pixelsPerWorldUnit, 'pixelsPerWorldUnit');
  requireAtLeast(input.minHalfWidthPixels, 0.5, 'minHalfWidthPixels');
  requireAtLeast(input.maxHalfWidthPixels, input.minHalfWidthPixels, 'maxHalfWidthPixels');

  const ideal = input.worldHalfWidth * input.pixelsPerWorldUnit;
  const halfWidthPixels = Math.min(
    Math.max(ideal, input.minHalfWidthPixels),
    input.maxHalfWidthPixels,
  );
  return { halfWidthPixels, alpha: Math.min(1, ideal / input.minHalfWidthPixels) };
}

/**
 * Moves a dash pattern one frame along, wrapped into `[0, period)`.
 *
 * **The wrap is the function.** An unwrapped accumulator is a number that grows
 * without bound, and this one is multiplied into a float32 varying: at 60
 * frames a second and 40 pixels a second, an hour of an idle tab reaches
 * 144,000 pixels, where a float32 resolves about 0.01 of one, and the dash
 * pattern quantises visibly before that. Wrapping loses nothing, because the
 * pattern is periodic and `phase` in {@link ribbonCoverage} takes a `fract` of
 * it anyway.
 *
 * A negative `speedPixelsPerSecond` flows the pattern back towards the source,
 * which is the natural way to draw a reversed edge, so the wrap is a modulo
 * that returns a positive residue rather than a remainder that keeps the sign.
 *
 * `dtSeconds` is not clamped here. A backgrounded tab hands back a delta of
 * many seconds, and for a periodic pattern that is not a hazard: the result is
 * still in range, and the only visible consequence is that the dashes are
 * somewhere else when the tab comes back, which they would be anyway. M4.6's
 * integrator is where a long frame does need an opinion.
 */
export function advanceDashFlow(
  flowPixels: number,
  speedPixelsPerSecond: number,
  dtSeconds: number,
  periodPixels: number,
): number {
  requireFinite(flowPixels, 'flowPixels');
  requireFinite(speedPixelsPerSecond, 'speedPixelsPerSecond');
  requireFinite(dtSeconds, 'dtSeconds');
  requirePositive(periodPixels, 'periodPixels');
  const advanced = flowPixels + speedPixelsPerSecond * dtSeconds;
  return advanced - Math.floor(advanced / periodPixels) * periodPixels;
}

/**
 * A dash pattern as a CALLER declares it, in DEVICE pixels: the shape of the
 * pattern, without the per-fragment quantities.
 *
 * The counterpart of {@link RibbonDash}, which is what a fragment evaluates,
 * and named rather than inlined into {@link RibbonStyle} so that the code
 * mapping one to the other can annotate its parameter. The difference between
 * the two is where the difference between a declaration and a frame is:
 * `speedPixelsPerSecond` is a rate a caller chooses once, `flowPixels` is
 * where that rate has got to, and {@link advanceDashFlow} is the step between
 * them.
 */
export interface RibbonDashStyle {
  /** One dash plus one gap. */
  readonly periodPixels: number;
  /** The drawn fraction of the period, strictly inside `(0, 1)`. */
  readonly duty: number;
  /** How fast the pattern travels towards the target. Negative flows the other way. */
  readonly speedPixelsPerSecond: number;
}

/** How a ribbon is drawn: its width, and its dash pattern if it has one. All DEVICE pixels. */
export interface RibbonStyle {
  /** Half the visible width. Below about 0.5 the ribbon is thinner than the ramp that draws it. */
  readonly halfWidthPixels: number;

  /**
   * The dash pattern, or nothing for a solid ribbon. See
   * {@link RibbonCoverageInput.dash} for what the absence buys, and
   * {@link RibbonOptions} for why this is `?: T | undefined` and not `?: T`.
   */
  readonly dash?: RibbonDashStyle | undefined;
}

/**
 * Rejects a style a ribbon cannot be drawn with, naming the field.
 *
 * The boundary the module docstring names, and it is a separate function
 * because {@link ribbonCoverage} must not contain one: a check inside a
 * coverage function costs ALU on every fragment and cannot throw anywhere a
 * caller would see it.
 *
 * `halfWidthPixels` is floored at half a pixel rather than at zero. Below that
 * the visible band is narrower than the one pixel ramp that draws it, so the
 * ribbon does not get thinner, it gets fainter and then disappears, which is a
 * caller's arithmetic bug arriving as an empty screen.
 *
 * `duty` is STRICTLY inside `(0, 1)` at both ends, and each end rules out a
 * different way of asking for a ribbon with no pattern on it. At 0 every dash
 * has no length and the ribbon draws nothing. At 1 every gap has no width, and
 * a zero-width gap is still a boundary to a distance field, so
 * {@link fillCoverage} reads exactly half a pixel of coverage at it: a solid
 * line with a half-alpha seam once per period. A ribbon with no dashes is
 * spelled by leaving {@link RibbonStyle.dash} out, which removes the
 * arithmetic rather than neutralising it.
 */
export function requireRibbonStyle(style: RibbonStyle, field = 'style'): RibbonStyle {
  requireAtLeast(style.halfWidthPixels, 0.5, `${field}.halfWidthPixels`);
  if (style.dash === undefined) return style;
  requirePositive(style.dash.periodPixels, `${field}.dash.periodPixels`);
  if (!(style.dash.duty > 0) || style.dash.duty >= 1) {
    throw new RangeError(
      `${field}.dash.duty has to be a number above 0 and below 1, got ${String(style.dash.duty)}`,
    );
  }
  requireFinite(style.dash.speedPixelsPerSecond, `${field}.dash.speedPixelsPerSecond`);
  return style;
}
