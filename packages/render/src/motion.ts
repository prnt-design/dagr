import { MotionDesyncError } from './errors.js';
import { nextAxisPosition, nextAxisVelocity, omegaForHalfLife, springStep } from './spring.js';
import type { Vec2 } from './types.js';
import { requireFinite, requirePositive } from './validate.js';

/**
 * The delta consumer, node half: a scene's worth of springs, retargeted by a
 * change rather than by a redrawing.
 *
 * M4.6 shipped the arithmetic and deliberately shipped no loop, on the grounds
 * that the clock belongs to whoever owns the frame. This is the other half of
 * that seam and it still owns no clock: {@link NodeMotion.advance} takes the
 * elapsed seconds. What it owns is the STATE between two deltas, which is the
 * part a caller cannot supply and the part the whole task turns on.
 *
 * **The renderer holds its own scene state, and the ROADMAP's question about
 * that has an answer rather than a preference.** M4.7's entry asks whether the
 * renderer applies deltas to state it keeps, or is handed the full
 * `LayoutResult` alongside each delta. The second is not available: a spring's
 * POSITION AND VELOCITY are not in any `LayoutResult`, because a layout says
 * where a node belongs and this module is about where it currently is on the
 * way there. So the renderer is already stateful, and the real question is
 * narrower: whether it keeps a second copy of the LAYOUT's answer too. It
 * keeps one target per node, which is the smallest thing the springs need, and
 * nothing else: no sizes, no shapes, no routes, no bounds.
 *
 * **The cost of that is desynchronisation, and it is paid for loudly.** A
 * dropped or reordered delta leaves the targets describing a graph nobody has,
 * and the M4.7 entry names the observable symptom exactly right: a delta that
 * moves a node this module has never seen. Every one of those is a
 * {@link MotionDesyncError} rather than a silent adoption, on the polarity
 * this project keeps landing on: a wrong drawing returned in silence is worse
 * than a throw at the line that caused it. {@link NodeMotion.resync} is the way
 * back, and it is the same call a caller makes to seed the scene in the first
 * place.
 *
 * **The delta is not `LayoutDelta`, and this package still does not depend on
 * `@prnt/dagr-layout`.** {@link NodeMotionDelta} carries a world-space CENTRE per
 * node, which is what a spring pulls towards, where `LayoutDelta` carries
 * y-down boxes. The conversion is the one `setNodes` already asks of a caller,
 * and `camera.ts` has said since M4.1 that the y flip belongs to whoever owns
 * the layout. Doing it here would put a `LayoutResult` in this package's
 * surface for the second time in two tasks after `scene-nodes.ts` refused it
 * once.
 *
 * `MotionTarget` carries no `from`, which is the field `MovedNode` has and this
 * module must not use. A delta's `from` is where the LAYOUT last put the node,
 * and a spring interrupted mid-flight is not there: starting the new spring
 * from it would undo the interruptibility that is the point of the task. Where
 * the drawing is, is this module's own state.
 *
 * **What is deliberately not here is edges, and the seam is a real one.** A
 * node moves as a point, so one 2D spring is the whole of it. An edge is a
 * polyline whose VERTEX COUNT changes between two routes: a long edge gaining
 * a rank to cross gains a bend, and `delta.ts` says in as many words that no
 * per-point comparison catches it. There is nothing to retarget until somebody
 * decides what corresponds to what. M4.7b made that decision in
 * `edge-motion.ts`, by resampling both routes onto the union of their own
 * arc-length parameters. M4.7c added the third half in `bounds-motion.ts`, the
 * composite that drives all three from one delta in `scene-motion.ts`, and the
 * loop in `motion-loop.ts`. This module still owns no clock: `advance` takes
 * the elapsed seconds, whichever of the two drives it.
 */

/** Where a node is being pulled to: its id, and its centre in world units, y up. */
export interface MotionTarget {
  readonly id: string;
  /** The centre, in world units, y up. The same convention `SceneNode` uses. */
  readonly center: Vec2;
}

