import { MotionDesyncError } from './errors.js';
import { DEFAULT_MOTION_HALF_LIFE, DEFAULT_MOTION_REST } from './motion.js';
import { hypot } from './ribbon.js';
import { nextAxisPosition, nextAxisVelocity, omegaForHalfLife, springStep } from './spring.js';
import type { Vec2 } from './types.js';
import { requireFinite, requirePositive } from './validate.js';

/**
 * The delta consumer, edge half: a scene's worth of routes, sprung towards the
 * routes a relayout gave them.
 *
 * M4.7a took the node half and left this one deliberately, because the two are
 * different problems wearing one entry. A node moves as a point, so one 2D
 * spring is the whole of it and the hard part is the bookkeeping between two
 * deltas. AN EDGE IS A POLYLINE WHOSE VERTEX COUNT CHANGES: a long edge that
 * gains a rank to cross gains a bend, and `@prnt/dagr-layout`'s `delta.ts` says in
 * as many words that no per-point comparison catches it. There is nothing to
 * retarget until something decides what corresponds to what, so the hard part
 * here is a CORRESPONDENCE and the state machine is the part that comes free.
 *
 * **THE CORRESPONDENCE IS RESAMPLING, AND THE METRIC THAT JUDGES IT SAYS THE
 * RESAMPLING COSTS NOTHING.** M4.7b's entry offers three ways out: resample
 * both routes to a common count, spring the control points of a curve instead
 * of the polyline, or animate the endpoints and re-route instantly. The third
 * is the one that gives up, since the bend appearing is exactly the change a
 * reader is trying to follow. The second needs a curve this package does not
 * have and would move the drawing off the line the layout computed even at
 * rest. The first is right, and the reason it is right is `@prnt/dagr-layout`'s own
 * `maxRouteDistance`: that metric is a Hausdorff distance between two
 * polylines taken as CURVES, and its
 * docstring already records what follows from that, that "a point added on the
 * line the route already ran along draws the same picture and measures zero".
 * So a correspondence built by adding points ON both routes is invisible to the
 * measurement M3.4 says this task is judged by. It is not a compromise between
 * two drawings; it is the same two drawings with more names for places on them.
 *
 * **WHICH POINTS TO ADD IS THE WHOLE OF THE DECISION, AND A COMMON COUNT IS THE
 * WRONG ANSWER.** Resampling both routes to `max(from.length, to.length)` evenly
 * spaced points is the obvious reading of "a common count" and it CUTS EVERY
 * CORNER: a bend at 40% of the way along a five-point sampling lands between
 * two samples and the drawing rounds it off. {@link alignRoutes} takes the UNION
 * of the two routes' own arc-length parameters instead, so every vertex of each
 * route survives in its own list exactly, and every point either list gains
 * sits on a segment that same route already had. The settled drawing is then
 * the layout's answer to the bit, which is the same commitment M4.7a made when
 * it snapped an arriving node onto its target rather than stopping within the
 * tolerance of it.
 *
 * **THE RESAMPLING IS FOR THE DRAWN TRANSITION, AND SETTLEMENT COMPACTS.** The
 * union is at most the two counts added together minus their two shared
 * endpoint parameters, and an edge that kept it would carry the shape of every
 * route it had ever taken: a hundred reroutes in a session is a polyline with
 * hundreds of vertices drawing a line with three. So arrival COMPACTS, back to
 * the target route's own points, which is exact because every extra point was
 * on a segment of that route. A settled edge therefore holds exactly what the
 * layout gave it, and the union-sized points are drawn only while the edge is
 * moving.
 *
 * **A RETARGET IN FLIGHT DROPS WHAT HAS STRAIGHTENED.** Compacting on arrival
 * is not enough for an edge retargeted faster than it settles: its moving
 * polyline's vertices never land on the new route's parameters, so each
 * retarget would add a point until the edge came to rest. A retarget therefore
 * also drops any point that has come within the rest tolerance of the line
 * between its neighbours and moves with them. The count that remains is set by
 * how far the moving polyline is from straight, not by the number of retargets.
 *
 * **VELOCITY IS RESAMPLED WITH POSITION, AND THAT IS WHAT KEEPS A RETARGET
 * SMOOTH.** A polyline caught mid-flight has a velocity per point as well as a
 * position, so the point a retarget adds needs both. Interpolating the velocity
 * along the same parameter is exactly as defensible as interpolating the
 * position, and zeroing it instead would stop a moving edge dead at every new
 * bend, which is the interruptibility failure M4.7a's `from` field was refused
 * to avoid.
 *
 * Everything else is M4.7a's, deliberately: the same desynchronisation
 * polarity, the same all-or-nothing apply, the same departing state, the same
 * two options, and the same two defaults so that one delta's nodes and edges
 * arrive together. What is not here is the bounds change, the composite that
 * applies one delta across all three halves, and the loop: M4.7c added those
 * as `bounds-motion.ts`, `scene-motion.ts` and `motion-loop.ts`. This module
 * still owns no clock.
 */

/** Where an edge is being pulled to: its id, and its route in world units, y up. */
export interface EdgeMotionTarget {
  readonly id: string;
  /**
   * The centreline, world units, y up, source to target: at least two points.
   *
   * `RoutedEdge.points` from `@prnt/dagr-layout` after the caller's y flip, which is
   * the same conversion `SceneEdge.points` already asks for. The direction is a
   * contract there and is preserved here, because a route reversed mid-flight
   * would spring every point to the far end of the line.
   */
  readonly points: readonly Vec2[];
}

