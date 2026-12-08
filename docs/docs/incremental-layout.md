---
id: incremental-layout
title: Incremental layout
sidebar_position: 8
---

# Incremental layout

Edit the graph and the parts of the drawing you did not touch stay where they
were. That is the claim Dagr competes on, and this page is the evidence for it
rather than the API behind it: what the stability of an incremental drawing
costs, what it buys, and how both were measured. The types, the engine and the
metrics themselves are on the [layout pipeline](./layout.md) page.

The stability numbers here come from a committed corpus,
`packages/layout/test/sequence-stability.golden.json`, produced by
`layout.sequence.golden.test.ts` and asserted on exactly. A change to the
pipeline that moves any of them moves the file too, so a stability regression
arrives as a diff someone can ask about rather than as a feeling.

**To watch one edit do this rather than read a table of many, the
[living graph demo](/demos/living) is the same claim on screen.** It edits a
32-node pipeline in front of you, one `graph.batch` at a time, and counts what
each edit moved off the `LayoutDelta` the engine answered with: three nodes
added, six moved, twenty-six of thirty-five exactly where they were, with those
twenty-six visibly not moving. It is an illustration of what is measured here
and not a measurement of its own: one graph, one seed, six edits.

## Why a session and not a patch

Every other stability test in the package measures one edit. A node arrives, and
the drawing before is compared with the drawing after. That is the right shape
for a contract and the wrong shape for the question this page answers.

The warm start is a constraint rather than a hint: a previous layering handed to
the order stage freezes the relative order of the nodes it names, so a crossing
that could be removed by swapping two of them stays there with nothing to give
it back. Measured over a single patch, that cost at most 1.59% in crossings, and
three of six graphs came out cheaper warm than cold. A rule that gives up a
fraction of a point per edit is invisible at one edit and is the whole story at
eighty. Only a session can ask.

So the corpus is six scripted sessions, each a base graph and a fixed list of
edits replayed one patch at a time:

| Session | Steps | Base nodes/edges | Final nodes/edges |
| --- | --- | --- | --- |
| `grow-tall` | 16 | 240/620 | 272/684 |
| `prune-wide` | 16 | 320/900 | 288/723 |
| `rewire-mid` | 16 | 260/780 | 260/780 |
| `reparent-mid` | 8 | 200/520 | 200/520 |
| `churn-balanced` | 16 | 240/640 | 240/640 |
| `pattern-blocks` | 12 | 180/460 | 228/508 |

`rewire-mid` moves an edge at a time, so nothing arrives to widen an influence
set and nothing leaves to shrink one: every node that moves moved because the
layering moved under it. `churn-balanced` adds four nodes and removes the same
four on the next step, so the graph is the base graph again after every second
patch. `pattern-blocks` adds a hub and its leaves in one patch, which is the
shape a pattern generator emits and the case where the order stage is handed a
cohort rather than a node.

## The three configurations

`PreparedState.previous` is the only way a previous run reaches a stage, and two
of the default stages read it: the rank stage hands the previous reversed set to
the cycle breaker and checks the previous ranks against the view it is about to
rank, and the order stage holds to the previous layering. So the corpus runs one
engine three times with that channel cut in three places.

- **Cold.** No stage sees a previous run. Every patch is a fresh layout, which
  is what a caller who throws the engine away and calls `layout()` again gets.
- **Warm order.** The order stage holds to the previous layering. The ranker
  starts cold, so the layers themselves are re-derived every time.
- **Incremental.** Every stage that reads a previous run gets one. This is what
  the engine does out of the box.

Same engine, same stages, same config, same tolerance, same script. The only
difference between two columns is what a stage was allowed to have seen.

## What it costs, and what it buys

Mean crossings across the session, and the mean distance a surviving node
travelled per patch:

| Session | Crossings cold | warm order | incremental | Displacement cold | warm order | incremental |
| --- | --- | --- | --- | --- | --- | --- |
| `grow-tall` | 5,009 | 5,462 | 5,701 | 502.1 | 103.1 | 87.8 |
| `prune-wide` | 14,683 | 15,741 | 15,578 | 1644.8 | 91.2 | 42.9 |
| `rewire-mid` | 11,245 | 12,975 | 12,801 | 1039.8 | 224.2 | 137.1 |
| `reparent-mid` | 4,840 | 4,840 | 4,840 | 0 | 0 | 0 |
| `churn-balanced` | 5,918 | 6,178 | 6,104 | 633.9 | 176.6 | 153.8 |
| `pattern-blocks` | 3,523 | 3,514 | 3,514 | 260.5 | 10.3 | 10.3 |

**The cost is 3.1% to 13.8% in crossings**, incremental against cold, on four of
the five sessions that change the graph. `pattern-blocks` is the fifth and comes
out cheaper warm than cold, by 0.3%. Over a single patch the same trade measured
at most 1.59%, so the honest reading is that the cost compounds: a session pays
several times what one edit suggested it would, and the largest session cost
here is roughly nine times the largest one-patch cost.

**What it buys is between 4.1x and 38.4x less movement.** `prune-wide` is the
extreme, at 1644.8 units per patch cold against 42.9 incremental, and
`churn-balanced` the mildest at 4.1x. The share of the drawing that moves at all
falls with it, and the relative order of the drawing stops churning entirely:

| Session | Moved share cold | incremental | Order churn cold | incremental |
| --- | --- | --- | --- | --- |
| `grow-tall` | 0.85 | 0.52 | 0.26 | 0.00 |
| `prune-wide` | 0.96 | 0.55 | 0.44 | 0.00 |
| `rewire-mid` | 0.97 | 0.73 | 0.40 | 0.00 |
| `reparent-mid` | 0.00 | 0.00 | 0.00 | 0.00 |
| `churn-balanced` | 0.97 | 0.79 | 0.36 | 0.00 |
| `pattern-blocks` | 0.61 | 0.08 | 0.20 | 0.00 |

Order churn at exactly zero, on every session and every step, is the constraint
being total rather than a metric being kind. Two nodes that shared a rank in the
previous drawing are in the same relative order in the next one, always. That is
the property a reader tracking a node across an edit actually relies on, and it
is also the reason the crossing count has nowhere to go: the swap that would
remove a crossing is the swap the constraint forbids.

