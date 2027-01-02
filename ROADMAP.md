# Roadmap

Dagr ships one merge-worthy increment per day: tests, implementation, and docs
in one PR. Implementation uses TDD and ships its docs with the feature. Every
PR requires the full local gate and concluded green CI in AGENTS.md, including
the machine-matched benchmark gate.

This file owns milestone scope, priority and evidence summaries. Dispatch's
Dagr project board owns execution tasks, acceptance criteria, assignments,
blockers and PR links. Link a task to its milestone rather than maintaining a
second implementation queue. Update this file in the implementation PR and
keep the board current during the run; mark a task done only after verified
merge. Before merge, check main and the board and record the actual successor.
Every execution task names its milestone ID (for example M4.10 or R1); a
new slice keeps that milestone ID and gets its own Dispatch task ID. The
implementation PR links its Dispatch task and evidence. After verified merge,
attach the merged PR to that task, mark it done, and link the existing or newly
created successor task in the completed task and handoff. Refresh this file
only when scope, priority, outcome or the active milestone task changes. An
unfinished slice does not become a new competing checklist here. New report
implementation keeps its dedicated scheduling and dependencies; existing PR
delivery follows the daily-owner model below.
The working record and historical decisions live in
[specs/roadmap-notes.md](specs/roadmap-notes.md) under the same milestone IDs.

## Direction and delivery update (2026-11-07 maintainer request)

Dagr is becoming a general data visualization toolkit, retaining graph/layout
stability and animated rendering as strengths. Graph owns identity and patches;
layout owns geometry; renderer owns drawing and motion; React binds them;
Explorer adds graph reading/navigation; VDSL adapts consumer-defined node and
connection types. The published chart package supports bar and line charts with
GPU or SVG rendering. It is installed separately from the umbrella. No additional visualization families are promised.

One scheduled daily owner resumes eligible existing PRs across tracks before
new feature work, including existing R1 report-format delivery. New R-track
implementation keeps its dedicated scheduling and dependencies. Renderer and
review/delivery recovery jobs are unscheduled specialists available on demand.
Never preempt a live owner or retry an unchanged blocked head without a concrete
changed condition. Required gates and merge safeguards remain in AGENTS.md.

Weekly process research covers agentic development, OSS and data visualization,
checking prior experiments and proposing bounded evaluations. Research does not
automatically create implementation tasks or reprioritize this roadmap. The
mobile, skill and consumer-readiness sequence below, measured renderer limits,
completed milestones and deliberately deferred work remain in force.

## Priority refresh (2026-10-29 maintainer request)

The next product work is mobile usability, portable skill distribution, then
external-consumer library readiness. This ordering supersedes the scheduling
language below, while retaining the graph/renderer strengths and measured limits.
Released correctness/install regressions still preempt feature work. Dispatch
owns execution criteria and blockers; the following is the milestone order,
not a second implementation queue.