/**
 * What changed about the nodes, in the shape M3.1's `NodeDelta` gives it.
 *
 * The three lists and their meanings are `@prnt/dagr-layout`'s: `added` is what the
 * next layout holds and the previous one did not, `removed` is ids the previous
 * one held and the next does not, and `moved` is what both hold in a different
 * place. ABSENT MEANS UNCHANGED, so a scene of ten thousand nodes where one
 * moved is a delta of one, and this module iterates the change rather than the
 * graph.
 *
 * REMOVALS APPLY BEFORE ADDITIONS, which is M3.1's rule and is kept here even
 * though the case it was written for cannot arise: an EDGE id can be in both
 * lists, because an edge that changed endpoints is reported that way, and a
 * node id cannot. Keeping the order costs nothing and means a consumer reading
 * either list first agrees with the other one. For a node the pair reads as a
 * departure cancelled by an arrival, since one id is one node.
 */
export interface NodeMotionDelta {
  readonly added: readonly MotionTarget[];
  readonly removed: readonly string[];
  readonly moved: readonly MotionTarget[];
}

/**
 * One node as it should be drawn this frame.
 *
 * READ IT, USE IT, DO NOT MUTATE IT. `center` is this module's own point, not a
 * copy taken for the caller: a moving node's is a new point every frame, and a
 * settled node's is the same object every frame. Copying per node per frame
 * would double the allocation that is already this module's whole floor, for a
 * hazard the `readonly` on the field describes.
 */
export interface MotionNode {
  readonly id: string;
  /** Where the spring has got to, in world units, y up. */
  readonly center: Vec2;
  /**
   * Whether a delta has removed this node and its spring has not finished yet.
   *
   * A departing node is still in the frame and is still moving, so a caller can
   * fade it, shrink it, or simply keep drawing it until it goes. The frame
   * after its spring settles is the frame it is not in.
   */
  readonly departing: boolean;
}

/**
 * One frame's worth of answer: what to draw, and whether to ask for another.
 *
 * `settled` is the property that lets a caller stop their loop, and it is the
 * settled predicate M4.6's entry declined to invent before it had a consumer.
 * True means every spring is exactly on its target with zero velocity, so
 * advancing again by any elapsed time at all returns this same frame: an
 * animation that cannot say it is finished is a `requestAnimationFrame` that
 * never stops.
 */
export interface MotionFrame {
  readonly nodes: readonly MotionNode[];
  readonly settled: boolean;
}

/**
 * How the motion should feel, and when it should call itself done.
 *
 * Both fields are `?: T | undefined` rather than `?: T`, which is redundant
 * under a default tsconfig and is not under `exactOptionalPropertyTypes`, which
 * this repo sets and a careful consumer sets too. Under that flag `?: T` means
 * the key may be ABSENT but may not be present holding `undefined`, and the
 * ordinary shape here is a caller forwarding options they were themselves given
 * optionally. M4.7c proved that with a compiler error rather than an argument:
 * `createSceneMotion` takes one set of options for all three halves and could
 * not pass them down. `engine.ts` widened `LayoutEngineOptions` for the same
 * reason and says so; widening is safe to do later and pointless to postpone.
 */
export interface NodeMotionOptions {
  /**
   * Seconds to close half the distance to a target, released from rest.
   * Defaults to {@link DEFAULT_MOTION_HALF_LIFE}.
   */
  readonly halfLifeSeconds?: number | undefined;
  /**
   * How close, in world units, counts as arrived. Defaults to
   * {@link DEFAULT_MOTION_REST}.
   */
  readonly restEpsilon?: number | undefined;
}

/** A scene's springs, and the two things that are done to them. */
export interface NodeMotion {
  /**
   * Replaces the roster with `targets`, absolutely.
   *
   * This is the resync path M4.7's entry asks for, and it is also how a scene
   * is seeded before any delta exists. A node already here KEEPS its spring, so
   * a correction after a dropped delta is animated rather than teleported to;
   * a node not here starts at its target, at rest; a node here and not in
   * `targets` is dropped with no departure at all. That last one is the
   * difference between this call and a removal, and the reason is that a delta
   * describes a CHANGE and so has a moment to animate from, while this
   * describes a STATE and has none.
   */
  resync(targets: readonly MotionTarget[]): void;

  /**
   * Retargets the springs a delta names, and starts or cancels departures.
   *
   * ALL OR NOTHING. Every id and derived spring transition is validated before
   * anything is mutated, so a refused delta leaves the scene exactly as it
   * was. A half-applied delta would be the worst available outcome: the
   * caller's signal to resync arrives having already moved the thing they would
   * resync from.
   *
   * Nothing here reports whether the delta started any motion. `advance(0)` is
   * the answer, and it is exact: a delta that only resized a node retargets a
   * spring to where it already is, and the correct amount of motion for that is
   * none.
   */
  apply(delta: NodeMotionDelta): void;