The numbers here are counts and distances rather than timings, so they are the
same on any machine that runs the suite. What a run costs in milliseconds is
[on the pipeline page](./layout.md#what-a-run-costs), and what a relayout costs
is [below](#what-a-relayout-costs), each scoped to the machine it was measured
on.

## Two things the corpus found

**Containment is not laid out.** `reparent-mid` changes nothing but which node
contains which, and every column draws the same picture every step: zero
displacement, zero rerouting, the same 4,840 crossings. That is the correct
answer today, because no stage in the pipeline reads a parent, and it is
asserted rather than left implicit so that the day inline compound layout lands
this is the row that says so.

**An edit and its exact undo do not return the drawing to where it started.**
`churn-balanced` adds four nodes and removes the same four, so the graph is
identical at the end of every cycle. The cold and warm-order columns redraw the
base graph and hold exactly what they held at the first cycle boundary, every
number identical at every later one. The incremental column does not: at one
cycle of the eight, its held reversed set gains an edge and keeps it, and the
ranking that follows mints ten more dummy nodes which it also keeps.

That is the retention rule working rather than a leak. A previously reversed
edge is held reversed while it stays a back edge, and the whole point of not
re-deciding is that a drawing does not flip when a graph changes. The price is
hysteresis, and nothing had measured it before this corpus. What is checked is
that it settles: the session's held state takes at most two distinct values
across the seven cycle boundaries it has, and every per-node map is still
exactly the roster of the drawing, so nothing is retained for a node that has
left.

## What a relayout costs

Wall-clock milliseconds for one `engine.relayout(patch)` on the 10k corpus
(10,000 nodes, 40,000 edges) at the defaults, measured on an Apple M4 under Node
25.6.1 on 2026-12-06 UTC at a one-minute load average of 2.11. A cycle adds a
leaf under a node in the middle of the graph, grows that node with a
`nodeSize` callback, shrinks it back and removes the leaf. Each figure is a
median over eleven cycles after two warmups, so the resize column pools both
size changes, 22 relayouts.

| Phase | add a leaf | remove a leaf | resize a node |
| --- | --- | --- | --- |
| `longest-path-rank` | not run | not run | not run |
| `barycenter-order` | 52.5ms | not run | not run |
| `grid-position` | 18.2ms | 17.7ms | 20.6ms |
| `polyline-route` | 26.5ms | 26.4ms | 27.5ms |
| everything else | 24.6ms | 22.0ms | 22.9ms |
| **whole relayout** | **121ms** | **71.8ms** | **73.8ms** |

On 2026-11-24 UTC, a separate Ryzen 9 9900X measurement (Node 22.22.1)
compared an index that builds four CSR adjacency arrays with one that reuses
the graph-direction pair when every retained segment points down the layers.
The added leaf's order stage measured 114.0ms before and 103.9ms after,
and its whole relayout 287.4ms and 271.9ms, at load averages 0.47 and 1.94.
Both runs used `MEASURE_COST=1 pnpm --filter @prnt/dagr-layout test layout.relayout-cost`
inside an exclusive compute window. Before 2026-11-25 UTC, instrumenting the
original index put numbering and ranks around 34ms to 37ms, segments around 16ms to 20ms, and
compression around 4ms to 7ms. This bounded change removes two compression
passes on downward drawings; mixed directions retain all four. These timings
include run-to-run variation and do not replace the Apple M4 table above.
Order goldens and fast-path tests check that the layers stay unchanged.

On 2026-11-25 UTC, on the same Ryzen 9 9900X and Node, the index stopped
numbering the dummies from scratch on every run. A fast path hands the order
stage the set of dummies the last full run declared, so the index numbers that
set once and reuses the numbering while the set still iterates the same ids in
the same order. Instrumented, numbering an added leaf's roster went from 20.2ms
to 3.0ms, with segments about 1ms slower through the two-part lookup (19.1ms
to 20.4ms), while reading ranks took 12.4ms after the change. The numbering
is held beside the set for as long as the engine holds that set, and a full
run that declares a new set replaces it. Two alternating pairs of the same `MEASURE_COST=1` command, each inside an
exclusive compute window at load averages 0.40 to 0.95, put the added leaf's
order stage at 116.7ms and 103.7ms before and 92.2ms and 88.6ms after, and its
whole relayout at 291.9ms and 265.9ms before and 267.7ms and 248.6ms after. A
cold run, which builds the numbering the fast paths reuse, measured 803ms and
806ms before and 816ms and 813ms after. These timings include run-to-run
variation and do not replace the Apple M4 table above.

On 2026-11-26 UTC, on the same Ryzen 9 9900X and Node, the index stopped
looking up most dummies while it walks the segments. The runner sorts the
dummies by id, and a chain's ids differ only in their index, so the index
takes the number after the last dummy it numbered and checks it against the
roster, looking the id up only when the check fails. On the 10k corpus the
check holds for 153,163 of the 174,222 dummies, missing at each chain's first
member and wherever the sort puts an index out of chain order (`:10` before
`:2`).
Carrying each chain member's number to its next segment alone, which drops
the repeat lookup of each dummy but still reaches every one of the 174,222
entries once, left the instrumented segment pass where it was (19.5ms and
21.4ms before, 19.6ms and 19.1ms after), so the cost was reaching each entry
rather than how often. Instrumented over every index build in one exclusive
window at load averages 1.73 to 2.73, the pass took a median of 19.6ms and 19.5ms before and
15.0ms and 15.0ms after. Two alternating pairs of the same `MEASURE_COST=1`
command, in that window at load averages 1.31 to 1.66, put the added leaf's
order stage at 92.8ms and 92.1ms before and 86.9ms and 87.1ms after, and its
whole relayout at 258.0ms and 248.1ms before and 249.1ms and 251.4ms after. A
cold run measured 805ms and 808ms before and 801ms and 812ms after. These
timings include run-to-run variation and do not replace the Apple M4 table
above.

On 2026-11-27 UTC, on the same Ryzen 9 9900X and Node, the index stopped
hashing integer ranks to find each one's layer. It used to put every rank into
a set, sort the distinct ranks and look each roster member's rank up in a map
of them. When every rank is an integer and their span is no wider than the
roster, as the default stages' ranks on the 10k corpus are, it now marks each
rank's slot in a typed array over that span and numbers the marked slots in
order, keeping the set and the sort for any other ranks. Instrumented from the
first rank read to the last layer written, that span of an added leaf's index
took 14.8ms, 15.1ms and 15.6ms before and 11.4ms, 11.4ms and 11.8ms after,
alternating in one exclusive window at load averages 1.00 to 1.15. Reading the
ranks through the held map, about 10ms of that, is unchanged. Two alternating
pairs of the same `MEASURE_COST=1` command, in one exclusive window at load
averages 0.97 to 1.12, put the added leaf's order stage at 95.9ms and 90.0ms
before and 84.7ms and 84.2ms after. Its whole relayout, 289.7ms and 258.0ms
before and 257.3ms and 244.9ms after, moved within run-to-run variation. A cold
run measured 822ms and 811ms before and 799ms and 787ms after. These timings
include run-to-run variation and do not replace the Apple M4 table above.

On 2026-11-28 UTC, on the same Ryzen 9 9900X and Node, the index's segment
pass stopped looking graph nodes up in the dummy roster first. Counted on an
added leaf, the pass made 101,058 number lookups, and 79,999 of them were for
an edge's source or target, a graph node that first missed among the 174,222
dummies before the graph's numbering found it. An uncarried source, which is
always an edge's source, now reads the graph's numbering alone, and a target
the guess misses asks it before the roster, so only the 21,059 dummies the
guess misses pay a second lookup, in the graph's 10,001 entries. Instrumented
over the pass in one exclusive window at load averages 1.86 to 2.55, it took a
median of 16.5ms, 16.1ms and 17.2ms before and 13.9ms, 14.3ms and 14.4ms
after, alternating. In the same runs, reading the ranks and writing the layers
took about 13ms, and building the adjacency and grouping the segments by gap
about 9ms, both unchanged. Two alternating pairs of the same `MEASURE_COST=1` command,
in that window at load averages 1.72 to 2.87, put the added leaf's order stage
at 83.7ms and 83.9ms before and 83.6ms and 82.2ms after, and its whole
relayout at 253.1ms and 246.8ms before and 258.7ms and 243.7ms after, both
within run-to-run variation. A cold run measured 817ms and 799ms before and
808ms and 811ms after. These timings include run-to-run variation and do not
replace the Apple M4 table above.

On 2026-11-29 UTC, on the same Ryzen 9 9900X and Node, the index stopped
reading ranks through `ids.entries()`. Its rank reads walked the roster as
destructured index and id pairs, and on an added leaf that walk, rather than
the 184,223 reads through the held map, was more than a quarter of their time.
It now counts through the roster by number. Instrumented from the first rank
read to the last layer written, that span of an added leaf's index took
11.7ms, 11.8ms and 12.1ms before and 9.6ms, 9.1ms and 9.0ms after,
alternating in one exclusive window at load averages 0.74 to 0.92. In the same runs the segment
pass took about 14ms, and building the adjacency and grouping the segments by
gap about 5ms to 9ms. Two alternating pairs of the same `MEASURE_COST=1`
command, in that window at load averages 0.87 to 1.00, put the added leaf's
order stage at 81.2ms and 84.2ms before and 80.1ms and 75.9ms after, and its
whole relayout at 268.3ms and 254.5ms before and 253.8ms and 235.9ms after,
both within run-to-run variation. A cold run measured 803ms and 790ms before
and 815ms and 810ms after. These timings include run-to-run variation and do
not replace the Apple M4 table above.

**A resize runs only position and route.** Neither the rank stage nor the order
stage reads a size, and run again over an unchanged graph both would land where
they are, so the engine positions and routes over the ranks and layers it
already holds, and the answer is the one a full run gives.

**So does a removed leaf**, meaning a node whose one edge came in from the rank
above. Ranks count up from the sources, so no other node's rank depended on it,
and every layer left is part of one the engine holds, whose order the order
stage's warm start would keep. The engine takes the leaf out of the held ranks
and layers and positions and routes over the rest, and the answer is again the
one a full run gives. It runs all four stages instead when the leaf was the only
node on its rank, since the drawing then loses a layer, or when the edges
reversed to break cycles would come to more than half of the edges left.

**An added leaf skips the rank stage**, meaning a new node whose one edge
comes in from a node already drawn. It sits one rank below that node and sets
no other node's rank, its edge is short, so no dummy chain changes, and with no
edge out it closes no cycle, so the edges reversed to break cycles stay the
ones the engine holds. The engine ranks the leaf into the held ranks and runs
order, position and route over them, and the answer is the one a full run
gives. Before this the rank stage took 58ms of an added leaf and the work
outside the stages 167ms, measured on the same machine on 2026-11-19 UTC.

**The order stage then sweeps only the leaf's layer.** Every other layer is one
the warm start holds whole, and a sweep over such a layer can only put back the
order it already has, so the stage leaves those layers alone and never scores
the gaps between two of them, which add the same crossings to every score it
compares. The layers it returns are the ones a stage that sweeps every layer
returns. Leaving those layers unswept took the order stage from 351ms to 128ms,
each measured on the same machine on 2026-11-19 UTC before and after that
change. Leaving their gaps unscored then took it from 119ms, measured that day
at a load average of 1.81, to 103ms at a load average of 3.1. Putting each
layer in its cohort's order by dropping members into buckets by key, rather
than by a comparison sort, then took that step from about 20ms to about 4ms and
the stage to 86.8ms at a load average of 1.61. Building its index with each
segment written into a typed array sized up front, rather than pushed onto
growing arrays, then took the stage to 75.0ms at a load average of 2.95, and
the index changes of 2026-11-24, 2026-11-25, 2026-11-26, 2026-11-27, 2026-11-28 and 2026-11-29 UTC above followed. The table measured it at 76.6ms on 2026-11-20
UTC and 67.9ms on 2026-11-24 UTC, and loaded runs on the Apple M4 that second
day put it at 73ms to 97ms, so that gap is the spread between runs rather than
a change. It measured 52.5ms on 2026-12-06 UTC, after the index changes above
and the cohort and reorder changes of 2026-12-02 UTC. What is
left of it is mostly building that index, which numbers every graph node by
id, reads every roster member's rank and walks its segments, and its warm-start cohorts and sweeping the leaf's layer, not
sweeping the held layers.
In the table, a cold run of the same graph, measured in the same session, takes
637ms, and an added leaf takes 7 frames at 60 Hz, against M3.9b's budget of one; a removed
leaf takes 4. The order stage is 43% of an added leaf. Skipping stages alone
cannot meet that budget: "everything else", the work outside them, is 24.6ms
on its own for an added leaf, and 22.9ms even for a resize, which skips the
rank and order contract checks, both more than the 16.7ms a frame allows. It
includes measuring nodes, the influence region, merging the dummy sizes, the
stage contract checks, assembling the result, the delta, building the
`influence` set and retaining the warm start. Measured separately on a different machine, the influence region is 7ms
to 9ms for each patch kind (Ryzen 9 9900X, Node 22.22.1, 2026-11-19 UTC), down from 13ms
to 17ms before it stopped reading its band from rows full of dummies. The
table above was measured after that change. The stage contract checks then
stopped resuming a generator once per roster member (184,222 of them on the
10k, dummies included), and the order check stopped keeping a placed set
beside its roster set. On that Ryzen machine, two runs each before and after
on 2026-11-20 UTC, the work outside the stages went from 166ms to 167ms down
to 126ms to 128ms for an added leaf, from 113ms down to 99ms to 100ms for a
removed leaf and from 95ms to 97ms down to 82ms to 83ms for a resize. The table above
was measured after that change too. On the Apple M4 on 2026-11-20 UTC, the work
outside the stages for an added leaf went from 96.8ms before it, at a load
average of 2.95, to 77.4ms after it at 1.72.

After that, a relayout that skips the rank stage stopped copying every roster
member's size into a new map. It now reads the sizes off the map the last full
run built, with only the nodes resized, added or removed since kept beside it,
and hands over that map itself when there are none. Reading through it costs
the position stage about 4ms to 6ms when there are some, but the copy cost
more. On the Apple M4, two runs each before and after on 2026-11-20 UTC at load
averages of 1.4 to 2.1, the work outside the stages went from 75.8ms to 79.7ms
down to 61.7ms to 63.7ms for an added leaf, from 58.5ms to 62.8ms down to
44.0ms to 46.1ms for a removed leaf and from 48.9ms to 50.8ms down to 35.0ms
for a resize. Whole relayouts went from 194ms to 207ms down to 188ms to 191ms
(11 frames), from 99ms to 106ms down to 87ms to 88ms (5 frames) and from 90ms
to 94ms down to 83ms to 84ms. The leaf the cycle removes is the one it added
on a fast path, so that relayout is handed the full run's map itself and its
position stage did not slow down; removing a node the full run drew pays the
view's reads too, and one walk of the full run's map to find what left. The
table above was measured after that change too.

After that, an added leaf stopped copying the held ranks, 184,222 of them on
the 10k, into a new map. Its ranks now read through the held map with the leaf
beside it, and a removed leaf that one of those added comes back out without a
copy of the map beneath. On a Ryzen 9 9900X under Node 22.22.1, two runs each before and
after on 2026-11-24 UTC at load averages below 0.9, the work outside the stages
went from 102ms to 113ms down to 81ms to 90ms for an added leaf and from 72ms
to 80ms down to 55ms to 57ms for a removed leaf, whose whole relayout went from
134ms to 153ms down to 116ms to 126ms. A resize copies no ranks either way, and
its work outside the stages stayed at 56ms to 60ms. The stages that read the
ranks through the view did not slow beyond their spread between runs. The
order stage varied from 98ms to 112ms between those runs, so an
added leaf's whole relayout did not separate: 287ms to 304ms before, 252ms to
313ms after. Two pairs on the Apple M4 that day, each run beside the other at
load averages of 3.4 to 7.4, agree: an added leaf's work outside the stages
went from 84.2ms to 67.2ms in one pair and from 65.5ms to 54.0ms in the other,
and a removed leaf's from 60.8ms to 43.4ms and from 46.2ms to 37.7ms. The table
was first measured on the Apple M4 after this change, later that day: 183ms
for an added leaf, 79.9ms for a removed leaf and 83.4ms for a resize against a
649ms cold run, and a second run beside it agreed within 4.5ms on every whole
relayout. The table above is a later re-measure, on 2026-12-06 UTC.

After that, on 2026-11-30 UTC, the order check stopped filling a set with the
roster and emptying it again. It looks each id up in the numbering the order
stage builds, whose dummies are held per declared set, and throws the same
errors. On a Ryzen 9 9900X under Node 22.22.1, six pairs of a scratch probe that
timed the check, alternating in one exclusive window, 40 cycles a run at load
averages 1.06 to 1.43, put the check at a mean of 27.9ms to 30.5ms before and
16.8ms to 18.8ms after, and the added leaf at 248ms to 267ms before and 228ms
to 250ms after. The added leaf moved by more than the check did, and the
removed leaf, which runs no order check, went from 125ms to 132ms up to 130ms
to 138ms, so the whole cycle is the safer figure: one added leaf, two resizes
and the removal took 668ms to 694ms before and 644ms to 686ms after, less in
five of the six pairs. Garbage collection in a cycle took 71ms to 88ms before
and 66ms to 70ms after, and the resizes did not separate. The probe put a cold
run at a median of 889ms to 928ms before and 851ms to 901ms after. Three
alternating pairs of the `MEASURE_COST=1` command at load averages 1.37 to 1.76,
medians over eleven cycles, put the work outside the stages for an added leaf at
84.0ms to 89.2ms before and 77.6ms to 81.8ms after, and did not separate its
whole relayout (235ms to 249ms before, 226ms to 245ms after) or the cold run
(796ms to 817ms before, 793ms to 802ms after). The removed leaf (122ms to 128ms
before, 126ms to 131ms after) and the resize (132ms to 140ms before, 137ms to
144ms after) overlap too but lean higher, and why is not established. These
timings do not replace the Apple M4 table above.

After that, on 2026-12-01 UTC, the route check, the bounds assertion and the
delta's route comparison stopped reading each route point through an `entries()`
pair. The first two walk all of the 10k corpus's 254,222 route points on every
relayout that runs the route stage, and the third walks each kept route up to
its first difference. They report the same errors and the same delta. On a Ryzen
9 9900X under Node 22.22.1, six pairs of a scratch probe, alternating in one
exclusive window, medians over 40 cycles a run at load averages 1.24 to 1.85,
put an added leaf's route check at 10.4ms to 11.4ms before and 5.7ms to 5.9ms
after, its bounds assertion at 3.0ms to 3.3ms before and 1.1ms after, and its
delta at 11.6ms to 13.1ms before and 10.5ms to 11.0ms after. The added leaf went
from 225ms to 237ms down to 215ms to 220ms, a resize from 131ms to 136ms down to
125ms to 128ms, the removed leaf from 123ms to 128ms down to 116ms to 118ms, and
the whole cycle from 627ms to 652ms down to 594ms to 610ms, less in all six
pairs. Assembly, which did not change, also read lower (8.8ms to 10.8ms before
and 7.0ms to 7.3ms after for an added leaf), so the totals hold more than the
three walks, and why is not established. The position check of an added leaf
read 11.0ms to 12.5ms before and 11.3ms to 11.6ms after. A form of the delta's
walk that used `for...of` with a counter read slower than the pairs for an added
leaf in a separate six pairs (14.0ms to 14.9ms against 12.2ms to 13.4ms), so it
counts by index. Three alternating pairs of the `MEASURE_COST=1` command at load
averages 1.10 to 1.36, medians over eleven cycles, put the work outside the
stages for an added leaf at 77.1ms to 79.8ms before and 65.1ms to 68.6ms after,
for a resize at 59.7ms to 61.3ms before and 49.5ms to 51.5ms after, and for a
removed leaf at 59.7ms to 61.7ms before and 48.9ms to 51.4ms after. Stages this
did not change read higher in the same runs: the position stage 36.1ms to 37.7ms
before and 41.6ms to 42.9ms after for a resize and 31.2ms to 32.5ms before and
36.1ms to 37.1ms after for a removed leaf, and the added leaf's order stage
76.5ms to 79.8ms before and 80.7ms to 81.5ms after. Why is not established, and
it gives back part of the saving: the whole resize went from 132ms to 136ms down
to 127ms to 131ms and the removed leaf from 124ms to 133ms down to 117ms to
123ms, while the added leaf (225ms to 230ms before, 217ms to 226ms after) did
not separate. The cold run read higher too, 784ms to 788ms before and 789ms to
797ms after. These timings do not replace the Apple M4 table above.

On 2026-12-02 UTC, the order stage's cohort imposition stopped reading each
slot of a layer, and each member of a cohort, through an `entries()` pair. A
warm run walks every node of every layer there, 184,222 on the 10k corpus, and
again for each layer a sweep reorders. The layers it produces are unchanged.
On the same Ryzen 9 9900X and Node, three alternating pairs of the
`MEASURE_COST=1` command at load averages 0.77 to 1.32, with the imposition
instrumented, put its time in a warm order stage (the first pass and every
sweep's, summed; the median over a run) at 16.7ms to 17.1ms before and 9.3ms
to 9.7ms after. That is the whole walk, where the 2026-11-20 figure of about
4ms above was its sort step alone, on the Apple M4. The added leaf's order
stage went from 77.3ms to 79.1ms down to 69.1ms to 72.2ms, and the whole added
leaf from 214ms to 220ms down to 210ms. An earlier three pairs measured the
same change together with reading the warm layering by `for...of` rather than
`entries()`, which visits each layer rather than each node. That read made no
difference (10.6ms to 11.6ms both ways) and was left as it was. In those pairs
the imposition read 16.6ms to 18.1ms before and 9.6ms to 10.4ms after, and the
whole added leaf did not separate (208ms to 222ms before, 212ms to 221ms
after). These timings do not replace the Apple M4 table above.

Later on 2026-12-02 UTC, the order stage's two other per-node walks, the one
that reads each node's position off the layers and the reorder that collects a
layer's movable nodes and writes their sorted slots back, stopped reading
through `entries()` pairs too. A cold run reorders nearly every layer on every
sweep, and a warm one only the layers it does not hold whole. The layers are
unchanged. On the same Ryzen 9 9900X and Node, three alternating pairs of the
`MEASURE_COST=1` command at load averages 1.22 to 1.93, medians over eleven
cycles, put the cold run at 795ms to 800ms before and 766ms to 778ms after, and
the added leaf's order stage at 72.1ms to 73.8ms before and 68.8ms to 69.3ms
after. The whole added leaf read 211ms to 213ms before and 207ms to 212ms after,
which does not separate, and a resize and a removed leaf, which skip the order
stage, did not move. These timings do not replace the Apple M4 table above.

Also on 2026-12-02 UTC, `diffLayout` stopped walking the previous result's
nodes and edges to collect removals when the counts already show nothing was
removed: every id the next result holds that was not added is one of the
previous result's, so when those account for all of it there is nothing to
find. For a resize or an added leaf on the 10k corpus that skips 10,000 node
lookups and 40,000 edge lookups; a removed leaf, or an edge whose endpoints
changed, still walks. The deltas are unchanged. On the Apple M4 under Node
25.6.1 at a load average of about 3, three alternating pairs put `diffLayout`
on a 10k resize at 3.06ms to 3.37ms before and 2.13ms to 2.19ms after, medians
over sixty calls. Medians over thirty relayouts put an added leaf at 155ms to
158ms before and 151ms to 155ms after, less in all three pairs, and a whole
resize, 84ms to 86ms, did not separate. These timings do not replace the Apple
M4 table above.

Also on 2026-12-02 UTC, `influenceRegion` stopped testing each edge when its
pass over the graph's nodes had already named every one of them: an edge's
endpoints are nodes of the graph, so every edge is named too. That is the case
for an added leaf and a removed leaf on the 10k corpus, whose bands reach the
whole drawing, and it skips 40,000 edge tests for each; a resize, whose band
leaves nodes out, still tests every edge. The regions are the same. On the
Apple M4 under Node 25.6.1 at a load average of about 2.5, three runs timing
both versions alternately inside the same relayouts put `influenceRegion` for
an added leaf at 4.28ms to 4.32ms before and 2.79ms to 2.90ms after, and for a
removed leaf at 3.73ms to 3.84ms before and 3.39ms to 3.42ms after, medians
over about twenty calls, with a resize at 4.60ms to 4.82ms before and 4.74ms
to 4.76ms after, within run-to-run variation. The whole relayout was not
timed, since 1.4ms is under 1% of an added leaf. Testing each edge's rank band
before looking its endpoints up in the named nodes was tried first and measured
slower, about 5.2ms for an added leaf, since the previous ranks hold every dummy
and the named nodes only the graph's. These timings do not replace the Apple M4
table above.

On 2026-12-03 UTC, `gridPositionStage` stopped looking each node's size up
twice. It reads a layer's sizes once to find the row's width and height, and
used to read them again to place the row; it now keeps the widths from the
first pass. On the 10k corpus that is 184,222 fewer lookups per run, and in a
relayout they go through the held sizes' view. The positions are the same. On
the Apple M4 under Node 25.6.1 at a load average of about 2, the stage alone
over a cold run's input took 18.2ms to 18.5ms before and 15.9ms to 16.1ms after,
medians over fifty calls in three runs, and three alternating pairs of processes
put an added leaf at 158.0ms to 159.3ms before and 153.5ms to 154.8ms after, a
resize at 82.9ms to 83.5ms before and 78.4ms to 81.2ms after, and a removed leaf
at 78.2ms to 78.6ms before and 75.7ms to 76.9ms after, medians over about
thirty relayouts, each less in all three pairs. These timings do not replace
the Apple M4 table above.

Also on 2026-12-03 UTC, `polylineRouteStage` stopped looking the first and last
dummy of each chained edge up twice. It used to look them up once to aim the
end attachments and again to write the bends; it now writes the bends first and
aims each attachment at the bend beside it. The routes are the same. On the
Apple M4 under Node 25.6.1 at a load average of about 4, the stage alone over a
cold run's input took 27.1ms to 27.5ms before and 25.3ms to 26.3ms after,
medians over sixty calls in each of six alternating pairs of processes, less in
all six. These timings do not replace the Apple M4 table above.

Later on 2026-12-03 UTC, the held sizes' view started keeping the nodes added
since the full run apart from the ones resized. A read of an id the full run's
map holds, which is every held dummy, is then one lookup on that map when
nothing was resized or removed, as on an added leaf, rather than a lookup in the
changed nodes first. The sizes are the same. On the Apple M4 under Node 25.6.1
at a load average of about 2, reading every one of the 10k corpus's 184,222
roster members once, then 80,000 more spread across it (as many as the route
stage's two endpoint reads for each of 40,000 edges), through an added leaf's
view took 10.15ms before and 7.05ms to 7.09ms after, medians over fifty reads in
each of two processes, and a resize's view 9.93ms to 10.01ms before and 10.06ms
to 10.10ms after. Seven alternating pairs of processes, a separate session from
the grid position paragraph's at a load average of 2 to 2.7, put a whole added
leaf at 145.8ms to 153.9ms before and 142.3ms to 151.5ms after, less in five of
them, so it does not separate from run-to-run variation. These timings do not
replace the Apple M4 table above.

Keeping the previous run's routes was measured, also on 2026-12-03 UTC, and not
adopted. After an added leaf on the 10k corpus, 38,362 of the 40,001 routes and
9,972 of the 10,001 node positions come out the same as the run before; after a
resize to 400 by 300, 8,860 of the 40,001 routes do. A route stage that kept an
edge's previous route whenever its bends and both recomputed attachments matched
it exactly gave the same routes, but checking a route looks up every bend on it
and recomputes both ends, which is the work keeping it was meant to save. On the
Apple M4 under Node 25.6.1 at load averages of 2 to 2.7, three alternating pairs
of processes put an added leaf at 148.6ms to 160.1ms before and 150.7ms to
151.1ms after and a removed leaf at 73.3ms to 79.5ms before and 77.6ms to 79.5ms
after, neither separating, a resize to 400 by 300 at 81.2ms to 82.0ms before and
86.4ms to 88.6ms after, and the resize back at 75.6ms to 78.9ms before and
83.6ms to 86.7ms after, both slower in all three pairs, medians over eleven
relayouts. Keeping routes, and likely positions too, would pay only once a run
can name what moved without visiting every roster member. These timings do not
replace the Apple M4 table above.

On 2026-12-04 UTC, the order stage started keeping the node numbers behind
the layering it returns, and a removed leaf's layering keeps them too, less the
leaf. Reading a layering back, as the next order stage's warm start does and as
the order check does straight after the stage, then tries each id at the number
it had, shifted past any graph nodes added or removed ahead of the dummies, and
takes it when the roster holds that id there, looking it up only otherwise. The
layers and the errors are the same. On a Ryzen 9 9900X under Node 22.22.1 at
load averages of 1.08 to 1.22, timing both directly over an added leaf on the
10k corpus, medians over twenty relayouts in each of four alternating pairs of
processes, each leaf removed again in between: reading the warm start took
10.39ms to 11.38ms before and 4.79ms to 4.98ms after, and the order check
16.19ms to 17.73ms before and 13.25ms to 14.55ms after, less in all four pairs.
The whole added leaf, 189.5ms to 207.0ms before and 184.8ms to 197.6ms after,
was less in three of them, so it does not separate from run-to-run variation.
These timings do not replace the Apple M4 table above.

On 2026-12-05 UTC, the order stage started keeping the ranks it read with the
node numbers behind the layering it returns, and the order check reads each
member's rank back by its number rather than looking it up, when an order stage
this package wrote returned the layering from those same ranks and the number
still names that id. Such a stage only reads its ranks. A caller's order stage
may write to them after the default read them, so its layering is still checked
against each rank looked up. The errors are the same. On a Ryzen 9 9900X under
Node 22.22.1 at load averages of 0.32 to 0.69, timing the check directly over an
added leaf on the 10k corpus, medians over eleven relayouts in each of three
alternating pairs of processes, each leaf removed again in between: the order
check took 13.38ms to 14.50ms before and 6.59ms to 8.44ms after, less in all
three pairs. The whole added leaf, 197.8ms to 221.1ms before and 192.3ms to
205.9ms after, was less in two of them, so it does not separate from run-to-run
variation. These timings do not replace the Apple M4 table above.

Later on 2026-12-05 UTC, the position check stopped looking up every roster
member's position when the position stage is one this package wrote. Such a
stage sets a position for each id in the layers and nothing else, and the
layers hold each roster member once, so when its map holds as many entries as
the roster, it reads only the points for finiteness. A caller's position stage
is still checked member by member, as is any map whose size differs. The errors
are the same, except that when several points are not finite the one named may
differ, since the points are read in layer order rather than roster order. On
the Apple M4 under Node 25.6.1, timing the check alone over the positions of a
cold run of the 10k corpus, alternating the two forms in one process at a load
average of about 3.4 (not recorded for that run), the median over 35 runs went
from 7.94ms to 0.89ms.
Three alternating pairs of the `MEASURE_COST=1` command at load averages of
3.08 to 3.47, medians over eleven cycles, put the work outside the stages for an
added leaf at 34.6ms to 37.5ms before and 26.9ms to 28.2ms after, for a resize
at 31.5ms to 32.3ms before and 22.7ms to 27.3ms after, and for a removed leaf at
31.7ms to 35.3ms before and 22.9ms to 23.5ms after. The whole added leaf went
from 132.9ms to 136.7ms down to 123.4ms to 132.1ms, a resize from 80.7ms to
83.6ms down to 71.6ms to 73.4ms and a removed leaf from 78.0ms to 79.5ms down to
66.2ms to 72.2ms, less in every pair. The cold run (630ms to 652ms before, 625ms
to 650ms after) did not separate. These timings do not replace the table above.

On 2026-12-06 UTC, the route check stopped looking each route's id up in the
graph when the route map holds one entry per edge, for any route stage, a
caller's included. By then it has found every edge's route in the map, so a map
of that size holds nothing else; a map of any other size is still walked, and
the errors are the same. On the Apple M4 under
Node 25.6.1 at a load average of about 2, over the routes of a cold run of the
10k corpus, the walk it skips took 0.60ms to 0.63ms (medians over 35 runs in
each of three passes). That is expected to be too little to separate in a whole
relayout, so none was timed. These timings do not replace the table above.

Later on 2026-12-06 UTC, a relayout run on the calling thread stopped walking
the previous result to build its `influence` set. Its result is laid out from
the graph itself, so the only previous ids the graph lacks are the ones the
delta removed, and those are read from the delta. A relayout run in a worker
may have laid out a graph that has since changed, so it still walks the
previous result. The set is the same, in the same order. On a Ryzen 9 9900X
under Node 22.22.1, at load averages of 1.31 to 1.57, with scratch timing around
the set in an added leaf on the 10k corpus, four alternating pairs (medians over
eleven relayouts) went from 4.03ms to 4.15ms down to 3.29ms to 3.42ms, less in
every pair. The rest is building the two sets from the graph. The whole added
leaf (176ms to 210ms) did not separate. These timings do not replace the table
above.

Later still on 2026-12-06 UTC, an added leaf's order stage stopped looking up
every roster member's rank in the held ranks. The run before it read those
ranks by roster number (or a run before a removed leaf did, as the next
paragraph says), and the view that ranks the
leaf gives every one of them the same rank, so the stage takes each from that
read when the id at the
matching number is the same, shifting dummies by the change in graph node
count, and looks up the rest. Only a view the pipeline built is read that way,
since a caller's rank stage may hand back the same map changed. On the Apple M4
under Node 25.6.1, at load averages of about 3, with scratch timing around the
read over 20 added leaves on the 10k corpus, the median read went from 5.20ms
to 0.95ms. Three alternating pairs of 30 add-then-remove cycles went from
196.0ms to 201.8ms per cycle down to 188.1ms to 189.7ms, and three alternating
pairs of the `MEASURE_COST=1` command took the added leaf's order stage from
48.5ms to 55.1ms down to 44.2ms to 50.8ms, less in every pair but overlapping.
Each ranks map the engine holds now keeps the read made from it, about 3MB on
the 10k corpus, so a view over the held ranks and the map beneath it hold about
6MB between them. These timings do not replace the table above.

On 2026-12-07 UTC, the ranks a removed leaf leaves behind kept that read too.
Taking out a leaf a full run drew, or one of several added leaves, builds a
new map, a copy or a smaller view, and a run over a new map had nothing to read
back (taking out the only added leaf returns the map beneath, which kept its
read), so an added leaf after a removed one looked
up every rank again. The new map now keeps the read of the map it came from,
with the removed leaf's number cleared, since a node removed and then added
back under a parent on another rank can take its old number again. On the
Apple M4 under Node 25.6.1, at load averages of about 2, an added leaf after a
leaf a full run drew was removed from the 10k corpus read its ranks in a median
of 1.52ms rather than 5.08ms over 30 runs, with the same answer; graph nodes
after the removed one take a new number and are looked up. Keeping the read
costs the removal about 0.12ms and holds a copy of the roster's ids beside
the ranks the earlier read shares, about 3MB again on the 10k corpus, in place
of the read of the map it came from once that map is let go. The whole added
leaf did not separate: medians of 127ms to 151ms before and 124ms to 129ms
after, over four runs of 16 to 30. These timings do not replace the table
above.

Later on 2026-12-07 UTC, the order index's adjacency and its segments grouped
by gap were built through a read used only on `Int32Array`s, with the same
bounds check, rather than through the one read the stage shares across every
kind of array it holds. On the Apple M4 under Node 25.6.1, at load averages of
2.6 to 2.9, with scratch timing inside the index build over 25 added leaves on
the 10k corpus, five alternating pairs took the adjacency from 4.66ms to 8.30ms
down to 2.02ms to 2.07ms and the gap grouping from 1.13ms to 1.45ms down to
0.41ms to 0.43ms. The whole added leaf was less in all five pairs, medians of
111.5ms to 122.4ms before and 109.4ms to 111.6ms after. The segment pass, about
9ms of the same build, did not move when its layer reads took the same read.
These timings do not replace the table above.

Later still on 2026-12-07 UTC, the order check took the roster the order stage had
just numbered rather than numbering it again, which rebuilt a map of the
graph's 10,000 nodes and joined them to the 174,222 dummy ids. The stage keeps
its roster beside the layering it returns, with the graph and declared set it
numbered, and the check takes it once, only from a stage this package wrote and
only for that same graph and set. A caller's stage may add to either after the
default numbered them, so its layering is checked against a roster numbered
again. On a Ryzen 9 9900X under Node 22.22.1, at load averages of 1.24 to
1.47, with scratch timing around the check over 25 added leaves on the 10k
corpus, three alternating pairs took the check from 6.27ms to 8.65ms down to
5.05ms to 5.15ms, with the same errors. The whole added leaf was less in all
three pairs but overlapping, medians of 160.4ms to 165.4ms before and 155.2ms
to 160.2ms after. These timings do not replace the table above.

Later again on 2026-12-07 UTC, the order stage's seed walk, cohorts, sweeps
and transpose read their `Int32Array`s through the order index's
`Int32Array`-only read. On the Apple M4 under Node 25.6.1, at load averages of
2.8 to 3.5, three alternating pairs of processes took a cold run of the stage on the 10k corpus from 402ms to 410ms
down to 351ms to 354ms and a cold layout from 634ms to 652ms down to 589ms to
613ms, less in every pair, with the same layers. An added leaf's order stage
went from 38.7ms to 39.6ms down to 37.9ms to 38.3ms, less in every pair but
overlapping, and the whole added leaf did not separate. These timings do not
replace the table above.

On 2026-12-08 UTC, `diffLayout` walked the next result's edges through
`Map.forEach` rather than destructured `entries()` pairs, with the same
comparisons in the same order. On a Ryzen 9 9900X under Node 22.22.1, at load
averages of 1.02 to 1.26, with scratch timing around that pass over 11 added
leaves on the 10k corpus, five alternating pairs took it from 8.07ms to 8.77ms
down to 5.11ms to 5.43ms, less in every pair, with the same deltas. The whole
added leaf did not separate, medians of 164ms to 182ms before and 165ms to
187ms after. These timings do not replace the table above.

Like the pipeline page's [What a run costs](layout.md#what-a-run-costs), which
was measured on a different machine, this is a measurement and not a baseline:
nothing gates on it. The test that holds this table to the committed file also
checks, on the 1k corpus, which stages each patch kind runs, so a fast path that
fires there without a re-measure fails it.

## What a fallback costs

A patch no fast path takes runs all four stages, warm-started from the drawing
the engine holds. These are wall-clock milliseconds for one `engine.relayout`
of such a patch on the same 10k corpus at the defaults, measured on an AMD
Ryzen 9 9900X 12-Core Processor under Node 22.22.1 at a one-minute load average
of 0.21 on 2026-11-23 UTC. A cycle adds a node beside an edge, with an edge in
from its source and one out to its target, and removes it, adds the reverse of
that edge and removes it, then adds a leaf under a node on the
last rank, on the added-leaf path and untimed, and removes it. Each figure is a
median over eleven cycles after two warmups.

| Patch | whole relayout | of a cold run |
| --- | --- | --- |
| add a node with an edge in and an edge out | 533ms | 0.67x |
| remove that node | 464ms | 0.58x |
| add an edge that closes a cycle | 474ms | 0.59x |
| remove that edge | 548ms | 0.69x |
| remove a leaf alone on its rank | 448ms | 0.56x |

In the table, a cold run of the same graph, measured in the same session, takes
797ms, and the slowest fallback is 0.69x of a cold run. Each of these
declined patches costs less than starting over, not more. That is the measured
multiple M3.9b asks for, not a bound on every patch: a large batch, or one
whose warm start holds few layers whole, is not among them, and nothing
enforces it. None of these is inside a frame: the fastest is 27 frames at
60 Hz.

These were measured on a different machine from the table above, so compare
each with its own cold run rather than with each other. As there, nothing gates
on it. The test that holds this table to the committed file also checks, on the
1k corpus, that every patch it times still runs all four stages, so a fast path
that starts taking one of them fails it until the table is re-measured.

## What is not here yet

Every relayout in the session corpus is a full pipeline run, with one exception
noted below; no session resizes a node or adds or removes a single leaf on its
own, so none of the fast paths above fires there. The stability above comes from what the stages are handed rather than
from work they skip, so a structural patch other than a single leaf still costs
most of a cold layout in time.

This page predicted that the incremental ranking, the stable coordinate
assignment and the fast paths would each move the incremental column when they
landed. All three have landed, and **not one of them moved a number here**. Each
has a reason, and none of them is that the corpus cannot see:

- **Incremental ranking** checks the previous ranks rather than being seeded
  from them, and longest path has one answer per graph, so a warm ranking IS the
  cold ranking. It changes the work and cannot change the drawing.
- **Stable coordinate assignment** slides a finished Brandes-Koepf drawing back
  onto the previous run's coordinates. `brandesKoepfPosition` is not the default
  position stage, so nothing in this corpus is drawn by it.
- **The zero-stage fast path** answers a patch that changes nothing the pipeline
  reads from the drawing already in hand. It fires on `reparent-mid`, which is
  the one session whose expected answer already was that nothing moves. That
  session is now the exception to the first sentence above: its relayouts run no
  stage at all.

What is still missing is most of the work the third bullet does not do. A
resize and a removed leaf now run only position and route, and an added leaf
skips the rank stage (see [What a relayout costs](#what-a-relayout-costs)), and no session in this corpus does
any of those on its own. An added leaf still takes 7 frames, and bringing it
inside one is what would make a small structural edit cheap in time rather
than only stable in space.

The corpus does not yet carry a comparison between the current warm-start rule
and a softer one that would let the transpose pass break a held pair on a
strictly improving swap. That rule was measured and rejected on one-patch
evidence, and the compounding above is exactly the evidence that reopens it.

## Regenerating the numbers

```
UPDATE_GOLDEN=1 pnpm --filter @prnt/dagr-layout test layout.sequence.golden
MEASURE_COST=1 pnpm --filter @prnt/dagr-layout test layout.relayout-cost
MEASURE_COST=1 pnpm --filter @prnt/dagr-layout test layout.fallback-cost
```

Do it when you deliberately changed what the pipeline does and can say what
moved and why. A number that changed without an intended cause is something to
investigate rather than a file to refresh, and that goes for a number that
improved too.