/**
 * What changed about the edges, in the shape M3.1's `EdgeDelta` gives it.
 *
 * The three lists are `@prnt/dagr-layout`'s: `added` is what the next layout holds
 * and the previous one did not, `removed` is ids the previous one held and the
 * next does not, and `rerouted` is edges both hold on a different polyline.
 * ABSENT MEANS UNCHANGED, so this iterates the change rather than the drawing.
 *
 * ONE ID CAN BE IN BOTH `removed` AND `added`, and unlike the node half this is
 * the case the rule was written for: that is how `EdgeDelta` reports that the
 * old edge left and a new edge with different endpoints arrived. Removals
 * apply first, and see {@link EdgeMotion.apply} for what the pair means.
 */
export interface EdgeMotionDelta {
  readonly added: readonly EdgeMotionTarget[];
  readonly removed: readonly string[];
  readonly rerouted: readonly EdgeMotionTarget[];
}

/**
 * One edge as it should be drawn this frame.
 *
 * READ IT, USE IT, DO NOT MUTATE IT, on M4.7a's terms and for M4.7a's reason: a
 * moving edge's `points` are fresh out of the springs every frame and a settled
 * edge's are the same array every frame, so copying per edge per frame would
 * double an allocation for a hazard the `readonly` describes.
 *
 * THE COUNT IS NOT STABLE ACROSS FRAMES. While an edge is in flight its points
 * are the union of the route it left and the route it is going to, less any a
 * retarget found within the rest tolerance of straight; on the frame it arrives
 * they are the target route's own. Both draw the same line, to within that
 * tolerance, at the moment they change, and `Renderer.setEdges` rebuilds a
 * group's geometry whole, so nothing downstream binds per segment. A caller
 * that does bind per segment should key on the edge and not on the vertex.
 */
export interface MotionEdge {
  readonly id: string;
  /** The centreline as the springs have it, world units, y up. */
  readonly points: readonly Vec2[];
  /**
   * Whether a delta has removed this edge and its springs have not finished.
   *
   * A departing edge is still in the frame and may still be moving, so a caller
   * can fade it or keep drawing it until it goes. The frame after its springs
   * settle is the frame it is not in.
   */
  readonly departing: boolean;
}

/** One frame's worth of answer: what to draw, and whether to ask for another. */
export interface EdgeMotionFrame {
  readonly edges: readonly MotionEdge[];
  /**
   * True when every spring is exactly on its target with zero velocity.
   *
   * The same stopping predicate `MotionFrame` carries for the nodes, and a caller
   * driving both halves stops when both say so. Advancing a settled edge motion
   * by any elapsed time returns this same frame.
   */
  readonly settled: boolean;
}

/** How the motion should feel, and when it should call itself done. */
export interface EdgeMotionOptions {
  /**
   * Seconds to close half the distance to a target, released from rest.
   * Defaults to {@link DEFAULT_MOTION_HALF_LIFE}, which is the node half's
   * default too: one delta moves both, and two feels are two arrivals.
   */
  readonly halfLifeSeconds?: number | undefined;
  /**
   * How close, in world units, counts as arrived. Defaults to
   * {@link DEFAULT_MOTION_REST}. Per point: an edge is arrived when all of its
   * points are.
   *
   * Both fields are `?: T | undefined` on `NodeMotionOptions`'s argument, which
   * M4.7c's composite turned from a preference into a compiler error.
   */
  readonly restEpsilon?: number | undefined;
}

/** A scene's edge springs, and the three things that are done to them. */
export interface EdgeMotion {
  /**
   * Replaces the roster with `targets`, absolutely.
   *
   * The resync path, and also how a scene is seeded. An edge already here KEEPS
   * its springs, so a correction after a dropped delta is animated rather than
   * cut to; an edge not here starts on its route, at rest; an edge here and not
   * in `targets` is dropped with no departure, because a roster describes a
   * STATE and has no moment to animate from.
   */
  resync(targets: readonly EdgeMotionTarget[]): void;

  /**
   * Retargets the springs a delta names, and starts or cancels departures.
   *
   * ALL OR NOTHING, on M4.7a's reasoning: every id is checked before anything
   * is mutated, so a {@link MotionDesyncError} leaves the scene exactly as it
   * was and the caller's signal to resync arrives before the thing they would
   * resync from has moved.
   *
   * AN ID IN BOTH `removed` AND `added` IS A REPLACEMENT. `EdgeDelta` reports
   * changed endpoints this way because the old edge left and a new edge
   * arrived. The replacement is seeded immediately on its new directed route,
   * at rest, rather than retargeting springs that belonged to the old edge. A
   * genuinely rerouted edge present in both layouts still animates.
   */
  apply(delta: EdgeMotionDelta): void;

  /**
   * Steps every spring by `dtSeconds` and returns the frame to draw.
   *
   * Not clamped, on `spring.ts`'s terms: the step is exact, so a backgrounded
   * tab handing back a delta of minutes lands every route on its target and
   * shows the settled drawing rather than a minute of catch-up.
   */
  advance(dtSeconds: number): EdgeMotionFrame;
}

/** Two routes given a common list of places along themselves. See {@link alignRoutes}. */
export interface AlignedRoutes {
  /** The first route, resampled. Same length as {@link AlignedRoutes.to}. */
  readonly from: readonly Vec2[];
  /** The second route, resampled. Same length as {@link AlignedRoutes.from}. */
  readonly to: readonly Vec2[];
}

