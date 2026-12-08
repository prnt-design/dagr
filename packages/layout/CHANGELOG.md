# Changelog

All notable changes to `@prnt/dagr-layout`. The entries below describe the initial 0.1.0 release.

This file exists because the milestones through M2 change what `layout` returns
without changing a single type or exported name. A caller upgrading past one of
them sees different coordinates, and no compiler tells them. "Behaviour changed,
types did not" is the category this file has a heading for, so that the v0.1
release notes do not have to be reconstructed by diffing five milestones' worth
of doc prose.

## Unreleased

- `diffLayout` walks the next result's edges through `Map.forEach` rather than
  destructured `entries()` pairs. On the 10k corpus an added leaf's edge pass
  drops from about 8.2ms to about 5.2ms (Ryzen 9 9900X, Node 22.22.1); the
  deltas are the same.
- The order stage's seed walk, cohorts, sweeps and transpose read their
  `Int32Array`s through the same `Int32Array`-only read as its index. On the
  10k corpus a cold run of the stage drops from about 400ms to about 350ms and
  a cold layout from about 640ms to about 600ms (Apple M4, Node 25.6.1); the
  layers are the same.
- The order check takes the roster the default order stage numbered for the
  layering it returned, rather than numbering the graph and the dummies again.
  A caller's order stage is still checked against a roster numbered after it
  ran. On the 10k corpus an added leaf's order check drops from between about
  6.3ms and 8.7ms to about 5.1ms (Ryzen 9 9900X, Node 22.22.1); the errors are the same.
- The order stage builds its index's adjacency and gap grouping through a read
  used only on `Int32Array`s, with the same bounds check. On the 10k corpus an
  added leaf's adjacency drops from about 4.7ms to about 2ms and its gap
  grouping from about 1.4ms to about 0.4ms (Apple M4, Node 25.6.1); the layers
  are the same.
- The ranks a removed leaf leaves behind keep the read of the ranks they came
  from, less the leaf's, so an added leaf after a removed one reads its ranks
  by roster number too. On the 10k corpus that read drops from about 5.1ms to
  about 1.5ms (Apple M4, Node 25.6.1); the layers are the same.
- An added leaf's order stage reads each roster member's rank from the read the
  run before it made, by roster number, rather than looking every one up in the
  held ranks, when those are ranks the pipeline itself extended by the leaf.
  The layers are the same; on the 10k corpus the read drops from about 5.2ms to
  about 1ms (Apple M4, Node 25.6.1), and each ranks map the engine holds keeps
  its read, about 3MB there.
- `relayout` builds its `influence` set from the graph and the ids the delta
  removed, rather than walking the previous result too, since its result is
  laid out from that graph. `relayoutAsync` in a worker still walks the
  previous result. The set and its order are the same; on the 10k corpus an
  added leaf's set drops from about 4.1ms to about 3.4ms (Ryzen 9 9900X,
  Node 22.22.1).
- The route check no longer looks every route's id up in the graph when the
  route map holds one entry per edge, since every edge has been found in it by
  then. This holds for any route stage, a caller's included. A map of any other
  size is still walked, so the errors are the same; over a cold run's routes on
  the 10k corpus that walk was about 0.6ms (Apple M4, Node 25.6.1).
- The position check reads only the points, rather than looking up every
  roster member, when the position stage is one this package wrote and its map
  holds one entry per roster member. A caller's position stage is still checked
  member by member. The errors are the same, though when several points are not
  finite the member named may differ; on the 10k corpus the check drops
  from about 8ms to about 1ms, and a resize from about 82ms to about 72ms
  (Apple M4, Node 25.6.1).
- The order check reads each member's rank back by the number the order stage
  read it under, when the stage is one this package wrote, rather than looking
  up every id. A caller's order stage is still checked against each rank looked
  up. The errors are the same; on the 10k corpus an added leaf's order check
  drops from about 14ms to about 7ms to 8ms (Ryzen 9 9900X, Node 22.22.1).
- The order stage's warm start and the order check read a layering the order
  stage returned (or a removed leaf's, less the leaf) by the node numbers it
  had, rather than looking up every id.
  The layers and errors are the same; on the 10k corpus an added leaf's warm
  start drops from about 11ms to about 5ms and its order check from about 17ms
  to about 14ms (Ryzen 9 9900X, Node 22.22.1).
- An added leaf's relayout no longer checks the added nodes before reading
  each held size, when nothing was resized or removed. The sizes are the same;
  on the 10k corpus an added leaf's size reads drop from about 10ms to about
  7ms (Apple M4, Node 25.6.1).
- `polylineRouteStage` no longer looks the first and last dummy of each
  chained edge up twice. The routes are the same; on the 10k corpus the stage
  drops from about 27ms to about 26ms over a cold run's input (Apple M4, Node
  25.6.1).
- `gridPositionStage` no longer looks each node's size up twice. The positions
  are the same; on the 10k corpus a resize drops from about 83ms to about 79ms
  (Apple M4, Node 25.6.1).
- `influenceRegion` no longer tests each edge when it has already named every
  node of the graph, since every edge is then named. The region is the same;
  on the 10k corpus an added leaf's region drops from about 4.3ms to about
  2.9ms (Apple M4, Node 25.6.1).
- `diffLayout` no longer walks the previous result's nodes and edges when the
  counts show nothing was removed. The delta is the same; on the 10k corpus a
  resize's delta drops from about 3.2ms to about 2.2ms (Apple M4, Node
  25.6.1).
- The order stage no longer reads each node's position, or each reordered
  node and its slot, through an `entries()` pair. The layers are the same; on
  the 10k corpus a cold run drops from about 798ms to about 775ms, and an added
  leaf's order stage from about 73ms to about 69ms (Ryzen 9 9900X, Node
  22.22.1).
- The order stage's cohort imposition no longer reads each layer slot, or
  each cohort member, through an `entries()` pair. The layers are the same; on the 10k corpus the
  imposition drops from about 17ms to about 9.5ms on a warm run, and an added
  leaf's order stage from about 78ms to about 70ms (Ryzen 9 9900X, Node 22.22.1).
- The route check, the bounds assertion and the delta's route comparison no
  longer read each route point through an `entries()` pair. They report the
  same errors and the same delta; on the 10k corpus the work outside the stages
  drops from about 78ms to about 66ms for an added leaf and from about 60ms to
  about 50ms for a resize or a removed leaf, and the whole resize or removed leaf
  by about 7ms at the median of three runs (Ryzen 9 9900X, Node 22.22.1).
- The order check looks each id up in the order stage's roster numbering
  rather than in the one set of the roster described below. It throws the same
  errors for the same ids; on the 10k corpus the check drops from about 30ms to
  about 17ms to 19ms for an added leaf (Ryzen 9 9900X, Node 22.22.1). An engine
  with its own order stage now holds that numbering while it holds the dummies.
- The stage contract checks walk the roster through a callback rather than a
  generator, and the order check keeps one set of the roster, emptied as the
  layers place it, rather than a roster set and a placed set. They throw the
  same errors for the same ids; on the 10k corpus the work outside the stages
  for an added leaf drops from 166ms to 167ms to 126ms to 128ms, and a cold
  run from about 875ms to about 815ms (Ryzen 9 9900X, Node 22.22.1).
- The order stage builds its index by writing each segment into typed arrays
  sized up front rather than pushing onto growing arrays. The layers are
  unchanged; on the 10k corpus an added leaf's order stage drops from 87ms to
  75ms (Apple M4, Node 25.6.1).
- The order stage puts each layer in its warm-start cohort's order by
  dropping members into buckets by key rather than by a comparison sort,
  falling back to the sort when a cohort's keys are spread thin. The layers
  are unchanged; on the 10k corpus an added leaf's order stage drops from
  103ms to 87ms (Apple M4, Node 25.6.1).
- `influenceRegion`, and so a relayout's `region`, reads its band off the
  graph's nodes rather than off the previous drawing's rows, which also hold
  every dummy drawn through them. It names the same nodes and edges; on the 10k
  corpus it drops from 13ms to 17ms to 7ms to 9ms (Ryzen 9 9900X, Node 22.22.1).
- The order stage no longer scores the gaps between two layers the warm start
  holds whole, since they add the same crossings to every layering it compares.
  The layers it returns are unchanged; on the 10k corpus an added leaf's order
  stage drops from 119ms to 103ms.
- Adding a sink leaf, a new node whose one edge comes in from a node already
  drawn, skips the rank stage: the engine ranks the leaf one below its parent
  in the held ranks and runs order, position and route, landing the full
  path's answer under the same conditions as a resize. `ran` names `order`,
  `position` and `route`. On the 10k corpus an added leaf drops from 400ms to
  266ms.
- The order stage no longer reorders or rescores a layer the warm start holds
  whole, since a sweep can only put back that layer's held order. The layers it
  returns are unchanged; a warm relayout that adds a leaf to the 10k corpus
  spends about a third as long in it.
- Removing a sink leaf, a node whose one edge comes in from the rank above,
  runs only position and route over the held ranks and layers with the leaf
  taken out, under the same conditions as a resize, and lands the full
  pipeline's answer. A leaf alone on its rank, or one whose removal leaves the
  reversed edges above half of the edges, keeps the full pipeline.

## 0.2.0

- Size-changing attribute patches can reuse held ranks and layers and run only
  position and route with the default longest-path ranker and eligible built-in
  stages. Custom stages, simplex ranking and missing retained state keep the
  full pipeline. `RelayoutResult.ran` reports the stages actually run.

## 0.1.4

- Lockstep release with the explorer's drawer-aware camera and icon controls. No runtime API changes in this package.

## 0.1.3

- Lockstep release with DagrCanvas navigation and node events. No runtime API changes in this package.

## 0.1.2

- Lockstep release with edge path styles. No runtime API changes in this package.

## 0.1.1

- Lockstep 0.1.1 release with the camera-limit update. No runtime API changes in this package.

## 0.1.0

### Changed

- **A warm relayout now reads its Brandes-Koepf drawing at the translation the
  previous run was read at, rather than at whichever one the compaction
  reached.** Behaviour changed, types did not. Cold runs are byte for byte what
  they were, because `layout()` has no previous run and only an engine fills the
  channel in. (M3.8a)

  **The freedom.** Every constraint Brandes-Koepf solves is a DIFFERENCE between
  two coordinates, so sliding the finished drawing sideways solves them all
  equally well and nothing in the algorithm picks a slide. The origin it reaches
  is wherever the leftmost block happened to land, and a patch that widens one
  side of the drawing moves it. Measured on the 1k corpus, whose drawing is
  179,375 units wide: adding ONE EDGE translated it by 170,900 of that, and the
  mean node displacement of the relayout was 163,522. This is the failure the
  M3.8 roadmap entry calls throwing the graph across the screen.

  **The rule.** The stage slides its finished layout by the smallest shift that
  minimises the total distance the caller's own nodes travel from where the
  previous run drew them. Total distance and not total SQUARED distance: the
  absolute form is minimised over a closed interval, so zero can be chosen when
  zero is optimal, and it follows that the shift is exactly zero unless a strict
  majority of the shared nodes moved the same way. A relayout that left most of
  the drawing alone is therefore returned unchanged, which is what keeps the
  pass from being the first thing to move a node that the stages above it left
  where it was. The squared form's minimiser is the mean, a generic real number
  that moves every node on every relayout: on the 1k corpus, over a patch that
  changes no layering, it moves all 1,000 nodes where this rule moves none.

  **What it is worth**, as mean node displacement and mean route distance,
  against the same stage with the channel taken away. On the 10k corpus: a leaf
  added, 123.9 to 26.1 and 136.1 to 18.7, with the rerouted share falling from
  100% to 24.5%; an edge added, 826.9 to 335.8 and 985.9 to 304.5, 100% to
  44.2%; a node removed, 587.3 to 229.0 and 697.8 to 196.2. On the 1k corpus, an
  edge added, 163,522 to 13,371 and 170,847 to 17,281.

  **What it costs.** Nothing measurable: one pass over the graph's own nodes and
  one sort of their displacements, beside a stage whose index build walks a
  roster eighteen times larger. The warm stage timed at 0.96x to 1.04x the cold
  one on both corpora, which is this box's noise.

  **What it is not.** It is not the anchored incremental path, which is M3.8b:
  the work is still a whole cold run, and the influence region is still the one
  `influence.ts` declines to narrow for a stage that couples `x` across ranks.
  Per-rank shifts were refused rather than deferred, because a chain spans ranks
  and two ranks shifted differently bend the inner segments this algorithm
  exists to straighten.