  /**
   * Steps every spring by `dtSeconds` and returns the frame to draw.
   *
   * Not clamped, on `spring.ts`'s terms: the step is exact, so a backgrounded
   * tab handing back a delta of minutes lands every spring on its target and
   * shows the settled drawing rather than a minute of catch-up. A departing
   * node in that frame is gone in one frame rather than after a replay.
   */
  advance(dtSeconds: number): MotionFrame;
}

/**
 * The default half-life, in seconds.
 *
 * 120ms is the number `render.md`'s spring example has used since M4.6, so the
 * default is the documented feel rather than a new opinion. A spring is
 * visually done after just under four half-lives, which puts a relayout at
 * about half a second: long enough to be followed, short enough that a second
 * edit is not waiting on the first.
 */
export const DEFAULT_MOTION_HALF_LIFE = 0.12;

/**
 * The default arrival tolerance, in world units.
 *
 * World units are CSS pixels at zoom 1, which is the convention the HTML
 * overlay fixes, so a twentieth of a unit is a twentieth of a pixel there and
 * stays under one pixel out to twenty times zoom. A caller drawing further in
 * than that is the caller who should name a smaller one, and the cost of doing
 * so is frames rather than correctness.
 */
export const DEFAULT_MOTION_REST = 0.05;

/** What this module knows about one node between two deltas. */
interface Entry {
  /** Replaced on every step and never written to, since a frame hands it out. */
  position: Vec2;
  /** The velocity, in world units per second. Two numbers, so a step makes no object for it. */
  vx: number;
  vy: number;
  target: Vec2;
  departing: boolean;
  /**
   * Whether the spring is still in flight.
   *
   * Held rather than recomputed because it is the flag that makes a settled
   * scene free: a node that has arrived is skipped entirely, so a drawing where
   * one node moves costs one spring step and not ten thousand.
   */
  moving: boolean;
  /** The `planApply` call that last claimed this entry for a move. */
  plan: object | undefined;
  /** Where in that call's moves this entry's move is. */
  planIndex: number;
}

/** What a delta does to one id, unless it only moves it: see {@link Move}. */
type Intent =
  | { readonly kind: 'depart'; readonly entry: Entry }
  | { readonly kind: 'arrive'; target: Vec2 }
  | {
      readonly kind: 'revive';
      readonly entry: Entry;
      target: Vec2;
      list: string;
      index: number;
      moving: boolean;
    };

/** A move of a node that is live and that the same delta did not add. */
interface Move {
  readonly id: string;
  readonly entry: Entry;
  target: Vec2;
  index: number;
  moving: boolean;
}

/** Whether an id is in the scene, and if so whether it is on its way out. */
type Presence = 'absent' | 'live' | 'departing';

/**
 * A copy of a caller's point, taken at the boundary.
 *
 * Nothing here retains an object a caller passed in. A caller pooling one
 * record per node across frames, which is the shape an allocation-conscious
 * consumer takes, would otherwise be mutating this module's targets from
 * outside and the drawing would follow a value nobody set. One allocation per
 * CHANGED node is proportional to the delta, which is the budget this module
 * already works in.
 */
function copyOf(point: Vec2): Vec2 {
  return { x: point.x, y: point.y };
}

/**
 * Rejects a target whose centre is not two finite numbers, naming the field as
 * `list[index]`. The name is built only when a check fails, because building
 * every one up front was a measurable share of a 10,000-node retarget (see
 * `bench/README.md`).
 */
function requireTarget(target: MotionTarget, list: string, index: number): MotionTarget {
  if (Number.isFinite(target.center.x) && Number.isFinite(target.center.y)) return target;
  const field = `${list}[${String(index)}]`;
  requireFinite(target.center.x, `${field}.center.x`);
  requireFinite(target.center.y, `${field}.center.y`);
  return target;
}