const AT_REST: Vec2 = { x: 0, y: 0 };

/**
 * One route's correspondence, overwritten by the next. Only a count of entries
 * is meaningful, never an array's `length`: the arrays only grow. Allocating
 * them per edge was a large share of a 10,000-node retarget.
 */
const scratch = {
  fromParameters: [] as number[],
  toParameters: [] as number[],
  merged: [] as number[],
  positions: [] as Vec2[],
  velocities: [] as number[],
  targets: [] as Vec2[],
  kept: [] as number[],
};

/** A copy of a point, so nothing handed out or retained is shared with a caller's. */
function copyOf(point: Vec2): Vec2 {
  return { x: point.x, y: point.y };
}

/**
 * Rejects a route that is not at least two finite, representable points.
 *
 * Finite coordinates can still produce an infinite segment length or total
 * when subtraction or accumulation overflows.
 *
 * `label` names the route in a message and is called only when a check fails,
 * because building every label up front was a measurable share of a
 * 10,000-edge retarget (see `bench/browser/README.md`).
 */
function requireRoute(points: readonly Vec2[], label: () => string): readonly Vec2[] {
  if (points.length < 2) {
    throw new RangeError(
      `${label()} has to have at least two points, got ${String(points.length)}: ` +
        'a route with one point is not a line and has no direction to spring along',
    );
  }
  let at = 0;
  for (const point of points) {
    if (!(Number.isFinite(point.x) && Number.isFinite(point.y))) {
      const field = label();
      requireFinite(point.x, `${field}[${String(at)}].x`);
      requireFinite(point.y, `${field}[${String(at)}].y`);
    }
    at += 1;
  }
  let total = 0;
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const point = points[index];
    if (previous === undefined || point === undefined) continue;
    const length = hypot(point.x - previous.x, point.y - previous.y);
    if (!Number.isFinite(length)) {
      throw new RangeError(`${label()} segment ${String(index - 1)} length has to be finite`);
    }
    total += length;
    if (!Number.isFinite(total)) {
      throw new RangeError(
        `${label()} total length has to be finite after segment ${String(index - 1)}`,
      );
    }
  }
  return points;
}

/** A copy of a route, so nothing this module holds is a caller's array. */
function copyRoute(points: readonly Vec2[]): readonly Vec2[] {
  return points.map(copyOf);
}

/**
 * Writes where each vertex sits along the route, as a fraction of its total
 * length.
 *
 * Ascending, first exactly 0 and last exactly 1, one per point. BY ARC LENGTH
 * rather than by index, because the parameter is what decides which places on
 * the two routes correspond, and the place a reader sees is a distance along
 * the line rather than a count of the bends before it. A two-point route and a
 * three-point route whose bend is near one end are not halfway through each
 * other at their middles.
 *
 * A ROUTE OF ZERO LENGTH FALLS BACK TO INDEX SPACING. Every point coinciding is
 * the only way the total can be zero, and it is the one division here that
 * could put a `NaN` into the drawing. Index spacing is not a better answer for
 * that route, it is an answer at all: every parameter maps to the same point,
 * so any spacing draws the same nothing, and the alternative is a route of
 * `NaN` that never settles.
 */
function routeParameters(points: readonly Vec2[], parameters: number[]): void {
  let total = 0;
  parameters[0] = 0;
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const point = points[index];
    if (previous === undefined || point === undefined) continue;
    total += hypot(point.x - previous.x, point.y - previous.y);
    parameters[index] = total;
  }
  const last = points.length - 1;
  if (total === 0) {
    for (let index = 0; index <= last; index += 1) parameters[index] = index / last;
    return;
  }
  for (let index = 0; index < last; index += 1) {
    const value = parameters[index];
    if (value !== undefined) parameters[index] = value / total;
  }
  // Exactly one rather than one divided by itself, so the last parameter of
  // both routes is the same number and their endpoints always correspond.
  parameters[last] = 1;
}

/**
 * Writes the two ascending lists merged with the larger multiplicity of each
 * value, and returns how many there are.
 *
 * Multiplicity matters when distinct vertices acquire the same parameter after
 * floating-point accumulation. Taking the maximum keeps every vertex from
 * either route without summing the copies both routes already share. Two
 * straight routes therefore still produce `{0, 1}`.
 */
function mergeParameters(
  left: readonly number[],
  leftCount: number,
  right: readonly number[],
  rightCount: number,
  merged: number[],
): number {
  let count = 0;
  let leftIndex = 0;
  let rightIndex = 0;
  while (leftIndex < leftCount && rightIndex < rightCount) {
    const a = left[leftIndex];
    const b = right[rightIndex];
    // Unreachable: both indices are inside their own list.
    if (a === undefined || b === undefined) break;
    if (a < b) {
      merged[count++] = a;
      leftIndex += 1;
    } else if (b < a) {
      merged[count++] = b;
      rightIndex += 1;
    } else {
      let leftEnd = leftIndex + 1;
      while (leftEnd < leftCount && left[leftEnd] === a) leftEnd += 1;
      let rightEnd = rightIndex + 1;
      while (rightEnd < rightCount && right[rightEnd] === b) rightEnd += 1;
      const copies = Math.max(leftEnd - leftIndex, rightEnd - rightIndex);
      for (let copy = 0; copy < copies; copy += 1) merged[count++] = a;
      leftIndex = leftEnd;
      rightIndex = rightEnd;
    }
  }
  for (; leftIndex < leftCount; leftIndex += 1) merged[count++] = left[leftIndex] ?? Number.NaN;
  for (; rightIndex < rightCount; rightIndex += 1) merged[count++] = right[rightIndex] ?? Number.NaN;
  return count;
}