- **Both rank stages now take the previous run's RANKS as well, and the default
  one checks them rather than trusting them.** Behaviour changed, types did not,
  except that `longestPathRank` joins `longestPathRankStage` on the surface.
  (M3.7b)

  **The default ranker returns exactly what it always did.** Longest path has
  one answer per view, so a warm start here has nothing to choose between and
  any difference from a cold sweep would be a defect. What changes is the work:
  a seeded ranking is checked node by node against the view it is meant to rank,
  a seed every node agrees with IS the answer and there is no sweep at all, and
  a seed some nodes disagree with is swept over the region those nodes reach and
  no further. The equality with a cold rank is asserted over 3,000 random cyclic
  digraphs given one edit each, and the seed needs no validation because it is
  verified: the suite hands it ranks from other graphs, ranks naming every node
  at one rank, and values a ranking could never produce, and gets the cold answer
  from all of them.

  **`networkSimplexRank` reads the same field as a FLOOR, which is the other
  meaning.** Its sweep only ever pushes a node further down, so a hint that put
  one too high stays too high and `floorFrom` has to drop the entries that would
  do it. One channel, two stages, two meanings, because that stage is choosing
  between optima of equal cost and this one has only the one answer. Where both
  a `previous` and an `initialRanks` option are present, the previous run wins,
  which is M3.6's precedence rule arriving at the second stage that reads the
  record.

  **What it saves, measured rather than claimed.** On the 10k bench corpus the
  ranking sweep is 1.5ms and the warm one that finds nothing moved is 0.93ms.
  That is 0.5% of the 307ms the rank stage costs, of which the cycle break is
  32ms, the acyclic view 12ms and the remaining 260ms is the ranks map and the
  174,222 dummy nodes the splitter mints on every run. Incremental ranking makes
  a third of half a percent disappear and can never do more, which is the number
  M3.9 should start from: the fast path it is looking for is the split, not the
  sweep.

  **When it gives up: 1% of the roster, and the number is a crossover rather
  than a preference.** A confined sweep reads its neighbours off the graph one
  node at a time, because the alternative is the whole-view index a cold sweep
  builds, so it is cheaper only while there are few enough nodes to ask about.
  The two meet at about 7 nodes of 1,000 and 91 of 10,000. `maxWarmShare` is the
  option, 0 sweeps cold whenever anything moved and 1 admits every region, and
  the answer is exact at every value.

  **The trigger the roadmap asked for is not here, and the reason is measured.**
  M3.7b's entry asked for a fallback whenever the reversed-edge set changes. Of
  3,598 patches over random cyclic digraphs the set changed on 261, and of 4,000
  over random layered graphs it changed on 185; a changed set left the ranks
  already exact on 29.5% and 48.6% of those. A
  trigger on it would throw away a free answer on a third to a half of the
  patches it fires for, while the region estimate that decides bailing already
  refuses the expensive ones without being told about the reversed set at all.

- **Both rank stages now seed the cycle breaker from the previous run, so a
  relayout stops re-deciding which edges point backwards.** Behaviour changed,
  types did not. (M3.7a)

  **Why a cold answer moves at all.** M2.2c replaced the greedy feedback arc set
  with a least-squares one, which is far steadier than the pass the M3.7 roadmap
  entry was written against: a leaf added to either bench corpus moves nothing.
  Steadier is not stable. Every height is the balance of every edge in its
  connected component, so a patch anywhere moves every height a little and an
  edge whose two heights sit close together changes sides. Measured over the
  dense cyclic population of `test/random.ts`, ONE ADDED LEAF, which can change
  no cycle, moves the cold set on 30 of 132 graphs. The smallest case is three
  nodes: the two arcs of a two-cycle are structurally interchangeable, so which
  one is reversed is the last bit of an iterative solve, and a leaf hung
  somewhere else swaps them.

  **The rule.** `feedbackArcSet(graph, previous)` holds a previously reversed
  edge reversed while it still lies on a cycle, which for an edge is exactly its
  endpoints still sharing a strongly connected component of the input graph. An
  entry naming an edge the graph no longer holds is ignored, a self loop is
  never held, and a reversal whose cycle is gone is released. Retention is taken
  per ordered PAIR rather than per edge, which is where the reversal decision is
  already taken, and it is a STABILITY rule rather than a correctness one: per
  edge, a second copy of a reversed edge stays as authored, the seeded view gets
  a two-cycle and the seeded run may resolve it by turning the held copy back
  round. Over 1,299 random cyclic digraphs each given one such copy the reversal
  survives 1,237 times per pair against 1,129 per edge, and both readings leave
  a legal feedback arc set.

  **The one line it rests on.** The seeded run is scoped to the components of
  the SEEDED VIEW and not of the input. An already-acyclic seed has nothing but
  singleton components in it, so nothing is in scope, nothing is reversed, and
  the answer is the seed: an unchanged graph is a FIXED POINT and an edit that
  closes no new cycle returns the previous set exactly. Scoping by the input's
  components instead looks equivalent and is not, and the witness is in
  `test/layout.cycles.stable.test.ts`.

  **What it does not change.** It is not a speed-up. The same solve runs either
  way and the seed then costs one more components pass, two more walks of the
  edges and four array copies: 1.22x to 1.38x a cold break, measured interleaved
  on both bench corpora. The COLD path is untouched and measured so, at 0.97x to
  1.05x its previous cost over four interleaved runs, and the gate's rank
  entries take no `previous` at all, so the warm path is not on any benched
  path. On a DAG the set is empty and stays empty, so none of this touches
  acyclic input. And a seed cannot make the answer wrong: the result is a legal
  feedback arc set for any set of ids whatever, the `m/2` bound is size-checked
  rather than inherited, and a seeded answer over the bound is discarded for a
  cold one. That guard has an observable cost in stability, measured at 62 of
  those 1,299 cases, all of them graphs small enough for two arcs to be more
  than half of the whole.

- **`influenceRegion` and the engine's patch check now name
  `update-node-parent` explicitly.** Behaviour changed on one of them, types did
  not. (M5.5)

  `@prnt/dagr-graph` grew containment, and both of this package's switches over a
  patch had a `default: break` that would have swallowed the new op with no
  compile error. Nothing here reads `parent`, so `influenceRegion` reports an
  EMPTY region for a reparent, which is exact rather than optimistic: the
  drawing after the move is the drawing before it, coordinate for coordinate.
  The case is written out rather than left to the `default` arm so that the
  milestone that draws parents and children together finds a case to change
  instead of a silence to notice.

  `engine.relayout` now refuses a reparent the graph does not show, which is
  the behaviour half. The check exists to catch a caller who hands over a patch
  expecting the engine to apply it, and a patch of nothing but reparents was
  the one edit that could pass through it in silence. A node the patch ends by
  removing is checked as removed and not as reparented, the same last-op-wins
  rule the presence checks already follow.

- **`barycenterOrder` now holds the previous run's per-rank order, and
  `engine.relayout` feeds it that order.** Behaviour changed, types did not, on
  both halves. (M3.6)

  **The channel.** `PreparedState.previous` has carried a whole pipeline state
  since M3.2 and nothing read it. The order stage now reads `previous.layers`,
  which is the field an engine fills in for itself, so a `relayout` starts from
  the drawing the user is already looking at. A caller's own `initialOrder`
  still works and the channel wins when both are present, because the channel is
  the run immediately before this one and the option is a constant bound when
  the stage was built.

  **A hint is a constraint, not a seed, and that is the measurement this task
  rests on.** Applying the previous order to the walk's permutation and then
  sweeping made stability WORSE than a cold run on every patch kind: escapes
  from M3.5's region went 8 to 15 on an added leaf and 0 to 11 on a resize, the
  kind that changes no rank and no barycenter. The sweeps are what wander, so
  changing where they start changes where they wander to and nothing else. The
  previous order is therefore carried through the whole run: each sweep
  re-imposes it on the layer it just reordered, and the transpose pass will not
  swap a pair it holds.

  **What it constrains is relative order within a cohort.** A cohort is the ids
  the previous run drew in ONE layer, and each cohort is permuted only into the
  slots its own members already hold. Two ids the previous drawing put in
  different layers are left to the walk, because it never put them side by side
  and expressed no order of theirs to keep; comparing their two indices anyway
  is the `(rank, index)` coupling this task exists to avoid. A node whose rank
  changed is therefore a newcomer at its new rank, a cohort of one, and the
  sweeps place it at a barycenter-derived slot among the nodes that kept theirs.

  **What it buys**, over the thirty random layered graphs of
  `test/layout.influence.test.ts` and the same four patch kinds: escapes from
  the region go from 8, 11, 15 and 0 to ZERO, with zero violations in each, and
  the ceilings in that file are lowered to match. The order of the caller's own
  nodes after one added leaf is the order the previous run drew on 30 of 30
  graphs, against 17 of 30 cold.

  **What it costs is crossings, and the tolerance is 2% per graph** over the
  M2.6 golden corpus, set here from this measurement rather than left to be
  agreed by whoever has to pass it. Warm against cold after one added leaf:
  1.0012 tall-600, 0.9969 wide-600, 1.0053 dense-1200, 0.9960 sparse-2000,
  0.9981 self-loops-800, 1.0159 parallel-800. Three of the six are cheaper warm
  than cold and the worst pays 1.59%. A softer rule that let the transpose pass
  break a held pair on a strict improvement was measured and rejected: it buys
  half a point on the worst entry and gives back the whole of the stability.

  **What a hint naming every node now does is freeze the layering**, which is
  the same fact from the other side and is what makes a structure-preserving
  edit exact. Three cases in `test/layout.order.test.ts` used a complete hint to
  force a seed and now assert the frozen behaviour instead; one column of the
  corpus table, the roster order swept eight times, is removed rather than
  re-measured, because the configuration it described no longer exists.

  **The worker path is the unstable one and says so.** A run served by a worker
  leaves no pipeline state on this side, so a `relayoutAsync` over a worker is
  cold where the synchronous one is not. The decision this task owed: THE WORKER
  RETAINS THE STATE AND THE PATCH CROSSES, because the state is proportional to
  the drawing (a 4k-node graph carries 233k dummies) and the patch is
  proportional to the edit. It needs a session on the worker side, which is
  M2.10's wire protocol reopened, and it lands with M3.9b.

