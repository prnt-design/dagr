/**
 * `retarget` spread over two frames, for a caller that draws in between.
 *
 * On a large graph an edit's layout already takes most of a tick, and applying
 * its delta in the same task can cost a frame. So the delta waits: the next
 * frame draws first and then prepares it, and the one after commits it before
 * it steps the springs. See `SceneMotion.prepare` for why no drawing mixes two
 * layouts.
 *
 * At most one delta is outstanding. A second one applies the first in full
 * before it waits, so edits that arrive faster than frames never queue up.
 */

import { MotionDesyncError } from '@prnt/dagr-render';
import type {
  PreparedSceneDelta,
  SceneMotion,
  SceneMotionDelta,
  SceneMotionRoster,
} from '@prnt/dagr-render';

/** Every method throws what `retarget` throws, with nothing left outstanding. */
export interface SplitRetarget {
  /** Takes a new layout, on `retarget`'s terms: `null` reseats, at once. */
  retarget(delta: SceneMotionDelta | null): void;
  /** Commits a prepared delta. Call before the frame's `advance`. */
  beginFrame(): void;
  /** Prepares a waiting delta. Call once the frame has drawn. */
  endFrame(): void;
  /** Whether the motion has yet to take the last delta, so the loop must go on. */
  readonly outstanding: boolean;
}

/** @param roster The drawing as it now stands, read only when the scene is reseated. */
export function createSplitRetarget(
  motion: SceneMotion,
  roster: () => SceneMotionRoster,
): SplitRetarget {
  let waiting: SceneMotionDelta | null = null;
  let prepared: PreparedSceneDelta | null = null;

  /** Whether `step` was taken, rather than refused and the scene reseated. */
  function took(step: () => void): boolean {
    try {
      step();
      return true;
    } catch (cause: unknown) {
      if (!(cause instanceof MotionDesyncError)) throw cause;
      motion.resync(roster());
      return false;
    }
  }

  // The outstanding delta is cleared before it is tried, so that one the motion
  // refuses is not tried again on every later frame.
  function commit(): boolean {
    const ready = prepared;
    prepared = null;
    return ready === null || took(() => { ready.commit(); });
  }

  function finish(): boolean {
    const delta = waiting;
    waiting = null;
    return delta === null ? commit() : took(() => { motion.apply(delta); });
  }

  return {
    retarget(delta) {
      if (delta === null) {
        waiting = null;
        prepared = null;
        motion.resync(roster());
        return;
      }
      // A reseat already took the newest layout, this delta included.
      if (finish()) waiting = delta;
    },
    beginFrame() {
      commit();
    },
    endFrame() {
      const delta = waiting;
      if (delta === null) return;
      waiting = null;
      took(() => { prepared = motion.prepare(delta); });
    },
    get outstanding() {
      return waiting !== null || prepared !== null;
    },
  };
}