/**
 * Writes the polyline `values`, given its own `parameters`, into `sampled` as
 * read at each of the first `atCount` parameters in `at`.
 *
 * A PARAMETER THAT IS ONE OF THE POLYLINE'S OWN RETURNS THAT VERTEX EXACTLY,
 * by equality rather than by interpolating with a fraction that ought to come
 * out at zero or one. That is the property the whole correspondence rests on:
 * `to` resampled has to contain every vertex of `to` to the bit, or the route
 * the springs settle onto is a rounded copy of the one the layout computed.
 *
 * With `velocities`, flat x then y per point of `values`, it reads them at the
 * same places into `sampledVelocities` by the same arithmetic, with the
 * POSITION route's parameters, because index `i` of one list is index `i` of
 * the other and a velocity is a value along the line rather than a line of its
 * own. Flat, because a `Vec2` per velocity was a measurable share of a
 * 10,000-edge retarget.
 *
 * SHARES RATHER THAN COPIES: a vertex comes back as the same object, and so
 * does a point repeated at one parameter. Everything here treats a `Vec2` as
 * immutable, and a copy per point was a measurable share of a 10,000-edge
 * retarget, so {@link alignRoutes}, which hands its result to a caller,
 * copies it there.
 */
function sampleAlong(
  values: readonly Vec2[],
  parameters: readonly number[],
  at: readonly number[],
  atCount: number,
  sampled: Vec2[],
  velocities?: readonly number[],
  sampledVelocities: number[] = [],
): void {
  const parameterCount = values.length;
  let parameterCursor = 0;
  let atCursor = 0;
  while (atCursor < atCount) {
    const t = at[atCursor];
    if (t === undefined) break;
    let atEnd = atCursor + 1;
    while (atEnd < atCount && at[atEnd] === t) atEnd += 1;

    while (parameterCursor < parameterCount && (parameters[parameterCursor] ?? Infinity) < t) {
      parameterCursor += 1;
    }
    let parameterEnd = parameterCursor;
    while (parameterEnd < parameterCount && parameters[parameterEnd] === t) parameterEnd += 1;
    const ownCount = parameterEnd - parameterCursor;

    if (ownCount > 0) {
      for (let copy = atCursor; copy < atEnd; copy += 1) {
        const index = parameterCursor + Math.min(copy - atCursor, ownCount - 1);
        sampled[copy] = values[index] ?? AT_REST;
        if (velocities !== undefined) {
          sampledVelocities[2 * copy] = velocities[2 * index] ?? Number.NaN;
          sampledVelocities[2 * copy + 1] = velocities[2 * index + 1] ?? Number.NaN;
        }
      }
      parameterCursor = parameterEnd;
    } else {
      const startIndex = Math.max(0, parameterCursor - 1);
      const endIndex = Math.min(parameterCursor, parameterCount - 1);
      const startParameter = parameters[startIndex] ?? Number.NaN;
      const span = (parameters[endIndex] ?? Number.NaN) - startParameter;
      const start = values[startIndex] ?? AT_REST;
      const end = values[endIndex] ?? AT_REST;
      const fraction = span === 0 ? 0 : (t - startParameter) / span;
      const point = {
        x: start.x + (end.x - start.x) * fraction,
        y: start.y + (end.y - start.y) * fraction,
      };
      for (let copy = atCursor; copy < atEnd; copy += 1) sampled[copy] = point;
      if (velocities !== undefined) {
        const startX = velocities[2 * startIndex] ?? Number.NaN;
        const startY = velocities[2 * startIndex + 1] ?? Number.NaN;
        const vx = startX + ((velocities[2 * endIndex] ?? Number.NaN) - startX) * fraction;
        const vy = startY + ((velocities[2 * endIndex + 1] ?? Number.NaN) - startY) * fraction;
        for (let copy = atCursor; copy < atEnd; copy += 1) {
          sampledVelocities[2 * copy] = vx;
          sampledVelocities[2 * copy + 1] = vy;
        }
      }
    }
    atCursor = atEnd;
  }
}

/**
 * Where `index` sits between its two neighbours' parameters, or `NaN` where a
 * neighbour shares its parameter, since that span has no fraction to read.
 */
function chordFraction(parameters: readonly number[], index: number): number {
  const t0 = parameters[index - 1] ?? Number.NaN;
  const t = parameters[index] ?? Number.NaN;
  const t1 = parameters[index + 1] ?? Number.NaN;
  if (t0 === t || t === t1) return Number.NaN;
  return (t - t0) / (t1 - t0);
}

/**
 * Whether `value` is within `tolerance` of the line from `before` to `after`
 * read at `fraction`, on one axis. False for a `NaN` fraction.
 */
function onChord(
  before: number,
  value: number,
  after: number,
  fraction: number,
  tolerance: number,
): boolean {
  return Math.abs(value - (before + (after - before) * fraction)) <= tolerance;
}