### Added

- **A relayout that changes nothing the pipeline reads now runs no stage at
  all,** and a fifth field on `RelayoutResult` says so: `ran`, the stages this
  relayout ran in pipeline order, empty when it ran none. (M3.9a)

  **What "changes nothing the pipeline reads" is.** A run is a function of the
  nodes and edges, the resolved config, the resolved sizes, and the warm-start
  state. The config is bound at construction and a patch cannot reach it, and a
  skipped relayout leaves the warm state alone, so a patch that adds and removes
  no node and no edge and moves no size is a patch a run cannot see. Seven of
  the eleven op kinds qualify by kind: ports, edge attributes, graph attributes
  and containment are read by no stage here. Node attributes are read, but only
  through `nodeSize`, so an attribute op is settled by comparing the sizes it
  produced. A batch carrying one structural op is structural, since the ops are
  one emission.

  **What it costs, on the 10k corpus.** An inert relayout is 1.955ms against
  3,317ms for a full one, 1,697x, which is the three orders of magnitude the
  M3.9 entry predicted. On the 1k corpus it is 0.348ms against 189ms, 545x,
  which is two: the prediction is true on the corpus the milestone states its
  targets on and one order high on the other.

  **The 1.955ms is a walk of the roster and nothing else.** Sizing every node is
  1.161ms of it and comparing every size is 0.414ms; classifying the ops is
  0.0005ms. Sizing stays total rather than being narrowed to the nodes the patch
  names, because `measureNodes` promises a `nodeSize` callback one call per node
  per run and a caller whose sizes come from the DOM rather than from the attrs
  depends on it.

  **No region is computed, and that is the saving that makes the budget.** A run
  that skips every stage needs no bound on what a stage may touch: the exact
  region is the empty one, and this is the first patch kind that has one.
  `influenceRegion` on this corpus is 33.255ms, two frames on its own, so a fast
  path that computed its own bound could not meet a frame budget however many
  stages it skipped. `influence` is empty for the same reason and it is the
  first time either set has been narrower than the roster.

  **It is refused for a stage this package did not write.** The claim "no stage
  reads a port" is a fact about the stages in this package rather than a rule
  the pipeline imposes, and a caller's own router reading ports is the case
  `influenceRegion` says ports are named for. A skip taken against such a stage
  is a wrong drawing returned in silence, so the stages are checked by identity:
  everything this package builds is marked at its construction site, factories
  included, so `networkSimplexRank({ maxIterations })` keeps the fast path and a
  hand-written stage does not.

  **It is refused after a run served by a worker,** which is the one arrangement
  where the drawing the engine holds was made by stages this side cannot name:
  "the stages are this side's, and the config is not" is the worker protocol in
  one sentence. An engine that has run here since keeps the fast path, and its
  inert patches never reach `postMessage`.

- `influenceRegion({ graph, patch, previous, sizes, rankWindow })`, the bound on
  what a patch can affect, and a fourth field on `RelayoutResult` carrying it:
  `region`, beside the `influence` set it does not replace. (M3.5)

  **It is a band of ranks, not the nodes the patch names.** Influence travels
  three ways in this pipeline and only one of them follows edges: down through
  successors, because ranking is a longest-path sweep; up through predecessors,
  because the crossing sweep runs both directions; and SIDEWAYS WITHIN A RANK,
  because ordering and coordinate assignment are per rank. The third is the one
  that decides the shape: a node in a completely separate component that happens
  to share a rank with an insertion moves, so a region built from reachability,
  or scoped to a connected component, is not a bound at all. The suite shows that
  node moving rather than arguing it.

  **Two sets rather than one, because they are two statements.** `influence` is
  what the run that just happened was ENTITLED to move, and while `relayout`
  re-runs the whole pipeline that is the whole roster and narrowing it would be a
  promise the pipeline does not keep. `region` is what the PATCH can affect,
  computed before the run from the retained pipeline state. They converge when
  the stages are confined to the region, which is M3.6 onwards, and until then
  `stabilityViolations(previous, result, region)` is exactly the distance
  between them.

  **What widens a region to everything**: an added edge that does not already run
  downhill, since the target and its descendants get pushed down; a removal that
  frees its target to rise, unless another predecessor one rank above pins it;
  and a row that changes height, since rows stack from `y = 0` and a taller row
  moves every row under it. On a graph the ranker had to break a cycle in, any
  edge op widens it, because a greedy feedback arc set is order dependent and one
  changed degree can reverse a different set of edges. On a DAG the reversed set
  is empty and stays empty, which is where the bound is sharp.

  **It costs a slice of the rows, not a pass over the roster.** The band is read
  out of `layers`, which is already the members of each rank, rather than out of
  `ranks`, which is every id the pipeline has including the dummies: a 4k-node
  graph whose edges span a few ranks each carries 233k of them, and walking them
  to collect a band of a dozen was 87ms of a 90ms region. It is 5.9ms there now,
  and 2.2ms on 1k nodes and 4k edges. What is left is the pass over the graph's
  edges, which is proportional to the drawing rather than to the patch.

  **The gap is measured rather than assumed.** Over 30 random six-rank graphs of
  40 nodes, one batched patch each: an attribute resize left its region 0 times
  of 30, adding a leaf 8, removing a node 11, removing an edge 15. The resize is
  the one kind that changes no rank and no barycenter. The rest is the cold
  crossing sweep, which is free to reorder any rank it likes.

- `stabilityViolations(previous, next, influence)` and
  `measureStability(previous, next)`, which are what stable MEANS here, written
  down before any stage tries to be it. No coordinate moved and no algorithm
  changed: this is the measurement M3.5 through M3.9 are judged against. (M3.4)

  **Stability is a contract AND a metric, and the split is the decision.**
  `stabilityViolations` is the contract: everything that changed and was not in
  the relayout's influence set, and an empty list is it holding. It is exact,
  with no tolerance, because a path entitled to keep a coordinate copies it, so
  any difference at all is a coordinate that was recomputed when it should have
  been kept. `measureStability` is the metric: displacement, moved fraction,
  rank and order churn over the nodes, and route distance and bend churn over
  the edges. Either alone certifies the wrong thing. A contract says nothing
  about a full relayout, which is entitled to move everything and passes without
  measuring a coordinate; a metric lets a regression land as long as it stays
  under the bar, which is how stability becomes a claim rather than a test.

  **The contract is scoped to the influence set, not to the patch,** because the
  stronger form is infeasible rather than hard. Insert a node into a rank
  between two anchored neighbours exactly `nodeSep` apart: there is no
  coordinate for it, and the exits are moving an anchor or overlapping two
  boxes. Today the influence set is the whole roster, so the contract is true
  and useless on purpose, which is what makes it the assertion M3.5 narrows into
  rather than a new idea M3.5 has to arrive with.

  **The edges have their own metrics because the node ones certify the wrong
  thing alone.** A layout can score perfectly on all five node numbers while
  every polyline re-routes, which is what an unstable dummy chain produces.
  `maxRouteDistance` is the symmetric Hausdorff distance between two polylines,
  which stays computable when a route gains a bend and a per-vertex comparison
  cannot even be spelled; `bendChurn` catches the case a distance cannot, a
  point added on the line the route already ran along.

  **Every number is taken over the shared roster**, meaning the ids both results
  hold, including the ones that did not move. An average over only the nodes
  that moved rises as a layout gets more stable, because the small moves drop
  out of the set and the large ones are what is left to average.

- `engine.relayout(patch)` and `engine.relayoutAsync(patch)`, which lay the last
  graph an engine ran out again after you have edited it and answer with a
  `LayoutDelta`, the geometry that delta adds up to, and an `InfluenceSet`.
  `engine.dispose()` releases what the engine retains and ends it.
  `createLayout` takes an `epsilon`. No coordinate moved: a relayout re-runs the
  whole pipeline and lands the same geometry a cold run of the same graph does,
  which is what makes the delta contract testable before any incremental
  algorithm exists. (M3.2)

  **`relayout` does not apply the patch.** Your graph is already the graph you
  changed, which is what `Graph.subscribe` hands a listener, so the patch is a
  description rather than an instruction and the whole adoption is
  `graph.subscribe((patch) => engine.relayout(patch))`. A patch that disagrees
  with the graph the engine is holding is refused rather than quietly relaid.

  **`DagrLayoutErrorCode` gained a sixth member, `'ENGINE_STATE'`, and that is a
  breaking change to anything switching exhaustively over it.** Same terms as
  the fifth: widening the union is a thing to do before v0.1, and nothing is
  published. It is the code of the new `EngineStateError`, raised when an engine
  is asked for something it cannot answer in the state it is in, which is a
  `relayout` before any run, any call after `dispose`, or a patch describing a
  graph the engine is not holding.

  **`PreparedState` gained an optional `previous`,** the warm-start channel,
  typed `Omit<RoutedState, 'graph' | 'config' | 'previous'>`, and the four
  `...Output` types each gained a `previous?: never` refusing it. A stage that
  spreads the record it was handed already failed to compile, so no correct
  stage changes; a stage that spread its way past the compiler now has one more
  field the runner does not read. Nothing in the package reads `previous` yet:
  M3.6 is the first stage that will. It subtracts its own `previous` because the
  runner carries the field forward, so an engine retaining the routed record
  whole would chain one pipeline state onto the last on every relayout and grow
  with edit count rather than with the graph.

- `diffLayout`, `applyDelta`, `isEmptyDelta` and the `LayoutDelta` type, which
  together are the delta model. `diffLayout` is a pure function over two
  `LayoutResult`s: no engine, no graph, nothing retained between calls, which is
  why it lands before any incremental algorithm rather than after one. It
  reports nodes added, removed and moved, edges added, removed and rerouted, and
  the bounds when they changed, and nothing at all for anything unchanged.
  `applyDelta(a, diffLayout(a, b))` reproduces `b`. No coordinate moved and no
  existing type changed shape. (M3.1)

  **`DagrLayoutErrorCode` gained a fifth member, `'DELTA_MISMATCH'`, and that is
  a breaking change to anything switching exhaustively over it.** Made on that
  type's own recorded terms, which say widening the union is a thing to do
  before v0.1 rather than after, and nothing is published. It is the code of the
  new `DeltaMismatchError`, thrown by `applyDelta` when a delta is applied to a
  result it was not computed against. The fix for a caller is one `case`, and
  the docs page's error example now shows the five.

  `PositionedNode` now extends a new `NodeGeometry`, which is the same four
  numbers without an id. Structurally identical, so nothing a caller wrote about
  a result needs changing; it exists because a delta reports a move as the box
  before and the box after, and an id repeated inside both halves of an entry
  that already carries one is a second copy to disagree with.

  The move tolerance is named on `diffLayout`'s options rather than on
  `LayoutConfig`, which is a departure from what the M3.1 roadmap entry
  proposed and is argued in that entry and in `LayoutDiffOptions`'s docstring.
  Nothing about a run changed, so a caller who never diffs sees no new field
  anywhere.