/**
 * A node motion with its two mutations split into a plan and a commit.
 *
 * INTERNAL to this package, and the reason it exists is the scene composite in
 * `scene-motion.ts`. `apply` is all or nothing for the NODES, and a scene's
 * delta names nodes and edges together: applying one half and then refusing
 * the other would leave a caller holding exactly the half-applied scene the
 * two halves each promise never to produce. So each half hands back its
 * commit as a closure, after every check that can throw has run, and the
 * composite runs the closures only once it holds all of them. The public
 * {@link NodeMotion} is this interface with the plans hidden: a caller of one
 * half alone has no second half to coordinate with.
 *
 * A plan is valid against the state at the moment it was made. Committing one
 * after another mutation has landed is a caller error this module does not
 * detect, which is why the plans are not on the public surface.
 */
export interface PlannedNodeMotion extends NodeMotion {
  /** Every check {@link NodeMotion.resync} makes, then the mutation as a closure. */
  planResync(targets: readonly MotionTarget[]): () => void;
  /** Every check {@link NodeMotion.apply} makes, then the mutation as a closure. */
  planApply(delta: NodeMotionDelta): () => void;
}

/**
 * Creates a motion state for one scene's nodes.
 *
 * @param options The feel and the arrival tolerance. See
 *   {@link NodeMotionOptions}.
 */
export function createNodeMotion(options: NodeMotionOptions = {}): NodeMotion {
  // The plans are STRIPPED rather than merely hidden by the return type. A type
  // is not a barrier for a JavaScript consumer or for anything that enumerates
  // keys, and the rule a plan carries, that it is valid only against the state
  // it was made from, is unenforceable and silently violable from a public
  // object that exposes one. The cost is one object literal per motion, which is
  // per scene rather than per frame.
  const { resync, apply, advance } = createPlannedNodeMotion(options);
  return { resync, apply, advance };
}