/**
 * Two routes given a common list of places along themselves, so their points
 * correspond one for one.
 *
 * Both come back at the same length, every vertex of each survives in its own
 * list exactly, and every point either list gained lies on a segment that list
 * already had. The count is at most `from.length + to.length - 2` and is
 * exactly `from.length` when the two routes already parameterise the same way,
 * which two straight lines do.
 *
 * Exported because it is the decision this task makes rather than an
 * implementation detail of the springs: a caller animating edges with their own
 * curve, their own interpolation or their own clock needs the correspondence
 * before they need anything else, and there is nothing to reuse from
 * {@link createEdgeMotion} if it is buried inside it.
 *
 * @param from The route being left. At least two finite points whose segment
 *   lengths and total length are representable as finite numbers.
 * @param to The route being taken. At least two finite points whose segment
 *   lengths and total length are representable as finite numbers.
 */
export function alignRoutes(from: readonly Vec2[], to: readonly Vec2[]): AlignedRoutes {
  requireRoute(from, () => 'from');
  requireRoute(to, () => 'to');
  const { fromParameters, toParameters, merged, positions, targets } = scratch;
  routeParameters(from, fromParameters);
  routeParameters(to, toParameters);
  const count = mergeParameters(fromParameters, from.length, toParameters, to.length, merged);
  sampleAlong(from, fromParameters, merged, count, positions);
  sampleAlong(to, toParameters, merged, count, targets);
  return {
    from: positions.slice(0, count).map(copyOf),
    to: targets.slice(0, count).map(copyOf),
  };
}

/** What this module knows about one edge between two deltas. */
interface EdgeEntry {
  /**
   * One spring's velocity per point of the current correspondence, x then y,
   * in draw order. Each spring's position is the point of `points` at the same
   * index. Never handed out.
   */
  velocities: number[];
  /** Where each of those springs is going: the target route, resampled to match. */
  targets: Vec2[];
  /** The target route in its OWN point count: what arrival compacts back to. */
  rest: readonly Vec2[];
  /** What to draw this frame. The same array every frame while settled. */
  points: readonly Vec2[];
  departing: boolean;
  /**
   * Whether any spring is still in flight.
   *
   * Held rather than recomputed, for M4.7a's reason: it is what makes a settled
   * scene cost its own length and not its own arithmetic.
   */
  moving: boolean;
  /** The `planApply` call that last claimed this entry for a reroute. */
  plan: object | undefined;
  /** Where in that call's reroutes this entry's reroute is. */
  planIndex: number;
}

/** What a delta intends to do to one id, worked out before anything is done. */
type Intent =
  | { readonly kind: 'depart'; readonly entry: EdgeEntry }
  | { readonly kind: 'arrive'; readonly route: readonly Vec2[] }
  | { readonly kind: 'replace'; readonly route: readonly Vec2[] };

/** A reroute of a live entry, the later route winning when a delta names it twice. */
interface Reroute {
  readonly id: string;
  route: readonly Vec2[];
  index: number;
  readonly entry: EdgeEntry;
}

/** A retarget worked out without changing the entry it came from. */
interface RetargetTransition {
  readonly velocities: number[];
  readonly targets: Vec2[];
  readonly rest: readonly Vec2[];
  readonly points: readonly Vec2[];
}

/** Whether an id is in the scene, and if so whether it is on its way out. */
type Presence = 'absent' | 'live' | 'departing';

/**
 * An edge motion with its two mutations split into a plan and a commit.
 *
 * INTERNAL, on `motion.ts`'s terms exactly: the scene composite has to commit
 * the node half and the edge half together or not at all, so each half hands
 * its mutation back as a closure once every check that can throw has run. See
 * `PlannedNodeMotion` for the rule about when a plan is valid.
 */
export interface PlannedEdgeMotion extends EdgeMotion {
  /** Every check {@link EdgeMotion.resync} makes, then the mutation as a closure. */
  planResync(targets: readonly EdgeMotionTarget[]): () => void;
  /** Every check {@link EdgeMotion.apply} makes, then the mutation as a closure. */
  planApply(delta: EdgeMotionDelta): () => void;
}

/**
 * Creates a motion state for one scene's edges.
 *
 * @param options The feel and the arrival tolerance. See
 *   {@link EdgeMotionOptions}.
 */
export function createEdgeMotion(options: EdgeMotionOptions = {}): EdgeMotion {
  // Stripped rather than hidden by the return type, on `motion.ts`'s argument:
  // a type is no barrier to a JavaScript consumer, and a plan's validity rule
  // cannot be enforced on a public object that exposes one.
  const { resync, apply, advance } = createPlannedEdgeMotion(options);
  return { resync, apply, advance };
}