- `createLayout`, `serveLayout`, the `LayoutPort` type and the
  `WorkerTransportError` class, which together are worker mode. `createLayout`
  binds stages and config once and offers `run` and `runAsync`; `serveLayout` is
  what a worker module calls to answer; `LayoutPort` is the four structural
  members between them, so a browser `Worker`, a worker's own `self` and a
  `MessagePort` from either runtime all satisfy it and this package still
  imports no DOM and no Node type. `layout()` is unchanged and returns exactly
  what it did: worker mode adds a door, it does not move a coordinate. (M2.10)

  **`DagrLayoutErrorCode` gained a fourth member, `'WORKER'`, and that is a
  breaking change to anything switching exhaustively over it.** It is made now
  on that type's own recorded terms, which say widening the union is a thing to
  do before v0.1 rather than after, and nothing is published. A caller with a
  `switch` that the compiler had checked as complete will find it incomplete;
  the fix is one `case`, and the docs page's error example now shows the four.

  `wire.ts`, the message format the two halves speak, is deliberately NOT
  exported. Both speakers ship from this package and are upgraded together, so
  publishing it would freeze an agreement nobody outside can hold either end of.
  A caller who needs to write the boundary down annotates it with `LayoutPort`.

- Nothing in the public API. M2.9 added no exported name, changed no type and
  moved no coordinate: what a `layout()` call returns for a given graph is
  bit-identical across it. It is recorded here anyway because this file's
  heading is "behaviour changed, types did not" and the honest entry for this
  milestone is that NEITHER did, which is worth a reader's time to know when
  they are deciding whether to upgrade past it. What it added is evidence:
  a committed comparison against `@dagrejs/dagre` 3.1.1 on nine hand-authored
  graphs, and a published stage-by-stage cost table in milliseconds on a named
  machine. Both are in `packages/layout/test/`, both are described on the docs
  page, and the second is the number `docs/docs/layout.md` had been promising
  since M2.3 and pointing at this milestone for. (M2.9)

  **The parity numbers are not a promise about future output.** The cross-engine
  bounds in `test/layout.dagre-parity.test.ts` are one-sided ceilings on what
  this package draws relative to dagre, they are gates on this repo rather than
  guarantees to a caller, and a later milestone that draws a better picture will
  move every one of them. Read the docs page's table as what the current
  pipeline does, dated, and not as a compatibility statement.

  `@dagrejs/dagre` is a `devDependency` of this package at an exact version and
  is not a runtime dependency of anything. A published `@prnt/dagr-layout` still
  depends on `@prnt/dagr-graph` and nothing else.

- `polylineRouteStage`, exported, `name: 'polyline-route'`, and it is
  `defaultStages.route`. The route phase's first real algorithm and the third of
  the four stages to go from a placeholder to one, after `rank` in M2.2 and
  `order` in M2.6b. It is exported on arrival for the same reason
  `barycenterOrderStage` was: a placeholder's name is a name to delete tomorrow
  and a real stage's is how a caller wraps or composes it. No factory beside it,
  because it has nothing to configure yet. (M2.8)

  **Read what it added against what M2.4b already shipped, not against the
  milestone's title.** "Polyline routes through dummy-node coordinates" was
  M2.4b's work: the router this replaces already walked `virtualChains` and
  emitted a point per dummy. What M2.8 added is the two ENDS.

- `edgeSep` is still not honoured by any stage, and that is recorded here as an
  Added entry's small print because `LayoutConfig.edgeSep` promised M2.8 would.
  It governs the cases where two routes coincide EXACTLY: a self loop, which
  gets two identical points at its node's centre whatever the graph looks like,
  and two parallel edges that span ONE rank, which have identical endpoints and
  no bend to tell them apart. Parallel edges spanning more than one rank are
  already separated, incidentally: each gets its own dummy chain and the order
  stage places those dummies apart, so the two routes differ at every point.
  All three cases are pinned in `test/layout.route.test.ts` as they stand so the
  milestone that fans them out has a before. (M2.8)

- `virtualChains` on `Layering`, the argument type of `countCrossings`, optional
  and defaulting to none. Pass the rank stage's chains and a long edge is
  counted as the segments it is drawn as; omit them and it is counted as
  nothing, because its endpoints are more than one layer apart. Additive, so
  every existing call keeps compiling and keeps meaning what it meant, but on a
  drawing with chains in it the two answers are not close: 13,131 segments
  counted against 214,222 on the 10k benchmark corpus. (M2.4b)

  It is optional rather than required because a `Layering` is a drawing someone
  wants a number for, and a drawing with no chains in it is a legitimate thing
  to hand over. It is not defaulted to "look them up", because `Layering` holds
  a `Graph` and a graph does not know what a rank stage decided.

- `brandes-koepf-position`, the first real position stage, INTERNAL TO THE
  PACKAGE AND NOT EXPORTED. `brandesKoepfPosition(options)`,
  `brandesKoepfPositionStage` and the `BrandesKoepfOptions` type are all in
  `src/position.ts` and none of them is reachable from `@prnt/dagr-layout`, so no
  caller can name this stage and nothing a caller already writes changes. It is
  Brandes and Koepf's horizontal coordinate assignment (GD 2001), which marks
  the conflicts where an ordinary edge crosses a dummy chain, aligns each node
  with the median of its neighbours in the adjacent layer four ways, compacts
  each alignment, and gives each node the median of its four candidates.
  `defaultStages.position` is unchanged and is still `grid-position`. (M2.7)

  **It is unexported for the reason it is not the default, and unlike
  `network-simplex-rank` that reason is not a benchmark, it is the drawing.** A
  stage earns a public name by being an algorithm a caller chooses between, and
  by the numbers below there is no run today that should choose this one over
  `grid-position`. `insertion-order` is in the package on the same terms.
  Brandes-Koepf aligns a node with its neighbours in the ADJACENT layer, so an
  edge spanning more than one rank is invisible to it, which when this entry
  was written was most of them: 1,324 of the 1k benchmark corpus's 4,000 edges
  spanned exactly one rank and 10,528 of the 10k's 40,000. Measured against
  `grid-position` on those corpora
  it is 2.7x and 4.4x worse on total horizontal edge length (3,793,350 to
  10,191,450 and 292,526,025 to 1,297,826,325, measured horizontally because
  that is the only part either stage decides) and 53% and 60% wider (17,950 to
  27,550 and 165,100 to 264,175). Even restricted to the edges it can see it
  wins only one of the two, 12% worse on the 1k (1,112,700 to 1,246,200) and
  7.4% better on the 10k (44,056,125 to 40,790,550). Running it bought a worse
  drawing. Dummy chains were expected to change that, because they make every
  edge span exactly one rank, and both the export and the default were left as
  decisions for the milestone that would have the measurement to make them
  with.

  **THE PREREQUISITE HAS BEEN MET AND IT MADE THIS STAGE WORSE against
  `grid-position`, not better, which is the sentence above being refuted rather
  than confirmed.** The chains are read here now and every segment of the
  drawing is visible. Re-measured over a layering that consumes them, summing
  the horizontal component over every SEGMENT (not the quantity the table above
  measures, so compare the ratios and not the levels): 15.91x `grid-position`'s
  segment length on the 10k and 13.81x its width, against 9.41x and 4.53x over
  the same corpus ordered without the chains, a baseline that still PLACES the
  dummies and so is neither the table's population nor the table's drawing: the
  table's 60% wider is not comparable with that 4.53x. On the 1k, 8.03x and
  8.61x against 3.63x and 2.76x. Both stages improved in absolute terms and grid
  improved far more.

  The cause is the compaction, and it is not the length of the blocks, which was
  the obvious guess and is refuted. Capping block length in `solve` and measuring
  on the 1k with the chains consumed: no alignment at all is 1.00x, blocks of two
  are already 5.18x, and uncapped is 7.36x with the longest block only 59. Blocks
  of two cost 70% of the blowup and further length buys almost nothing. A single
  alignment matches the median of four, so that is not it either. What is left is
  that the compaction only ever takes maxima and never pulls a block back LEFT,
  so any alignment at all propagates the widest row's packing pressure into every
  row it touches. The fix is a contraction pass, which is the class shift's real
  job. So the stage stays unexported for a stronger reason than it had, and what
  blocks it is that contraction rather than the ranker.
  The two edge shares quoted above are pre-M2.2c on top of everything else; over
  the view that ships they were 1,513 of 4,000 and 13,131 of 40,000, and they are
  now 18,746 and 214,222 segments, all of them adjacent.
  `defaultStages.position` is unchanged either way.

  `variant` is the only option and takes `'balanced'`, the default and the
  median of all four alignments, or one of `'down-left'`, `'down-right'`,
  `'up-left'` and `'up-right'`, which run a single pass. It is `variant` rather
  than `align` because `'balanced'` is not an alignment, it is the median of
  four completed layouts. A bad value is an `InvalidConfigError` naming the
  field, thrown at the call that builds the stage rather than at the run, which
  is the rule `maxSweeps` and `maxIterations` already keep. Four passes cost
  6.3x to 7x one in solve time and about 1.6x once the shared index build is
  counted, and they buy 21% of total horizontal edge length on the 1k and 45% on
  the 10k, and a far narrower drawing.

  **The compaction is not the paper's, because the paper's is unsound as
  published.** `place_block` records `shift[sink[u]] = min(shift[sink[u]],
  x[v] - x[root[u]] - delta)` and applies it once, so a class shifted against a
  class that is itself shifted later ends up short by the parent's shift. The
  minimal counterexample is ten nodes, `layers [3, 2, 3, 2]` with
  `edges [[1, 4], [2, 3], [2, 4], [3, 6], [4, 6], [7, 9]]` in the up direction
  with the left bias, where two boxes land on one coordinate; on the 1k corpus
  that compaction leaves 33 pairs of boxes overlapping. Composing the shifts
  transitively through a recorded parent fixes the counterexample and is still
  not sound. What ships compacts each alignment by longest path over the block
  order, which cannot overlap, and it costs 30% of adjacent-layer edge length on
  the 10k against the broken form (40,790,550 against 28,559,325). Recovering
  that needs the paper's erratum, a proper class graph with the shifts resolved
  by longest path over it, which is a task of its own and is named as the next
  step in the stage's docstring.

  The guarantee the stage carries is spacing rather than only no-overlap: two
  boxes side by side in a layer are at least `nodeSep` apart edge to edge, in
  the layer's own left-to-right order. It holds by construction in each pass and
  survives the median of four by an order-statistics argument. Vertical
  coordinates are `grid-position`'s, unchanged, so switching stages moves nodes
  sideways and never up or down; the drawing is not centred on `x = 0`, which
  `grid-position` does per row and this stage cannot do at all.