/** {@link createNodeMotion} with the plans exposed. See {@link PlannedNodeMotion}. */
export function createPlannedNodeMotion(options: NodeMotionOptions = {}): PlannedNodeMotion {
  const halfLife = options.halfLifeSeconds ?? DEFAULT_MOTION_HALF_LIFE;
  const restEpsilon = options.restEpsilon ?? DEFAULT_MOTION_REST;
  requirePositive(halfLife, 'halfLifeSeconds');
  requirePositive(restEpsilon, 'restEpsilon');

  const w = omegaForHalfLife(halfLife);
  requireFinite(w, 'halfLifeSeconds angular frequency');

  /**
   * The speed below which a spring counts as stopped, in world units per
   * second.
   *
   * Derived rather than passed, because `w` is the only inverse time in the
   * system and `restEpsilon * w` is therefore the one speed scale the tolerance
   * has. A second knob in different units would be two numbers a caller has to
   * keep consistent to express one opinion, and the pair that is inconsistent
   * is a scene that settles while still visibly moving.
   */
  const restSpeed = restEpsilon * w;

  const entries = new Map<string, Entry>();

  /**
   * Whether a stepped spring has arrived.
   *
   * Per axis rather than by distance, because `stepSpring2D` is two independent
   * scalar springs and not one spring in the plane: the test that matches the
   * arithmetic is the one each axis can answer for itself.
   */
  function atRest(x: number, y: number, vx: number, vy: number, target: Vec2): boolean {
    return (
      Math.abs(x - target.x) <= restEpsilon &&
      Math.abs(y - target.y) <= restEpsilon &&
      Math.abs(vx) <= restSpeed &&
      Math.abs(vy) <= restSpeed
    );
  }

  /** Puts an entry exactly on `target`, at rest. */
  function settleOnto(entry: Entry, target: Vec2): void {
    // A copy, so the point a frame hands out is never the point the next
    // retarget compares against.
    entry.position = copyOf(target);
    entry.vx = 0;
    entry.vy = 0;
    entry.moving = false;
  }

  /**
   * Whether a node retargeted to `target` has anywhere to go, rejecting spring
   * coefficients that cannot be represented before any entry changes.
   */
  function prepareRetarget(
    entry: Entry,
    target: Vec2,
    list: string,
    index: number,
    id: string,
  ): boolean {
    const { position, vx, vy } = entry;
    // A finite `velocity + w * displacement` means all three checks below
    // pass, since no non-finite velocity, displacement or product sums to a
    // finite value, so only a node that fails builds the messages.
    if (
      Number.isFinite(vx + w * (position.x - target.x)) &&
      Number.isFinite(vy + w * (position.y - target.y))
    ) {
      return !atRest(position.x, position.y, vx, vy, target);
    }
    const field = `${list}[${String(index)}]`;
    for (const axis of ['x', 'y'] as const) {
      const location = `${field} node "${id}" ${axis}`;
      const displacement = position[axis] - target[axis];
      requireFinite(displacement, `${location} displacement`);
      const weightedDisplacement = w * displacement;
      requireFinite(weightedDisplacement, `${location} spring coefficient w * displacement`);
      requireFinite(
        (axis === 'x' ? vx : vy) + weightedDisplacement,
        `${location} spring coefficient with velocity`,
      );
    }
    return !atRest(position.x, position.y, vx, vy, target);
  }

  /** Applies one retarget after every retarget in the call was validated. */
  function installRetarget(entry: Entry, target: Vec2, moving: boolean): void {
    entry.target = target;
    entry.moving = moving;
    if (!moving) {
      // LANDS EXACTLY ON THE NEW TARGET, and not staying where it was, which is
      // what this did until M4.7c. `advance` skips an entry that is not moving,
      // so a retarget to WITHIN the tolerance of the target used to set the
      // target and then never reach it: a residual that is bounded and
      // PERMANENT, which is the thing `advance`'s own arrival path refuses in as
      // many words, for the reason written there. At the default tolerance the
      // gap is sub-pixel; at a coarse one, which the option exists for, a delta
      // moving every node by less than the tolerance moved none of them while
      // the drawing's box moved with it. The edge half has always landed here
      // (`installRetarget` calls `settleOnto`) and the bounds half does too, so
      // the three agree.
      settleOnto(entry, target);
    }
  }

  function planResync(targets: readonly MotionTarget[]): () => void {
    for (const [index, target] of targets.entries()) {
      requireTarget(target, 'targets', index);
    }
    const prepared = targets.map((target, index) => {
      const center = copyOf(target.center);
      const existing = entries.get(target.id);
      const moving =
        existing !== undefined && prepareRetarget(existing, center, 'targets', index, target.id);
      return { id: target.id, center, existing, moving };
    });
    return () => {
      const kept = new Map<string, Entry>();
      for (const target of prepared) {
        const { center, existing, moving } = target;
        if (existing === undefined) {
          kept.set(target.id, {
            position: center,
            vx: 0,
            vy: 0,
            target: center,
            departing: false,
            moving: false,
            plan: undefined,
            planIndex: 0,
          });
          continue;
        }
        existing.departing = false;
        installRetarget(existing, center, moving);
        kept.set(target.id, existing);
      }
      entries.clear();
      for (const [id, entry] of kept) entries.set(id, entry);
    };
  }

  function planApply(delta: NodeMotionDelta): () => void {
    // Worked out in full before anything is mutated, so a refusal leaves the
    // scene untouched. The overlay is keyed by the ids the DELTA names, so it
    // is proportional to the change and not to the scene, which is the property
    // absent-means-unchanged exists to give this module.
    const planned = new Map<string, Intent>();

    function presence(id: string): Presence {
      const intent = planned.get(id);
      if (intent !== undefined) return intent.kind === 'depart' ? 'departing' : 'live';
      const entry = entries.get(id);
      if (entry === undefined) return 'absent';
      return entry.departing ? 'departing' : 'live';
    }

    for (const [index, id] of delta.removed.entries()) {
      const where = presence(id);
      const entry = entries.get(id);
      if (where !== 'live' || entry === undefined) {
        throw new MotionDesyncError(id, `removed[${String(index)}]`, where);
      }
      planned.set(id, { kind: 'depart', entry });
    }
    for (const [index, target] of delta.added.entries()) {
      requireTarget(target, 'added', index);
      const where = presence(target.id);
      if (where === 'live') {
        throw new MotionDesyncError(target.id, `added[${String(index)}]`, where);
      }
      const entry = entries.get(target.id);
      const center = copyOf(target.center);
      planned.set(
        target.id,
        entry === undefined
          ? { kind: 'arrive', target: center }
          : { kind: 'revive', entry, target: center, list: 'added', index, moving: false },
      );
    }
    // Moves of live entries, the bulk of a large retarget, stay out of
    // `planned`, as the edge half's reroutes do: a Map insert per node was
    // measurable in a 10,000-node retarget. A move is never in `planned`, so
    // commit order between the two lists cannot matter.
    const plan = {};
    const moves: Move[] = [];
    for (const [index, target] of delta.moved.entries()) {
      requireTarget(target, 'moved', index);
      const intent = planned.get(target.id);
      if (intent === undefined) {
        const entry = entries.get(target.id);
        if (entry === undefined || entry.departing) {
          const where = entry === undefined ? 'absent' : 'departing';
          throw new MotionDesyncError(target.id, `moved[${String(index)}]`, where);
        }
        const center = copyOf(target.center);
        if (entry.plan === plan) {
          const prior = moves[entry.planIndex];
          if (prior !== undefined) {
            prior.target = center;
            prior.index = index;
          }
          continue;
        }
        entry.plan = plan;
        entry.planIndex = moves.length;
        moves.push({ id: target.id, entry, target: center, index, moving: false });
        continue;
      }
      if (intent.kind === 'depart') {
        throw new MotionDesyncError(target.id, `moved[${String(index)}]`, 'departing');
      }
      // A move of something this same delta added or revived is still that add
      // or that revival, at the later target.
      intent.target = copyOf(target.center);
      if (intent.kind !== 'arrive') {
        intent.list = 'moved';
        intent.index = index;
      }
    }

    for (const [id, intent] of planned) {
      if (intent.kind !== 'revive') continue;
      intent.moving = prepareRetarget(intent.entry, intent.target, intent.list, intent.index, id);
    }
    for (const move of moves) {
      move.moving = prepareRetarget(move.entry, move.target, 'moved', move.index, move.id);
    }

    return () => {
      for (const [id, intent] of planned) {
        if (intent.kind === 'arrive') {
          entries.set(id, {
            position: intent.target,
            vx: 0,
            vy: 0,
            target: intent.target,
            departing: false,
            moving: false,
            plan: undefined,
            planIndex: 0,
          });
          continue;
        }
        if (intent.kind === 'depart') {
          intent.entry.departing = true;
          continue;
        }
        // A revive is a departure cancelled: the node keeps where it is and
        // where it was going, so coming back is not a jump forward by whatever
        // was left of the departure.
        intent.entry.departing = false;
        installRetarget(intent.entry, intent.target, intent.moving);
      }
      for (const move of moves) installRetarget(move.entry, move.target, move.moving);
    };
  }

  function resync(targets: readonly MotionTarget[]): void {
    planResync(targets)();
  }

  function apply(delta: NodeMotionDelta): void {
    planApply(delta)();
  }

  function advance(dtSeconds: number): MotionFrame {
    // Once per frame rather than once per node: `dtSeconds` is the caller's
    // number, and every other argument the step sees is one this module
    // produced, checked finite when the retarget that set it was planned.
    const step = springStep(w, dtSeconds);

    const nodes: MotionNode[] = [];
    let settled = true;
    // Deleting the current key while iterating a Map is defined: the iterator
    // moves on to the next live entry. Nothing else is added or removed here.
    for (const [id, entry] of entries) {
      if (entry.moving) {
        const { position, vx, vy, target } = entry;
        // x before y, position before velocity: the edge half's order, so the
        // same bad input names the same field.
        const x = nextAxisPosition(step, position.x, vx, target.x);
        const nextVx = nextAxisVelocity(step, position.x, vx, target.x);
        const y = nextAxisPosition(step, position.y, vy, target.y);
        const nextVy = nextAxisVelocity(step, position.y, vy, target.y);
        if (atRest(x, y, nextVx, nextVy, target)) {
          // Exactly on the target rather than within the tolerance of it. The
          // residual would be bounded and permanent, and the visible form of a
          // permanent residual is not one node in the wrong place: it is a rank
          // of nodes a layout aligned that stop a hundredth of a unit apart,
          // which reads as ragged at a glance where a single node does not.
          // The price is one discontinuity per arrival, bounded by
          // `restEpsilon` and taken at the moment of least motion.
          settleOnto(entry, target);
        } else {
          entry.position = { x, y };
          entry.vx = nextVx;
          entry.vy = nextVy;
        }
      }
      if (entry.departing && !entry.moving) {
        entries.delete(id);
        continue;
      }
      if (entry.moving) settled = false;
      nodes.push({ id, center: entry.position, departing: entry.departing });
    }
    return { nodes, settled };
  }

  return { resync, apply, advance, planResync, planApply };
}
