import { describe, expect, it } from 'vitest';
import { MotionDesyncError, createSceneMotion } from '@prnt/dagr-render';
import type { SceneMotion, SceneMotionDelta, SceneMotionRoster } from '@prnt/dagr-render';
import { createSplitRetarget } from '../src/split-retarget.js';
import type { SplitRetarget } from '../src/split-retarget.js';

const at = (id: string, x: number) => ({ id, center: { x, y: 0 } });
const move = (id: string, x: number): SceneMotionDelta => ({
  nodes: { added: [], removed: [], moved: [at(id, x)] },
});
const add = (id: string, x: number): SceneMotionDelta => ({
  nodes: { added: [at(id, x)], removed: [], moved: [] },
});

interface Scene {
  readonly motion: SceneMotion;
  readonly split: SplitRetarget;
  roster: SceneMotionRoster;
}

function scene(): Scene {
  const motion = createSceneMotion();
  const held: Scene = {
    motion,
    roster: { nodes: [at('a', 0)], edges: [] },
    split: createSplitRetarget(motion, () => held.roster),
  };
  motion.resync(held.roster);
  return held;
}

const settle = (motion: SceneMotion): Record<string, number> => {
  for (let i = 0; i < 400 && !motion.advance(1 / 60).settled; i += 1);
  return Object.fromEntries(motion.advance(0).nodes.map((node) => [node.id, node.center.x]));
};

describe('createSplitRetarget', () => {
  it('moves nothing until the frame after the one that prepares', () => {
    const { motion, split } = scene();
    split.retarget(move('a', 100));

    split.beginFrame();
    expect(motion.advance(1 / 60).settled).toBe(true);
    expect(split.outstanding).toBe(true);
    split.endFrame();
    expect(split.outstanding).toBe(true);

    split.beginFrame();
    expect(split.outstanding).toBe(false);
    expect(motion.advance(1 / 60).settled).toBe(false);
    expect(settle(motion)).toEqual({ a: 100 });
  });

  it.each([
    ['waiting', false],
    ['prepared', true],
  ])('applies a %s delta when another arrives', (_, prepared) => {
    const { motion, split } = scene();
    split.retarget(add('b', 5));
    if (prepared) split.endFrame();

    split.retarget(move('b', 50));
    split.endFrame();
    split.beginFrame();

    expect(settle(motion)).toEqual({ a: 0, b: 50 });
  });

  it.each([
    ['waiting', false],
    ['prepared', true],
  ])('drops a %s delta for a reseat', (_, prepared) => {
    const held = scene();
    held.split.retarget(move('a', 100));
    if (prepared) held.split.endFrame();

    held.roster = { nodes: [at('a', 7)], edges: [] };
    held.split.retarget(null);

    expect(held.split.outstanding).toBe(false);
    expect(settle(held.motion)).toEqual({ a: 7 });
  });

  it('reseats when the motion refuses the delta, and drops the one that came after it', () => {
    const held = scene();
    held.roster = { nodes: [at('a', 0), at('b', 9)], edges: [] };
    held.split.retarget(move('b', 5));
    held.split.retarget(add('b', 9));

    expect(held.split.outstanding).toBe(false);
    expect(settle(held.motion)).toEqual({ a: 0, b: 9 });
  });

  it('reseats when preparing is refused', () => {
    const held = scene();
    held.roster = { nodes: [at('a', 0), at('b', 9)], edges: [] };
    held.split.retarget(move('b', 5));
    held.split.endFrame();

    expect(held.split.outstanding).toBe(false);
    expect(settle(held.motion)).toEqual({ a: 0, b: 9 });
  });

  it('reseats when committing is refused', () => {
    const resynced: SceneMotionRoster[] = [];
    const held = scene();
    const split = createSplitRetarget(
      {
        ...held.motion,
        prepare: () => ({
          commit() {
            throw new MotionDesyncError('a', 'moved', 'absent');
          },
        }),
        resync: (roster) => resynced.push(roster),
      },
      () => held.roster,
    );
    split.retarget(move('a', 1));
    split.endFrame();
    split.beginFrame();

    expect(resynced).toEqual([held.roster]);
    expect(split.outstanding).toBe(false);
  });

  it('lets a refusal that is not a desync out, once', () => {
    const { split } = scene();
    split.retarget(move('a', Number.NaN));

    expect(() => {
      split.endFrame();
    }).toThrow(RangeError);
    expect(split.outstanding).toBe(false);
    expect(() => {
      split.beginFrame();
    }).not.toThrow();
  });
});