- `maxTransposePasses` on `BarycenterOrderOptions`, defaulting to 8, where zero
  means no transpose at all. (**The default is 16 as of M2.6c**; the rest of
  this entry is what M2.6 shipped and is left as the record of it.) It bounds
  PASSES only, and it rejects a
  non-integer, a negative and `Number.POSITIVE_INFINITY` with
  `InvalidConfigError` naming the field, checked when the stage is built rather
  than when it runs. That is `maxSweeps`'s rule, for `maxSweeps`'s reason: a
  heuristic with no optimality condition has nothing for "as many as it takes"
  to mean. (M2.6)

  **THE PASS IS ON BY DEFAULT, so `barycenterOrder()` and
  `barycenterOrderStage` return different layers than they did before this
  entry, with no type change to warn a caller.** This is the category the file
  exists for. After the sweeps settle, the stage takes the best layering they
  found and repeatedly swaps adjacent pairs within a layer while that lowers the
  crossing count, which reaches 3,005 crossings on the 1k benchmark corpus where
  the sweeps alone reach 3,605, and 30,318 against 35,114 on the 10k, costing
  about 0.41ms and 4.93ms. `defaultStages.order` is still `insertion-order` and
  is untouched, so a caller who never named an order stage sees nothing change.

  **The last sentence above was superseded by M2.6b**, which pointed
  `defaultStages.order` at `barycenter-order`, so a caller who names no order
  stage now gets this pass and everything in front of it. It is left here
  because it is what was true when the pass landed. The two crossing counts in
  this paragraph WERE superseded, twice: M2.4b's consumption of the chains made
  the counter see sixteen times as much of the drawing, and M2.6c then moved
  both budgets. The stage reaches 185,028 and 8,586,890 today. See the M2.6c
  entry under Changed.

  The sharpest case, because it is the one that reads as a contradiction:
  `barycenterOrder({ maxSweeps: 0 })` used to mean "the seed permutation,
  untouched" and no longer does, because a sweep budget of zero does not
  disable a pass that runs after the sweeps. Ask for the seed alone with
  `barycenterOrder({ maxSweeps: 0, maxTransposePasses: 0 })`.

  What the cap is measured against is worth carrying, because it will expire.
  (It did. M2.6c re-derived it and found no knee at all on the curve over the
  drawing the stage sees now, and a fixed point at 675 passes rather than 60.
  The cap is 16 and `maxSweeps` is 4, so the coincidence below is also over.)
  Eight is the knee of the curve: it captures 81.9% of what an unbounded run to
  the fixed point would save, for 16.1% of the extra time. It matches
  `maxSweeps`'s default of 8 by coincidence and the two are deliberately
  separate constants. And it is measured on graphs where about a quarter of
  edges span exactly one rank and so are visible to the counter at all. When
  M2.4b splits every long edge into a chain, that share goes to essentially all
  of them, and both the cap and the tie rule have to be re-derived rather than
  carried across: the saving a capped pass keeps falls from 10.7% to 1.4% on a
  dummy-expanded 10k, at the cap of 4 those two were compared at rather than at
  this default of 8, which was never measured there.

- `barycenterOrderStage` and `barycenterOrder(options)`, exported, plus the
  `BarycenterOrderOptions` type, and `countCrossings(layering)` with the
  `Layering` type it takes, which is a graph and the layers its nodes are drawn
  in. The first real order stage: crossing reduction by barycenter sweeps, with
  the crossing counter it optimises exported beside it. `defaultStages.order` is
  unchanged and is still `insertion-order`. (M2.5)

  **The last sentence above was superseded by M2.6b**, which made this stage
  the default. It is left here because a stage existing and a stage being the
  default were separate decisions, and this entry is the record of the first
  one. See the M2.6b entry under Changed.

  **The seed permutation is a connected depth-first walk over adjacent-layer
  edges**, not the roster order the placeholder uses. It is recorded here as
  well as in the docs because M3.6 warm starts from exactly it and the stage
  that used to define the answer will not exist by then. The roster is walked in
  its own order, each unvisited node starts a walk that may only step along an
  edge whose endpoints sit in adjacent layers, in either direction, neighbours
  come in `outEdges` order and then `inEdges` order, and a node no such edge
  reaches is appended when the outer loop arrives at it.

  Measured against the alternatives, crossings after 8 sweeps: roster order
  3,943 on the 1k corpus and 54,744 on the 10k, this walk 3,605 and 35,114, a
  walk over ALL edges 3,459 and 38,152. The all-edges walk was the expected
  winner, on the theory that the seed is the only place a long edge can
  influence a stage that cannot otherwise see one, and it loses the corpus that
  counts. The adjacent-layer rule would also coincide with it once every long
  edge is split, so it is the behaviour this stage will have anyway. (The edges
  are split and the chains are read here now, so the two rules do coincide, which
  is the argument coming true. The three counts above are pre-M2.2c AND
  pre-consumption and were never refreshed: over the drawing this stage sees
  today it reaches 8,586,890 crossings on the 10k at its own defaults, which is
  `test/layout.order.test.ts`'s pin, counted over 214,222 segments rather than
  the 10,528 edges these three were counted over.)

  **What a crossing is counted between**, which is the honest limit of this
  release. Only two segments joining the same pair of ADJACENT layers can cross,
  so an edge spanning more than one rank is invisible to the counter and to the
  sweeps alike, and so is a self loop. Under the default ranker that is 1,324 of
  the 1k corpus's 4,000 edges (33.1%) and 10,528 of the 10k's 40,000 (26.3%);
  the longest edge spans 78 and 201 ranks. M2.4b's chains make every edge that
  spans more than one rank span exactly one, which takes that share to 100% on
  any graph without self loops, both benchmark corpora included, without a line
  changing here.

  `maxSweeps` defaults to 8: the 10k corpus goes 94,991 at the seed, 50,735 at
  2, 40,217 at 4, 35,114 at 8 and 32,503 at 16, costing about 5.5ms, 9.5ms,
  13.5ms, 21ms and 38ms. Sixteen sweeps buy another 7% of what is left for
  something under double the time. (**The default is 4 as of M2.6c.** These
  five counts are this file's copy of that curve, kept because the curve over
  the drawing the stage sees today is a different shape: flat from three sweeps
  rather than still falling at sixteen.) It takes a non-negative INTEGER and rejects
  everything else, including `Number.POSITIVE_INFINITY`, with an
  `InvalidConfigError` thrown at the call that names the budget; there is no
  optimality condition here for an unbounded run to converge to.
  `InvalidConfigError` is the member of this package's error family that means
  "the caller handed in nonsense", so it is the one a bad budget gets; the rule
  that an out-of-range value is a `RangeError` naming the field is scoped to
  `@prnt/dagr-render` and does not reach here. The stage scores the layering after
  every sweep and returns the BEST one seen rather than the last, because the
  sweeps are not monotone, so a larger budget is a weakly better answer rather
  than a different one.

  `initialOrder` is a previous run's layers to start from, a hint and never a
  permutation taken on trust, on the same terms as `initialRanks` on the simplex
  ranker: unusable entries are dropped one at a time and nothing it can say
  produces an invalid layering. An id keys by its index WITHIN ITS OWN HINT
  LAYER, so the hint constrains relative order and never absolute index, and an
  id it does not name keeps the index the seed walk gave it rather than being
  swept to one end. As with `initialRanks`, nothing exported today produces one
  for you to pass, because a `LayoutResult` holds coordinates and not layers; it
  is here so that M3's engine does not need the stage rebuilt around it.

  **It is not the default, and the reason is a benchmark rather than the
  algorithm.** It costs about 21ms on the 10k corpus against a committed
  `pipeline > 10k` baseline of 30.15ms and a gate tolerance of 10%, so switching
  the default today fails the bench gate; the baseline refresh that would absorb
  it is owed already and recaptures every entry at once, so it wants a quiet
  machine. M2.6's transpose pass improves this same stage, so the default flips
  once, after both, with one rebaseline instead of two. That is also the
  precedent M2.3 set: a real stage is exported by name whether or not it is the
  default.

  **The paragraph above was superseded by M2.6b**, which is the flip it
  describes waiting for: the transpose pass landed with M2.6, the baseline was
  recaptured wholesale in the same change as the flip, and the default is now
  `barycenter-order`. It is left here because it is the reasoning that made the
  stage ship without the default, and because the last sentence of it, the
  export rule, is still exactly true. See the M2.6b entry under Changed.

- `networkSimplexRankStage` and `networkSimplexRank(options)`, exported, plus
  the `NetworkSimplexOptions` type. A second real rank stage: it is not a
  placeholder waiting for an algorithm, it is a different algorithm with a
  different objective, so a caller has to be able to say which one it wants.
  `defaultStages.rank` is unchanged and is still `longest-path-rank`. (M2.3)

  It minimises the TOTAL EDGE LENGTH, the sum over the acyclic view's edges of
  how many ranks each crosses, which minus the edge count is exactly how many
  dummy nodes M2.4b will mint. On the 1k benchmark corpus that is 40,430
  dummies down to 17,285, a 57% cut, in about 20ms; on the 10k corpus
  1,414,263 down to 423,426 inside the default budget.

  **The figures in the paragraph above were superseded by M2.2b**, all of them
  and not only the dummy counts, because M2.2b changed the acyclic view both
  rank stages rank. They are left here because they are what this stage was
  measured at when it landed. As of M2.2b a caller got 22,726 down to 15,713
  on the 1k, a 31% cut rather than 57%, in about 28ms rather than about 20ms,
  and 1,359,680 down to 268,589 on the 10k. See the M2.2b entry under Changed
  for why the percentage fell while nothing about this stage got worse.

  **And superseded again by M2.2c**, for the same reason in the same direction.
  What a caller gets today: 14,746 down to 10,660 on the 1k, a 28% cut, and
  174,222 down to 105,975 on the 10k inside the default budget. See the M2.2c
  entry under Changed.

  **None of that saving is collectable, and M2.4b did not change that.** The
  paragraph that stood here said the counts were a cost nobody was paying
  because no stage minted a dummy. Half of that expired: `longest-path-rank`
  splits long edges as of M2.4b and pays the 174,222. The other half did not.
  M2.4b put the splitter in `longest-path-rank` only, so `network-simplex-rank`
  still declares nothing and `virtualNodes` still comes back empty from it, and
  switching today still buys a rank stage that costs several times more (about
  28ms against a few milliseconds on the 1k corpus, seconds against tens of
  milliseconds on the 10k one) and saves no dummy nodes, because it mints none
  to save. It also means a run that selects it gets multi-rank edges reaching
  the later stages, which is the thing M2.4b exists to prevent. Sharing the
  splitter between the two rankers is what makes the 105,975 real, and it is
  named in M2.4b's ROADMAP entry as the gap that milestone left open.

  **M2.4c SHARED THE SPLITTER, so the paragraph above has expired in full.**
  This stage declares chains like the other one, the 10,660 and the 105,975 are
  what its `virtualNodes` holds rather than what a splitter over its ranking
  would hold, and no run gets a multi-rank edge past the ranker any more. What
  survives of that paragraph is the cost: switching still buys a rank stage that
  costs several times more, and still risks a taller drawing. See the M2.4c
  entry under Changed.

  **It cannot make a drawing shorter and it can make one taller**, because
  minimum total edge length and minimum height are different objectives and
  `longest-path-rank` already achieves the second exactly. Six nodes are enough
  to trade a rank of height for a unit of length. Anyone picking a ranker on
  the dummy-node number should read the height paragraph in
  `docs/docs/layout.md` before switching.

  Two options, both of which exist for M3 rather than for today.
  `maxIterations` bounds the pivots at 20,000 by default, and whatever stops a
  run the ranking it returns is feasible and never worse than the one it
  started from. It takes a non-negative INTEGER, or
  `Number.POSITIVE_INFINITY`, which means no budget at all: run to convergence.
  A pivot count has no fractional form, so `2.5` and `0.5` are an
  `InvalidConfigError`, thrown at the call that names the budget rather than at
  the run.

  `initialRanks` is a previous ranking to warm start from, which the ranking LP
  being degenerate is what makes necessary: without it a one-edge patch can
  move the solver to a different optimum of equal cost and churn ranks across a
  region that did not change. A supplied ranking is a hint and is repaired into
  feasibility before use, so it cannot make a result infeasible, and it can
  only choose between optima AS LONG AS THE BUDGET HOLDS: a run cut short by
  its budget can come back with more total edge length than a cold run cut
  short at the same point. Note also that nothing exported today produces a
  ranking for you to pass, because a `LayoutResult` holds coordinates and not
  ranks; the option is here so that M3's engine, which will have one, does not
  need the ranker rebuilt around it.