| Priority | Milestone / board task | Delivery condition |
| --- | --- | --- |
| P0 | Benchmark gate reliability, `tsk_1048e2545110` | Resolve the existing measurement blocker without weakening the gate; green CI alone does not permit merge. |
| P1 | M5.8a shared pinch, `tsk_98c8dffe7bda` | Merged in PR #175: one `createPinchGesture` in renderer core, used by DagrCanvas and Explorer. M5.7b mobile reading merged in PR #171. M5.8b's slices merged: its shared visible-frame geometry in PR #198, DagrCanvas inset framing in PR #200, Explorer's visual-viewport observation in PR #199, DagrCanvas visual-viewport observation in PR #201, a DagrCanvas flight under way retargeting when its frame changes in PR #202, and a headless Chromium check of both surfaces under page scroll, pinch-zoom, a shorter layout viewport and emulated zoom in PR #203. Safe areas are deferred until a consumer needs them. M5.8c's emulated input corpus merged in PRs #204 to #210, with docs in PR #211 and a drag-then-pinch row in PR #214. Both still lack real-device evidence (iOS Safari, Android Chrome, software keyboard, safe areas, screen reader, phone GPU memory and frame budgets), which needs a phone or device lab, and WebKit evidence beyond Explorer's reading flow, which passed on macOS on 2026-12-11, and both surfaces' keyboard and reduced-motion rows and Explorer's first-tap and controlled-selection rows, which passed there on 2026-12-12, as did a DagrCanvas tap; DagrCanvas's six pixel-ratio budget rows passed there on 2026-12-16 (drawing buffer only; heap and gesture `n/a`), and both surfaces' page-scroll and shorter-layout-viewport visible-frame rows on 2026-12-17. WebKit has no pinch, pan or swipe for either surface, which Playwright cannot send to it. |
| P1 | M5.8b viewport/occlusion, `tsk_e55c78e6012c`; M5.8c mobile conformance, `tsk_7656d37da9de` | Follow the shared input foundation with usable visible-area handling and cross-surface evidence, including explicitly unverified real-device cases. |
| P1 | M5.7c shared-state outline, `tsk_17e1212b51f0` | Follow M5.7b with a readable alternative using the same selection, query, details and content. Slice 1 (PR #213) adds the `ExplorerOutline` part; slice 2 (merged in PR #216) adds the map or outline choice in `DagrExplorer`, keeping state, camera and focus across the switch. Outline items carry the map's node names, including a host's `nodeAriaLabel`, and a focus or selection move re-renders only the items it changes; a hidden outline keeps its scroll position across a switch, and the drawer keeps its scroll and focused control; the learning skill describes the outline and docked details for versions after 0.1.4; virtualization is declined for this increment after [browser scaling measurements](bench/browser/outline-scaling.md), preserving full-list content and semantics. |
| P1 | M5.7d-1 portable skill installation, `tsk_a05bb1f08658` | Verified and merged in PR #192: local and pinned-Git installation plus first use outside this workspace. Preserve the documented recipe and evidence. |
| P2 | M5.9 consumer readiness, `tsk_0d0a71099683` | Exercise packed mobile APIs in external consumers, document support evidence and prepare a release handoff. Publication remains human-gated. PR #197 adds packed React 18/19 Explorer consumers (SSR, hydration, cleanup, core pinch and visible frame) to `verify:tools` and the [release handoff](packaging/consumer-readiness.md). Real-device rows stay unverified with M5.8b/c. |
| P2 | M5.7d-2 authoring evaluation, `tsk_1b6fb4253f02` | Evaluate three authoring briefs after the install path is verified; this broader study does not block skill distribution. |

M5.8 keeps pure geometry/input in the three-free core, browser adapters at the
surface boundary, and reading/docking policy in Explorer. Mobile does not imply
a new renderer. Real iOS/Android keyboard, safe-area and accessibility evidence
must remain distinct from desktop touch emulation. Existing report-track work
retains its dedicated scheduling; it does not become a dependency for these
library tasks. Native Explorer rendering, speculative editing/compound features
and further all-moving 10k optimization stay behind this product sequence unless
a concrete correctness issue changes priority. Preserve their existing evidence
and PRs rather than treating deferred work as complete.

## Direction update (2026-10-26 UTC)

The maintainer asked to develop Explorer as a visual learning tool, with
consistent agent-authored rich graphs and mobile support as a library
capability. This adds the [learning and mobile track](#explorer-learning-and-mobile-track)
alongside the renderer evidence goals, rather than waiting for the all-moving
10k target before repairing phone reading. M5.7b's mobile map repair merged in
PR #171, so M5.7c is the next Explorer slice. The renderer queue below retains its internal order and the report
track keeps its separate scheduling. New learning work does not imply
that compound layout, audio or an additional rendering backend is required.

## Status (2026-10-17 UTC)

This historical baseline is broadened by the 2026-11-07 direction above.
The release and renderer evidence below includes subsequent updates.

On 2026-10-17 the maintainer chose dagr's lead identity: the GPU renderer for
big directed graphs that animate as they change. The renderer queue below proves
the WebGPU renderer first within that track. A [daily report track](#daily-report-track) of this
repository's own activity runs in parallel, never ahead of the queue.

The published npm packages use `@prnt/dagr-*`, with the
`@prnt/dagr` umbrella. All eight packages are published at **0.2.0**, under both `latest` and `next`. `@prnt/dagr-explorer` (M5.6, new in 0.1.3) is also exposed by
the umbrella as `@prnt/dagr/explorer`; 0.1.4 makes its camera frame the part
of the graph the open drawer leaves uncovered. `three` is an optional peer, so
an explorer site does not install it. Earlier releases added generic node-group
boundaries, content-derived camera limits, and routed, smooth, and orthogonal
edge styles. The generic System Atlas demonstrates rich VDSL nodes, search, and
focus.

Shared click-versus-pan and controlled selection now ship from the React package
through a caller-supplied, displayed-revision hit provider, and `DagrCanvas`
now supplies exact CPU node hits (M5.2b, released in 0.1.3) with opt-in navigation,
camera flights and zoom-tiered node rendering. CPU edge hits ship in
0.2.0; port hits remain planned. Edge styles
still change geometry without obstacle avoidance. Visual
groups are annotations, not compound layout or enforced boundaries. GPU
picking is `Renderer.pickNode` (released in 0.2.0), which `DagrCanvas` uses only
behind an opt-in `hitTesting="gpu"`, priced on two devices (AMD RDNA 2 and Apple M4,
Chrome 156, WebGPU) and off by default. Do not mark
M5.2 or M7 complete based on the shared contract or demos.

M5.4a gates the tarballs with `publint`, `arethetypeswrong`, and a scratch
install outside the workspace. M5.4b now includes the `onLayout` continuity
signal and external consumer checks for the seven graph/Explorer public packages. Publication
uses `pnpm` so workspace dependency ranges resolve to released versions.

Over the six-session corpus (M3.10a), the incremental path moves 4.1x to
38.4x less of the drawing per patch than a cold run, with order churn at
exactly zero, for 3.1% to 13.8% in crossings. Brandes-Koepf positioning is
implemented and tested but unexported; `gridPositionStage` remains the
default, with the reason in `packages/layout/src/index.ts`.

M5.3b closed the gap this list opened with for three sessions: the flagship
stability claim is now illustrated on the site that makes it. `/demos/living`
edits a 32-node pipeline in front of a visitor, one `graph.batch` per edit, and
counts off the `LayoutDelta` what moved and what did not, beside a drawing in
which the unmoved nodes visibly do not move. It is an illustration of M3.10a's
corpus rather than a second measurement of it.

Publication is no longer the reason to defer M3.8b and M3.9b. M4.10a supplies
current profiling evidence before choosing the next layout fast path.

## Next jobs, in priority order

Choose the first ready, unfinished slice below, not the first unchecked box in
milestone order. Check main and open PRs before claiming work. Correctness or
install regressions in a released API preempt this queue. A missing WebGPU
adapter blocks claims about that backend, not backend-independent interaction.

Stage 1 proves the renderer; stage 2 makes it usable as a product. The
maintainer-directed M5.7 track has its own ordered tasks below. Correctness and
install regressions preempt both tracks; the next Explorer slice is M5.7c and
can ship independently of the renderer performance target. Jobs select the
first eligible Dispatch task in the chosen track, checking claims and open
PRs rather than treating every unchecked milestone as ready.

| Order | Task | Concrete outcome and exit check |
| --- | --- | --- |
| 1 | **WebGPU adapter in the loop** (stage 1, done 2026-10-17: Apple M4, Chrome 155, `renderer.backend` is `webgpu`; see `bench/browser/README.md`; since 2026-10-26 the frame profile also fails on a software fallback adapter, through which `renderer.backend` also reads `webgpu`, and which is the only adapter inside a WSL2 machine; since 2026-11-17 UTC it also fails when a row's canvas presents nothing, as a hardware adapter does in a Chrome in Windows session 0 while `renderer.backend` still reads `webgpu`; also since 2026-10-26 that machine reaches its GPU through the Windows side's Chrome, `bench/browser/windows-chrome.mjs` and `DAGR_CDP`: AMD RDNA 2, Chrome 156, `renderer.backend` `webgpu`, not a fallback adapter) | Probe at execution time and record what `renderer.backend` reports, on which machine and browser, headed or headless, and with which flags. A WebGL2 fallback is never recorded as a WebGPU result. If no adapter comes up, record what was tried and make the next attempt reproducible. |
| 2 | **M4.9b: backend parity** (stage 1, done 2026-10-17: byte-identical on the probe scene, Apple M4, Chrome 155; see the M4.9b entry; since 2026-10-26 the parity check also fails on a software fallback adapter, which it previously passed, and passes on a second GPU, AMD RDNA 2 in Chrome 156, where 4 edge-band pixels differ by 1) | The same TSL drawn through WebGPU and WebGL2 on one machine, compared by screenshot, with the tolerance derived from the antialiasing ramp. A committed parity check that both backends pass; the M4.9b entry decides whether it becomes a gate. |
| 3 | **M4.10a: consumer performance profile** (stage 1, done 2026-10-19: frame-time distribution by size 2026-10-17, by edge style, rich-node tiers and node hit testing 2026-10-18, memory per pass 2026-10-19, on WebGPU: smooth edges re-tessellated every frame miss 60 Hz at 10,000 nodes, rich-node tiers and CPU node hits do not; the multisampled render targets are most of the GPU memory and moving edges reallocates the group every frame; see `bench/browser/README.md`) | Named backend, machine and graph sizes, rich-node tiers, edge styles, hit testing and animated updates. Frame-time distribution and memory per pass, published. Do not infer WebGPU performance from a WebGL fallback. |
| 4 | **[M4.10: 10k nodes at 60fps, animating](#m410-current-outcome)** (stage 1, open: 10k slice merged in #191, Apple M4 rows added 2026-10-31, Apple M4 rows below 10k and at zoom 1 added 2026-11-13, with rich nodes 2026-11-14, and on the WebGL2 fallback at 10k at `fit` and zoom 1, and below 10k, 2026-11-14, and on the WebGL2 fallback with rich nodes 2026-11-15, and the fallback's GPU time at 10k 2026-11-15, which leaves only the NVIDIA cells, of which the rows below 10k were added 2026-11-17 UTC, zoom 1 at 10k 2026-11-18 UTC, rich nodes at 10k 2026-11-18 UTC and the WebGL2 fallback at 10k at `fit` and zoom 1 2026-11-30 UTC, and below 10k and with rich nodes 2026-12-01 UTC, with the 1,024 ns timestamp step found not to be Chrome's rounding the same day and a usable GPU time on the fallback still open, its measurement stopped by two driver resets; and the 10k rows at `fit` in Playwright's WebKit 27.2 on the Apple M4 2026-12-22 UTC, where smooth edges with every node moving missed 3.3% of ticks and every other row holds, down to 0% to 1% at DPR 1 the same day with an edge retarget's intermediate arrays reused, and 0% to 0.3% at DPR 2 on 2026-12-23 UTC, where Chrome 159 missed none in 3,600 frames; the same row with rich nodes still misses in both browsers, 2026-12-23 UTC, 0.1% to 3.6% in Chrome and 0.5% to 4.8% in WebKit, Chrome's spread reproduced the same day by other load on the machine, and WebKit down from 1.3% to 1.6% to 0.1% to 1.1% at zoom 1 and DPR 1 the same day with an edge's step allocated at its own size; and that row held the tick in both browsers, with no miss at zoom 1 or `fit`, DPR 1 or 2, on 2026-12-28 UTC, and on the WebGL2 fallback in Chrome the same day, where the row without rich nodes held it too on 2026-12-29 UTC) | Partial-motion success is measured; all-moving smooth rendering holds the tick on an otherwise idle Apple M4 on WebGPU and, in Chrome, the WebGL2 fallback; the other recorded machines missed it when last measured. The rest of the results matrix after its 10k WebGPU slice in [#191](https://github.com/prnt-design/dagr/pull/191) is `tsk_ad4b7ce0d93b`, in Backlog behind the mobile, skill and library priority. See the milestone summary for outcomes, limits and evidence. |
| 5 | **M4.8b: GPU picking, then edge hits** (stage 2, done 2026-11-06 UTC: the node pick pass 2026-10-28, `Renderer.pickNode` (`tsk_b6f2f936ae92`): one device pixel drawn into a one-pixel target and read back, ids checked against the stamp they were drawn at; `backend-probe.mjs --pick` on AMD RDNA 2 and, on 2026-10-28, Apple M4, Chrome 156, neither a fallback adapter, found no disagreement in 9,532 picks per run on WebGPU and WebGL2 at DPR 1 and 2; the flipped-row control fails on AMD and was not rerun on Apple M4; the provider adapter over it 2026-10-28, `createPickedNodeHitProvider`: M5.2a's synchronous contract answered only from a pick settled for the same world point and displayed revision, stale otherwise, unit-tested without a device; `DagrCanvas` using it 2026-10-28, `hitTesting="gpu"`: mouse hover and clicks answered from settled picks primed by hover, touch and pen kept on the CPU index, one provider per renderer so a rebuild after a lost context answers from none of the lost one's picks, the default still `'cpu'`, unit-tested without a device; hover and click at 10,000 nodes on a hardware adapter 2026-10-28, `bench/browser/gpu-hover.mjs`: on AMD RDNA 2, Chrome 156, `webgpu`, not a fallback adapter, every one of 250 samples per run answered correctly at DPR 1 and 2, about 4 ms from pointer move to `onNodeHover` at rest, and a control that must fail does; the same on Apple M4, Chrome 156, `webgpu`, not a fallback adapter, 2026-10-29, about 2 ms to `onNodeHover`; the same on Apple M4 in Playwright's WebKit 27.2, `--browser=webkit`, `webgpu`, not a fallback adapter, 2026-12-21 UTC, in 3 of 3 runs, about 2 ms to `onNodeHover` with a control that fails; the pass priced 2026-10-28, `frame-profile.mjs --pick`: on AMD RDNA 2, Chrome 156, `webgpu`, not a fallback adapter, one pick in flight on every frame at 10,000 nodes with springs in flight cost 0.1 to 0.2 ms of CPU per pick, missed ticks did not separate from runs without picks (smooth, every node moving: 4.0% to 5.3% against 2.7% to 5.0% at DPR 1), answers came 0 to 2 frames later as the frame got busier, and the pass holds about 0.2 MB of GPU buffers at 10,000 nodes with nothing kept per pick; the same on Apple M4, Chrome 156, WebGPU, 2026-10-29: at most 0.2 ms CPU per pick at the median, missed ticks overlapping, and the same GPU bytes; the pass stays on pointer moves and the default stays `'cpu'` for the GPU path's ignored clicks during a glide, not its cost; the hover highlight in the demo 2026-10-28, `@dagr/living-stage`: the node under the mouse lightens, answered from GPU picks, checked on AMD RDNA 2, Chrome 156, `webgpu`, not a fallback adapter; edge hits started 2026-10-29 (`tsk_a633c7bf733d`): `createEdgeHitIndex` over drawn centrelines, nearest within a tolerance, nodes first, unit-tested; an edge kind on `GraphHitTarget` 2026-10-31; edge hover and clicks on `DagrCanvas` 2026-10-31, `onEdgeHover`/`onEdgeClick`: CPU index of the edges as drawn (the frame's points while edges glide), a node first, unit-tested without a device; the edge index priced 2026-10-31, `frame-profile.mjs --edge-hit`: on an NVIDIA RTX 4090 (`lovelace`), Chrome 156, `webgpu`, not a fallback adapter, at 10,000 nodes and 13,169 edges with springs in flight and every node moving, a query took 0.2 ms or less, a rebuild every frame took 2.0 ms at the median over one segment per edge with no missed ticks, and 12.0 to 14.1 ms over three (39,190 segments), missing 64% to 76% of ticks against 3.7% to 6.7% without it; the build moved onto flat typed arrays 2026-11-06 UTC, with the same answers: in Node 22 on the WSL2 machine's Ryzen 9 9900X, over the same graph at three segments per edge, 4.5 to 4.8 ms at the median against 26.7 to 27.7 before; that build re-priced on the device 2026-11-06 UTC: on the RTX 4090, Chrome 157, `webgpu`, not a fallback adapter, at 60 Hz (missed ticks compare only within one date's runs), a rebuild every frame took 1.8 ms at the median over one segment per edge with no missed ticks, and 4.8 to 4.9 ms over three, missing 41.7% to 50.7% of ticks against 6.0% to 13.0% without it; edges stay on the CPU index, with no GPU pick id, since only a click's frame and at most one hover frame in six pay the rebuild; the edge hover highlight in the demo 2026-11-06 UTC, `@dagr/living-stage`: the edge under the mouse lightens through `onEdgeHover` and `edgeColor`, checked on the RTX 4090, Chrome 157, `webgpu`, not a fallback adapter) | Hover and selection at 10k nodes through the M5.2a provider contract; edges become hit targets. The pass runs on pointer moves (priced 2026-10-28). |
| 6 | **M3.9b: fast paths** (stage 2, open: per-patch starting point measured 2026-11-12; the first fast path that does work, measured 2026-11-12: a resize runs only position and route over the held ranks and layers, 702ms to 116ms (7 frames) on the 10k; a removed sink leaf takes the same path with the leaf taken out, 2026-11-17 UTC, 704ms to 111ms (7 frames); the order stage sweeps only the layers the warm start does not hold whole, 2026-11-19 UTC, taking an added leaf's order stage from 351ms to 128ms and the leaf to 400ms (24 frames) with the same layers; an added sink leaf skips the rank stage, 2026-11-19 UTC, ranked one below its parent into the held ranks, 400ms to 266ms (16 frames) with the full path's answer; the order stage stops scoring gaps between two held layers, 2026-11-19 UTC, since they add the same count to every score it compares, 119ms to 103ms and the leaf to 250ms (15 frames) with the same layers; the influence region reads its band off the graph's nodes, 2026-11-19 UTC, 13ms to 17ms down to 7ms to 9ms on a Ryzen 9 9900X with the same answer; cohort imposition places by bucket rather than by a comparison sort, 2026-11-20 UTC, about 20ms to about 4ms, the order stage 103ms to 87ms and the leaf 250ms to 229ms (14 frames) with the same layers; the order stage's index writes its segments into typed arrays sized up front, 2026-11-20 UTC, the stage 87ms to 75ms and the leaf 229ms to 219ms (13 frames) with the same layers; the stage contract checks walk the roster through a callback rather than a generator and the order check keeps one roster set rather than two, 2026-11-20 UTC, taking the work outside the stages for an added leaf from 166ms to 167ms down to 126ms to 128ms and the leaf from 334ms to 345ms down to 299ms to 309ms on a Ryzen 9 9900X (Node 22.22.1) with the same checks; the Apple M4 re-measured after it, 2026-11-20 UTC, the work outside the stages for an added leaf 96.8ms to 77.4ms and the leaf 219ms to 202ms (12 frames) at load averages of 2.95 then 1.72; a relayout that skips the rank stage reads its sizes off the last full run's map with only the changed nodes beside it rather than copying every roster member's size, 2026-11-20 UTC, the work outside the stages for an added leaf 75.8ms to 79.7ms down to 61.7ms to 63.7ms and the leaf 194ms to 207ms down to 188ms to 191ms (11 frames) on the Apple M4, with the position stage about 4ms to 6ms slower reading through it; the fallback's cost against a cold run measured 2026-11-23 UTC: five patches every fast path declines (an added and a removed inner node, an added and a removed cycle-closing edge, a removed leaf alone on its rank) run all four stages warm in 448ms to 548ms against a 797ms cold run on a Ryzen 9 9900X (Node 22.22.1), the slowest 0.69x of it; an added leaf reads its ranks through the held map rather than copying it, and a removed leaf one of those added comes back out with no copy, 2026-11-24 UTC, the work outside the stages for an added leaf 102ms to 113ms down to 81ms to 90ms and for a removed leaf 72ms to 80ms down to 55ms to 57ms on a Ryzen 9 9900X (Node 22.22.1) with the full path's answer, and in the same direction in two loaded pairs on the Apple M4; the Apple M4 re-measured after it, 2026-11-24 UTC, the work outside the stages for an added leaf 53.5ms and the leaf 183ms (11 frames), and a removed leaf's whole relayout 79.9ms (5 frames), at a load average of 2.8; the order index reuses graph-direction adjacency for layer-direction adjacency when all retained segments point down, 2026-11-24 UTC, the added leaf's order stage 114.0ms to 103.9ms and whole relayout 287.4ms to 271.9ms on a Ryzen 9 9900X (Node 22.22.1, loads 0.47 and 1.94), with mixed directions retaining the general path; the order index numbers the dummies once per declared set and reuses that numbering while the set iterates the same ids, 2026-11-25 UTC, numbering 20.2ms to 3.0ms in an instrumented added leaf, the added leaf's order stage 116.7ms and 103.7ms to 92.2ms and 88.6ms and whole relayout 291.9ms and 265.9ms to 267.7ms and 248.6ms on a Ryzen 9 9900X (Node 22.22.1, loads 0.40 to 0.95), with a cold run about 10ms slower; the order index takes a dummy's number as the one after the last dummy it numbered, checked against the id-sorted roster, rather than looking up each dummy (the check holds for 153,163 of the 174,222), 2026-11-26 UTC, the instrumented segment pass 19.6ms and 19.5ms to 15.0ms and 15.0ms (loads 1.73 to 2.73) and the added leaf's order stage 92.8ms and 92.1ms to 86.9ms and 87.1ms (loads 1.31 to 1.66) on a Ryzen 9 9900X (Node 22.22.1), its whole relayout unchanged within run-to-run variation; the order index numbers integer ranks' layers by a slot per rank in their span rather than through a sorted set and a map, keeping those for other ranks, 2026-11-27 UTC, the instrumented rank reads and layers 14.8ms to 15.6ms down to 11.4ms to 11.8ms (loads 1.00 to 1.15) and the added leaf's order stage 95.9ms and 90.0ms to 84.7ms and 84.2ms (loads 0.97 to 1.12) on a Ryzen 9 9900X (Node 22.22.1), its whole relayout within run-to-run variation; the order index's segment pass asks the graph's numbering for an edge's endpoints before the dummy roster, 2026-11-28 UTC, 79,999 of its 101,058 lookups being graph nodes that first missed among the dummies, the instrumented pass 16.1ms to 17.2ms down to 13.9ms to 14.4ms (loads 1.86 to 2.55) on a Ryzen 9 9900X (Node 22.22.1), the added leaf's order stage and whole relayout within run-to-run variation; the order index reads each roster member's rank by number rather than through destructured `ids.entries()` pairs, 2026-11-29 UTC, the instrumented rank reads and layers 11.7ms to 12.1ms down to 9.0ms to 9.6ms (loads 0.74 to 0.92) on a Ryzen 9 9900X (Node 22.22.1), the added leaf's order stage and whole relayout within run-to-run variation; the order check looks ids up in the order stage's numbering rather than in a roster set it fills and empties, 2026-11-30 UTC, the instrumented check 27.9ms to 30.5ms down to 16.8ms to 18.8ms and a mean cycle of one added leaf, two resizes and its removal 668ms to 694ms down to 644ms to 686ms, less in five of six pairs (loads 1.06 to 1.43) on a Ryzen 9 9900X (Node 22.22.1) with the same errors, the removed leaf alone 125ms to 132ms up to 130ms to 138ms; the route check, the bounds assertion and the delta walk route points (up to 254,222 of them) without `entries()` pairs, 2026-12-01 UTC, on a Ryzen 9 9900X (Node 22.22.1, loads 1.24 to 1.85) for an added leaf the instrumented route check 10.4ms to 11.4ms down to 5.7ms to 5.9ms, the bounds assertion 3.0ms to 3.3ms down to 1.1ms and the delta 11.6ms to 13.1ms down to 10.5ms to 11.0ms, the added leaf 225ms to 237ms down to 215ms to 220ms, a resize 131ms to 136ms down to 125ms to 128ms and a removed leaf 123ms to 128ms down to 116ms to 118ms, with the same deltas and errors, though in `MEASURE_COST=1` pairs the position stage, unchanged, read about 5ms higher for a resize and a removed leaf, the added leaf's order stage and the cold run (789ms to 797ms against 784ms to 788ms) read higher, and the whole added leaf did not separate; the order stage's cohort imposition reads each layer slot without an `entries()` pair, 2026-12-02 UTC, on the same machine (loads 0.77 to 1.32) 16.7ms to 17.1ms down to 9.3ms to 9.7ms and the added leaf's order stage 77.3ms to 79.1ms down to 69.1ms to 72.2ms with the same layers, the whole added leaf separating in those three pairs and not in an earlier three that also changed the warm layering's read; the order stage's position read and its reorder walk each node without an `entries()` pair, 2026-12-02 UTC, on the same machine (loads 1.22 to 1.93) the cold run 795ms to 800ms down to 766ms to 778ms and the added leaf's order stage 72.1ms to 73.8ms down to 68.8ms to 69.3ms with the same layers, the whole added leaf not separating; the delta skips its walks over the previous result's nodes and edges when the counts show nothing was removed, 2026-12-02 UTC, on the Apple M4 (Node 25.6.1, a load average of about 3) `diffLayout` on a 10k resize 3.06ms to 3.37ms down to 2.13ms to 2.19ms with the same deltas, an added leaf 155ms to 158ms down to 151ms to 155ms, less in all three pairs, and a whole resize not separating; the influence region names every edge without testing it when its node pass already named every node of the graph, 2026-12-02 UTC, on the Apple M4 (Node 25.6.1, a load average of about 2.5) an added leaf's region 4.28ms to 4.32ms down to 2.79ms to 2.90ms and a removed leaf's 3.73ms to 3.84ms down to 3.39ms to 3.42ms with the same regions, a resize's, whose band leaves nodes out, within run-to-run variation, and testing each edge's rank band before the node set instead measuring slower (an added leaf's 5.2ms), since the rank map holds every dummy; the grid position stage reads each node's size once rather than twice, 2026-12-03 UTC, on the Apple M4 (Node 25.6.1, a load average of about 2) taking the stage from 18.2ms to 18.5ms down to 15.9ms to 16.1ms over a cold run's input and a resize from 82.9ms to 83.5ms down to 78.4ms to 81.2ms with the same positions, with an added and a removed leaf also less in all three pairs; the route stage looks each chained edge's first and last dummy up once rather than twice, 2026-12-03 UTC, on the Apple M4 (Node 25.6.1, a load average of about 4) taking the stage from 27.1ms to 27.5ms down to 25.3ms to 26.3ms over a cold run's input, less in all six pairs, with the same routes; the held sizes' view keeps added nodes apart from resized ones, so an added leaf reads a held size in one lookup, 2026-12-03 UTC, on the Apple M4 (Node 25.6.1, a load average of about 2) an added leaf's reads of every roster member and 80,000 more across it 10.15ms down to 7.05ms to 7.09ms with the same sizes, a resize's within about 0.1ms, and the whole added leaf less in five of seven pairs, not separating; a route stage that keeps an edge's previous route when its bends and recomputed attachments match it exactly, measured 2026-12-03 UTC and not adopted: though 38,362 of 40,001 routes come out unchanged after an added leaf, checking a route looks up every bend on it and recomputes both ends, the work keeping it was meant to save, so on the Apple M4 (Node 25.6.1, loads 2 to 2.7) an added and a removed leaf did not separate and a resize to 400 by 300 went from 81.2ms to 82.0ms up to 86.4ms to 88.6ms and the resize back from 75.6ms to 78.9ms up to 83.6ms to 86.7ms; the order stage's warm start and the order check read a layering the order stage returned (or a removed leaf's, less the leaf) by the node numbers it had, confirmed against the roster, rather than looking up every id, 2026-12-04 UTC, on a Ryzen 9 9900X (Node 22.22.1, loads 1.08 to 1.22) an added leaf's warm-start read 10.39ms to 11.38ms down to 4.79ms to 4.98ms and its order check 16.19ms to 17.73ms down to 13.25ms to 14.55ms with the same layers and errors, the whole added leaf less in three of four pairs, not separating; the order check reads an authored order stage's ranks back by the numbers that stage read them under rather than looking up every id, a caller's stage keeping the lookup, 2026-12-05 UTC, on a Ryzen 9 9900X (Node 22.22.1, loads 0.32 to 0.69) an added leaf's order check 13.38ms to 14.50ms down to 6.59ms to 8.44ms with the same errors, the whole added leaf less in two of three pairs, not separating; the position check reads only the points when an authored position stage's map holds one entry per roster member, rather than looking up every member, a caller's stage still checked member by member, later on 2026-12-05 UTC, on the Apple M4 (Node 25.6.1) the check alone over a cold run's positions 7.94ms to 0.89ms and, at loads 3.08 to 3.47, the work outside the stages for an added leaf 34.6ms to 37.5ms down to 26.9ms to 28.2ms, and the whole of a resize 80.7ms to 83.6ms down to 71.6ms to 73.4ms and a removed leaf 78.0ms to 79.5ms down to 66.2ms to 72.2ms, less in every pair; the route check skips its walk for routes the graph does not hold when the route map holds one entry per edge, 2026-12-06 UTC, that walk 0.60ms to 0.63ms over a cold run's routes on the Apple M4 (Node 25.6.1), too little to separate in a whole relayout; the relayout-cost table re-measured on the Apple M4 (Node 25.6.1, load 2.11), 2026-12-06 UTC, an added leaf 121ms (7 frames, its order stage 52.5ms and the work outside the stages 24.6ms), a removed leaf 71.8ms (4 frames) and a resize 73.8ms against a 637ms cold run, from 183ms, 79.9ms and 83.4ms against 649ms on 2026-11-24 UTC; a relayout on the calling thread reads the previous side of its `influence` set from the delta's removals rather than walking the previous result, a worker's run still walking it, later on 2026-12-06 UTC, on a Ryzen 9 9900X (Node 22.22.1, loads 1.31 to 1.57) an added leaf's set 4.03ms to 4.15ms down to 3.29ms to 3.42ms, less in all four pairs, with the same set in the same order, the whole added leaf not separating; an added leaf's order stage reads the ranks the run before it read by roster number rather than looking every roster member up in the held ranks, when the pipeline built the view that ranks the leaf, later still on 2026-12-06 UTC, on the Apple M4 (Node 25.6.1, loads about 3) the read 5.20ms to 0.95ms with the same layers, the order stage 48.5ms to 55.1ms down to 44.2ms to 50.8ms in three pairs of the `MEASURE_COST=1` command, less in every pair but overlapping; the ranks a removed leaf leaves behind keep that read, less the leaf's, 2026-12-07 UTC, on the Apple M4 (Node 25.6.1, loads about 2) an added leaf's read after a drawn leaf was removed 5.08ms to 1.52ms with the same answer, the whole added leaf not separating; the order index builds its adjacency and groups its segments by gap through a read that only ever sees an `Int32Array`, rather than the one bounds-checked read the file shares across every kind of array, with the same check, later on 2026-12-07 UTC, on the Apple M4 (Node 25.6.1, loads 2.6 to 2.9) the adjacency 4.66ms to 8.30ms down to 2.02ms to 2.07ms and the gap grouping 1.13ms to 1.45ms down to 0.41ms to 0.43ms, the whole added leaf less in all five pairs; the order check takes the roster an authored order stage numbered for the layering it returned, for the same graph and declared set, rather than numbering it again, a caller's stage keeping the renumbering, later still on 2026-12-07 UTC, on a Ryzen 9 9900X (Node 22.22.1, loads 1.24 to 1.47) an added leaf's order check 6.27ms to 8.65ms down to 5.05ms to 5.15ms with the same errors, the whole added leaf less in all three pairs but overlapping; the order stage's seed walk, cohorts, sweeps and transpose read their `Int32Array`s through the `Int32Array`-only read the order index uses, later again on 2026-12-07 UTC, on the Apple M4 (Node 25.6.1, loads 2.8 to 3.5) a cold run of the stage on the 10k corpus from 402ms to 410ms down to 351ms to 354ms and a cold layout from 634ms to 652ms down to 589ms to 613ms, less in every pair, with the same layers, an added leaf's order stage from 38.7ms to 39.6ms down to 37.9ms to 38.3ms, less in every pair but overlapping, and the whole added leaf not separating; later on 2026-12-07 UTC, on the Apple M4 (Node 25.6.1, loads 2.4 to 2.5), the small reads left in the order index measured too small to ship: `layersBySpan` takes about 0.9ms for an added leaf and 2ms cold, and reading it through `int32At` moved neither by more than 0.1ms; walking the segments inline rather than through `forEachSegment`, a chain member looked up only among the dummies, took an added leaf's segment pass from 8.9ms to 9.2ms down to 7.6ms to 7.8ms, at the cost of a second copy of the segment rule; and the cohorts, which now read the warm layering by number, take about 2.3ms for an added leaf; `diffLayout` walks the next result's edges through `Map.forEach` rather than destructured `entries()` pairs, 2026-12-08 UTC, on a Ryzen 9 9900X (Node 22.22.1, loads 1.02 to 1.26) an added leaf's edge pass 8.07ms to 8.77ms down to 5.11ms to 5.43ms, less in all five pairs, with the same deltas, the whole added leaf not separating; 2026-12-09 UTC, on a Ryzen 9 9900X (Node 22.22.1, loads 0.76 to 1.71), the per-member passes left around an added leaf measured too small to ship: the delta's node pass takes about 0.47ms in place, and walking it through `Map.forEach` took it about 0.04ms lower, within run-to-run variation (0.44ms to 0.59ms before, 0.42ms to 0.53ms after, five alternating pairs); assembly's edge loop takes about 3.6ms, which an index loop did not move, and measured apart its 40,001 route lookups take about 0.6ms and filling a 40,001-entry map about 2.9ms; and `boundsOf` takes about 1.3ms, which `Map.forEach` with index loops and plain comparisons did not move; next, a run that names what moved without visiting every roster member, which keeping routes (and likely positions) needs before it pays and which waits on a maintainer decision about the representation, since what else is left of an added leaf is spread thin: cohort imposition (about 9.5ms on the Ryzen 9 9900X, 2026-12-02) and the leaf layer's sweeps, and, outside the stages, the order check (about 5ms on the Ryzen 9 9900X, 2026-12-07), the route check (about 6ms, 2026-12-01), assembly (about 5.3ms on the Apple M4, 2026-12-06), the delta (about 2ms alone on the Apple M4, 2026-12-06), the influence region (about 2.9ms on the Apple M4, 2026-12-02) and building the `influence` set from the graph (about 3.3ms on the Ryzen 9 9900X, 2026-12-06)) | Edits on a 10k graph relayout within the frame budget, judged against M3.10a's tables. |
| 7 | **Cold-layout crossings parity with dagre** (stage 2, open: 2026-12-03 UTC, the compaction ruled out as what keeps `brandes-koepf-position` from the default: a sound class shift and dagre's pull-right pass both draw the bench corpora within 0.02% of its width, and the pull-right pass costs the parity corpus 5 crossings; and on 2026-12-04 UTC ruled out dagre's ranking, order and alignment as what makes dagre 3.1.1 draw the 1k corpus about half as wide: its positioning at this package's separation draws both packages' layerings within 0.6% of `brandes-koepf-position`, and the difference is dagre's separation around dummies (`edgeSep` between two, 30 beside a box), which `brandes-koepf-position` keeps since 2026-12-04 UTC, drawing the 1k 79,570 wide and the 10k 923,365 against dagre's 79,575 and 923,365, with the parity corpus at 97 crossings; the default, which that separation alone does not decide: measured 2026-12-05 UTC, what is left of the 4.1 times `grid-position`'s 19,450 on the 1k is an excess the alignment makes rather than the separation, since the widest row packed at `brandes-koepf-position`'s gaps is the dummy-free layer 0 (17,650 on the 1k, 122,050 on the 10k) and the stage spreads it to 4.5 and 7.6 times that (dagre's positioning draws the same width), with 3.6 and 7.2 times `grid-position`'s horizontal edge length; next is a maintainer decision on that width-for-crossings trade) | Close the gap on the M2.9 corpus: 147 crossings between node centres against dagre's 109 with the default `grid-position`, 97 with `brandes-koepf-position` (docs/docs/layout.md). |
| 8 | **Native explorer base on `DagrCanvas`** (stage 2, open: 2026-12-05 UTC, found that `DagrCanvas` cannot draw the explorer's layout as it stands. It lays its `graph` out itself and takes no placed layout, and `layoutView` does what no `LayoutConfig` can ask for: it swaps the axes for a left-to-right view, bows edges that join the same pair and moves everything `WORLD_PADDING` in from the origin (its route shaping `DagrCanvas`'s `edgePath` already does). A base also cannot live in `@prnt/dagr-explorer`'s entry, which supports React 18 and imports only `@prnt/dagr-render/core`, while `@prnt/dagr-react` needs React 19 and the full render entry, which loads three.js. Next is a maintainer decision on two things: how `DagrCanvas` takes a placed layout (a `LayoutResult` beside or instead of `graph`, which `ExplorerLayout` converts to, with box corners taken to centres, self loops' empty routes skipped and its already shaped routes drawn as polylines), and which entry exports the base (a new subpath of `@prnt/dagr-explorer` with `@prnt/dagr-react` as an optional peer, or of the `@prnt/dagr` umbrella, which already requires React 19 and re-exports the explorer); both change a released package's API or exports) | The explorer renders through `DagrCanvas` behind its experimental base seam and keeps its search, drawer and keyboard access. |
| 9 | **WebGL2 fallback parity** (stage 2, open: solid straight edge ribbons joined the parity scene 2026-11-17, byte-identical on the Apple M4 in Chrome 157 with a ribbon control that fails; dashed straight ribbons joined it 2026-11-21 UTC, byte-identical on the same machine and browser with a dash control that fails; a solid smooth ribbon joined it 2026-11-21 UTC, passing on the same machine and browser with a curve control that fails, though 37 band pixels on the curve differ (up to 35 at its caps, up to 7 along its sides); a dashed ribbon through a mitred right angle and a fanned 130 degree turn joined it 2026-11-21 UTC, passing on the same machine and browser with the page placing its dash ends from the renderer's own triangles, though 12 more band pixels differ on it (up to 35 at dash ends and the turn); flowing dashes joined it 2026-11-22 UTC, both sides flowed by 4.5 pixels, passing on the same machine and browser with a run that drops the flow failing, 12 band pixels on the joined route still differing (up to 40, at dash ends and its end cap rather than its turn); a smooth dashed ribbon joined it 2026-11-22 UTC, flowed the same way and classed from the renderer's own smooth triangles, passing on the same machine and browser with a curve control that still fails with only it drawn as a polyline, though 32 more band pixels differ on it (up to 77 at its first cap, up to 16 along the curve); the flow advancing over three frames joined it 2026-11-22 UTC, 4.5 then 9 then 1.5 pixels through `advanceDashFlow`, passing on every frame on the same machine and browser with a control that holds one side's flow failing, no interior pixel differing and 87 and 77 band pixels on the later two frames; a solid ribbon on the above-nodes layer joined it 2026-11-22 UTC, across the circle, passing on the same machine and browser with every pixel over the circle's fill holding the edge colour and a control that draws it below the nodes on one side failing, none of the ribbon's pixels differing in the check; a group outline joined it 2026-11-23 UTC, `createNodeGroupLayer`'s SVG composed over the first frame and screenshotted with the layer shown and hidden, passing on the same machine and browser with the layer changing only the outline and its title on both sides and adding no differing pixel, a control that widens one side's padding by 1.5 pixels failing and one that widens the expected outline failing; rich-node tiers joined it 2026-11-23 UTC, `createRichNodes` over `createHtmlOverlay` composed over the first frame the same way, passing on the same machine and browser with the rectangle showing the card tier and the circle the label tier on both sides, each covering its node's box and nothing else and adding no differing pixel, and controls that move one side's boxes by 1.5 pixels, widen the expected boxes and swap the expected tiers each failing; the tiers at zoom 0.5 and 2 joined it 2026-11-23 UTC, the canvas drawn at that zoom and the overlay's layer scaled, passing on the same machine and browser with both nodes showing the label at 0.5 and the card at 2, each box placed to the pixel and adding no differing pixel, with bounds, placement and zoom 1 tier controls at each zoom failing; the outline at zoom 0.5 and 1.5 joined it 2026-11-23 UTC, passing on the same machine in Chrome 158 with its corners scaled below zoom 1, its title at its own pixel size and no differing pixel added, with padding, placement and zoom 1 outline controls at each zoom failing; the shapes alone at zoom 0.5 and 2 joined it 2026-11-23 UTC, byte-identical on the same machine in Chrome 158 with every fill pixel in its fill colour, with a shape control and a zoom 1 shape control at each zoom failing; the solid straight ribbons alone at zoom 0.5 and 1.5 joined it 2026-11-24 UTC, byte-identical on the same machine in Chrome 158 with every pixel inside them away from their caps and joins in the edge colour and a strip beside them in the clear colour, with an edge control and a zoom 1 ribbon control at each zoom failing; the three dashed ribbons alone, the joined one included, at zoom 0.5 and 1.2 joined it 2026-11-24 UTC, passing on the same machine in Chrome 158 with 7 and 15 band pixels differing (up to 41 and 22) and none inside, every pixel inside a dash in the edge colour and inside a gap in the clear colour, with a dash control and a world-unit period control at each zoom failing; the solid smooth ribbon alone at zoom 0.5 and 1.2 joined it 2026-11-24 UTC, passing on the same machine in Chrome 158 with 15 and 27 band pixels differing (up to 34 and 35) and none inside, every pixel inside the flattened curve away from its caps in the edge colour and a strip beside it in the clear colour, with an edge control, a polyline control and a zoom 1 curve control at each zoom failing; the smooth dashed ribbon alone at zoom 0.5 and 1.2 joined it 2026-11-25 UTC, passing on the same machine in Chrome 158 with 31 and 25 band pixels differing (up to 43 and 13) and none inside, every pixel inside a dash in the edge colour and inside a gap in the clear colour, with a dash control, a polyline control and a world-unit period control at each zoom failing; the above-nodes ribbon with the circle alone at zoom 0.5 and 2 joined it 2026-11-25 UTC, byte-identical on the same machine in Chrome 158 with every pixel inside the ribbon in the edge colour, over the circle's fill and glow alike, and the fill clear of it in the fill colour, with an edge control, a zoom 1 control and a below-nodes layer control at each zoom failing; the shapes alone at device pixel ratio 2 and zoom 1 joined it 2026-11-25 UTC, byte-identical on the same machine in Chrome 158 over a 960 by 640 drawing buffer with every fill pixel in its fill colour, with a shape control and a control that expects ratio 1's shapes failing; the solid straight ribbons alone at device pixel ratio 2 and zoom 1 joined it 2026-11-25 UTC, byte-identical on the same machine in Chrome 158 over the same buffer with every pixel inside them away from their caps and joins in the edge colour and a strip beside them in the clear colour, with an edge control and a control that expects ratio 1's ribbons failing; the three dashed ribbons alone at device pixel ratio 2 and zoom 1 joined it 2026-11-26 UTC, passing on the same machine in Chrome 158 over the same buffer with 31 band pixels differing (up to 42) and none inside, every pixel inside a dash in the edge colour and inside a gap in the clear colour, with a dash control and a control that expects a period that doubles with the ratio failing; the solid smooth ribbon alone at device pixel ratio 2 and zoom 1 joined it 2026-11-26 UTC, passing on the same machine in Chrome 158 over the same buffer with 48 band pixels differing (up to 35) and none inside, every pixel inside the flattened curve away from its caps in the edge colour and a strip beside it in the clear colour, with an edge control, a polyline control and a control that expects ratio 1's curve failing; the smooth dashed ribbon alone at device pixel ratio 2 and zoom 1 joined it 2026-11-26 UTC, passing on the same machine in Chrome 158 over the same buffer with 50 band pixels differing (up to 77) and none inside, every pixel inside a dash in the edge colour and inside a gap in the clear colour, with a dash control, a polyline control and a control that expects a period that doubles with the ratio failing; the above-nodes ribbon with the circle alone at device pixel ratio 2 and zoom 1 joined it 2026-11-26 UTC, byte-identical on the same machine in Chrome 158 over the same buffer with every pixel inside the ribbon in the edge colour, over the circle's fill and glow alike, and the fill clear of it in the fill colour, with an edge control, a control that expects ratio 1's circle and ribbon and a below-nodes layer control failing; the group outline at device pixel ratio 2 and zoom 1 joined it 2026-11-27 UTC, composed on a page whose device scale factor is 2 so each frame is 960 by 640, passing on the same machine in Chrome 158 with the outline placed to within 1.5 device pixels on both sides and adding no differing pixel, with an outline control, a placement control and a control that expects ratio 1's outline failing; the rich-node tiers at device pixel ratio 2 and zoom 1 joined it 2026-11-27 UTC, composed on the same page, passing on the same machine in Chrome 158 with the rectangle showing the card tier and the circle the label tier as at zoom 1, each box placed to the pixel and adding no differing pixel, with bounds, placement, tier and ratio 1 box controls failing; the whole scene at device pixel ratio 2 and zoom 1 joined it 2026-11-27 UTC, the shapes, every ribbon and the above-nodes layer drawn together over the three frames of advancing flow, passing on the same machine in Chrome 158 over a 960 by 640 drawing buffer with 372 band pixels differing over the frames (up to 77) and none inside, the same colour checks as at ratio 1 holding, with the shape, edge, dash, curve, flow and layer controls and a control that expects ratio 1's scene failing; the whole run repeated on an NVIDIA RTX 4090 on 2026-11-27 UTC, in Windows Chrome 158 started in the signed-in session through `windows-chrome.mjs`, `nvidia` `lovelace`, not a fallback adapter, headless and headed alike: all 28 checks pass and all 82 controls fail with no interior pixel differing, every band count at or below the Apple M4's except the solid straight ribbons alone at DPR 2, where 12 band pixels differ by 1; the shapes alone at device pixel ratio 2 and zoom 0.5 and 2 joined it 2026-11-27 UTC, on the Apple M4 in Chrome 158 over the same buffer, byte-identical at 0.5 and passing at 2 with 8 band and 120 interior pixels differing by 1, the rounding tolerance, every fill pixel in its fill colour at both, with a shape control, a control that expects ratio 1's shapes and one that expects zoom 1's failing at each zoom; the solid straight ribbons alone at device pixel ratio 2 and zoom 0.5 and 1.5 joined it 2026-11-28 UTC, byte-identical on the Apple M4 in Chrome 158 at both with every pixel inside them away from their caps and joins in the edge colour and a strip beside them in the clear colour, with an edge control, a control that expects ratio 1's ribbons and one that expects zoom 1's failing at each zoom; the three dashed ribbons alone at device pixel ratio 2 and zoom 0.5 and 1.2 joined it 2026-11-28 UTC, passing on the Apple M4 in Chrome 158 with 12 and 38 band pixels differing (up to 40 and 39) and none inside, every pixel inside a dash in the edge colour and inside a gap in the clear colour, with a dash control, a control that expects a period that doubles with the ratio and one that expects a period in world units failing at each zoom; the solid smooth ribbon alone at device pixel ratio 2 and zoom 0.5 and 1.2 joined it 2026-11-28 UTC, passing on the same machine and browser with 37 and 29 band pixels differing (up to 35) and none inside, with an edge control, a curve control, a control that expects ratio 1's curve and one that expects zoom 1's failing at each zoom; the smooth dashed ribbon alone at device pixel ratio 2 and zoom 0.5 and 1.2 joined it 2026-11-28 UTC, passing on the same machine and browser with 32 and 33 band pixels differing (up to 77 and 11) and none inside, every pixel inside a dash in the edge colour and inside a gap in the clear colour, with a dash control, a curve control, a control that expects a period that doubles with the ratio and one that expects a period in world units failing at each zoom; the above-nodes ribbon with the circle alone at device pixel ratio 2 and zoom 0.5 and 2 joined it 2026-11-29 UTC, byte-identical on the Apple M4 in Chrome 158 at both with every pixel inside the ribbon in the edge colour and the fill clear of it in the fill colour, with an edge control, a control that expects ratio 1's circle and ribbon, one that expects zoom 1's and a below-nodes layer control failing at each zoom; the group outline at device pixel ratio 2 and zoom 0.5 and 1.5 joined it 2026-11-29 UTC, passing on the Apple M4 in Chrome 158 at both with the outline placed to within 1.5 device pixels on both sides and adding no differing pixel, with an outline control, a placement control, a control that expects ratio 1's outline and one that expects zoom 1's failing at each zoom; the rich-node tiers at device pixel ratio 2 and zoom 0.5 and 2 joined it 2026-11-29 UTC, passing on the Apple M4 in Chrome 158 at both with every box placed to the half pixel, the label on both nodes at 0.5 and the card on both at 2, and no differing pixel added, with a bounds control, a placement control, a control that expects ratio 1's boxes and one that expects zoom 1's tiers failing at each zoom; the whole run, 44 checks, passed again on the RTX 4090 in Chrome 158 2026-11-30 UTC with no interior pixel differing, every DPR 2 band count at a zoom other than 1 at or below the Apple M4's except the solid straight ribbons alone at zoom 1.5, where 11 band pixels differ by 1; in Playwright's WebKit 27.2 on the Apple M4, `--browser=webkit`, the parity run did not pass reliably on 2026-12-20 UTC, WebGPU's second flow frame sometimes reading back as its first, and passes since 2026-12-21 UTC, when the page began draining the WebGPU queue and drawing each frame again before reading it: 7 of 7 runs and 160 of 160 repeated checks passed, with Chrome 159's parity output byte-identical to before (see `bench/browser/README.md`); next, the current checks on an AMD or Intel GPU) | The fallback looks and behaves the same as WebGPU, as item 2 measures. |

**Parked:** VDSL drag-to-connect (M6.3a, M6.3b), compound layout and
drill-down (M7, M6.4, M6.5), audio beyond R6's narration experiment, and
explorer reading features beyond the explicitly scheduled
[M5.7 learning/mobile track](#explorer-learning-and-mobile-track),
[M5.8 core mobile track](#core-mobile-framework-track) and
[daily report track](#daily-report-track). M2.11a edge legibility
moves behind the stage 1 and 2 items. The explorer keeps getting correctness
fixes.

**Deferred:** new showcase rewrites, 3D productization, new wrapper packages,
additional edge decorations, and broad layout algorithm work without a measured
consumer problem.

**Job guardrails:** each run delivers one bounded increment with tests, docs,
required diff/tree reviews, and the full local/CI gates in AGENTS.md. Do not
repeat initial publication or the already shipped `onLayout` continuity change.
Record the actual successor task after merging. Scheduled publication still
requires explicit maintainer authorization. Confidential private demo data and
branches never enter public docs, source, npm artifacts, or job fixtures.

## M0: Foundation

- [x] **M0.1** pnpm monorepo scaffold: `packages/{graph,layout,render,react}`,
  `apps/demo` (Vite + React 19), `docs` (Docusaurus), strict TypeScript,
  vitest, eslint, CI.
- [x] **M0.2** Benchmark harness: every benchmark a ratio against a control
  workload, medians not means, tolerance widened by measured noise. Runs
  locally before a PR, not on CI; see [bench/README.md](bench/README.md).

## M1: Graph model (`@prnt/dagr-graph`)

- [x] **M1.1** Core graph: node/edge add/remove/get, stable string IDs,
  adjacency queries.
- [x] **M1.2** Attributes and ports: typed attribute bags on nodes, edges, and
  the graph; port declarations; edges may reference ports.
- [x] **M1.3** Patches: every mutation emits a `Patch`, `apply` reproduces it,
  inverse patches for undo. Property-tested.
- [x] **M1.4** Traversal and invariants: topological sort, cycle detection,
  sources and sinks, reachability.
- [x] **M1.5** Serialization: `toJSON`/`fromJSON`, identity-preserving
  round-trips.

## M2: Layout core (`@prnt/dagr-layout`)

- [x] **M2.1** Pipeline skeleton: stage interfaces (rank, order, position,
  route), runner, size and spacing config.
- [x] **M2.2** Cycle breaking + ranking v1: greedy feedback arc set,
  longest-path ranking.
- [x] **M2.2b** Cycle breaking v2: the arc set chosen for the acyclic view it
  leaves, minimum total span under longest-path ranks.
- [x] **M2.2c** Cycle breaking v3: a least-squares vertex order in place of
  the greedy one.
- [x] **M2.3** Ranking v2: network-simplex rank tightening.
- [x] **M2.4a** Stage return types: each stage returns its own contribution,
  not the whole next record.
- [x] **M2.4b** Dummy-node chains: long edges split across ranks, rejoined on
  output.
- [x] **M2.4c** The chain splitter shared with `networkSimplexRankStage`.
- [x] **M2.5** Ordering v1: barycenter sweeps with median fallback, crossing
  counter as the metric.
- [x] **M2.6** Ordering v2: transpose refinement; crossing corpus committed as
  golden files.
- [x] **M2.6b** Order default flipped to `barycenter-order`; bench
  rebaselined.
- [x] **M2.6c** Order budgets re-derived over the drawing the stage sees now.
- [x] **M2.6d** Order tie rule re-derived against the current drawing.
- [x] **M2.7** Positioning: Brandes-Koepf horizontal coordinates, no overlaps,
  spacing respected. Implemented and tested; `gridPositionStage` stays the
  default pending a maintainer decision on the width-for-crossings trade (see
  row 7 of the Next jobs table).
- [x] **M2.8** Edge routing: polylines through dummy coordinates, monotone in
  the rank axis.
- [x] **M2.9** Golden corpus vs dagre; first 1k and 10k layout benchmarks.
- [x] **M2.10** Worker mode: `layoutAsync`, same API, transferable-friendly.

- [ ] **M2.11a** Edge legibility: generic regression corpus and a
  bounded route-planning fix, assessed separately from `shapeEdgePath` styles.
  Parked behind the renderer stages; see the next-jobs queue.

## M3: Incremental layout

- [x] **M3.1** Delta model: `LayoutDelta` as a pure diff of two
  `LayoutResult`s.
- [x] **M3.2** Engine: `createLayout` with `run(graph)` and `relayout(patch)`,
  emitting deltas from retained state.
- [x] **M3.3** Patch batching: `Graph.batch`, several calls emitted as one
  patch.
- [x] **M3.4** Stability contract and metrics: displacement, moved fraction,
  rank and order churn, measurable before any stage tries to be stable.
- [x] **M3.5** Influence regions: the set a patch can affect, and the relayout
  confined to it.
- [x] **M3.6** Warm-started ordering: the previous per-rank permutation seeds
  the order stage, so an unchanged neighborhood keeps its slot.
- [x] **M3.7a** Stable feedback arc set: the cycle breaker seeded with the
  previous reversed set.
- [x] **M3.7b** Incremental ranking: previous ranks kept where the patch
  cannot have changed them, full re-rank as the fallback.
- [x] **M3.8a** The full relayout that keeps its place: a cold Brandes-Koepf
  run read at the previous translation, so the fallback stops throwing the
  drawing across the screen.
- [ ] **M3.8b** The anchored incremental path: hold untouched nodes, solve
  only the influenced band against them. Brandes-Koepf does not decompose
  into a band solve (its alignment offsets are global, and blocks span the
  boundary), so the choices are separation constraints at the band boundary,
  or full BK reconciled after, for which M3.8a's shipped post-pass is the
  measured baseline. Decide the node-removal gap policy here: closing the gap
  destroys stability, leaving it accumulates whitespace, and
  `engine.reflow()` is the escape hatch either way. The milestone's heaviest
  algorithms review goes here.
- [x] **M3.9a** The patch that runs no stage: an inert patch returns the held
  drawing, an empty delta, and empty sets. 1,697x on the 10k corpus.
- [ ] **M3.9b** Fast paths that do work: add-leaf, remove-leaf, and
  size-changing attribute patches skip stages rather than all of them. The
  bench is an absolute per-patch budget on the 10k corpus (one frame at
  60fps), not a ratio, and the fallback needs a stated ceiling: a small
  multiple of a cold run, measured. Also owns the worker session (the worker
  retains pipeline state, the patch crosses the wire) and M3.5's remaining
  cost: the influence edge pass is 33ms on 10k on M3.9a's machine, where a
  full relayout took 3,317ms. On 2026-11-19 UTC the region stopped reading its
  band from the rows, which walked every dummy in a band that covers most or
  all of the drawing for each of this milestone's patch kinds, and reads it off
  the graph's nodes instead, with the same answer: 13ms to 17ms a relayout to
  7ms to 9ms on the 10k (Ryzen 9 9900X, Node 22.22.1), most of what is left
  the edge pass. Starting point measured 2026-11-12 (Apple M4,
  Node 25.6.1): an added leaf, a removed leaf and a resize each still run all
  four stages, 677ms to 702ms against a 779ms cold run; the order stage is over
  half of each and the work outside the stages is about 11 frames; see
  "What a relayout costs" in `docs/docs/incremental-layout.md`. The resize
  path followed the same day: neither rank nor order reads a size, so a
  size-only patch positions and routes over the held ranks and layers, with
  the full path's answer, at 116ms (678ms to 704ms for the leaf kinds in the
  same re-measure). The simplex ranker keeps all four stages, since a warm run
  of it can move ranks. A removed sink leaf followed on 2026-11-17 UTC: ranks
  count up from the sources and every remaining layer is part of a held one, so
  the engine drops the leaf from the held ranks and layers and positions and
  routes, with the full path's answer, at 111ms against 623ms for an added leaf
  in the same re-measure. A leaf alone on its rank, or one whose removal leaves
  the reversed edges above half of the edges, keeps all four stages. The path
  takes no gap policy of its own (it is the full run's answer), so M3.10b's gap
  question stays open. The added leaf remains. On 2026-11-19 UTC the order
  stage stopped sweeping and rescoring layers the warm start holds whole,
  since a sweep can only put back their held order: the layers are the ones a
  stage sweeping every layer returns, and an added leaf's order stage went from
  351ms to 128ms (whole relayout 400ms, 24 frames). What was left of the order
  stage then was building its index and cohorts. Later that day an added sink leaf
  stopped running the rank stage: it sits one rank below its one predecessor,
  sets no other rank, needs no chain and closes no cycle, so the engine ranks
  it into the held ranks and runs order, position and route, with the full
  path's answer, at 266ms (16 frames), the rank contract check going with the
  stage. The order stage then stopped scoring the gaps between two layers the
  warm start holds whole, since they add the same count to every score it
  compares: 119ms to 103ms, the added leaf 250ms (15 frames).
  The order stage then put each layer in its cohort's order by bucket rather
  than by a comparison sort, 2026-11-20 UTC: that step from about 20ms to
  about 4ms, the stage 103ms to 87ms and the added leaf 229ms (14 frames).
  Its index then wrote each segment into typed arrays sized up front rather
  than growing arrays, 2026-11-20 UTC: the stage 87ms to 75ms and the added
  leaf 219ms (13 frames). The stage contract checks then walked the roster
  through a callback rather than a generator, and the order check kept one
  roster set rather than two, 2026-11-20 UTC, with the same errors: on a
  Ryzen 9 9900X (Node 22.22.1) the work outside the stages for an added leaf
  went from 166ms to 167ms down to 126ms to 128ms, and the leaf from 334ms to
  345ms down to 299ms to 309ms. Re-measured on the Apple M4 the same day, the
  work outside the stages for an added leaf was 77.4ms and the leaf 202ms (12
  frames), at a load average of 1.72 against 2.95 for the 96.8ms and 219ms.
  A relayout that skips the rank stage then stopped copying every roster
  member's size, 2026-11-20 UTC: it reads them off the last full run's map
  with only the nodes resized, added or removed since kept beside it. On the
  Apple M4 the work outside the stages for an added leaf went from 75.8ms to
  79.7ms down to 61.7ms to 63.7ms and the leaf from 194ms to 207ms down to
  188ms to 191ms (11 frames), with the position stage about 4ms to 6ms
  slower reading through it.
  An added leaf then stopped copying the held ranks, 2026-11-24 UTC: it reads
  them through the held map with the leaf beside it, and a removed leaf one of
  those added comes back out without a copy of the map beneath. On a Ryzen 9
  9900X (Node 22.22.1) the work outside the stages went from 102ms to 113ms
  down to 81ms to 90ms for an added leaf and from 72ms to 80ms down to 55ms to
  57ms for a removed leaf, in the same direction in two loaded pairs on the
  Apple M4. Re-measured on the Apple M4 after it, the same day at a load
  average of 2.8, the work outside the stages for an added leaf was 53.5ms and
  the leaf 183ms (11 frames), and a removed leaf's whole relayout 79.9ms (5
  frames). Re-measured on the Apple M4 on 2026-12-06 UTC at a load average of
  2.11, an added leaf took 121ms (7 frames), a removed leaf 71.8ms (4 frames)
  and a resize 73.8ms against a 637ms cold run.
  The fallback's cost against a cold run was measured on 2026-11-23 UTC:
  five patches every fast path declines (an added and a removed inner node,
  an added and a removed cycle-closing edge, and a removed leaf alone on its
  rank) run all four stages warm-started in 448ms to 548ms against a 797ms
  cold run on the 10k (Ryzen 9 9900X, Node 22.22.1), the slowest 0.69x of a
  cold run. That is a measurement over those five patches rather than a bound
  on every one; see "What a fallback costs" in
  `docs/docs/incremental-layout.md`.
- [x] **M3.10a** The session corpus: six scripted mutation sessions with
  stability metrics committed as golden files, and the docs page publishing
  the numbers.
- [ ] **M3.10b** The rest of the corpus: the softening decision (the held-pair
  cost compounds to 13.8% over a session against 1.59% over one patch, so run
  the same session under both order rules), the fallback cost over a session
  (M3.9b measured it per patch on 2026-11-23 UTC), the gap-policy measurements, and pricing the swap that
  would make M3.8a's position stage the default.

## M4: Renderer (`@prnt/dagr-render`)

- [x] **M4.1** First light: a three.js `WebGPURenderer` in `apps/demo`,
  orthographic 2D camera, pan and zoom, resize and devicePixelRatio.
- [x] **M4.2** SDF shapes in TSL: rounded rect and circle; fill, outline, and
  glow from one distance; derivative antialiasing.
- [x] **M4.3** Instanced rendering: one mesh per shape family, buffer
  bookkeeping as a pure, exhaustively tested module.
- [x] **M4.4** A real graph on screen: a `LayoutResult` drawn, node-to-instance
  mapping that survives adds and removes.
- [x] **M4.5** Edge ribbons: polyline and bezier tessellation, joins that do
  not pinch, dash-flow uniform.
- [x] **M4.6** Spring integrator: exact critically damped integration,
  retargetable mid-flight with no discontinuity and no fixed-timestep
  accumulator.
- [x] **M4.7a** Delta consumer, node half: one spring per node, retargeted by
  deltas, interruptible; `MotionFrame.settled`.
- [x] **M4.7b** Delta consumer, edge half: route vertices aligned by the union
  of both routes' arc-length parameters, one spring per aligned point,
  interruptible and compacted to the exact target route at rest.
- [x] **M4.7c** Delta consumer, the rest: bounds motion as a centre and two
  half-extents, `createSceneMotion` applying a delta across all three halves or
  not at all, and `createMotionLoop`, woken rather than started, stopping on
  the frame that says settled, with the scheduler as an option so a caller's
  coalesced frame is the loop's frame. Sizes do not spring. The demo that
  proves it moved to M5.3b, beside the React wiring it stands on, which
  shipped as M5.3a.
- [x] **M4.8a** Pick IDs: the encoding, the pixel arithmetic, and the stamp
  registry that refuses a stale answer.
- [x] **M4.8b** GPU picking, the pass: per-instance IDs to an offscreen
  target, single-pixel readback, hover highlight in the demo. Decide when the
  pass runs (every frame, or on pointer move), provisional until M4.10 prices
  it. The pass owes three properties: cleared to zero, blending off, no color
  management. Confirm the y flip and the vertex-buffer count M4.8a assumed.
  Since 2026-10-28 (`tsk_b6f2f936ae92`) the pass is `Renderer.pickNode`:
  each family's pick material reads five vertex buffers and writes the pick id
  over the shape's boundary, opaque and unblended, into a render target, where
  three applies no colour conversion. It draws only the device pixel under the
  pointer, into a one-pixel target, because three 0.185's readback counts rows
  from the top on WebGPU and from the bottom on WebGL2, so the bottom origin
  M4.8a assumed holds on WebGL2 only, and a one-pixel target has one row.
  Checked on a device by `bench/browser/backend-probe.mjs --pick` (see
  `bench/browser/README.md`, "Node picking (M4.8b)"), passing on AMD RDNA 2
  and Apple M4 in Chrome 156. Since 2026-10-28
  (`tsk_b6f2f936ae92`) `createPickedNodeHitProvider` in `@prnt/dagr-react`
  answers M5.2a's synchronous provider contract from those asynchronous picks:
  only from a pick settled for the same world point and displayed revision,
  stale otherwise, one pick in flight (unit tests only, no device run).
  `DagrCanvas` uses it behind `hitTesting="gpu"` for a mouse, priming picks
  from hover; touch and pen keep the CPU index (unit tests only). Since
  2026-10-28 `bench/browser/gpu-hover.mjs` drives that canvas with real mouse
  events over 10,000 laid-out nodes at the fit zoom: on AMD RDNA 2 in Chrome
  156, on `webgpu` and not a fallback adapter, every hover and click of 250
  samples per run named the node the CPU index puts there, at DPR 1 and 2,
  and since 2026-10-29 the same on Apple M4 in Chrome 156 (see
  `bench/browser/README.md`, "Hover and click at 10,000 nodes"). Since
  2026-10-28 `frame-profile.mjs --pick` prices the pass on AMD RDNA 2: one
  pick in flight on every frame at 10,000 nodes with springs in flight costs
  0.1 to 0.2 ms of CPU per pick, its effect on missed ticks did not separate
  from runs without it, and it holds about 0.2 MB of GPU buffers, with each
  pick's 4-byte readback buffer destroyed once read (see
  `bench/browser/README.md`, "What a pick costs a frame"). Since 2026-10-29
  the same holds on Apple M4 in Chrome 156, on `webgpu` and not a fallback
  adapter: at most 0.2 ms of CPU per pick at the median, missed ticks
  overlapping the runs without picks, and the same GPU bytes. So the pass runs
  on pointer moves, as `DagrCanvas` runs it, and the default stays `'cpu'`:
  a click while nodes glide and a press not hovered first are ignored on the
  GPU path, and touch and pen use the CPU index anyway. WebGL2's pick cost is
  not measured. Since 2026-10-28 the living graph demo (`@dagr/living-stage`,
  in `apps/demo` and the docs site's `/demos/living`) answers its mouse hover
  from GPU picks and lightens the hovered node's fill halfway to white, keeping
  the halo on what the last edit touched. On AMD RDNA 2 in Chrome 156,
  headless, with the canvas on `webgpu` and the adapter not a fallback, an
  uncommitted script moved Playwright's mouse onto a node and off it again
  five times over the built `apps/demo`, and the node's pixels turned to the
  lighter fill and back every time, at DPR 1 and 2. Edge hits started
  2026-10-29 (`tsk_a633c7bf733d`) with the policy and a CPU backend:
  `createEdgeHitIndex` tests the centrelines handed to `setEdges`, identified
  by their `SceneEdge` id, within a caller's tolerance (half the drawn width
  plus pointer slack, over the zoom), the nearer centreline winning and an
  exact tie going to the later edge. Nodes take precedence because they are
  drawn over edges, and the index answers for the routes it was built from, so
  a host rebuilds it with each displayed revision. Unit tests only, including
  agreement with a linear scan. The provider contract's `GraphHitTarget`
  gained an edge kind 2026-10-31, `{ kind: 'edge', edgeId }`: a provider can
  answer an edge and `useGraphInteraction` selects it under the node rule,
  unit-tested with the edge index across a reroute, a removal and a stale
  stamp. `DagrCanvas` reports edge hover and clicks 2026-10-31
  (`onEdgeHover`, `onEdgeClick`): on the CPU in either `hitTesting` mode,
  only after a fresh node miss, against an index of the edges as drawn and
  rebuilt when they change (the frame's points while edges glide), with the
  ribbon's half width plus the pointer's slack as the tolerance. Without an
  edge handler an edge stays background. Unit-tested without a device across
  node precedence, a glide, a reroute and a removal. Since 2026-10-31
  `frame-profile.mjs --edge-hit` prices the index on a device: on an NVIDIA
  GeForce RTX 4090 in Chrome 156, headed, on `webgpu` and not a fallback
  adapter (the adapter behind the renderer's device recorded, since the
  machine now has two GPUs), at 10,000 nodes and 13,169 edges with springs in
  flight and every node moving, a query takes 0.2 ms or less. Rebuilding the
  index every frame, what a click costs while edges glide, took 2.0 ms at the
  median over straight edges (one segment each) with no missed ticks, and
  12.0 to 14.1 ms over smooth edges (up to three each, 39,190), missing 64% to
  76% of ticks against 3.7% to 6.7% without it (see `bench/browser/README.md`,
  "What an edge hit costs a frame"). Hover's one rebuild in six frames and
  `DagrCanvas`'s own routes were not run, and WebGL2 is not measured. Since
  2026-11-06 UTC the index keeps its grid in flat typed arrays over the
  segments' bounds instead of a `Map` of arrays, with the same answers: in
  Node 22 on the WSL2 machine's Ryzen 9 9900X, over the same graph at three
  segments per edge, a build takes 4.5 to 4.8 ms at the median against 26.7
  to 27.7 before. Re-run on the device 2026-11-06 UTC (RTX 4090, driver
  32.0.16.2114, Chrome 157 headed, `webgpu`, not a fallback adapter, checked
  behind every device the page created, a 60 Hz display, so a 16.7 ms tick
  against 18 ms before; missed ticks compare only within one date's runs):
  rebuilding every frame took 1.8 ms at the
  median over straight edges with no missed ticks, and 4.8 to 4.9 ms over
  smooth ones, against 12.0 to 14.1 before, missing 41.7% to 50.7% of
  ticks against 6.0% to 13.0% without it, in frames whose `setEdges` takes
  about 9.5 ms. So edges stay on the CPU index and get no GPU pick id: a
  query is free, only a click's frame and at most one hover frame in six pay
  the rebuild, and a one-pixel pick would not cover the 4 CSS pixel
  tolerance without wider pick geometry. Revisit on a measured `DagrCanvas`
  hover or click workload that misses ticks, or for graphs well past 10,000
  nodes (see `bench/browser/README.md`,
  "What an edge hit costs a frame"). Since 2026-11-06 UTC the living graph
  demo lightens the edge under the mouse halfway to white, the node hover's
  rule, through `onEdgeHover` and an `edgeColor` callback. On the RTX 4090 in
  Chrome 157, headless, with the canvas on `webgpu` and the adapter behind
  every device the page created `nvidia` `lovelace`, not a fallback, an
  uncommitted script paused the demo,
  rested Playwright's mouse on an edge pixel of the built `apps/demo` at DPR
  1, and 234 pixels turned to the lighter edge colour, none before and none
  once the mouse left. DPR 2 and WebGL2 were not run.
- [x] **M4.9a** Backend selection and reporting: a `backend` preference,
  `renderer.backend` reports what came up, the differences documented, a
  browser probe harness counting pixels.
- [x] **M4.9b** Backend parity: the same TSL drawn through both backends on
  one machine, compared pixel by pixel with the tolerance derived from the
  antialiasing ramp and a control that must fail. Byte-identical on an Apple M4
  in Chrome 155. Passes on AMD RDNA 2 in Chrome 156 (2026-10-26) with 4 of
  1,760 edge-band pixels differing by 1. A hand-run check, not a CI gate.
- [x] **M4.10a** Profile the consumer path before optimizing: named backend,
  machine, graph sizes, rich-node tiers, edge styles, hit testing, update cost,
  frame-time distribution and memory. This is evidence, not a 60fps claim.
  First slice: `bench/browser/frame-profile.mjs`, shapes and straight edges
  from 1,000 to 10,000 nodes, still and animating, on WebGPU on an Apple M4 in
  Chrome 155. At load 4 to 5 every row holds one 60 Hz tick at the 95th
  percentile (under heavier load the animated 10,000 row's update tail grew),
  and the CPU cost per frame is `setNodes` and `setEdges` (about 5 ms at
  10,000) rather than `render`'s 0.4 ms; that slice did not measure GPU time. Edge
  styles (2026-10-18, `--edges`): dashed edges cost the same as straight ones,
  and smooth edges hold one tick still but not animating at 10,000 nodes,
  where re-tessellating 13,169 curves takes 26 ms a frame against 4 ms for
  the same points as polylines. Rich-node tiers (2026-10-18, `--nodes=rich`):
  a label and a card tier hold one tick at the 95th percentile at every size,
  still and animating, and add 1.2 to 1.5 ms to an animated frame at 10,000
  nodes, a cost that follows the node count rather than the 0 to 90 elements on
  screen. Node hit testing (2026-10-18, `--hit`): a query is under the
  browser clock's 0.1 ms, and rebuilding `DagrCanvas`'s CPU index over the
  nodes as drawn, which a click on an animated frame pays, is 1.5 ms at 10,000
  nodes; every row holds one tick. Edges, ports and GPU picking are not
  measured. Memory per pass (2026-10-19, `--memory`, counting GPU buffers and
  textures through `GPUDevice`, and the V8 heap plus typed-array stores
  after a forced collection): the empty renderer holds 55.3 MB of
  canvas-sized render targets at 1280 by 720 and DPR 1 (221.2 MB at DPR 2), 44.2 MB of them the 4x multisampled colour
  and depth, against 3.0 MB of node and straight-edge buffers at 10,000 nodes
  (12.3 MB of edges when smooth). Moving nodes allocates nothing; moving edges
  recreates the group's buffers every frame, 2.2 MB a frame straight and 12.5
  smooth, freed as it goes. The node and edge passes keep a CPU copy of what
  they upload, and rich-node tiers retain 1.0 KB of heap a node with no tier
  open. GPU time per pass is left to M4.10.

The original PR #159 experiment was measured while unmerged. Its
2026-10-26 Apple M4 measurements
reduced partial-motion `setEdges` to 1.8 to 2.0 ms from 3.0 to 3.1, at
retained moving-edge memory of 33.6 MB against 16.4. These historical results
do not validate the current integration or accept its memory trade.
The 2026-11-18 refresh instead uses a collectible spare only after copying
unchanged drawn routes. Three RTX 4090 pairs reduced partial-motion
`setEdges` from 3.1 to 3.2 ms to 2.2, with about 0.4 to 0.5 MiB of extra
post-GC backing stores during partial motion. Fully changed builds drop the
spare. All-moving `apply` still costs more in two pairs; pacing varies,
natural-GC peak memory is unmeasured, and the all-moving 60 Hz goal remained
unmet there. See the refreshed PR #159 section in `bench/browser/README.md`.

<a id="m410-current-outcome"></a>

- [ ] **M4.10** Performance: 10k nodes at 60fps, animating with springs in
  flight. Name zoom, DPR, backend, adapter, browser and machine; break frame
  time down by pass, including instance updates, draws and picking when enabled.
  **The all-moving 10k smooth-edge 60 Hz goal is met, with and without rich
  nodes, on an otherwise idle Apple M4 on WebGPU, and on the WebGL2 fallback in
  Chrome (2026-12-29 UTC), and remains unmet on the NVIDIA and AMD machines,
  not rerun since the changes that met it.**

  Current outcome (evidence through 2026-12-29 UTC):

  - On Apple M4, Chrome 155 headed, WebGPU, DPR 1, `fit`, 10k nodes with
    smooth edges and a tenth moving held the 16.7 ms tick in three paired runs on
    2026-10-25: `setNodes` 1.5 ms, `setEdges` 3.0 to 3.1 ms. See
    [the measured partial-motion row](bench/browser/README.md#with-shape-instances-checked-before-their-field-names-are-built-2026-10-25).
  - On AMD RDNA 2, Chrome 156 headed through WSL2, WebGPU, DPR 1, `fit`,
    cleaning given points in one pass reduced all-moving smooth `setEdges`
    to 6.7 to 7.0 ms (paired main: 7.2 to 7.6). Missed ticks did not separate:
    1.4% to 3.4% against 0.8% to 3.7%. The control tick changed from
    17.6 to 17.7 ms to 16.7 ms during the pairs; these results do not
    establish sustained 60 Hz. See
    [the latest retained tessellation change](bench/browser/README.md#with-a-routes-given-points-cleaned-in-one-pass-2026-10-27).
  - Allocation and GC remain measured costs, not a solved bottleneck. The
    2026-10-27 headless AMD capture counted 361 scavenges (757 ms pauses) and
    43 mark-compacts (260 ms) over 660 moving frames. The 2026-10-28 headed
    NVIDIA RTX 4090 profile attributes 53% to 59% of sampled allocation not
    reclaimed by scavenges to edge motion's `advance`. Sampling adds overhead
    and leaves 4 to 5 MiB per frame unreconciled with the trace. These adapters,
    modes and profiling runs cannot be compared as a frame-time trend. See
    [GC traffic](bench/browser/README.md#scavenges-mark-compacts-and-survivor-traffic-2026-10-27)
    and [site attribution](bench/browser/README.md#survivors-by-allocation-site-2026-10-28).
  - The retaining-path and allocation-space investigations (#186 and #189)
    found current-frame references and V8 pretenuring phases, without a bounded
    byte-identical runtime remedy. Forced full-GC snapshots and instrumented
    collector runs are diagnostic evidence, not ordinary frame performance.
  - The 2026-10-30 results matrix (#191) measured 10k nodes on NVIDIA RTX 4090,
    Chrome 156 headed, WebGPU, `fit`, DPR 1 and 2, three runs each. Every row
    holds the 16.7 ms tick except smooth edges with every node moving, which
    miss 3.9% to 5.1% of ticks at DPR 1 and 7.4% to 9.3% at DPR 2. GPU median
    and p95 stay below 3 ms (maximum 5.7), with timestamps still rounded to
    1,024 ns. Run 1 at DPR 1 paced every row at about 18 ms, cause not traced.
    These results do not establish the all-moving 60 Hz goal. See
    [the results matrix](bench/browser/README.md#results-matrix-at-10000-nodes-m410-2026-10-30).
  - The same rows on a second machine, 2026-10-31 on main `85ee77a`: Apple M4,
    Chrome 156 headed, `apple` `metal-3`, WebGPU, not a fallback adapter,
    `fit`, DPR 1 and 2, three runs each. Every row holds the tick except smooth
    edges with every node moving, which barely misses it (0.1% to 0.8% of
    ticks against the still modes' 0% to 0.4%). On that row, between
    retargets `setEdges` is 6.1 to 7.3 ms and `advance` 1.6 to 2.3, and
    retarget frames add 13.4 to 14.4 ms of `apply`. GPU median and p95 stay below 2 ms, with 1 ns
    timestamps. See
    [the Apple M4 matrix](bench/browser/README.md#the-same-matrix-on-an-apple-m4-2026-10-31).
  - The same rows in Playwright's WebKit 27.2 headed on that machine,
    2026-12-22 UTC, WebGPU, not a fallback adapter, three runs at each DPR:
    every row holds the tick except smooth edges with every node moving, which
    misses 3.3% in all six runs, about one per retarget, where `apply` takes 17
    to 18 ms against Chrome 159's 11.6 to 12.9 the same day. See
    [the WebKit matrix](bench/browser/README.md#the-same-matrix-in-webkit-on-the-apple-m4-2026-12-22).
  - An edge retarget reuses its intermediate arrays, 2026-12-22 UTC, with the
    same frames: on that row at DPR 1, three runs per build, WebKit's `apply`
    17 to 10 ms and its missed ticks 3.3% to 0% to 1%; Chrome 159's `apply`
    11.6 to 12.0 down to 7.5 to 7.7 ms, with no missed tick in 3,600 frames of
    either build. The NVIDIA and AMD rows were not rerun. See
    [the retarget change](bench/browser/README.md#with-an-edge-retargets-intermediates-reused-2026-12-22).
  - A node retarget carries its entries to the commit, 2026-12-22 UTC, with the
    same frames: Chrome 159's `apply` on that row 7.6 to 7.7 down to 6.9 to
    7.0 ms, WebKit's 9 ms with either build. No row's outcome changes. See
    [the node change](bench/browser/README.md#with-a-node-retargets-entries-carried-to-the-commit-2026-12-22).
  - That row at DPR 2 with both changes, 2026-12-23 UTC, three runs per browser:
    Chrome 159 missed no tick in 3,600 frames, against 0.3% to 0.5% on
    2026-10-31, and WebKit one of 900, against 3.3%. Checking and copying an
    edge's route in one pass was tried and dropped, since the profile did not
    show it. The NVIDIA and AMD rows were not rerun. See
    [the DPR 2 rows](bench/browser/README.md#both-retarget-changes-at-dpr-2-2026-12-22).
  - That row with rich nodes, 2026-12-23 UTC, three runs per cell: it still
    misses in both browsers, 0.1% to 3.6% in Chrome 159 and 0.5% to 4.8% in
    WebKit, over zoom 1 at DPR 1 and 2 and `fit` at DPR 1. Building a
    placement's error labels only on failure took Chrome's tier step from 1.1
    to 0.8 ms, with missed ticks not separating. See
    [the rich-node rows](bench/browser/README.md#rich-nodes-with-their-placement-labels-built-on-failure-2026-12-23).
  - Why that row's runs differ, 2026-12-23 UTC, at zoom 1 and DPR 1: in Chrome,
    other work on the machine is enough. It missed 0.3% with nothing beside it and 3.5%
    to 4.2% beside four busy processes; WebKit went from 2% to 3.2%, which does
    not reach its worst runs. The frame profile now reports `busyCores` per
    row. Next on this machine: shorten the retarget frame, about 20 ms of work
    in Chrome with nothing beside it. See
    [the load runs](bench/browser/README.md#what-moves-the-rich-node-row-between-runs-2026-12-23).
  - An edge's step is allocated at its own size, 2026-12-23 UTC, with the same
    ribbons: on that row at zoom 1 and DPR 1, three runs per build, `advance`
    is about 0.5 ms shorter in WebKit and 0.2 ms in Chrome, and WebKit missed 1,
    4 and 8 of 700 ticks against 9, 10 and 11. The retarget frame is still about
    20 ms of work in Chrome and 23 to 24 ms in WebKit, so it stays next. See
    [the step's allocation](bench/browser/README.md#an-edges-step-allocated-at-its-own-size-2026-12-23).
  - Where a retarget frame's extra time goes, 2026-12-24 UTC, on that row at
    zoom 1 and DPR 1: Chrome's longer `advance` there is one V8 scavenge landing
    inside it, not the springs, and the frame is over budget without it. Slicing
    a retarget's arrays to size took WebKit's `apply` from about 9.1 to 8.4 ms
    and left Chrome's about level. See
    [the retarget frame](bench/browser/README.md#where-a-retarget-frames-extra-time-goes-2026-12-24).
  - An edge is matched to its new route in one walk, 2026-12-24 UTC, on that row
    at zoom 1 and DPR 1: WebKit's `apply` went from about 8.2 to 7.4 ms and
    Chrome's stayed level. See
    [the one walk](bench/browser/README.md#an-edge-matched-to-its-new-route-in-one-walk-2026-12-24).
  - A new route is checked and copied in one walk, 2026-12-24 UTC, on that row
    at zoom 1 and DPR 1: WebKit's `apply` is 0.2 to 0.4 ms shorter and Chrome's
    is level. A retarget frame is still about 20.5 ms of work in Chrome and 22
    ms in WebKit. See
    [the route walk](bench/browser/README.md#a-new-route-checked-and-copied-in-one-walk-2026-12-24).
  - A moved node no longer goes into the `Map` a retarget plans in, 2026-12-24
    UTC, on that row at zoom 1 and DPR 1: Chrome's `apply` is 0.1 to 0.6 ms
    shorter and WebKit's is level. A retarget frame is still about 20 ms of work
    in Chrome and 21 in WebKit. See
    [the node plan](bench/browser/README.md#a-moved-node-planned-without-a-map-2026-12-24).
  - An edge is matched to its new route in typed arrays, 2026-12-25 UTC, on that
    row at zoom 1 and DPR 1: `apply` is 0.6 ms shorter in Chrome and 0.2 to 0.5
    in WebKit. A retarget frame is still about 19.5 ms of work in Chrome and 21
    in WebKit. See
    [the numbers](bench/browser/README.md#an-edge-matched-in-numbers-2026-12-25).
  - A one-colour edge group has its colours filled whole, 2026-12-25 UTC, on that
    row at zoom 1 and DPR 1: `setEdges` is 0.4 to 0.5 ms shorter between
    retargets in Chrome, at about 5.2 ms, and about 0.1 in WebKit, at about 5.4. A retarget
    frame is still about 18 ms of work in Chrome and 20.5 in WebKit. See
    [the fill](bench/browser/README.md#a-one-colour-group-filled-whole-2026-12-25).
  - A smooth span is flattened without boxing its numbers, 2026-12-25 UTC, on
    that row at zoom 1 and DPR 1: `setEdges` is 0.1 to 0.6 ms shorter between
    retargets in Chrome, at about 5.0 ms, and 0.1 to 0.2 in WebKit, at about 5.3.
    All work a frame does not separate in Chrome. A retarget frame is still about
    18 ms of work in Chrome and 21 in WebKit. See
    [the span](bench/browser/README.md#a-smooth-span-flattened-without-boxing-it-2026-12-25).
  - An edge's velocities are stepped without a new array, 2026-12-25 UTC, on that
    row at zoom 1 and DPR 1: all work a frame is about 1 ms shorter in WebKit,
    and 0.2 to 0.4 ms in Chrome between retargets. A retarget frame is still
    about 18 ms of work in Chrome and 20 in WebKit. See
    [the velocities](bench/browser/README.md#an-edges-velocities-stepped-without-a-new-array-2026-12-25).
  - A node's step makes only the point it hands out, 2026-12-26 UTC, on that row
    at zoom 1 and DPR 1: all work a frame is 1.4 to 1.9 ms shorter in Chrome
    between retargets and 2.0 to 2.8 ms on a retarget, and 0.1 to 0.3 ms shorter
    in WebKit between retargets. A retarget frame is about 16 ms of work in
    Chrome and still 19.5 in WebKit. See
    [the step](bench/browser/README.md#a-nodes-step-that-makes-only-its-point-2026-12-26).
  - A one-colour edge group keeps its colours and intensities between builds,
    2026-12-26 UTC, on that row at zoom 1 and DPR 1: all work a frame is 0.4 to
    0.6 ms shorter in WebKit and 0.2 ms in Chrome between retargets. A retarget
    frame is still about 19 ms of work in WebKit. See
    [the kept buffers](bench/browser/README.md#a-one-colour-groups-colours-and-intensities-kept-between-builds-2026-12-26).
  - Keeping the edges' GPU buffers between builds was tried and dropped,
    2026-12-26 UTC, on that row at zoom 1 and DPR 1: an ordinary frame is 1.0 to
    1.4 ms shorter in WebKit but 1.5 to 1.7 ms longer in Chrome. Cheaper arrays
    for matching edges to their new routes gave about 0.1 ms. See
    [the dropped buffers](bench/browser/README.md#edge-buffers-kept-on-the-gpu-tried-and-dropped-2026-12-26).
  - A one-colour edge group is drawn without per-edge colours and intensities
    until an edge is highlighted, 2026-12-26 UTC, on that row at zoom 1 and DPR
    1: all work an ordinary frame is 0.6 to 0.7 ms shorter in WebKit and level in
    Chrome. The first highlight costs about a frame's work, once. A retarget
    frame is still about 18.3 ms of work in WebKit, some 1.6 over a 60 Hz tick. See
    [the one-colour group](bench/browser/README.md#a-one-colour-group-drawn-without-per-edge-attributes-2026-12-26).
  - A retarget can be spread over two frames with `SceneMotion.prepare`,
    2026-12-27 UTC, on that row at zoom 1 and DPR 1, without a drawing that mixes
    two layouts: WebKit's 18.1 to 18.8 ms frame becomes two of about 15, and
    Chrome's 16 two of about 12.5, so both fit a 60 Hz tick. The change starts one
    frame later. See
    [the split retarget](bench/browser/README.md#a-retarget-spread-over-two-frames-2026-12-27).
  - `DagrCanvas` spreads its retargets the same way, 2026-12-27 UTC: on 10,000
    nodes laid out in about 7 ms, WebKit misses about 0.2 ticks an edit, from 1.
    Chrome does not separate. See
    [the split on `DagrCanvas`](bench/browser/README.md#the-split-retarget-on-dagrcanvas-2026-12-27).
  - `shapeEdgePath` reuses its typed arrays, 2026-12-27 UTC, on that `DagrCanvas`
    page: an ordinary frame is about 1.8 ms shorter in Chrome and about 0.4 in
    WebKit. Besides its layout, an edit's task was found to cost only about 1 to
    1.9 ms. See
    [path shaping on `DagrCanvas`](bench/browser/README.md#path-shaping-on-dagrcanvas-2026-12-27).
  - While edges move, `DagrCanvas` smooths them to a tenth of a pixel instead of
    0.5 world units where that is coarser, 2026-12-27 UTC: on that page, fitted
    at zoom 0.048, an ordinary frame is about 2 ms shorter in Chrome and 3 in
    WebKit. Zoomed in past 0.2 nothing changes. See
    [smoothing to the zoom](bench/browser/README.md#smoothing-to-the-zoom-2026-12-27).
  - `setEdges` takes the same minimum for the renderer's own smooth edges,
    2026-12-28 UTC: on the smooth all-moving row at `fit` and DPR 1, passing a tenth
    of a pixel makes an ordinary frame about 0.7 to 1.1 ms shorter in Chrome and 1.3
    to 1.7 in WebKit. No run missed a tick with or without it. See
    [the renderer's own edges](bench/browser/README.md#smoothing-the-renderers-own-edges-to-the-zoom-2026-12-28).
  - That row with rich nodes, rerun 2026-12-28 UTC on main `18b1fc9` with
    nothing changed: no missed tick in either browser at zoom 1 or `fit`, DPR 1
    or 2, over three or four runs a cell, where 2026-12-23 missed 0.1% to 6.3%. See
    [the rerun](bench/browser/README.md#rich-nodes-with-smooth-edges-rerun-2026-12-28).
  - The same row on the WebGL2 fallback, rerun 2026-12-28 UTC on main `ad52c0e`
    in Chrome 159 with nothing changed: no missed tick at zoom 1 or `fit`, DPR 1
    or 2, in three runs a cell, where 2026-11-15 missed 2.3% to 12.6%. See
    [the fallback rerun](bench/browser/README.md#rich-nodes-with-smooth-edges-on-the-webgl2-fallback-rerun-2026-12-28).
  - The row without rich nodes on the fallback, rerun 2026-12-29 UTC on main
    `30ff559` with nothing changed: no missed tick in Chrome 159 at zoom 1 or
    `fit`, DPR 1 or 2, in three runs a cell, where 2026-11-14 missed 1.0% to
    6.8%. WebKit 27.2, timed on the fallback for the first time, missed 16 of
    7,200 frames, and none of 2,400 on WebGPU. See
    [the plain-shape rerun](bench/browser/README.md#plain-shapes-with-smooth-edges-on-the-webgl2-fallback-rerun-2026-12-29).
  - The one 44 to 45 ms interval in each of those WebKit runs at DPR 1, traced
    2026-12-29 UTC to a leak on the fallback in every browser: three 0.180 to
    0.186 never delete a rebuilt geometry's vertex array, which kept about 7 MB
    of GPU memory a frame on this row until the renderer was disposed. The
    renderer now deletes it, and the interval is gone at DPR 1. See
    [the leak](bench/browser/README.md#vertex-arrays-leaked-on-the-webgl2-fallback-2026-12-29).
  - At DPR 2 WebKit still missed 2 to 6 ticks a run there, 2026-12-29 UTC, all
    after the profile's one-frame retarget. With the retarget split over two
    frames, as `DagrCanvas` does, it missed none at zoom 1 or `fit` in three runs
    of 354 frames a cell. See
    [the retarget frames](bench/browser/README.md#webkits-retarget-frames-on-the-fallback-at-dpr-2-2026-12-29).
  - With rich nodes there, 2026-12-30 UTC on main `5c32157`: no missed tick at
    DPR 1. At DPR 2 every run of 1,200 frames missed 3 to 7, one of them 70 to
    80 ms, 16 to 18 s in, and plain shapes do the same. WebKit leaves the edges'
    garbage uncollected until the machine runs out of free memory. See
    [the long runs](bench/browser/README.md#rich-nodes-on-the-fallback-in-webkit-2026-12-30).
  - `DagrCanvas` there, 2026-12-30 UTC on main `0fd520a`: its memory stays flat,
    under 900 MB. The growth is the profile page's own, from how its first
    seconds leave WebKit's collector, and one collection forced before the
    animation removes it. At zoom 1 and DPR 2 `DagrCanvas` misses a tick on 21 to
    28 of 39 edits, whose 8.4 ms task does not fit beside a 13.7 ms frame. See
    [the runs](bench/browser/README.md#dagrcanvas-on-the-fallback-in-webkit-2026-12-30).
  - `DagrCanvas` leaves a moving edge well out of view unshaped, 2026-12-30 UTC:
    there, at zoom 1 and DPR 2, an ordinary frame is 6.4 to 6.6 ms from 13.5 to
    13.6, and three runs of 19 edits missed no tick, from 8 to 14. Fitted,
    nothing changes. See
    [the edges](bench/browser/README.md#edges-out-of-view-left-unshaped-2026-12-30).
  - `setEdges` can do the same for the renderer's own smooth groups, 2026-12-30 UTC,
    opt-in through `smoothNear`: at zoom 1 and DPR 2 with every node moving it takes
    2.3 ms from 5.0 in Chrome 159 and 3 from 5 in WebKit 27.2 on WebGPU, and about
    as much less on the WebGL2 fallback. Fitted, nothing is gained. See
    [the runs](bench/browser/README.md#the-renderers-own-edges-out-of-view-left-unsmoothed-2026-12-30).
  - The steps beside it read longer because the frame has less work, 2026-12-31 UTC:
    a busy-wait for the saved time, the frame profile's `--spin`, gives most of it
    back in Chrome 159 and WebKit 27.2, so there is nothing to fix. See
    [the control](bench/browser/README.md#why-the-steps-beside-a-shorter-setedges-read-longer-2026-12-31).
  - `advance` no longer runs at one of two speeds in Chrome, 2026-12-31 UTC: some runs
    took about 1.3 ms rather than 0.8 throughout, because the edges' entries could stay
    spread out in memory. `resync` now lays them side by side. See
    [the entries](bench/browser/README.md#edge-entries-kept-side-by-side-2026-12-31).
  - Edges added through `apply` in one call are laid side by side too, 2027-01-01 UTC,
    which `DagrCanvas` with `animate` does when an empty graph is filled after it
    mounts. See
    [the added edges](bench/browser/README.md#edges-added-to-an-empty-scene-2027-01-01).
  - Edges added a few at a time need nothing more, 2027-01-02 UTC: V8 leaves most
    of their entries side by side, and a `DagrCanvas` grown to 9,887 edges by 50 edits
    spends about 0.05 ms a frame more in `advance` than one filled at once. No further
    M4.10 task is filed for this machine. See
    [the grown scenes](bench/browser/README.md#edges-added-a-few-at-a-time-2027-01-02).
  - Sizes below 10,000 on the same Apple M4, 2026-11-13 on main `918042d`:
    Chrome 157 headed, `apple` `metal-3`, WebGPU, not a fallback adapter,
    `fit`, DPR 1 and 2, three runs each, at 1,000, 2,500 and 5,000 nodes.
    Every row holds the tick, smooth edges with every node moving included:
    animated rows missed 0% to 0.3% of ticks, within the still rows' 0% to 0.5%. The
    heaviest, smooth all moving at 5,000, spends 2.8 to 3.3 ms in `setEdges`
    between retargets and 4.9 to 5.9 ms in a retarget's `apply`. GPU median
    and p95 stay below 1.7 ms. See
    [the smaller sizes](bench/browser/README.md#sizes-below-10000-on-the-apple-m4-2026-11-13).
  - Zoom 1 at 10,000 on the same Apple M4, 2026-11-13 on main `766fd04`:
    Chrome 157 headed, `apple` `metal-3`, WebGPU, not a fallback adapter,
    DPR 1 and 2, three runs each. The same rows hold the tick as at `fit`:
    smooth edges with every node moving barely misses it (0.2% to 0.3% of
    ticks against the still modes' 0% to 0.2%). That row's CPU steps match
    `fit`'s, since every node and edge is updated whatever the camera shows,
    and the GPU frame is shorter than at `fit` on every row (at most 1.64 ms),
    with most of the graph off screen. See
    [zoom 1](bench/browser/README.md#zoom-1-at-10000-nodes-on-the-apple-m4-2026-11-13).
  - Rich nodes at 10,000 on the same Apple M4, 2026-11-14 on main `31993d1`:
    Chrome 157 headed, `apple` `metal-3`, WebGPU, not a fallback adapter,
    `fit` and zoom 1, DPR 1 and 2, three runs each, every node moving.
    Straight edges hold the tick at both zooms. Smooth edges with every node
    moving miss 1.3% to 3.6% of ticks at zoom 1 (86 to 88 labels attached),
    and paired runs in one launch there (rich second) gave 1.4% to 2.4% against plain
    shapes' 0.2% to 0.4%. At `fit` that row missed 0.7% to 1.4%, against 0.1%
    to 0.8% without rich nodes on an earlier date and Chrome, unpaired. The
    timed tier work is about 1.5 ms a frame at either zoom; why zoom 1 misses
    more is not traced. GPU time matches the plain-shape rows at the median. See
    [rich nodes](bench/browser/README.md#rich-nodes-at-10000-on-the-apple-m4-2026-11-14).
  - The WebGL2 fallback at 10,000 on the same Apple M4, 2026-11-14 on main
    `215363d` with the harness's new `--backend=webgl2`: Chrome 157 headed,
    `renderer.backend` `webgl2`, every context on ANGLE's Metal renderer for
    the Apple M4, not SwiftShader, `fit`, DPR 1 and 2, three runs each. The
    same rows hold the tick as on WebGPU. Smooth edges with every node moving
    miss more: 1.0% to 2.2% of ticks at DPR 1 and 3.1% to 6.8% at DPR 2,
    against 0.8% and 0.3% in one WebGPU run at each DPR on the same day.
    `render` is shorter on WebGL2; the DPR 2 gap comes with higher readings in
    JavaScript steps that do not touch the backend, not traced. No GPU time on
    WebGL2 in these runs (timed 2026-11-15, below). See
    [the fallback rows](bench/browser/README.md#the-webgl2-fallback-at-10000-on-the-apple-m4-2026-11-14).
  - The WebGL2 fallback at zoom 1 at 10,000 on the same Apple M4,
    2026-11-14 on main `e816415`: Chrome 157 headed, `renderer.backend` `webgl2`, every context
    on ANGLE's Metal renderer for the Apple M4, not SwiftShader, DPR 1 and 2,
    three runs each. Smooth edges with every node moving miss 1.1% to 2.0% of
    ticks at DPR 1 and 1.1% to 3.9% at DPR 2, against 0.6% and 0.3% in one
    WebGPU run at each DPR on the same day. Every other row holds the tick,
    except one run of straight edges with every node moving at DPR 2 (1.8%,
    the longest interval 148 ms, not traced). No GPU time on WebGL2. See
    [the fallback at zoom 1](bench/browser/README.md#the-webgl2-fallback-at-zoom-1-on-the-apple-m4-2026-11-14).
  - The WebGL2 fallback below 10,000 on the same Apple M4, 2026-11-14 on
    main `a24dd45`: Chrome 157 headed, `renderer.backend` `webgl2`, every
    context on ANGLE's Metal renderer for the Apple M4, not SwiftShader,
    `fit`, DPR 1 and 2, three runs each, at 1,000, 2,500 and 5,000 nodes.
    Every row holds the tick, smooth edges with every node moving included:
    animated rows missed 0% to 0.3% of ticks, close to the still rows' and
    controls' 0% to 0.2%, and one WebGPU run at each DPR on the same day held
    every row too. On the heaviest row, smooth all moving at 5,000, a
    retarget's `apply` reads 6.8 to 8.2 ms against WebGPU's 5.2 and 5.4, not
    traced. No GPU time on WebGL2. See
    [the fallback below 10,000](bench/browser/README.md#the-webgl2-fallback-below-10000-on-the-apple-m4-2026-11-14).
  - The WebGL2 fallback with rich nodes at 10,000 on the same Apple M4,
    2026-11-15 on main `fe07d06`: Chrome 157 headed, `renderer.backend`
    `webgl2`, every context on ANGLE's Metal renderer for the Apple M4, not
    SwiftShader, `fit` and zoom 1, DPR 1 and 2, three runs each, every node
    moving. Straight edges hold the tick. Smooth edges with every node moving
    miss 2.8% to 3.2% of ticks at `fit` and 2.3% to 3.9% at zoom 1 at DPR 1,
    against 0.4% and 3.0% in one WebGPU run at each zoom on the same day
    (overlapping at zoom 1), and at DPR 2 7.7% to 9.7% and 11.8% to 12.6%,
    against 0.5% and 1.3%, with `advance` 2.0 to 2.7 ms higher on the
    fallback there, not traced.
    Above the fallback's plain-shape rows of 2026-11-14 at every zoom and
    ratio, but unpaired. No GPU time on WebGL2. See
    [the fallback with rich nodes](bench/browser/README.md#the-webgl2-fallback-with-rich-nodes-at-10000-on-the-apple-m4-2026-11-15).
  - The WebGL2 fallback's GPU time at 10,000 on the same Apple M4,
    2026-11-15 on main `20f461d` with `--gpu` reading
    `EXT_disjoint_timer_query_webgl2`, which Chrome 157 exposes there with no
    flags: `renderer.backend` `webgl2`, every context on ANGLE's Metal
    renderer for the Apple M4, `fit`, DPR 1 and 2, two runs each, paired with
    one WebGPU `--gpu` run at each DPR. The fallback's GPU frame is 1.1 to 2.3
    ms at DPR 1 and 3.9 to 6.7 ms at DPR 2 at the median, about two to five
    and a half times WebGPU's passes, and it fits in the tick on every row
    (longest frame 13.3 ms); whether it adds to the fallback's extra missed
    ticks on smooth edges with every node moving at DPR 2 was not measured.
    The reading is an upper bound on GPU busy time. See
    [the fallback's GPU time](bench/browser/README.md#the-webgl2-fallbacks-gpu-time-at-10000-on-the-apple-m4-2026-11-15).
  - Sizes below 10,000 on the NVIDIA RTX 4090, 2026-11-17 UTC on main `38f1ed8`:
    Chrome 157 headed on the Windows side of the WSL2 machine, `nvidia`
    `lovelace`, WebGPU, not a fallback adapter, `fit`, DPR 1 and 2, three
    runs each, at 1,000, 2,500 and 5,000 nodes. Every row holds the tick,
    smooth edges with every node moving included: animated rows missed 0% to
    0.4% of ticks, apart from one run's 2.5% that the other two did not
    repeat; still rows missed 0% to 0.3%, apart from one run's 4.6%; both are
    counted as outside disturbance, as are the 5,000-node smooth rows of one
    `--gpu` run, which missed up to 46.4% and held the tick on a re-run.
    The heaviest, smooth all moving at 5,000, spends 3.5 to 4.6 ms in
    `setEdges` between retargets and 7.9 to 8.7 ms in a retarget's `apply`,
    more than the Apple M4's. GPU median about 1.6 ms or less, with timestamps
    still rounded to 1,024 ns. The run was driven over SSH, where a Windows
    Chrome lands in session 0 and its WebGPU canvas presents nothing; the
    section says how it was started in the signed-in session instead. Since
    a later 2026-11-17 UTC change, `frame-profile.mjs` exits non-zero when a
    row's first frame lit no pixel, so a profile from session 0 fails instead
    of timing empty frames. See
    [the NVIDIA smaller sizes](bench/browser/README.md#sizes-below-10000-on-the-nvidia-rtx-4090-2026-11-17).
  - Zoom 1 at 10,000 on the NVIDIA RTX 4090, 2026-11-18 UTC on main `6167fd6`:
    Chrome 157 headed on the Windows side of the WSL2 machine, `nvidia`
    `lovelace`, WebGPU, not a fallback adapter, DPR 1 and 2, three runs
    each. The same rows hold the tick as at `fit`. Smooth edges with every
    node moving misses 11.5% to 18.0% of ticks, above the 2026-10-30 `fit`
    rows' 3.9% to 9.3%, but `fit` and zoom 1 measured in one launch the same day did
    not separate (7.1% to 16.1% against 6.9% to 10.2%, three readings near
    56% set aside as disturbance). The CPU steps do not depend on the camera,
    since every node and edge is updated; `setEdges` is 8.4 to 10.2 ms
    between retargets and a retarget's `apply` 19.8 to 20.7. GPU median and
    p95 about 1.6 ms or less, timestamps still rounded to 1,024 ns. See
    [zoom 1 on the NVIDIA adapter](bench/browser/README.md#zoom-1-at-10000-nodes-on-the-nvidia-rtx-4090-2026-11-18).
  - Rich nodes at 10,000 on the NVIDIA RTX 4090, 2026-11-18 UTC on main
    `3fe6d80`: Chrome 157 headed on the Windows side of the WSL2 machine,
    `nvidia` `lovelace`, WebGPU, not a fallback adapter, `fit` and zoom 1,
    DPR 1 and 2, three runs each, every node moving, in launches that paced
    at a 17.5 to 17.8 ms tick. Straight edges hold the tick at both zooms.
    Smooth edges with every node moving miss 5.6% to 18.1% of ticks at `fit`
    and 4.3% to 21.7% at zoom 1, and in six same-launch pairs at DPR 1 (rich
    second) rich missed more every time: 5.3% to 16.6% against plain shapes'
    3.6% to 3.9% at `fit`, 6.8% to 16.0% against 4.3% to 12.3% at zoom 1.
    The tiers' timed steps add 1.6 to 2.2 ms between retargets to a frame
    whose steps already sum to 14.2 to 16.2 ms. The gap shows at `fit` too,
    where no label is attached (the Apple M4 was not paired at `fit`). GPU
    median and p95 about 1.4 ms or less, timestamps still rounded to 1,024
    ns. See
    [rich nodes on the NVIDIA adapter](bench/browser/README.md#rich-nodes-at-10000-on-the-nvidia-rtx-4090-2026-11-18).
  - The WebGL2 fallback at 10,000 on the NVIDIA RTX 4090, 2026-11-30 UTC on
    main `6bd21ee`: Chrome 158 headed on the Windows side of the WSL2
    machine, `renderer.backend` `webgl2`, every context on ANGLE's D3D11
    renderer for the RTX 4090, not SwiftShader, `fit`, DPR 1 and 2, three
    runs each, each paired with a WebGPU run in the same launch (`nvidia`
    `lovelace`, not a fallback adapter), paced at a 17.6 to 17.9 ms tick.
    Every row holds the tick on both backends except smooth edges with every
    node moving: at DPR 1 it misses 5.3% to 7.2% of ticks against WebGPU's
    3.8% to 5.1%, more in every pair, with `render`'s p99 at 16.4 to 17.0 ms
    against 1.4 to 1.6 (not traced), and at DPR 2 1.6% to 4.6% against 3.2%
    to 3.9%, which do not separate. The WebGL2 timer query reads about a tick
    at p95 on still frames there, so it is not read as GPU work. See
    [the fallback on the NVIDIA adapter](bench/browser/README.md#the-webgl2-fallback-at-10000-on-the-nvidia-rtx-4090-2026-11-30).
  - The WebGL2 fallback at zoom 1 at 10,000 on the NVIDIA RTX 4090, 2026-11-30
    UTC on main `ac3f7f7`: the same machine, Chrome and pairing, 17.6 to 17.9
    ms tick. Every row holds the tick on both backends except smooth edges
    with every node moving: at DPR 1 it misses 5.7% to 6.6% of ticks against
    WebGPU's 4.5% to 5.8%, more in every pair by 0.5 to 1.2 points though the
    ranges overlap, and at DPR 2 it misses 2.5% to 4.3% against 2.5% to 3.7%,
    which do not separate. `render`'s p99 there is 15.4 to 16.6 ms at DPR 1
    and 9.1 to 9.9 at DPR 2 against 1.4 to 1.7 (not traced). See
    [the fallback at zoom 1 on the NVIDIA adapter](bench/browser/README.md#the-webgl2-fallback-at-zoom-1-on-the-nvidia-rtx-4090-2026-11-30).
  - The WebGL2 fallback at 1,000, 2,500 and 5,000 on the NVIDIA RTX 4090,
    2026-12-01 UTC on main `c0697c7`: the same machine, Chrome and pairing,
    `fit`, 17.6 to 17.8 ms tick. Every row holds the tick on both backends
    and no run missed one. `render`'s 10,000-node tail is not there (p99 at
    most 0.9 ms on smooth edges with every node moving); with every node
    moving at 2,500 and 5,000 a retarget's `apply` reads higher on the fallback
    in all but one pair, by up to 1.7 ms (not traced). See
    [the fallback below 10,000 on the NVIDIA adapter](bench/browser/README.md#the-webgl2-fallback-below-10000-on-the-nvidia-rtx-4090-2026-12-01).
  - The WebGL2 fallback with rich nodes at 10,000 on the NVIDIA RTX 4090,
    2026-12-01 UTC on main `f03c12f`: the same machine, Chrome and pairing,
    `fit` and zoom 1, every node moving, 17.6 to 17.9 ms tick. Straight edges
    hold the tick on both backends. Smooth edges with every node moving miss
    less on the fallback in eleven pairs of twelve, by 0.4 to 13.6 points: at
    zoom 1 13.3% to 22.9% of ticks at DPR 1 and 13.4% to 20.0% at DPR 2
    against WebGPU's 25.0% to 27.1% and 23.6% to 25.8%, at `fit` and DPR 2
    10.2% to 16.5% against 16.9% to 19.1%, and at `fit` and DPR 1 17.6% to
    18.7% against 16.0% to 21.3%, which do not separate. That is against this
    launch's WebGPU, which misses more on this row than on 2026-11-18, without
    overlap except at `fit` and DPR 1 (unpaired, not traced). The fallback's
    step medians sum lower in every pair, with `setEdges` 0.1 to 1.4 ms lower,
    and `advance` 0.6 to 1.6 ms lower in the five pairs with the widest gaps
    (not traced). `render`'s p99 on the fallback is 6.4 to 12.3 ms against 1.5
    to 1.6. See
    [the fallback with rich nodes on the NVIDIA adapter](bench/browser/README.md#the-webgl2-fallback-with-rich-nodes-at-10000-on-the-nvidia-rtx-4090-2026-12-01).
  - Timestamp steps and the WebGL2 timer query on the NVIDIA RTX 4090,
    2026-12-01 UTC on main `6c1a212`: Chrome 158 headed, `nvidia`
    `lovelace`, not a fallback adapter. On WebGPU the
    developer flag turns Chrome's 65,536 ns rounding off and 1,024 ns remains, a step most timestamps
    of a D3D11 program outside Chrome share. On WebGL2 (ANGLE D3D11) a
    `gl.flush()` removes the one-tick readings on still frames, and after the
    timer query those with a tenth moving (DPR 1, one run per row), but two
    NVIDIA driver resets in runs of that variant stopped the work, cause not
    established. The flush is not shipped
    and the fallback's GPU time stays open. See
    [the section](bench/browser/README.md#timestamp-steps-and-the-webgl2-timer-query-on-the-nvidia-rtx-4090-2026-12-01).

  Remaining task: `tsk_ad4b7ce0d93b` (Backlog, behind the 2026-10-29 priority
  refresh), complete the matrix with, on the NVIDIA adapter, a usable GPU
  time on the WebGL2 fallback (`tsk_d6038eef08ea`) and what selects the 1,024 ns
  step. After the two driver resets, measuring either on that desktop waits for
  the maintainer's agreement, or for another NVIDIA machine, so it is not ready
  for an unattended run. The Apple M4 cells are done. The 10k slice is merged; the whole matrix is not done.
  The [browser measurement record](bench/browser/README.md#springs-in-flight-on-webgpu-m410)
  preserves the optimization sequence, rejected experiments and reproduction
  details; [working notes](specs/roadmap-notes.md#m4-renderer-dagrrender)
  preserve historical decisions. CPU baseline inclusion remains the maintainer's
  call; GPU frame time cannot join the machine-matched Node gate. Publish the
  measured limit when the target is missed, without marking the goal complete.
- [x] **M4.11** HTML overlay: DOM elements positioned in world coordinates,
  culled and capped.
- [x] **M4.12** Rich nodes: HTML visuals with three-tier semantic zoom as
  library policy.

## M5: React + demo = v0.1

- [x] **M5.0** Landing page and the muslin re-port.
- [x] **M5.1** `@prnt/dagr-react`: `<DagrCanvas>`, `useDagr`, `<Html>`.
- [ ] **M5.2** Reusable selection, hover and gesture interaction. Split into
  the independently shippable slices below. Current source includes the opt-in
  GPU node adapter (M4.8b); port hits remain planned (M6.3a).
- [x] **M5.2a** Shared React gesture and controlled selection contract with a
  caller-supplied hit provider, demonstrated by the generic atlas. Define stable
  node/port identity, coordinate and scene-revision semantics, and stale-target
  rejection first. Record a bounded CPU interaction baseline before M5.2b. Click selects;
  drag pans. DOM controls and keyboard activation keep their native behavior.
- [x] **M5.2b** Native `DagrCanvas` node hit adapter using current displayed
  geometry, with shape, draw-order and stale-target tests. CPU implementation
  may ship independently of M4.8b; its limits and cost must be explicit.
  Shipped with `onNodeClick`, `onNodeHover`, `onBackgroundClick`, opt-in
  `navigation`, `apiRef` camera flights (`focusNode`, `fit`), `nodeTiers`
  level of detail, and `detectBackendSupport`. Ports are not hit targets
  (M6.3a owns them); edges became targets with M4.8b on 2026-10-31. See
  roadmap-notes.
- [x] **M5.3a** The animation a consumer gets for free: `useDagr` over
  `createLayout`, so an edit is a `relayout(patch)` with a `LayoutDelta` rather
  than a cold run, and `<DagrCanvas animate>` driving M4.7c's
  `createSceneMotion` and `createMotionLoop` off that delta, with the
  component's own coalesced frame as the loop's scheduler. Animation is a prop
  and the sprung box is handed to `onFrame`, so a following camera stays the
  caller's line of code. The engine runs in the graph listener, which is neither
  render nor an effect.
- [x] **M5.3b** The demo that proves it: an animated living demo (grow, prune,
  relayout), shipped as `@dagr/living-stage` and mounted by both `apps/demo` and
  the docs site's `/demos/living`, which is the deployed one. Three verbs, one
  `graph.batch` each, and a readout that counts what the delta moved and what it
  left alone. The camera decision holds: the graph is built so no edit can
  enlarge the drawing, which makes one fit correct forever, and the refit button
  is pressed by a person. Two shapes of the relayout verb were written and
  measured out: a rank change moved up to 30 of 32 nodes and made the drawing a
  rank taller in every variant of it, and a same-rank rebind moved none, in all
  200 places it could be applied.
- [x] **M5.4a** The tarball a consumer installs: `workspace:^` fixed (the
  publish command is `pnpm publish`), `src` shipped so source maps resolve,
  per-package README and LICENSE, `publint` + `arethetypeswrong` + a scratch
  install as a standing gate in `packaging/`. Lockstep versioning across the public packages (seven since 0.1.3),
  no changesets.
- [x] **M5.4b** Docs: Docusaurus getting-started, API reference pages for all
  packages, v0.1 readiness review, and all six packages published to npm
  (seven from 0.1.3, with the explorer).
  Registry checksums, dependency ranges, and a fresh external consumer were
  verified after publication.
  The `onLayout` continuity change is implemented: a fourth
  `continues` argument tells consumers whether the delta is relative to the
  last successful committed layout, with or without animation. Tests cover
  cold runs, skipped intermediate layouts, graph changes, and failed layouts.
  The living demo consumes this signal instead of keeping its own comparison.
- [x] **M5.5** Containment reserved in the graph model: `parent`,
  `update-node-parent`, the invariants, `PatchOp` documented as an open
  union. Layout ignores `parent` until M7.
- [x] **M5.6** `@prnt/dagr-explorer`: `DagrExplorer`, a generic interactive
  graph explorer (views, search, connection tracing, groups, details drawer)
  composed from named parts, with node content virtualized by on-screen size
  over a swappable base layer. Spec:
  `docs/superpowers/specs/2026-10-03-dagr-explorer-design.md`. Built in a
  maintainer-directed session, outside the queue above: M5.6c onward join that
  queue only if the maintainer places them there.
- [x] **M5.6a** `@prnt/dagr-render/core`: a three-free entry for `Camera2D`,
  `fitZoom` and `shapeEdgePath`, so a server never evaluates `three` to draw
  SVG.
- [x] **M5.6b** Package scaffold and pure core: types, validation, layout,
  search. Private until M5.6f. Self loops are kept and not drawn.
- [x] **M5.6c** Camera, viewport, SVG base, visible set, overlay tiers, pins.
  The pure core (camera arithmetic, the visible set, the point-to-node lookup)
  landed first as M5.6c-1. The React viewport that uses it landed as M5.6c-2,
  internal until M5.6d.
- [x] **M5.6d** Root state, remaining parts, `labels`, `DagrExplorer`,
  `styles.css`. Landed with `useExplorerApi` and a capped search list. The
  package is still private.
- [x] **M5.6e** Roving focus, spatial navigation, reveal, server rendering.
  One tab stop with arrow navigation to any node, mounted or not; every part
  renders on a server and hydrates cleanly. The package is still private.
- [x] **M5.6f** Docs, demos, bench, browser validation, measured SVG ceiling.
  The docs page, live demos and Node benches landed as M5.6f-1. M5.6f-2
  checked the demos in Chromium and WebKit at desktop and phone widths
  (`bench/browser/explorer-check.mjs`), which found and fixed two defects
  (`Escape` dropping focus to the page, and WebKit not scrolling past an
  unfocused graph), measured the SVG base smooth to about 4,000 nodes on an
  Apple M4, added `@prnt/dagr/explorer` and `@prnt/dagr/render/core` to the
  umbrella, and removed the package's `private` flag. Published in 0.1.3 on
  2026-10-05, with the maintainer's approval.

## Explorer learning and mobile track

**M5.7**, maintainer-directed 2026-10-26: Explorer teaches relationships through
rich summaries, explanations, examples and evidence, with essential reading
flows usable on a phone. This is an extension of M5.6, not a claim that the
existing phone-width browser checks establish a good mobile learning experience.
The implementation owner remains `@prnt/dagr-explorer`; demos exercise public
parts. Do not put the only fix in a demo stylesheet.

| Slice | Dispatch task | Outcome and exit check |
| --- | --- | --- |
| **M5.7a** Authoring skill and direction (merged) | `tsk_47bf1df19adb` | A portable [learning Explorer skill](skills/dagr-learning-explorer/SKILL.md), a typechecked example and sourced distribution/architecture findings. Runtime changes remain planned. |
| **M5.7b** Mobile reading baseline and repair (merged, PR #171) | `tsk_eb73b47f05e3` | Library details dock below in containers under 720px, preserving at least half the graph; default primary controls target 44px. Chromium headless touch evidence covers 320/390/768px containers in portrait/landscape, search/inspect/follow/close, scroll, pan/pinch/cancel, resize, browser visual zoom and reduced motion. Shared state, keyboard/focus return and SSR remain covered. [Evidence and limitations](bench/browser/explorer-mobile.md): WebKit reading checks passed on macOS on 2026-12-11, after a fix for focus not returning to its opener when the close button is tapped; real devices/software keyboards and desktop browser zoom remain unverified. WebKit gesture, real-device and software-keyboard checks carry to M5.8c (`tsk_7656d37da9de`). M5.7c is the successor. |
| **M5.7c** Shared-state outline reader | `tsk_17e1212b51f0` | An exported outline/list companion to the map, selectable at any width, using the same content, IDs, query, selection, trace and details. Resize and mode changes retain reading position/selection with explicit focus rules. One scenario suite exercises both presentations, controlled state, removal, cycles and SSR. Depends on M5.7b. Slice 1: an exported `ExplorerOutline` part lists the active view's nodes on the root's selection, query, trace and drawer as one tab stop, with jsdom scenario tests beside the map and a server render. Slice 2: `DagrExplorer` offers a Map or Outline choice at any width (`mode`, `defaultMode`, `onModeChange`); the map stays mounted and hidden behind the outline, keeping its camera through a resize or turn and leaving the tab order, and focus in the presentation that leaves moves to the same node in the other. jsdom scenario tests and a server render cover it; no real-device or screen-reader run. Follow-up 1 (PR #218): outline items take the map's default node names, the label then `labels.inGroup` for each group (jsdom tests). Follow-up 2 (PR #224): `ExplorerOutline` takes `nodeAriaLabel`, and `DagrExplorer` passes its one to the map and the outline (jsdom tests). Follow-up 3 (PR #227): outline items are memoized, so a focus or selection move re-renders only the items it changes rather than every item; in jsdom an arrow-key move over 5,000 items fell from about 60 ms to about 27 ms, the rest being the list's own pass over every node (jsdom tests, no browser measurement). Follow-up 4 (PR #230): the outline keeps its own scroll offset and puts it back when shown again, since a browser drops the offset of a box `display: none` removes (jsdom test that stands in for the browser's reset; no browser run). Follow-up 5 (PR #232): the drawer, which a switch mounts afresh inside the presentation that shows, keeps its body's scroll and the control focused in it, so a host flipping `mode` no longer drops focus to the page (jsdom test; no browser run). Follow-up 6 (PR #242): the `dagr-learning-explorer` skill stops calling the outline reader and docked details planned, says docking needs no host code, and tells an agent to use `mode` or `ExplorerOutline` only when the installed types export them, since neither is in 0.1.4 (docs only). Follow-up 7 (PR #265): the outline's scroll room after the last item applies only while the drawer docks below it, measured on the surface the drawer measures, not with a side panel (jsdom test; no browser run). Follow-up 8: virtualization is explicitly declined for this increment after [headless browser scaling measurements](bench/browser/outline-scaling.md): 5,000-item synthetic arrow dispatch through the next timer task had 3.9 to 4.3 ms medians and 4.6 to 4.8 ms p95s on the measured host. This does not establish input-to-paint latency or screen-reader behavior. Retain the full DOM list rather than remove offscreen text and native list children; revisit for a concrete large-list consumer or target-device latency evidence. Real-device and screen-reader checks remain with M5.8c. |
| **M5.7d-1** Portable skill installation | `tsk_a05bb1f08658` | Local and pinned-commit installs verified with skills CLI 1.7.4 on 2026-10-30; the installed example typechecks and runs search, inspect and follow against published `@prnt/dagr-explorer` 0.1.4 in headless Chromium. [README recipe](README.md#agent-authored-learning-explorers) and [evidence](specs/roadmap-notes.md#m57d-1-portable-skill-installation-2026-10-30-utc). |
| **M5.7d-2** Authoring evaluation | `tsk_1b6fb4253f02` | Compare skill-guided and baseline authoring on codebase, prerequisite and process briefs; verify correctness, relationship explanation and source/detail access. Depends on M5.7d-1. PR #269 records the three-brief pilot and independent packets; PR #271 records independent authoring evidence and skill corrections. These bounded runs do not complete the broader human or causal evaluation. Evaluate version-matched npm bundling separately, preserving the publication gate. |

Architecture direction: retain one `ExplorerRoot` state/command layer and one
learning-content model. Adapt the shell (toolbar, search, side panel versus
compact details) to available container space and pointer capability. A semantic
outline is a second presentation of the same graph, not a second renderer or
independent application. Shared selectors, content components and behavioral
contract tests prevent map/outline drift; do not copy search or adjacency logic.
The public API may need narrow additions where the shared outline exposes gaps.

Keep SVG/DOM for the first mobile slice. The native base remains its existing
[stage 2 task](#next-jobs-in-priority-order), `tsk_d2b0f45e432b`, for measured
rendering capacity, not user-agent detection. If SVG and native bases coexist,
they share layout, camera snapshots, visible sets and interaction semantics;
run the same behavioral tests for each, with visual parity tested separately.
A phone does not automatically mean a different GPU backend.

Prioritize readable details and relationships over stuffing every explanation
inside a node. Guided sequences and deep links can build on the report host;
new tour/audio APIs still require evidence from R4/R5. Learning success means
finding a concept, explaining a relationship and reaching its supporting detail,
not merely drawing more nodes. Research and unresolved alternatives are in the
[M5.7 working record](specs/roadmap-notes.md#m57-learning-explorers-and-mobile-2026-10-26-utc).

## Core mobile framework track

**M5.8**, maintainer-directed 2026-10-28: mobile is a framework contract across
Dagr surfaces, not only an Explorer demo or phone-specific renderer. Keep one
graph/layout model and preserve each host's controlled state. Shared mechanics
belong in the three.js-free renderer core; DOM event ownership belongs in
surface adapters; adaptive reading controls belong in Explorer/host UI. Do
not make core depend on React, Explorer state, browser globals or device names.

| Slice | Dispatch task | Outcome and exit check |
| --- | --- | --- |
| **M5.8a** Shared core touch navigation (merged, PR #175) | `tsk_98c8dffe7bda` | Export `createPinchGesture` and plain `PinchDelta`/`PinchGesture` types from renderer core/full entries. DagrCanvas and Explorer consume it. Tests cover stable first-two contacts, cancellation/lost capture, coincident fingers, CSS pixels at DPR 1/3 and three.js-free imports/consumer declarations. Keep existing focus/scroll policies. Review follow-ups (`tsk_c08c4296a204`, PR #196): Explorer ignores a child's lost capture during a viewport pan or pinch (also wrong in published 0.1.3 and 0.1.4), and DagrCanvas skips touch hover during a pinch and allows mouse and pen clicks after one. |
| **M5.8b** Visible viewport and occlusion | `tsk_e55c78e6012c` | Establish a shared CSS-coordinate visible-area contract for both camera adapters, measured against embedded containers, visual viewport resize/scroll, zoom, safe areas and software keyboards. Pure geometry in core, browser observers in adapters with SSR-safe lifecycle. Preserve camera/selection through resize and distinguish a resize from evidence of a keyboard. Depends on M5.8a. Slice 1 (PR #198), the shared geometry: `visibleFrame`, `coverInset` and `clipInset` in renderer core, unit fixtures for container clipping, overlay cover and visual-viewport occlusion, and Explorer's obstruction framing moved onto them unchanged. DagrCanvas framing (PR #200): `Camera2D.setInset` runs fitting, content limits and pan clamping in `visibleFrame(viewport, inset)`, unchanged without an inset, and `DagrCanvas`'s `inset` prop frames its first fit, `fit()` and `focusNode` there. Explorer observation (PR #199): Explorer's camera observes the visual viewport's resize and scroll, takes off only what it hides beyond the layout viewport, never refits on a visual-viewport-only change, and ignores the visual viewport while the page is pinch-zoomed; jsdom tests only. DagrCanvas observation (PR #201): the subtraction moves into core as `visualViewportInset`, which Explorer now uses unchanged, and `DagrCanvas` observes the visual viewport's resize and scroll, framing in the larger of its `inset` prop and `visualViewportInset` on each side and keeping the camera on a change; jsdom tests only. Flight retargeting (PR #202): a `DagrCanvas` `fit()` or `focusNode` flight still under way when the inset, the visual viewport or the canvas size changes works its target out again in the new frame, from where the camera is, and lands when it would have; Explorer already re-aims on a frame change by its own policy; jsdom tests only. Browser evidence (PR #203): `bench/browser/visible-frame-check.mjs` embeds both surfaces mid-page and, in Chromium 148 headless on WebGL2 at 390 by 844 and 320 by 568, finds both cameras, the selection and DagrCanvas's frame unchanged under page scroll, pinch-zoom with a visual pan and a shorter layout viewport, and DagrCanvas taking the new pixel ratio under an emulated 200% zoom; Chromium's protocol could not shrink the visual viewport at scale 1, so the software-keyboard case stays jsdom-only. The check's page-scroll and shorter-layout-viewport rows passed in WebKit 27.2 headless on an Apple M4 on 2026-12-17 (DagrCanvas on WebGPU, required by `--require-webgpu` since the same day, with a non-fallback adapter); its other three rows are `n/a` there. Still open: safe areas if a consumer needs them. Real software-keyboard and safe-area device evidence is blocked: no iOS or Android device is available to the agent. |
| **M5.8c** Surface/backend conformance | `tsk_7656d37da9de` | A common mobile scenario corpus for DagrCanvas/Explorer and SVG/WebGPU/WebGL2 where supported, with named product scroll/focus policies. Separate real iOS/Android, screen reader, safe-area and keyboard evidence from emulation. Measure DPR, memory and frame budgets; no unmeasured mobile 10k/60fps promise or user-agent backend fork. Depends on M5.8a/b. Slice 1 (PR #204): [`mobile-core-check.mjs`](bench/browser/README.md#shared-mobile-input-check) runs pinch, one-finger swipe ownership for each named scroll policy and Explorer's first-tap focus gate at 320x568, 390x844 and 768x1024, portrait and landscape. 42 of 42 pass in Chromium 148 headless touch emulation on Linux WSL2 (WebGL2 software), and each of five policy mutations listed in the README fails the run. WebGPU row (PR #205): `DAGR_CDP` attaches the same check to a running Chrome and then fails unless both canvases drew on `webgpu` and the page's default adapter is not a fallback; 42 of 42 pass on 2026-11-02 in Chrome 156 headless on the Windows side of the WSL2 machine, adapter NVIDIA `lovelace` (RTX 4090), and the drag-mode `touch-action` mutation fails it. That is touch emulation on a desktop GPU, not phone GPU evidence. Explorer draws SVG, so its rows in both runs are the SVG row. Reduced motion (PR #206): `focusNode` on both surfaces must still be flying two frames after the call, and under `prefers-reduced-motion: reduce` must have landed by then; 54 of 54 pass launched (Chromium 148, WebGL2 software) and attached (Chrome 156, `webgpu`, NVIDIA `lovelace`, not a fallback), and each surface ignoring the preference fails the run. Keyboard and controlled state: on a focused DagrCanvas, Left/Right pan, Down zooms out and the page stays put. On a focused Explorer, an arrow moves focus between nodes, - and + zoom, ArrowDown with no node below leaves the page put, and Escape leaves the graph. A controlled Explorer reports Enter and a tap through `onSelectedChange` but selects nothing until its `selectedId` prop changes, then opens details for the tapped node, and clears when the prop clears. All 72 pass launched (Chromium 148, WebGL2 software) and attached (Chrome 156, `webgpu`, NVIDIA `lovelace`, not a fallback). The run fails if the controlled prop is ignored, if Escape does not blur, if an Explorer node's arrow keys stop calling `preventDefault`, or if DagrCanvas's arrow keys stop calling it (that one fails both launched and attached). Resize mid-gesture: a pinch survives its section shrinking to 75% and a one-finger drag survives the viewport rotating, on both surfaces. DagrCanvas's camera viewport must follow the new box and its gesture must keep acting, Explorer must keep its drag state, the page must stay put, Explorer's drag state must clear on release, and a tap afterwards must hit a node. Explorer's zoom limits follow its area, so the shrink can move its scale. All 96 pass launched (Chromium 148, WebGL2 software) and attached (Chrome 156, `webgpu`, NVIDIA `lovelace`, not a fallback). The run fails if Explorer ends its pinch on a resize, or if DagrCanvas stops observing resizes after the first (launched and attached). Pixel-ratio budget: [`mobile-budget.mjs`](bench/browser/README.md#mobile-pixel-ratio-budget) fills a 390x844 DPR 3 and a 320x568 DPR 1 viewport with a 1,000-node DagrCanvas, `maxPixelRatio` unset, 2 and 1, and fails unless the drawing buffer is the viewport at `min(devicePixelRatio, maxPixelRatio)` (1170x2532, 780x1688 and 390x844 at DPR 3). On 2026-11-03 all six rows passed launched (Chromium 148, WebGL2 software) and attached (Chrome 156, `webgpu`, NVIDIA `lovelace`, not a fallback). Over a pinch and pan sent one touch event per acknowledgement, software rendering drew every 200 ms at 1170x2532 and every 50 ms at 390x844 with `render()` at 0.4 ms, and the RTX 4090 kept pace with one draw per event at about 17 ms at every ratio; the heap stayed at 7.1 to 7.3 MB. Neither is a phone GPU, so `maxPixelRatio` stays an opt-in with no default cap. DagrCanvas ignoring `maxPixelRatio` fails the launched run. Lost pointer capture: mid-drag and mid-pinch the check hands a contact's capture to the page body with no `pointercancel`. On both surfaces a drag's capture is the root's, and losing it must end the drag with the page put (and DagrCanvas's camera); Explorer captures both pinch contacts and must end its pinch; DagrCanvas captures neither contact of a two-finger pinch and follows touches on the window, so a contact whose implicit capture leaves the `<canvas>` element keeps its pinch (its handover policy, recorded, not changed). A fresh drag and pinch must work afterwards. All 120 pass launched (Chromium 148, WebGL2 software) and attached (Chrome 156, `webgpu`, NVIDIA `lovelace`, not a fallback). The run fails if DagrCanvas's gesture hook (launched and attached) or Explorer stops listening for `lostpointercapture`, if Explorer ends only a drag on a lost capture, or if DagrCanvas ends a contact on any element's lost capture. A pinch that began as a drag (PR #214): the first finger drags, so the root holds its capture, a second finger pinches, and the body takes the first finger's capture. Both surfaces must end the pinch and the drag with the camera and page put, and a fresh pinch must zoom. On 2026-11-04 all 132 pass launched (Chromium 148, WebGL2 software) and attached (Chrome 156, `webgpu`, NVIDIA `lovelace`, not a fallback). DagrCanvas's pinch tracker not listening for `lostpointercapture` fails the launched run at this row, with every earlier row at that size passing. Whether a real phone browser ever takes a touch's capture mid-gesture is untested. WebKit 27.2 on macOS passes Explorer's [reading checks](bench/browser/explorer-mobile.md#webkit) (2026-12-11, headless, taps only), and `mobile-core-check.mjs --browser=webkit` there passes the 42 rows that need only taps and keys on 2026-12-12 (both surfaces' keyboard and reduced motion, Explorer's first tap and controlled selection, a DagrCanvas tap), DagrCanvas on `webgpu`, not a fallback, with the 96 drag and two-finger rows recorded as `n/a`. Since 2026-12-15 the WebKit keyboard rows also check that the page stays put: the check holds ArrowDown for 100 ms, since WebKit stops a keyboard scroll at keyup, and either surface's arrow keys losing `preventDefault` then fails the WebKit run as it does the Chromium one. On 2026-12-16 `mobile-budget.mjs --browser=webkit` there passes its six pixel-ratio budget rows, the drawing buffer the viewport at `min(devicePixelRatio, maxPixelRatio)` with DagrCanvas on `webgpu`, not a fallback adapter (asserted since the same day by `--require-webgpu`, which the mobile input check's WebKit run also takes), and the heap and gesture recorded as `n/a`. DagrCanvas ignoring `maxPixelRatio` fails the WebKit run at the first capped row. Real iOS/Android, WebKit pinch, pan and swipe on either surface, software keyboard, safe areas, screen reader, drawing-buffer GPU memory and phone frame budgets remain unverified. |

M5.7b, the independent Explorer shell/reading repair, merged separately in
PR #171; this track does not duplicate it.
M5.7c remains the shared-state outline reader. A second presentation uses the
same content/commands, and a second backend uses the same geometry/input
contract. Neither is a reason to copy state or create a mobile-only package.

M5.8b's slices have merged, and so has M5.8c's emulated evidence. Safe areas
are deferred, and the real-device rows stay open until a device run. Renderer-performance tasks retain their
order, and the report track retains separate scheduling. Publication is still
human-gated. See the [mobile architecture guide](docs/docs/mobile.md) and
[M5.8 working record](specs/roadmap-notes.md#m58-core-mobile-architecture-2026-10-28-utc).

## M6: VDSL core in v0.1, interactions planned for v0.2 (`@prnt/dagr-vdsl`)

A toolkit for building a node-graph language, not a node-graph language. It
defines no ontology: no built-in node kinds, no config schema of Dagr's
invention; a consumer brings its own spec through an adapter. What Dagr
competes on is not this milestone's interactions, which incumbents already
solve well, but a graph that stays legible when it changes, which is M3. M6
demonstrates the claim; it is not the claim.

- [x] **M6.1** Node spec adapter: `defineRegistry` keyed on the consumer's
  kind union, threaded through as `NodeSpec<K>`.
- [x] **M6.2** Port typing and connection validation: a type token per port,
  a consumer-supplied compatibility predicate. Cycle rejection is a policy
  the adapter declares, not a default.
- [ ] **M6.3** Drag-to-connect on M5.2's interaction contract: add explicit port
  hit targets, an in-flight edge, and drop targets filtered by M6.2's predicate.
  Include keyboard connection and cancellation. GPU picking is not mandatory.
- [ ] **M6.3a** Port hit adapter through M5.2a's provider contract, including
  geometry, coordinate space, draw order, animation and stale-port semantics.
- [ ] **M6.3b** Accessible connection gesture on M6.3a, using M6.2 validation
  and committing exactly one graph mutation per successful connection.
- [ ] **M6.4** Subgraph nodes, drill-down form: containment via M5.5's
  `parent`, navigation into a container. The real work: one engine per
  container kept alive across navigation (re-entering must not be a cold
  run), and per-view patches derived from the root patch (outside ops
  dropped, boundary edges given a stand-in endpoint, a reparent as two
  patches to two engines). Boundary nodes are ordinary sources and sinks.
- [ ] **M6.5** Collapse and expand: a selection into a subgraph node and back,
  boundary edges rebound to its ports. Stability holds only for nodes whose
  rank survives the collapse; re-verify cyclic input against M3.7a's held
  reversed set, which the original notes predate.
- [ ] **M6.6** Two reference DSLs, deliberately unalike: one acyclic and
  value-shaped, one with feedback and a real-time evaluator. The second is
  the one that finds the wrong assumptions.

## M7: Compound layout (`@prnt/dagr-layout`)

Inline nesting: parents and children drawn together as nested boxes, rather
than M6.4's drill-down. What it touches, verified against the code: crossing
reduction (Forster's layered compound work), a per-edge minlen and weight
channel on the ranking view rather than a new ranker, positioning, and
`wire.ts`, which currently drops `parent`. The success criterion: reproduce
the campaign drawing without the hand-rolled tile packer, except the six grid
tiles, which are not a compound-layout problem. Not scoped into tasks until
M6.4 has shipped and drill-down has been used.

## Campaign demo track

Maintainer-requested (2026-08-14); the decision record is
[plans/2026-08-14-campaign-demo.md](plans/2026-08-14-campaign-demo.md). P3 to
P5 are M4.3 to M4.5 and live in M4.

- [x] **P1** `@dagr/campaign`: the dataset, 16 node kinds, 23 edge kinds,
  3,010 nodes and 7,100 edges at the default seed, structure tested as graph
  invariants across seeds.
- [x] **P2** Content-derived zoom limits, keyboard zoom.
- [x] **P6** Campaign cards through `createRichNodes` with per-kind sizes.
- [x] **P7** Deep links, hover highlight, committed screenshots, a schema
  docs page.
- [x] **P8** The demo on a public URL.

## Demo into the docs site

From [plans/2026-08-15-demo-into-docs.md](plans/2026-08-15-demo-into-docs.md).

- [x] **D1** `@dagr/campaign-stage` extracted, mounted at `/demos/campaign`,
  the separate demo service retired.
- [x] **D2** The campaign's own spacing; edges colored by where they come
  from.
- [x] **D3** Edge highlight on hover, via a per-edge channel.
- [x] **D4** The fixture out of the product docs and into its own package.
- [x] **D5** A drawn mark per kind, on the title tag and on the card.
- [x] **D6** The zoom as something a reader can read and press.

## Daily report track

Maintainer-requested (2026-10-17), in parallel with the renderer queue above
and never ahead of it. A daily report of this repository's own activity
(merged PRs, packages touched, milestones, reviews), published as an explorer
graph and read by the maintainer first. It lives in a folder of this
repository, runs on the shipped `@prnt/dagr-explorer`, and changes a package
only where the report hits a gap that R4's log records. The generated reports
are data, not source: they are written append-only outside `main`, never as a
PR a day. R tasks are taken by maintainer-directed sessions or a job dedicated
to this track, not by the renderer queue's daily increment, so "the first
ready slice" above never means an R task. The decision record is in
`specs/roadmap-notes.md` under "Daily report track".

- [x] **R1** Report format v0 and its validator: views, nodes with rich
  content, sources, confidence, status against the previous report, and a
  tour. Node ids derive from stable names (PR number, package name, milestone
  id), so a thing that persists keeps its place from one day to the next.
  Done in PR #187: the private `apps/reports` workspace holds the contract,
  `validateReport`, `entityId`, and the valid and invalid fixtures R2 and R3
  share. It has no generator or host.
- [x] **R2** Manual generator (PR #266): validates one daily JSON briefing
  from repository history and GitHub PR records into an explicit private,
  append-only directory outside the checkout. Same-day retries retain the
  valid existing report. Scheduling and the R3 reader are separate work.
- [ ] **R3** Host app on `DagrExplorer`: a tour bar, deep links and a source
  list built on `ExplorerApi`, with a zero-click text outline. No package
  changes.
- [ ] **R4** Two to three weeks of daily use by the maintainer, with a short
  log of what was skipped, what confused, and what was missing. The log
  decides R5.
- [ ] **R5** Promote only what the log asks for into `@prnt/dagr-explorer`:
  highlight sets, fit to a set, deep-link helpers, then an `ExplorerTour`
  part, then cross-day stability through the incremental engine.
- [ ] **R6** Narration experiment: one TTS clip per tour step with a
  transcript, played by a plain `<audio>` element. Kept only if used. Ambient
  sound is out of scope.

## Tracked, not promised

Web-component wrapper, private 3D camera exploration, Remotion tutorials, and
release automation. Initial npm publication is complete; future publication
remains human-gated. Private experiments are not public release fixtures.