/** {@link createEdgeMotion} with the plans exposed. See {@link PlannedEdgeMotion}. */
export function createPlannedEdgeMotion(options: EdgeMotionOptions = {}): PlannedEdgeMotion {
  const halfLife = options.halfLifeSeconds ?? DEFAULT_MOTION_HALF_LIFE;
  const restEpsilon = options.restEpsilon ?? DEFAULT_MOTION_REST;
  requirePositive(halfLife, 'halfLifeSeconds');
  requirePositive(restEpsilon, 'restEpsilon');

  const w = omegaForHalfLife(halfLife);
  requireFinite(w, 'halfLifeSeconds angular frequency');

  /**
   * The speed below which a spring counts as stopped, in world units per
   * second. Derived from the distance rather than passed, on M4.7a's argument:
   * `w` is the only inverse time in the system, so the tolerance has exactly
   * one speed scale and a caller expressing one opinion names one number.
   */
  const restSpeed = restEpsilon * w;

  const entries = new Map<string, EdgeEntry>();

  /**
   * Whether one stepped spring has arrived. Per axis, because `stepSpring2D` is
   * two independent scalar springs and not one spring in the plane, so the test
   * that matches the arithmetic is the one each axis can answer for itself.
   */
  function springAtRest(x: number, y: number, vx: number, vy: number, target: Vec2): boolean {
    return (
      Math.abs(x - target.x) <= restEpsilon &&
      Math.abs(y - target.y) <= restEpsilon &&
      Math.abs(vx) <= restSpeed &&
      Math.abs(vy) <= restSpeed
    );
  }

  /** Whether every one of an edge's springs has arrived. */
  function atRest(entry: EdgeEntry): boolean {
    const { points, targets, velocities } = entry;
    for (let index = 0; index < points.length; index += 1) {
      const position = points[index];
      const target = targets[index];
      if (position === undefined || target === undefined) return false;
      const vx = velocities[2 * index] ?? Number.NaN;
      const vy = velocities[2 * index + 1] ?? Number.NaN;
      if (!springAtRest(position.x, position.y, vx, vy, target)) return false;
    }
    return true;
  }

  /**
   * Puts an edge exactly on its route, in the route's own point count.
   *
   * Two things at once, and both are the same commitment M4.7a made per node.
   * EXACTLY, so a settled drawing is the layout's answer and not a bounded
   * permanent residual of it. IN THE ROUTE'S OWN COUNT, so the union the flight
   * needed does not outlive the flight; that is exact rather than a
   * simplification, because every point the union added lay on a segment of
   * this route.
   */
  function settleOnto(entry: EdgeEntry): void {
    const velocities: number[] = [];
    const targets: Vec2[] = [];
    const points: Vec2[] = [];
    for (const point of entry.rest) {
      const position = copyOf(point);
      velocities.push(0, 0);
      targets.push(position);
      points.push(position);
    }
    entry.velocities = velocities;
    entry.targets = targets;
    entry.points = points;
    entry.moving = false;
  }

  /** An edge that has never been drawn, sitting on its route at rest. */
  function seed(route: readonly Vec2[]): EdgeEntry {
    const entry: EdgeEntry = {
      velocities: [],
      targets: [],
      rest: route,
      points: route,
      departing: false,
      moving: false,
      plan: undefined,
      planIndex: 0,
    };
    settleOnto(entry);
    return entry;
  }

  /**
   * Points an edge at a new route from wherever its springs currently are.
   *
   * The current polyline is the `from` side, never the route the LAYOUT last
   * reported: an edge caught mid-flight is on neither of the routes it is
   * between, and starting from the reported one would undo the interruptibility
   * that is the point of the task. This is the edge form of the `from` field
   * M4.7a refused to read.
   */
  function prepareRetarget(
    entry: EdgeEntry,
    route: readonly Vec2[],
    label: () => string,
    id: string,
  ): RetargetTransition {
    const { fromParameters, toParameters, merged, kept } = scratch;
    routeParameters(entry.points, fromParameters);
    routeParameters(route, toParameters);
    const count = mergeParameters(
      fromParameters,
      entry.points.length,
      toParameters,
      route.length,
      merged,
    );
    sampleAlong(
      entry.points,
      fromParameters,
      merged,
      count,
      scratch.positions,
      entry.velocities,
      scratch.velocities,
    );
    sampleAlong(route, toParameters, merged, count, scratch.targets);
    const keptCount = keepIndices(count, route.length);
    // Compacted in place, which is safe because `kept` ascends and so never
    // reads an index already written, then sliced: pushing onto `[]` reserves
    // room for far more points than a route has.
    for (let index = 0; index < keptCount; index += 1) {
      const sample = kept[index] ?? 0;
      const position = scratch.positions[sample] ?? AT_REST;
      const target = scratch.targets[sample] ?? AT_REST;
      const vx = scratch.velocities[2 * sample] ?? 0;
      const vy = scratch.velocities[2 * sample + 1] ?? 0;
      scratch.positions[index] = position;
      scratch.targets[index] = target;
      scratch.velocities[2 * index] = vx;
      scratch.velocities[2 * index + 1] = vy;
      // A finite `velocity + w * displacement` means all three checks below
      // pass, since no non-finite velocity, displacement or product sums to a
      // finite value, so only a point that fails builds the messages.
      if (
        Number.isFinite(vx + w * (position.x - target.x)) &&
        Number.isFinite(vy + w * (position.y - target.y))
      ) {
        continue;
      }
      const field = label();
      for (const [axis, velocity] of [
        ['x', vx],
        ['y', vy],
      ] as const) {
        const location = `${field} edge "${id}" point ${String(index)} ${axis}`;
        const displacement = position[axis] - target[axis];
        requireFinite(displacement, `${location} displacement`);
        const weightedDisplacement = w * displacement;
        requireFinite(weightedDisplacement, `${location} spring coefficient w * displacement`);
        requireFinite(
          velocity + weightedDisplacement,
          `${location} spring coefficient with velocity`,
        );
      }
    }
    return {
      velocities: scratch.velocities.slice(0, 2 * keptCount),
      targets: scratch.targets.slice(0, keptCount),
      rest: route,
      points: scratch.positions.slice(0, keptCount),
    };
  }

  /**
   * Writes the indices of the correspondence in {@link scratch} worth keeping
   * to `scratch.kept`, and returns how many there are.
   *
   * A point is dropped when its target is not a vertex of the new route and its
   * position and velocity are each within the rest tolerance of what its two
   * neighbours interpolate to at its parameter. The springs are linear and
   * share one `w`, so the dropped point's offset from that interpolation is
   * itself a spring pulled to zero: it starts at most `restEpsilon` away with at
   * most `restSpeed`, and a critically damped spring released from there peaks
   * at `2 / sqrt(e)`, about 1.21 times `restEpsilon`, before it decays or the
   * next retarget measures the polyline afresh. Arrival already snaps by up to
   * `restEpsilon`.
   *
   * A point is dropped only when the one before it was kept, so both neighbours
   * it was measured against are still there.
   */
  function keepIndices(count: number, vertexCount: number): number {
    const { merged: parameters, toParameters: vertices, positions, velocities, kept } = scratch;
    const last = count - 1;
    let keptCount = 1;
    kept[0] = 0;
    let previousKept = true;
    let vertex = 0;
    const velocity = (at: number): number => velocities[at] ?? Number.NaN;
    for (let index = 1; index < last; index += 1) {
      const t = parameters[index] ?? Number.NaN;
      while (vertex < vertexCount && (vertices[vertex] ?? Infinity) < t) vertex += 1;
      const fraction = chordFraction(parameters, index);
      const before = positions[index - 1] ?? AT_REST;
      const position = positions[index] ?? AT_REST;
      const after = positions[index + 1] ?? AT_REST;
      const droppable: boolean =
        previousKept &&
        vertices[vertex] !== t &&
        onChord(before.x, position.x, after.x, fraction, restEpsilon) &&
        onChord(before.y, position.y, after.y, fraction, restEpsilon) &&
        onChord(
          velocity(2 * index - 2),
          velocity(2 * index),
          velocity(2 * index + 2),
          fraction,
          restSpeed,
        ) &&
        onChord(
          velocity(2 * index - 1),
          velocity(2 * index + 1),
          velocity(2 * index + 3),
          fraction,
          restSpeed,
        );
      if (!droppable) kept[keptCount++] = index;
      previousKept = !droppable;
    }
    kept[keptCount++] = last;
    return keptCount;
  }

  /** Applies a transition only after every transition in the call was validated. */
  function installRetarget(entry: EdgeEntry, transition: RetargetTransition): void {
    entry.velocities = transition.velocities;
    entry.targets = transition.targets;
    entry.rest = transition.rest;
    entry.points = transition.points;
    entry.departing = false;
    entry.moving = !atRest(entry);
    // A reroute to the line already being drawn is the edge form of M4.7a's
    // resize: the correct amount of animation for it is none, and settling here
    // rather than on the next frame means the frame count says so too.
    if (!entry.moving) settleOnto(entry);
  }

  function planResync(targets: readonly EdgeMotionTarget[]): () => void {
    for (const [index, target] of targets.entries()) {
      requireRoute(target.points, () => `targets[${String(index)}].points`);
    }
    const prepared = targets.map((target, index) => {
      const route = copyRoute(target.points);
      const existing = entries.get(target.id);
      const transition =
        existing === undefined
          ? undefined
          : prepareRetarget(
              existing,
              route,
              () => `targets[${String(index)}].points`,
              target.id,
            );
      return { id: target.id, route, existing, transition };
    });
    return () => {
      const kept = new Map<string, EdgeEntry>();
      for (const target of prepared) {
        const { existing, route, transition } = target;
        if (existing === undefined) {
          kept.set(target.id, seed(route));
          continue;
        }
        if (transition !== undefined) installRetarget(existing, transition);
        kept.set(target.id, existing);
      }
      entries.clear();
      for (const [id, entry] of kept) entries.set(id, entry);
    };
  }

  function planApply(delta: EdgeMotionDelta): () => void {
    // Worked out in full before anything is mutated, so a refusal leaves the
    // scene untouched. Keyed by the ids the DELTA names, so the overlay is
    // proportional to the change and not to the drawing.
    const planned = new Map<string, Intent>();

    function presence(id: string): Presence {
      const intent = planned.get(id);
      if (intent !== undefined) return intent.kind === 'depart' ? 'departing' : 'live';
      const entry = entries.get(id);
      if (entry === undefined) return 'absent';
      return entry.departing ? 'departing' : 'live';
    }

    /** The entry behind an id that is live and not in `planned`, or `undefined`. */
    function liveEntry(id: string): EdgeEntry | undefined {
      if (planned.has(id)) return undefined;
      const entry = entries.get(id);
      return entry === undefined || entry.departing ? undefined : entry;
    }

    for (const [index, id] of delta.removed.entries()) {
      const entry = liveEntry(id);
      if (entry === undefined) {
        throw new MotionDesyncError(id, `removed[${String(index)}]`, presence(id), 'edge');
      }
      planned.set(id, { kind: 'depart', entry });
    }
    for (const [index, target] of delta.added.entries()) {
      requireRoute(target.points, () => `added[${String(index)}].points`);
      const where = presence(target.id);
      if (where === 'live') {
        throw new MotionDesyncError(target.id, `added[${String(index)}]`, where, 'edge');
      }
      planned.set(target.id, {
        kind: where === 'departing' ? 'replace' : 'arrive',
        route: copyRoute(target.points),
      });
    }
    // Reroutes of live entries, the bulk of a large retarget, stay out of
    // `planned`: a Map lookup and insert per edge was a measurable share of a
    // 10,000-edge retarget. The entry records which plan claimed it, and where.
    // A reroute is never in `planned`, so commit order between the two lists
    // cannot matter: each intent touches only its own id.
    const plan = {};
    const reroutes: Reroute[] = [];
    for (const [index, target] of delta.rerouted.entries()) {
      requireRoute(target.points, () => `rerouted[${String(index)}].points`);
      const entry = liveEntry(target.id);
      if (entry !== undefined) {
        if (entry.plan === plan) {
          const prior = reroutes[entry.planIndex];
          if (prior !== undefined) {
            prior.route = copyRoute(target.points);
            prior.index = index;
          }
          continue;
        }
        entry.plan = plan;
        entry.planIndex = reroutes.length;
        reroutes.push({ id: target.id, route: copyRoute(target.points), index, entry });
        continue;
      }
      const where = presence(target.id);
      if (where !== 'live') {
        throw new MotionDesyncError(target.id, `rerouted[${String(index)}]`, where, 'edge');
      }
      // A reroute of something this same delta added or replaced is still that
      // arrival, at the later route: overwriting the kind would leave nothing
      // for the reroute to find, since the entry does not exist yet.
      const prior = planned.get(target.id);
      if (prior?.kind === 'arrive' || prior?.kind === 'replace') {
        planned.set(target.id, { kind: prior.kind, route: copyRoute(target.points) });
      }
    }

    const transitions = reroutes.map(({ id, route, index, entry }) =>
      prepareRetarget(entry, route, () => `rerouted[${String(index)}]`, id),
    );

    return () => {
      for (const [id, intent] of planned) {
        if (intent.kind === 'depart') {
          intent.entry.departing = true;
        } else {
          entries.set(id, seed(intent.route));
        }
      }
      for (const [index, { entry }] of reroutes.entries()) {
        const transition = transitions[index];
        if (transition !== undefined) installRetarget(entry, transition);
      }
    };
  }

  function resync(targets: readonly EdgeMotionTarget[]): void {
    planResync(targets)();
  }

  function apply(delta: EdgeMotionDelta): void {
    planApply(delta)();
  }

  function advance(dtSeconds: number): EdgeMotionFrame {
    const step = springStep(w, dtSeconds);
    // The steppers' own sums, without their checks. A product or partial sum
    // that is not finite leaves every sum after it not finite, so a finite
    // result here is bit for bit what the steppers return on their direct path;
    // anything else goes through them, for their scaled sums and their errors.
    const plain = !step.identity && !step.settles;
    const { retention, targetRetention, timeDecay, velocityRetention, springRetention } = step;

    const edges: MotionEdge[] = [];
    let settled = true;
    // Deleting the current key while iterating a Map is defined: the iterator
    // moves on to the next live entry. Nothing else is added or removed here.
    for (const [id, entry] of entries) {
      if (entry.moving) {
        const { points: from, targets, velocities } = entry;
        // Copied for their length, then overwritten: pushing onto `[]` reserves
        // 17 slots in V8, and a route rarely has more than a few points.
        const points = from.slice();
        // Assigned only after the loop, so a step that throws leaves the edge
        // as it was rather than with some velocities a frame ahead of `points`.
        const nextVelocities = velocities.slice();
        // Arrival is decided in the pass that steps rather than in a pass after
        // it. An edge is arrived only when ALL of its points are, so a second
        // walk would read every spring twice to answer a question the first
        // walk could have carried, and an edge's springs are the one list in
        // either half of this consumer that is per POINT and not per drawing.
        let arrived = true;
        for (let index = 0; index < from.length; index += 1) {
          const position = from[index];
          const target = targets[index];
          // Unreachable: the lists are built together and stay the same
          // length, which is what the correspondence is for.
          if (position === undefined || target === undefined) continue;
          const vx = velocities[2 * index] ?? Number.NaN;
          const vy = velocities[2 * index + 1] ?? Number.NaN;
          let x = Number.NaN;
          let nextVx = Number.NaN;
          let y = Number.NaN;
          let nextVy = Number.NaN;
          if (plain) {
            const { x: px, y: py } = position;
            const { x: tx, y: ty } = target;
            const ix = px === tx ? px : 0 + px * retention + tx * targetRetention;
            const iy = py === ty ? py : 0 + py * retention + ty * targetRetention;
            x = 0 + ix + vx * timeDecay;
            nextVx = 0 + vx * velocityRetention + (tx - px) * springRetention;
            y = 0 + iy + vy * timeDecay;
            nextVy = 0 + vy * velocityRetention + (ty - py) * springRetention;
          }
          if (
            !(Number.isFinite(x) && Number.isFinite(nextVx) && Number.isFinite(y) && Number.isFinite(nextVy))
          ) {
            // x before y, position before velocity: the node half's order, so
            // the same bad input names the same field.
            x = nextAxisPosition(step, position.x, vx, target.x);
            nextVx = nextAxisVelocity(step, position.x, vx, target.x);
            y = nextAxisPosition(step, position.y, vy, target.y);
            nextVy = nextAxisVelocity(step, position.y, vy, target.y);
          }
          nextVelocities[2 * index] = nextVx;
          nextVelocities[2 * index + 1] = nextVy;
          points[index] = { x, y };
          if (arrived && !springAtRest(x, y, nextVx, nextVy, target)) arrived = false;
        }
        entry.velocities = nextVelocities;
        if (arrived) settleOnto(entry);
        else entry.points = points;
      }
      if (entry.departing && !entry.moving) {
        entries.delete(id);
        continue;
      }
      if (entry.moving) settled = false;
      edges.push({ id, points: entry.points, departing: entry.departing });
    }
    return { edges, settled };
  }

  return { resync, apply, advance, planResync, planApply };
}