- `longestPathRankStage`, exported. The default ranker, now nameable. Nothing
  about the stage changed and a run with no `rank` override still gets it; what
  changed is that a call site wanting MINIMUM HEIGHT can say which algorithm it
  means instead of relying on which one happens to be the default. That makes
  the export rule "every real stage is exported by name, no placeholder is",
  which is the version that survives M2.5, M2.7 and M2.8 replacing the other
  three. The placeholders (`insertion-order`, `grid-position`,
  `straight-route`) are still reachable only through `defaultStages`, because a
  placeholder's name is a name to delete tomorrow. (M2.3)

  **`insertion-order` left that list at M2.6b** and is now reachable through
  nothing, because `defaultStages.order` points at `barycenter-order` and the
  older stage was neither exported nor deleted. This one is called out where
  the other superseded paragraphs are merely marked, since it is the claim a
  reader is most likely to act on and fail. See the M2.6b entry under Changed
  for why it survives at all.

  **`straight-route` left that list at M2.8** and left it the other way, by
  being deleted rather than kept, since nothing measured against it. The list
  above is now one item long: `grid-position`. The rule this paragraph states
  has now been asked all three of the questions it was written against and
  changed for none of them: `barycenter-order` was exported a milestone before
  it took the default, `brandes-koepf-position` is real and still has no public
  name because no run should choose it, and `polyline-route` was exported on
  arrival because it took the default at once. M2.7 is the one this paragraph
  guessed wrong about, having assumed it would replace `grid-position`.

- `RankOutput`, `OrderOutput`, `PositionOutput` and `RouteOutput`, exported as
  types. Each is what one stage contributes, and it is what that stage's `run`
  now returns. See the Changed entry below. (M2.4a)

- `RankOutput.virtualChains`, optional, and `RankedState.virtualChains`, which
  the runner derives from it. A `ReadonlyMap<EdgeId, readonly NodeId[]>`: the
  chain of declared ids a rank stage split a long edge into, keyed by the
  caller's own edge id. It was declared here and filled one milestone later, by
  M2.4b's chains (see Changed), exactly as `reversedEdges` and `virtualNodes`
  each were. It exists because M2.4b's router has to rejoin a chain into one
  polyline keyed by the edge it serves, and without the chain recorded the only
  recourse is parsing a dummy id back apart,
  which is ambiguous (an `EdgeId` is a caller-supplied string), couples the
  ranker and the router through a string format, and promotes the id format to
  load-bearing public contract when the M3 requirement only pins the id's value.

  **A chain is listed source to target as the CALLER authored them**, the same
  direction `RoutedEdge.points` runs and for the same reason: a router working
  from the ranked direction naturally walks its chain backwards, and nothing
  downstream notices until an arrowhead lands on the wrong end. So the rank
  check is that a chain's ranks are strictly MONOTONIC, increasing for a normal
  edge and decreasing for one in `reversedEdges`, and lie strictly between the
  two endpoint ranks. "Strictly increasing" reads fine and is wrong for every
  reversed edge.

  This is knowingly the same bet that cost this release its breaking change, and
  it is worth saying so rather than leaving a reader to notice. `virtualNodes`
  was also a slot declared ahead of its milestone, and M2.4a is here partly
  because the shape guessed for it turned out wrong once a real stage needed it.
  The direction rule above is a genuine semantic commitment made before any
  algorithm has had to satisfy it, and a real router meeting a self loop chain
  or a chain sharing a rank may yet revise it. It is taken anyway because the
  alternative is not "decide later": it is a router recovering a chain by
  parsing dummy ids, which fixes the id FORMAT as public contract instead of
  just the id's value, and a format is far harder to revise than a field. A
  wrong field is one more breaking change to a package with no published
  consumers; a wrong format is every third-party ranker and router at once.
  (M2.4a review)

- `InternalLayoutError`, exported, `code: 'INTERNAL'`. The pipeline's own
  invariant failures were bare `Error`s, outside the family the docs promise one
  `instanceof` check covers; every one of them is now this. It is always a bug
  in this package, never in the caller and never in a caller-supplied stage,
  which is why it is not a `StageContractError`: that class names a stage.
  (M2.2 review)

### Changed

- **Every route now starts and finishes on a node box's BORDER rather than at
  its centre, so every default run comes back with different edge coordinates
  and no type changed to warn anyone.** This is the whole of what M2.8 moved.
  Two nodes stacked at the defaults, 100 by 40 boxes with a `rankSep` of 50,
  used to route as `[{0, 20}, {0, 110}]`, the two centres, and now route as
  `[{0, 40}, {0, 90}]`, the 50 units of clear air between them. An arrowhead
  drawn at the last point used to land underneath the target. (M2.8)

  **Nothing between the ends moved, exactly.** Every interior point is still the
  coordinate of a dummy on the edge's chain, byte for byte what `straight-route`
  produced, and every route still has the same number of points as before.
  `test/layout.route.test.ts` keeps the old router as `centreToCentreRouteStage`
  and pins the two against each other over nine graphs, the two benchmark
  corpora, the six golden graphs and `dense-1200` again at varied box widths,
  rather than asserting a remembered figure: 14,746 interior points on the 1k
  and 174,222 on the 10k, none of them differing.

  **Node coordinates and `bounds` did not move either**, which they could not:
  an attachment slides along a segment the router already had and lands on a
  border inside a box the hull already contained. The full-result capture in
  `test/layout.result.test.ts` is the witness, and only its `edges` needed
  recapturing.

  **What it is worth**, across those nine graphs, is between 0.6% and 5.9% off
  the total length of the drawing's polylines, and every unit of it was ink
  drawn underneath a node box. The saving is at most half a box diagonal per
  end, 53.85 at the default box, so a drawing of long thin rows saves a smaller
  share of a much larger number: the 10k corpus saves 3,965,122 of 632,523,805
  and `tall-600` saves 162,181 of 2,740,824.

  **Routes are monotone in the rank axis**, in the weak form stated on
  `polylineRouteStage`: reading a route source to target, `y` never moves
  against the direction the route runs as a whole. That is not a new property of
  the drawing, since `y` is the position stage's answer and the points were
  already monotone before M2.8; what is new is that it is stated and checked,
  over both corpora, all six golden graphs and both position stages. The runner
  does not check it, deliberately, because a caller may supply a position stage
  that stacks ranks any way it likes.

  **An attachment is held back by two caps** and they bound different distances:
  half of the segment it walks along, which keeps the two ends of a bendless
  route from crossing each other, and half the way to the edge's other ENDPOINT,
  which on a chained edge is a different distance and is what keeps the runner's
  route-direction check satisfiable. Neither binds at the default box size, and
  both bind where a box is large against the gap it has to cross, which an
  ordinary graph with one wide node in it reaches. Without the second,
  `layout()` throws a `StageContractError` on four nodes at the default config
  with one box 2000 wide. That is a caller-visible throw on legal input, so it
  is here rather than only in the ROADMAP.

  **A self loop and two parallel edges spanning one rank are unchanged**, and
  that is the `edgeSep` entry above rather than an oversight.

- **`straight-route` is gone.** It was never exported, so no caller can have
  named it, and nothing measured against it: the precedent is M2.2 deleting
  `singleRankStage` rather than M2.6b keeping `insertion-order`. Its behaviour
  is preserved where it was still worth having, as
  `centreToCentreRouteStage` in `test/layout.route.test.ts`, which is what makes
  the before-and-after above a measurement rather than a memory. (M2.8)

- **`network-simplex-rank` now splits long edges into dummy chains, so a caller
  who selects it gets a different drawing, with no type change to warn them.**
  The splitter M2.4b put inside `longest-path-rank` moved to `src/chains.ts` and
  both rank stages call it. What a caller selecting `networkSimplexRankStage` or
  `networkSimplexRank(options)` sees: `virtualNodes` and `virtualChains` come
  back filled where they were omitted, an edge spanning `n` ranks routes as
  `n + 1` points instead of two, the rows those dummies join are wider,
  `bounds` may be larger, and a graph holding a node id in the reserved
  `#dummy:` namespace now throws a `StageContractError` naming
  `network-simplex-rank` where it used to lay out. That last one is a throw on
  input this ranker used to accept, and it is the same throw
  `longest-path-rank` has raised since M2.4b: the namespace is reserved, not
  unforgeable, and the fix is to rename the node. A run that never overrides
  `rank` is untouched, since `defaultStages.rank` is `longest-path-rank` and
  always has been. (M2.4c)

  **This is a hole closed rather than a feature added.** A chainless ranking is
  legal by design, so no contract check fired: selecting the other ranker
  quietly bought multi-rank edges reaching the order stage, the position stage
  and the router, which is the one thing M2.4b exists to prevent. The test that
  pinned the gap named itself as the one to delete when this landed, and it is
  deleted.

  **What it mints**, naming the ranker and the budget beside every figure per
  M2.2b: 10,660 dummies on the 1k benchmark corpus and 105,975 on the 10k, both
  inside the default 20,000-pivot budget, against `longest-path-rank`'s 14,746
  and 174,222 on the same two. Cuts of 28% and 39%, which this file has quoted
  since M2.3 as what a splitter over this ranking WOULD mint. They are now what
  the roster holds. Both pairs are pinned in `test/layout.chains.test.ts`.

  **Nothing the default pipeline produces moved**, and that is checked rather
  than assumed: no golden file, no pinned crossing count and no committed
  benchmark entry changed, because `longest-path-rank` calls the same splitter
  it always had and its output is byte-identical. The one difference inside the
  shared code is that it now walks the OCCUPIED ranks between an edge's
  endpoints rather than the integers, which is how the runner's completeness
  rule is phrased. Neither shipping ranker leaves a gap in its ranks, so the two
  walks agree on every graph in the suite; the difference is pinned directly
  against the splitter, over a ranking with a gap in it.

- **Both order-stage budgets changed, so `barycenterOrder()` and
  `barycenterOrderStage` return different layers than they did, with no type
  change to warn a caller.** `maxSweeps` goes from 8 to 4 and
  `maxTransposePasses` from 8 to 16. This is the category this file exists for,
  and it is the re-derivation M2.6 and M2.6b both recorded as owed once M2.4b
  made every edge visible to the counter. (M2.6c)

  **What it buys, on both axes at once.** On the 10k benchmark corpus the stage
  reaches 8,586,890 crossings where the pair it replaces reached 8,748,361, and
  on the 1k 185,028 against 194,289: 1.85% and 4.77% fewer. All six graphs of
  the golden regression corpus are lower too. And it is FASTER: min of 8
  interleaved runs gives 8.1% on the 10k and 21.1% on the 1k, against 6.1% and
  20.4% predicted from the sweep and pass costs. Three earlier runs on a busier
  machine read 4.0%, 7.1% and 7.7% on the 10k, so take 4% to 8% as the honest
  range there.

  **Why the two stopped being equal**, which the old pair being 8 and 8 was
  always careful to call a coincidence. The sweep curve floors after ONE sweep
  on the 10k and three on the 1k, so sweeps 5 through 8 were buying nothing at
  all; the transpose curve has no knee anywhere, its marginal rate falling by a
  fifth per doubling early and a third by the end, smoothly and for hundreds of
  passes. A sweep costs 5 to 6 passes of the pass's time. So the budget moves
  from the sweeps to the pass, and the cap stops at 16 because that is the last
  value that leaves the whole stage faster than before on both corpora rather
  than only on one.

  **The knee the old cap was chosen at is gone, and so is the fixed point it
  was measured against.** The pass now runs 675 times on the 10k and 187 on the
  1k before it finds no improving swap, where the figures on record were 60 and
  19, so a cap of 200 stops the 10k two thirds of the way. What the old table
  got right is the prediction it carried: it forecast the saving collapsing to
  "1.4% at a cap of 4" once every edge became visible, and a cap of 4 measures
  1.38%.

  **The tie rule was owed one too, and M2.6d paid it without changing
  anything.** It had been chosen on the same pre-chain drawing as the cap and
  M2.6c did not re-run it. Re-run at these budgets over the segment population,
  taking zero-delta swaps still wins on both corpora and all six golden graphs,
  so no count in this entry moves and there is no migration to describe. The
  figures are in `barycenterOrder`'s docstring and the 1k and 10k columns are
  pinned in `test/layout.transpose.test.ts`. (M2.6d)

  **To keep the layers you had**, name both budgets:
  `barycenterOrder({ maxSweeps: 8, maxTransposePasses: 8 })` reproduces exactly
  what `barycenterOrderStage` returned before this entry. Nothing about the
  stage other than the two numbers changed, so that is the whole of the
  migration, and it is worth saying because no type change warns a caller who
  never named a budget.

- **`order-crossings.golden.json` is now scored over the drawing's segments**,
  not over the graph's own adjacent-layer edges. From the moment M2.4b's chains
  were consumed the harness ordered each entry over the segments and then
  counted only the edges, which is not a population the stage optimises and
  moves the wrong way when the stage improves. Fixing that alone multiplies
  every count by between 3.5x and 76x, the spread being each graph's long-edge
  share, and the budgets above then move the shipping column down on all six.
  Both causes are attributed separately in the file's own header. (M2.6c)

- **Every long edge is now split into a dummy chain, so long edges route
  differently and a layout can be wider.** The default rank stage splits an edge
  whose endpoints are more than one rank apart into a chain of virtual nodes,
  one per rank strictly between them, and the default route stage rejoins the
  chain into one polyline. No type and no exported name changed. What a caller
  upgrading past this sees is that an edge spanning `n` ranks comes back with
  `n + 1` points instead of two, that a graph with a long edge in it has more
  nodes to place so the rows those dummies join are wider, and that `bounds` may
  be larger (see the entry below). A graph whose every edge is a one-rank hop is
  laid out exactly as before, because nothing is declared and nothing is split.
  (M2.4b)

  **The order stage and the position stage read the chains**, which is what
  makes them worth their cost: an edge with a chain is ordered, counted and
  positioned as the segments it is DRAWN as, one per gap it crosses, rather than
  being dropped whole by an adjacent-layer test. Measured on the 10k benchmark
  corpus, both layerings scored over all 214,222 segments: reading the chains
  gives 8,748,361 crossings against 33,932,556 for ignoring them, a 74% cut, and
  72% on the 1k. The default position stage's total horizontal segment length
  falls 66% on the 10k and 63% on the 1k.

  **Every crossing count this package quotes rose by roughly an order of
  magnitude at the same moment, and none of that is a regression.** The counter
  went from seeing 13,131 of the 10k's 40,000 edges to seeing all 214,222
  segments, so the population grew sixteenfold while the layering over it got
  better. `order-crossings.golden.json` moved between 1.65x and 3.01x per entry
  for exactly this reason, and the only like-for-like comparison in the suite is
  the one in the paragraph above, which scores both layerings on the same
  population. Do not read a count taken before this against a count taken
  after.

  **The one upgrade effect that stops a working program**, and the reason this
  entry is not just cosmetic. A caller who overrode `order` or `position` and
  wrote that stage against `input.graph.nodes()` rather than against the roster
  worked fine before M2.4b, because `defaultStages.rank` never declared a
  virtual node, so the rule and the practice never disagreed where anyone could
  see. From M2.4b, any graph with a long edge in it makes `checkOrdered`
  ("missing from the layers") or `checkPositioned` ("no position was assigned")
  throw a `StageContractError` naming THEIR stage, for a node they have never
  heard of. No type changed, so nothing says a word at compile time, which is
  exactly the category this file exists for. **The roster rule itself has not
  changed**: every stage from the rank boundary on has always been checked over
  the roster (the graph's nodes plus whatever the ranker declared), and what
  changed is that a default run now declares something.

  A dummy is `#dummy:<edgeId>:<index>`, where the index is the dummy's 0-based
  position along its chain counting from the source the CALLER authored, so
  index 0 sits next to `edge.source` for a reversed edge (whose source is at the
  high rank) as much as for a normal one. A pure function of the edge and that
  position, never a counter and never iteration order. That is a requirement of
  M3 rather than a detail: with a counter, adding an unrelated edge renames
  every dummy on a chain, so M3.6's warm start meets nodes it has never seen and
  a long edge jitters between two endpoints that did not move.

  The index rather than the rank, which the ROADMAP suggested "or equivalent",
  because an index is invariant under a uniform rank shift and a rank is not.
  Insert one node upstream and a whole cone moves down a row, renaming every
  dummy in it under the rank scheme while every one of those edges kept its
  shape, and renaming them onto each other: an edge whose dummies were at ranks
  1 and 2 has them at ranks 2 and 3, so the id that named the second bend now
  names the first and a warm start anchors that bend to the wrong previous
  coordinate. The guarantee this buys is narrower than "stable" and is claimed
  narrowly: the id is stable under any edit that does not move the edge's
  endpoints RELATIVE to each other. Endpoints that move relative to each other
  are a real change to the edge's shape, and there the index misanchors by one
  row rather than losing identity outright. (M2.4b review)

  The `#dummy:` prefix is RESERVED, and reserved is not unforgeable: a graph
  that already holds a node with a minted id gets a `StageContractError` naming
  `longest-path-rank`, the colliding id, and the reservation, telling the caller
  to rename their node. The splitter raises it, and the runner's own declaration
  check still covers a third-party ranker that mints ids some other way, so it
  is reported once and the message is about the namespace rather than about a
  built-in stage leaving work undone. A dummy has no size,
  `{ width: 0, height: 0 }`, as dagre's plain long-edge dummy has. A chain is
  listed source to target as the CALLER authored them, so its ranks descend for
  an edge the ranker reversed, and the router needs no reversal bookkeeping to
  walk it.

- **A rank stage that declares an incomplete chain now throws.** New rule at the
  rank boundary: a chain holds exactly one node at every rank the layout
  actually has, strictly between its endpoint ranks. This is the rule M2.4a
  declared the field without, and named as M2.4b's call: a single dummy at rank
  1 on an edge from rank 0 to rank 3 satisfied all five older rules and routed
  across rank 2 with no bend. The error names the first rank that is missing
  rather than reporting a length. It is phrased over the occupied ranks rather
  than as steps of exactly one, because that would assume contiguous integer
  ranks and no order stage in this package does. **The scope is a chain
  that EXISTS**: declaring one stays optional, a third-party ranker that splits
  nothing is still legal, and a declared id that belongs to no chain is still
  legal. What is no longer legal is a chain with a hole in it. (M2.4b)

  Being phrased over the ranks the layout has, it is a property of the whole
  RANKING rather than of one edge, and the two paragraphs above compose into a
  third: a stage that introduces a rank nothing previously occupied, say by
  declaring one unchained dummy at a rank of its own, has to extend every chain
  spanning that rank, including chains it did not mint. That is correct (a layer
  that exists is a layer a long edge crosses unconstrained) and the error names
  the node occupying the missing rank as well as the rank, because that node is
  routinely not on the chain being blamed. (M2.4b review)

- **`bounds` is the hull of the node boxes AND the route points.** It was the
  hull of the node boxes, and the two agreed while every route ran centre to
  centre, because a centre is inside its own box. A route that bends through a
  dummy need not agree: an order stage is free to leave a virtual node at the
  end of a layer and `grid-position` lays a row out left to right, so a
  zero-width dummy at the end of a row sits at that row's right extreme,
  `nodeSep` clear of the last box in it. Whether that bend actually leaves the
  hull depends on the rest of the drawing (at `nodeSep: 0` it lands exactly on
  that box's edge, and a wider row elsewhere can swallow it), but one reachable
  case is enough to make the old claim false. The claim was made true rather
  than softened, in the formulation obstacle detours will need anyway. A
  layout with no chain in it has exactly the bounds it had before, since a
  straight route's endpoints are node centres. (M2.4b)

  **This paragraph attributed the detours to M2.8 and M2.8 brought none.** It
  brought border attachment, which does not exercise the formulation either
  way: an attachment lands ON a box the hull already contains, so only a bend
  can grow the bounds. The last sentence above is now history rather than
  present tense, since a route's endpoints stopped being node centres in M2.8,
  and the bounds of a chainless layout are unchanged by that for the same
  reason. (M2.8)

- **Cycle breaking is now a least-squares vertex order rather than the greedy
  heuristic of Eades, Lin and Smyth, so every graph with a cycle in it ranks
  differently, lays out differently and draws differently, with no type change
  to warn a caller.** `feedbackArcSet` gives every node the height minimising
  the sum over edges of `(height(target) - height(source) - 1)^2`, solves it as
  a Laplacian system by preconditioned conjugate gradient, and reverses the
  edges that run downhill in the result. The component rule M2.2b added is
  unchanged. (M2.2c)

  What it buys, on the two benchmark corpora, as reversed edges / ranks / dummy
  nodes the M2.4b splitter will mint: the 10k corpus goes from
  4,620 / 203 / 1,359,680 to 857 / 160 / 174,222, and the 1k from
  74 / 81 / 22,726 to 40 / 64 / 14,746. Better on all three numbers on both
  corpora, and an 87% cut in the quantity that decides how much of a drawing is
  stand-in nodes. Under `network-simplex-rank` at its default budget the 10k
  figure is 105,975 against the old view's 268,589, so the win does not depend
  on which ranker you select.

  What it costs is time in the rank stage: the call is about 2.3 times the
  greedy one on the 10k corpus. That is deliberate, and the thing it is bought
  against is a cost nobody was paying when this entry was written, because M2.4b
  was unbuilt and no stage minted a dummy. M2.4b has since landed and the entry
  above it is the bill: 174,222 dummies on the 10k rather than the 1,359,680
  this change removed.

  **An acyclic graph is unaffected.** The feedback set is empty either way, so
  the view, the ranks and the drawing are exactly what they were. Everything
  above is about graphs that have a cycle in them.

- **`defaultStages.order` is now `barycenter-order`, so a caller who never
  named an order stage gets different layers, different coordinates and a
  different drawing, with no type change to warn them.** That is the category
  this file exists for, and this is the largest instance of it so far: within a
  layer the horizontal order is now one that has had its crossings reduced,
  where before it was the order the nodes happened to be added to the graph in.
  (M2.6b)

  What the change costs and what it buys, one sentence each. The full default
  pipeline is about 1.8x slower on the 10k benchmark corpus and about 1.6x
  slower on the 1k. The layering it returns has 92.9% fewer adjacent-layer
  crossings on the 10k and 76.7% fewer on the 1k. The four measurements those
  ratios come from are stated once, in the last section of `barycenterOrder`'s
  docstring in `src/order.ts`, and deliberately not copied here: a benchmark
  recapture moves the timings and M2.4b moves all four. M2.4b has since landed
  and its chains are now read by this stage, so all four are owed a
  re-derivation against a pipeline that orders 184,222 nodes and 214,222
  segments on the 10k rather than 10,000 and 13,131. That re-derivation has not
  been done. `order-crossings.golden.json` HAS been recaptured over the drawing
  with the chains in it, which is a different thing: it pins what the stage
  reaches, not what this trade cost and bought.

  Nothing about the stage itself changed and no export moved.
  `barycenterOrderStage` has been exported by name since M2.5 and is the very
  object `defaultStages.order` now holds, so `layout({ graph })` and
  `layout({ graph }, { order: barycenterOrderStage })` do the same thing, and
  the entries under Added that describe the stage still describe it exactly.
  What there is no longer a way to ask for is the old behaviour:
  `insertion-order` is still in the package and still unexported, kept as the
  roster-order reference the ordering tests measure against rather than as a
  stage anyone can select. A run that wants to spend less than the default does
  can turn the transpose pass off with
  `barycenterOrder({ maxTransposePasses: 0 })`, or the sweeps down with
  `maxSweeps`, which is the same lever it always was.

- **Breaking for every custom stage:** `RankStage`, `OrderStage`,
  `PositionStage` and `RouteStage` now return that stage's own contribution
  rather than the whole next record. A stage still READS the record it is
  handed and can still read everything computed upstream of it; the `...State`
  records are still an extends chain and still what a stage names when it types
  its `run` argument. Two of them did change, and each has its own entry below:
  `RankedState` gains a required `virtualChains`, and `RoutedState` is no
  longer exported. What changed is the return type of all four `run` methods.
  Any stage that ends with `{ ...input, ... }` stops compiling until the spread
  is dropped, because each output type declares every field the runner owns,
  and every field contributed upstream of that stage, as `never`. (M2.4a)

  ```ts
  // Before
  const rank: RankStage = {
    name: 'my-rank',
    run(input) {
      const sizes = new Map(input.sizes);
      sizes.set('dummy#1', { width: 1, height: 40 });
      return { ...input, sizes, ranks, reversedEdges, virtualNodes: new Set(['dummy#1']) };
    },
  };

  // After
  const rank: RankStage = {
    name: 'my-rank',
    run(input) {
      return { ranks, reversedEdges, virtualNodes: new Map([['dummy#1', { width: 1, height: 40 }]]) };
    },
  };
  ```

  The other three are a one-line delete each: `{ ...input, layers }` becomes
  `{ layers }`, and likewise for `positions` and `routes`. A stage that wrapped
  a default and adjusted its answer now spreads the OUTPUT (one field) instead
  of the record: `const { positions } = defaultStages.position.run(input)`.

  **How the breakage reaches you, per stage.** Each output type declares the
  fields it will not accept as `never`, so the compiler names the first one it
  meets rather than reporting a bare excess property. A rank stage that spreads
  `PreparedState` is told `graph`, `config` or `sizes` is not assignable to
  `never`; an order stage that spreads `RankedState` gets those plus `ranks`,
  `reversedEdges`, `virtualNodes` and `virtualChains`; a position stage adds
  `layers` to that list and a route stage adds `positions`. This matters because
  TypeScript does **not** excess-property-check a spread. Without the `never`
  fields the four spreads above all compiled, and so did the realistic
  half-migration (fix the line the compiler flags, leave `sizes` in the spread),
  which would have dropped the returned sizes on the floor and produced a
  silently wrong layout instead of a failed build.

  Three things follow, all of them the point of the change. **No stage hands a
  graph back**, so the check that caught one was deleted, and with it the
  `StageContractError` labelled `graph`. Two mechanisms replace it: the `never`
  fields above, and the runner naming every field it takes out of an output, so
  a value that got past the compiler by way of a cast is still never read.
  Neither alone would do, and neither reaches a stage that mutates the live
  graph it was HANDED, which is why "every roster member has a size" is still a
  runtime rule. **A declared virtual node carries its own size**:
  `RankOutput.virtualNodes` is a `ReadonlyMap<NodeId, Size>` where the old
  `RankedState.virtualNodes` was a `ReadonlySet<NodeId>` next to a roster-wide
  `sizes` map the stage had to copy and extend. Declaring without sizing is
  unrepresentable rather than checked, and a ranker can no longer overwrite the
  size the caller's own node was measured at, so the size VALIDATION narrowed to
  the declaration alone, where prepare has not already run. On the read side
  `RankedState.virtualNodes` is still a set, and the runner derives it and the
  roster-wide `sizes` map; the ids go in sorted, so a dummy's index within its
  layer is a function of its id rather than of the order the ranker declared in.
  **`virtualNodes` is optional**: a ranker with nothing to declare omits it,
  where before it had to hand back an empty set.

  No behaviour a caller can observe changed. The same graph laid out with the
  same config returns an identical `LayoutResult`, which the suite pins against
  a result captured from the previous implementation.

- **`RoutedState` is no longer exported from the package.** It stays in the
  pipeline and nothing about it changed; it is simply the one `...State` record
  a caller has nothing to name. The other four are each the parameter type of a
  `run` somebody writes, and `RoutedState` is what the runner builds after the
  last stage and hands to nobody. Import it and the build breaks; there was
  never anything to do with it. (M2.4a review)

- **Breaking for an exhaustive `switch`:** the exported `DagrLayoutErrorCode`
  union gains `'INTERNAL'`. A caller switching over every member without a
  default case stops compiling until they add it. Free today, because nothing is
  published, which is the point of doing it now. (M2.2 review)
- **A route stage that used to pass may now throw.** The runner checks route
  direction at the route boundary: a polyline's first point has to be at least
  as close to its edge's `source` as to its `target`, and its last point at
  least as close to the `target`. A third-party router that emits its points
  target-first for an edge the ranker reversed is rejected with a
  `StageContractError` naming it, where before M2.2 it silently produced
  arrowheads on the wrong end. The check is proximity rather than endpoint
  equality so that it survives M2.8's border attachment and obstacle detours,
  and it is not strict, so a self loop passes. The default router is unaffected.
  (M2.2 review)

- The default rank stage is now `longest-path-rank`. It breaks cycles with a
  greedy feedback arc set (Eades, Lin and Smyth 1993) and ranks by longest path,
  replacing `single-rank`, which put every node on rank 0. **Every layout of a
  graph with more than one rank of structure now returns different coordinates,
  different bounds, and more than one layer.** No type and no exported name
  changed. (M2.2)

- **Cycle breaking now leaves the strongly connected components alone.** An edge
  running backwards in the greedy vertex order is reversed only when its two
  endpoints lie in the same strongly connected component. A backward edge
  between two components lies on no cycle, so no cycle needs it turned round,
  and turning it round only stretched the view. **Layouts of a graph with a
  backward edge whose endpoints lie in different components return different
  coordinates and a smaller `reversedEdges`; a graph whose cycles all sit
  within one component is unaffected.** No type and no exported name changed.
  (M2.2b)

  What it costs and what it buys, measured on both benchmark corpora. The
  drawing gets TALLER and its edges get SHORTER overall: on the 10k corpus the
  acyclic view goes from 154 ranks to 203, a rise of 32%, while the total
  distance its edges travel falls from 1,414,263 rank crossings to 1,359,680, a
  cut of 3.9%; on the 1k corpus it goes from 62 ranks to 81, a rise of 31%,
  while the total falls from 40,430 to 22,726, a cut of 44%. Read the two
  percentages together rather than the 44% alone: this is a trade, and it is a
  much better one on the smaller graph.
  That total is what decides how many stand-in nodes a long edge is split into,
  which is the number a caller feels. Reversals fall too, 6,327 to 4,620 and
  422 to 74. The pass also got faster, 8.5ms median against 11.0ms on the 10k,
  because computing the components replaced the per-vertex arc maps rather than
  running in front of them.

  It moves `network-simplex-rank`'s headline figures, and NOT because that
  stage changed: its input is better, so it has less left to win. Read the two
  entries together, and note that every figure in this paragraph was itself
  superseded by M2.2c, whose entry above has the current ones; "the new view"
  below means M2.2b's view, which is no longer the one that ships. Over that
  view the 1k corpus is 22,726 dummies down to
  15,713 at the default budget, a 31% cut where the entry above says 57%, and
  the 10k corpus is 1,359,680 down to 268,589, an 80% cut where the entry above
  says 70%. At 200,000 pivots the 10k reaches 226,676, which is 0.8% above what
  the old view reached at the same budget: the old view had more of its gain
  still ahead of it, and quoting a simplex figure without its pivot budget
  hides exactly that.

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

### Notes

- **M3.10a changed no code here, and what landed is the measurement**, the same
  shape as the M3.3 note below.
  `test/layout.sequence.golden.test.ts` runs six scripted sessions of edits
  through the engine, one patch at a time, under three configurations that
  differ only in what a stage is allowed to have seen: nothing, the previous
  layering, or everything the pipeline reads a previous run for. The pairs it
  reaches are committed in `test/sequence-stability.golden.json` and asserted
  exactly, so a change that degrades stability arrives as a diff.

  **What the warm start costs a consumer, over a session rather than a patch.**
  Mean crossings rise 3.1% to 13.8% against a cold relayout on four of the five
  sessions that change the graph, and fall 0.3% on the fifth. Over a single
  patch M3.6 measured that same trade at no worse than 1.59%, so the cost
  compounds and the one-patch figure understated it by up to nine times. What it
  buys is 4.1x to 38.4x less movement per patch, and order churn of exactly zero
  on every session and every step: two nodes that shared a rank keep their
  relative order, always. Both halves of that trade are on the docs site's
  incremental layout page.

  **An edit and its exact undo do not return the drawing to where it started.**
  A balanced add-and-remove cycle leaves the graph identical, and the cold and
  warm-order configurations redraw it identically too. The engine does not: at
  one cycle of eight the held reversed set gains an edge and keeps it, and the
  ranking that follows mints ten more dummy nodes. That is M3.7a's retention
  rule working rather than state leaking, it settles rather than ratcheting, and
  nothing had measured its price before. Nothing is retained for a node the
  graph no longer holds, which is asserted separately.

- M3.3 changed no code here. `relayout` already took a patch of any length, so
  `graph.batch` from `@prnt/dagr-graph` needed nothing widened: a batch arrives as one
  patch and relays out once. What landed in this package is the measurement that
  decided it, in `test/layout.relayout.test.ts`: a node added and then wired up
  is reported at two positions unbatched, the first of which it does not keep,
  and at one batched. `graph.batch` is the recommended shape for a multi-step
  edit and the docs page says so.

- `@prnt/dagr-graph` is a peer dependency, not a regular one. Its `#private` fields
  make `Graph` nominally typed, so two copies in a tree are not interchangeable.
