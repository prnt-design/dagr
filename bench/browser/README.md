# Browser measurements

What a browser does that the rest of `bench/` cannot reach.
`label-throughput.html` drives `@prnt/dagr-render`'s HTML overlay in a real browser
and `label-throughput.mjs` opens it, runs a plan and prints the numbers.
`card-heights.mjs` renders every campaign card and reports the tallest per kind.
`frame-profile.html` and `frame-profile.mjs` time the shape renderer's frames on
WebGPU by graph size, edge style, node mode and node hit testing, still and
animating, with `--memory` measure what each pass holds in GPU and heap
memory, with `--gpu` the GPU time of each pass (of each frame on WebGL2), and with `--motion=springs`
animate through `createSceneMotion`, with `--moving` retargeting only a share
of the nodes, and with `--backend=webgl2` draw through the WebGL2 fallback.
`backend-probe.html` and `backend-probe.mjs` are the first of several files
the directory name undersells: they do not measure anything, they CHECK
something, which is which backend `@prnt/dagr-render` comes up on and whether the
shapes reach the canvas once it has. They live here because this is where the
browser is, and because the rule below about a committed harness applies to them
exactly as it does to a measurement. `gpu-hover.mjs` and `gpu-hover-page.mjs`
check the same way that `DagrCanvas`'s GPU hit testing answers hover and
clicks at 10,000 nodes. `windows-chrome.mjs` lets the probe, the frame
profile, the GPU hover check, the mobile input check and the mobile
pixel-ratio budget reach a Windows GPU from WSL2.

The public surfaces have checks of their own. `mobile-core-check.mjs` replays
one touch sequence on DagrCanvas and Explorer (the
[shared mobile input check](#shared-mobile-input-check)), `mobile-budget.mjs`
holds a phone-sized DagrCanvas to its pixel ratio (the
[mobile pixel-ratio budget](#mobile-pixel-ratio-budget)),
`visible-frame-check.mjs` checks both surfaces' visible frame (the
[visible frame check](#visible-frame-check)) and `explorer-check.mjs` validates
`@prnt/dagr-explorer` ([the explorer check](#the-explorer-check-and-the-svg-ceiling)).
Each `*-page` file (`.mjs` or `.tsx`) is a page that one of the runners here
loads in the browser, not a script for node.
`explorer-mobile.mjs` is documented in [explorer-mobile.md](explorer-mobile.md),
and [outline-scaling.md](outline-scaling.md) records the outline measurements
behind M5.7c's virtualization decision, with its raw samples in
`outline-scaling.json`; `results/` keeps the raw evidence of one recorded run
([PR #159 refreshed](#pr-159-refreshed-with-reclaimable-partial-motion-spares-2026-11-18)).
`edge-lifetime.mjs`, `edge-lifetime-snapshot.mjs` and `edge-space.mjs` are heap
diagnostics for edge motion, described under
[frame-point retainers](#frame-point-retainers-2026-10-29) and
[where the frame points are allocated](#where-the-frame-points-are-allocated-2026-10-30).

**Nothing here runs in `pnpm bench:ci`, `pnpm bench:gate` or CI.** The
baseline gate both commands share compares Node medians against a committed
baseline on one machine; a browser frame time cannot join it, for the reason
M4.10's roadmap entry already gives about GPU frame times: there is no automated
way to re-measure it, even on the baseline machine. What this directory is for
is answering a question once, with numbers, and writing down how the numbers
were taken so somebody can disagree with them later. Since CI installs no
browser, the checks run by hand too, with their results recorded below beside
the browser they ran on.

**A harness only counts once it is in the repo.** These files are committed,
and that is the point: a measurement script kept in a scratch directory is
outside `pnpm lint`, outside `pnpm typecheck` and outside review, so every
green gate while it lives there is true and says nothing about it.
`card-heights.mjs` went red on its first lint the moment it was committed,
having "passed" for an entire review cycle from a scratchpad.

## Shared mobile input check

`mobile-core-check.mjs` replays one touch sequence on both public surfaces:
DagrCanvas and Explorer. It tests the stable first-two-finger pair through a
third contact, an ignored extra-finger move, cancellation and a fresh pinch.
It also checks which of page and camera a one-finger swipe moves under each
scroll policy in [mobile.md](../../docs/docs/mobile.md):

- DagrCanvas `touchNavigation="drag"`: the camera pans and the page stays.
- DagrCanvas `touchNavigation="two-finger"`: the page scrolls and the camera stays.
- Explorer, unfocused: the page scrolls and the graph does not drag.
- Explorer, focused: the graph takes the drag and the page stays. Its camera
  may not move, because Explorer clamps a pan away from a graph that fits.

It also checks that Explorer's first tap on an unfocused graph focuses it
without selecting a node, and that a second tap selects the tapped node.
On each surface, `focusNode` must still be short of its target two frames
after the call, and under `prefers-reduced-motion: reduce` must reach the same
target by then and stay there.
On a focused DagrCanvas, Left and Right must pan, Down must zoom out, and the
page must stay put. A tap on a DagrCanvas node must reach `onNodeClick`, with
no first-tap gate. On a focused Explorer, an arrow must move focus to another
node, - and + must zoom, ArrowDown with no node below must not scroll the
page, and Escape must leave the graph. A controlled Explorer (`selectedId`
with `onSelectedChange`) must report Enter and a tap to its owner without
selecting anything. Once the owner passes the tapped id as `selectedId`, that
node must be selected with details open, since the tap asked to inspect it,
and clearing the prop must clear both. A pinch and a one-finger drag must
survive a resize under them, and each surface must end or keep a gesture whose
pointer capture is taken away as its policy says (see the resize and
lost-capture rows below).
Each check runs at 320x568 DPR 1, 390x844 DPR 3 and 768x1024 DPR 2, in portrait and
landscape. A swipe holds still before lifting, so a page scroll ends without a
fling that would still be moving the page in the next scenario. The check
writes screenshots and `report.json`, with the backend each canvas drew on and
the page's default WebGPU adapter per size, and closes or detaches from its browser on
success or failure. The page is served through Playwright routes, so an
attached Chrome on another host loads it too, on a loopback origin, since
WebGPU needs a secure context.

```bash
pnpm build
# Install browser-only tools outside the workspace, or use bench/browser.
npm --prefix /tmp/dagr-browser install --no-save playwright-core esbuild
# Install Chromium with the same Playwright dependency, if not cached.
/tmp/dagr-browser/node_modules/.bin/playwright-core install chromium
DAGR_BROWSER_DEPS=/tmp/dagr-browser node bench/browser/mobile-core-check.mjs
```

`--out=DIR` selects an output folder; `DAGR_CHROMIUM` selects a Chromium binary.
The 2026-10-28 run passed all four pinch scenarios (both surfaces at 320 CSS
pixels DPR 1 and 768 DPR 3) in Chromium 145.0.7632.6 headless touch emulation.
On 2026-11-02 the matrix passed all 42 scenarios (12 pinch, 24 swipe, 6 first
tap) on Linux WSL2 in Chromium 148.0.7778.96 headless touch emulation, with
DagrCanvas on WebGL2 software rendering. Each of five mutations to the built
packages failed the run: drag mode given `touch-action: pan-x pan-y`,
two-finger mode ignored, Explorer's first-tap gate removed, and Explorer's
`touch-action: none` set always or never. The launched run is a shared
input/camera correctness check, not real-device, WebGPU hardware, visual parity
or performance evidence. The fixture deliberately uses the public package
entries and one dependency graph; build current source first.

`DAGR_CDP` attaches to a running Chrome instead of launching one, and the run
then fails unless both canvases drew on `webgpu` and the page's default WebGPU
adapter reports `isFallbackAdapter: false`. `--require-webgpu` makes a
launched browser's run fail the same way. On WSL2, start the Windows side's
Chrome with `windows-chrome.mjs` (see [From WSL2, through the Windows side's
Chrome](#from-wsl2-through-the-windows-sides-chrome)):

```bash
node bench/browser/windows-chrome.mjs --headless   # leave running
DAGR_CDP=http://127.0.0.1:9445 DAGR_BROWSER_DEPS=/tmp/dagr-browser \
  node bench/browser/mobile-core-check.mjs
```

On 2026-11-02 the attached run passed all 42 scenarios in Chrome 156.0.8078.74
headless on the Windows side of the WSL2 machine, both DagrCanvas instances on
`webgpu` at every size, adapter `nvidia` `lovelace` (the GeForce RTX 4090), not
a fallback. Drag mode given `touch-action: pan-x pan-y` failed it, and a first
attempt from a non-loopback origin, where `navigator.gpu` is absent and the
canvases fell back to WebGL2, was refused. Explorer draws SVG whatever the
backend, so its rows in both runs are SVG rows. This is touch emulation on a
desktop GPU: it shows the input and camera contract holds on the WebGPU
backend, not that a phone's GPU or browser behaves the same.

The reduced-motion rows added 12 scenarios. On 2026-11-02 the launched run
passed all 54 in Chromium 148.0.7778.96 headless (DagrCanvas on WebGL2
software), and the attached run passed all 54 in Chrome 156.0.8078.74 headless
on the same Windows side and adapter as above, both canvases on `webgpu`, not a
fallback. Two more mutations to the built packages failed the run: DagrCanvas
flying for 450 ms whatever the preference (launched and attached), and
Explorer easing whatever the preference (launched).

The keyboard and controlled-selection rows added 18 scenarios. On 2026-11-02
the launched run passed all 72 in Chromium 148.0.7778.96 headless (DagrCanvas
on WebGL2 software), and the attached run passed all 72 in Chrome
156.0.8078.74 headless on the same Windows side and adapter, both canvases on
`webgpu`, not a fallback. Four more mutations to the built packages failed
the launched run: Explorer ignoring a controlled `selectedId`, Escape not
blurring the graph, an Explorer node's arrow keys not calling
`preventDefault`, and DagrCanvas's navigation keys not calling
`preventDefault`. Each of the last two lets ArrowDown scroll the page. The
DagrCanvas one also failed the attached run. These are desktop keyboard events on a touch-emulated
page, not software-keyboard or screen-reader evidence.

The resize rows added 24 scenarios, each on DagrCanvas and Explorer:

- **Pinch, container shrinks:** two fingers spread, the surface's section
  shrinks to about 75% of its width, then the fingers close. DagrCanvas's camera
  viewport must match the new box and its scale must follow the fingers
  (a factor of 0.8). Explorer's must fall and it must still be dragging.
  Explorer's zoom limits follow its area, so the shrink itself can move its
  scale and the new minimum can clamp the closing pinch, but the scale must
  still fall.
- **Drag, viewport rotates:** one finger drags, the viewport swaps width and
  height, and the finger drags on. DagrCanvas's camera viewport must match the
  new box and the camera must pan the 30 CSS pixels the finger moves.
  Explorer must keep its drag state. As in the swipe rows, its camera is not
  checked, so an Explorer that kept the state but ignored the finger after a
  rotation would pass.
- **Both:** the camera stays finite, the page does not scroll during the
  rest of the gesture, Explorer's `data-dragging` clears on release, and a tap
  afterwards must hit a node on screen: DagrCanvas's `onNodeClick`, Explorer's
  selection.

Explorer often ends zoomed in between nodes, with none on screen. It then
flies to an unselected node before the tap, and the report records
`flown: true`. In Chromium 148 at 320x568, a tap on Explorer made at once
after a drag across a rotation delivered `pointerdown` and `pointerup` to the
node, and a temporary capture listener on the window, which runs before
Explorer's own click handling, saw no `click`. After a 400 ms pause the click arrives, so the
check waits that long before the tap after each drag row. A regression that
drops a tap made straight after such a drag would therefore pass. The tap
after each pinch row has no added pause, though it still follows the check's
usual wait for the page and camera to come to rest.

On 2026-11-03 the launched run passed all 96 in Chromium 148.0.7778.96
headless (DagrCanvas on WebGL2 software). The attached run passed all 96 in
Chrome 156.0.8078.74 headless on the same Windows side and adapter, both
canvases on `webgpu`, not a fallback. Two mutations to the built packages
failed it:

- Explorer ending its pinch when it measures a resize failed the launched run.
- DagrCanvas's `ResizeObserver` disconnecting after its first measure failed
  both the launched and the attached run.

The lost-capture rows added 24 scenarios, 12 on each surface.
Mid-gesture, the check hands a contact's pointer capture to the page body with
`setPointerCapture`, so the surface sees `lostpointercapture` and no
`pointercancel`:

- **Drag:** one finger drags far enough to pan, and both surfaces hold its
  capture on their root. Once the capture is taken, the drag state must clear
  and the page must stay put, and on DagrCanvas the rest of the finger's travel
  must not move the camera. Explorer's camera is not checked, since it clamps
  a pan of a graph that fits. After release, a fresh drag must start and end,
  and on DagrCanvas pan the camera.
- **Pinch:** from `focusNode`'s zoom, landed at once under reduced motion,
  two fingers close and must move the camera, then the second finger's capture
  is taken. Explorer holds both contacts' capture on its viewport, so its pinch
  must end and its drag state clear. Its camera staying put adds little, since
  Explorer hears moves only on its viewport and the body now gets them. DagrCanvas
  captures no contact of a pinch that starts with two fingers and follows
  touches on the window. The second finger's capture is the `<canvas>`
  element's implicit one, and DagrCanvas treats a child losing capture as a
  handover, so its pinch must keep following the finger. These are the two surfaces' policies as built, not
  one shared rule.
- **Both:** the camera stays finite, the page does not scroll, no drag state
  remains after release, and a fresh pinch must zoom by the fingers' ratio.

On 2026-11-03 the launched run passed all 120 in Chromium 148.0.7778.96
headless (DagrCanvas on WebGL2 software). The attached run passed all 120 in
Chrome 156.0.8078.74 headless on the same Windows side and adapter, both
canvases on `webgpu`, not a fallback. Four mutations to the built packages
failed it:

- DagrCanvas's gesture hook not listening for `lostpointercapture` failed the
  launched and the attached run.
- Explorer not listening for `lostpointercapture` failed the launched run.
- Explorer ending only a drag, not a pinch, on a lost capture failed the
  launched run.
- DagrCanvas ending a contact when any element loses its capture, not only its
  root, failed the launched run.

The drag-then-pinch row added 12 scenarios, 6 on each surface. One finger
drags far enough to pan, so the surface's root holds its capture, then a
second finger lands and closes, and the camera must move. The body then takes
the first finger's capture. The browser reports that with the finger's next
event, so the first finger moves 2 CSS pixels before the second moves on.
Both surfaces must end the pinch and the drag: the second finger's travel must
not move the camera, and the page must stay put. After release a fresh pinch
must zoom by the fingers' ratio. This is the only row where DagrCanvas's pinch
tracker ending a root-held contact is observable, the one case its
`lostpointercapture` listener ends a contact. On Explorer, losing either pinch
contact takes the same path, so its half repeats the pinch row from the other
finger.

On 2026-11-04 the launched run passed all 132 in Chromium 148.0.7778.96
headless (DagrCanvas on WebGL2 software). The attached run passed all 132 in
Chrome 156.0.8078.80 headless on the same Windows side and adapter, both
canvases on `webgpu`, not a fallback. DagrCanvas's pinch tracker not listening
for `lostpointercapture` failed the launched run at the new row, after every
earlier row at that size passed.

`--browser=webkit` launches Playwright's WebKit instead (install it with
`playwright-core install webkit`). Playwright can send WebKit a tap but no
drag or second finger, so the swipe, pinch, resize and lost-capture rows are
recorded as `n/a`, never as passes: 16 of the 23 rows per size. The first-tap,
reduced-motion, keyboard, controlled-selection and DagrCanvas tap rows run.

On 2026-12-12 that run passed all 36 rows it could send then, with 96 `n/a`, in
WebKit 27.2 (Playwright 1.66) headless on an Apple M4 running macOS 27.2.1. Both
canvases drew on `webgpu` at every size, adapter `apple`, not a fallback. The
same check passed all 132 in Chromium 160.0.8195.19 headless there, on WebGL2
software. Four mutations to the built packages failed the WebKit run:
DagrCanvas or Explorer flying whatever the motion preference, Explorer ignoring
a controlled `selectedId`, and Escape not blurring the graph.

Two more did not then: DagrCanvas's or Explorer's arrow keys not calling
`preventDefault`. Without it, this page still scrolled on only 2 of 144
ArrowDown presses in Playwright's WebKit, whatever the wait before the key,
while a plain page with no graph scrolled on 29 of 30. So the WebKit keyboard
rows reported `pageStays` as `n/a`.

The first WebKit run failed Explorer's reduced-motion row, because the check
called `focusNode` before the page had rendered a frame under the new
preference. Until then WebKit answers a `MediaQueryList` the page already
holds, as Explorer does, with the old value. The check now lets two frames
pass first.

The DagrCanvas tap row, added later on 2026-12-12, adds 6 scenarios: the
graph is fitted, a tap lands on a node above the middle of the canvas, and
`onNodeClick` must report that node once. In WebKit it is the canvas's first
touch. With it, the WebKit run passed 42 with 96 `n/a`, and the Chromium run
passed all 138, on the same machine, browsers and backends as above. Two
mutations to the built React package failed the WebKit run at the tap row:
counting a single touch as a pinch, and flipping the tap's vertical position
before the hit test. The row taps a node's centre, so it says nothing about
touch tolerance near an edge.

One of that day's Chromium runs failed instead at Explorer's 1024x768
resize-drag row, in the tap after the drag. The check without the tap row
failed there too, in 1 of 6 runs at that size. On 2026-12-14 a trace found
the cause in the check, not the package: that row flies the Explorer to a node
before the tap, and the check read the node's position while the flight was
under way and tapped 400 ms later, by when the camera had moved about 105 CSS
pixels. A quiet interval cannot tell a slow software-rendered flight from
rest, so the check now flies under reduced motion and reads a node only once
Explorer's plane is at rest: not composited, its transform unchanged for five
frames. That size alone then passed 30 of 30 runs on the same Apple M4, 10
in Chromium 156 and 20 in Chromium 160 headless, and the whole check passed
in both engines with the counts above.

On 2026-12-15 the tapped canvas took a graph of its own: the chain a-b-c-d
plus a second child of a, e, beside b in the same layer. The other surfaces
keep the chain. The row now taps whichever node is farthest from the canvas's
horizontal middle (b or e) and fails unless that node is more than 20 CSS
pixels off the horizontal middle and more than 20 above the vertical one.
Mirroring the tap's horizontal position before the hit test then failed the
WebKit run at the tap row, where the earlier check passed all 14 rows it could
send at 320x568 in both orientations under the same mutation; the vertical
flip still fails it. With the change the WebKit run passed 42 with 96 `n/a`,
and the Chromium run passed all 138, on the same machine, browsers and
backends.

Later on 2026-12-15 the cause of the still page turned out to be the check's
key press, not the page: WebKit stops a keyboard scroll at keyup, and a press
with no delay usually sends keyup before the scroll's first frame. A plain page
with no graph scrolled on 4 of 12 such presses (1 of 6 without touch
emulation) and on 30 of 30 presses held for 50 ms. The 29 of 30 above did not
reproduce, and the page it used was not kept. Held the same way, ArrowDown
also scrolled the page on 30 of 30 presses with focus on the DagrCanvas and on
an Explorer node, each with its arrow handling kept from running by a
capturing listener, and on the page body, and on none with the Explorer's
handling intact. The check now holds ArrowDown for 100 ms in both engines
and asserts in WebKit too that the page stays put. On the same Apple M4,
WebKit 27.2 passed 42 with 96 `n/a` in 4 of 4 runs and Chromium 160.0.8195.19
passed all 138. Removing either surface's arrow-key `preventDefault` from the
built packages failed both engines at that surface's first keyboard row
(320x568, DPR 1).

On 2026-12-16 `--browser=webkit --require-webgpu` passed 42 with 96 `n/a`
twice on the same machine, both canvases on `webgpu`, adapter `apple`, not a
fallback. It failed at the first size when `forceWebGLFor` in the render
source returned true, when a scratch copy of the check read the adapter as a
fallback, and in launched Chromium, whose canvases draw on `webgl2` there.

Chromium's touch emulation is the only source of the drag and two-finger events
here. Whether a real phone browser ever takes a touch's capture away
mid-gesture, rather than cancelling it, is not tested.

## Mobile pixel-ratio budget

`mobile-budget.mjs` fills a phone-sized viewport with one DagrCanvas over a
1,000-node tree (`--nodes=N` changes it), at 390x844 DPR 3 and 320x568 DPR 1,
with `maxPixelRatio` unset, 2 and 1. Each row fails unless the camera renders
at `min(devicePixelRatio, maxPixelRatio)` and the canvas's drawing buffer is
the viewport at that ratio. It then records the V8 heap after a collection
and the animation-frame interval over 120 frames with no input, and fails if
anything drew in them. Over a pinch out and a one-finger pan it records the
number of draws, the time each `render()` call takes on the main thread, the
intervals between draws and between animation frames, and the time per touch
event. The 125 touch events go
through `Input.dispatchTouchEvent`, each sent once the previous one is
acknowledged, so the gesture draws at most once per event (119 draws in every
row) and the time per event is, on average, a floor on the interval between
draws.
`render()` time is the CPU side only: on both backends the GPU finishes the
frame later. A screenshot per row and `report.json` go to `--out`. It runs as
the mobile input check does:

```bash
DAGR_BROWSER_DEPS=/tmp/dagr-browser node bench/browser/mobile-budget.mjs
DAGR_CDP=http://127.0.0.1:9445 DAGR_BROWSER_DEPS=/tmp/dagr-browser \
  node bench/browser/mobile-budget.mjs   # attached: webgpu and a non-fallback adapter required
DAGR_BROWSER_DEPS=/tmp/dagr-browser node bench/browser/mobile-budget.mjs --browser=webkit --require-webgpu
```

`--browser=webkit` launches Playwright's WebKit, which has no CDP to collect
the heap or send the touch events: its rows run the ratio, buffer and idle
checks and record the heap and the gesture as `n/a`. `--require-webgpu`
applies the attached run's `webgpu` and adapter check to a launched browser.

On 2026-11-03, on the WSL2 machine (AMD Ryzen 9 9900X, 30 GB to WSL), all six
rows passed launched (Chromium 148.0.7778.96 headless, `webgl2` on SwiftShader)
and attached (Chrome 156.0.8078.74 headless on the Windows side, `webgpu`,
adapter `nvidia` `lovelace`, the GeForce RTX 4090, not a fallback). Both had a
16.7 ms frame interval with no input. Medians, with the 95th percentile in
brackets, in ms:

| Viewport | `maxPixelRatio` | Drawing buffer | Backend | `render()` | Per touch event | Between draws |
| --- | --- | --- | --- | --- | --- | --- |
| 390x844 DPR 3 | unset | 1170x2532 | webgl2 software | 0.4 (0.6) | 190.90 | 200 (216.8) |
| 390x844 DPR 3 | 2 | 780x1688 | webgl2 software | 0.4 (0.8) | 102.98 | 100.1 (116.9) |
| 390x844 DPR 3 | 1 | 390x844 | webgl2 software | 0.4 (0.7) | 51.63 | 50 (66.7) |
| 320x568 DPR 1 | unset, 2 or 1 | 320x568 | webgl2 software | 0.4 (0.6 to 0.8) | 47.44 to 48.12 | 50 (50.2) |
| 390x844 DPR 3 | unset | 1170x2532 | webgpu RTX 4090 | 0.3 (0.4) | 17.44 | 16.7 (33.2) |
| 390x844 DPR 3 | 2 | 780x1688 | webgpu RTX 4090 | 0.2 (0.4) | 17.44 | 16.7 (31.8) |
| 390x844 DPR 3 | 1 | 390x844 | webgpu RTX 4090 | 0.2 (0.5) | 17.44 | 16.7 (33) |
| 320x568 DPR 1 | unset, 2 or 1 | 320x568 | webgpu RTX 4090 | 0.2 to 0.3 (0.4 to 0.5) | 17.44 to 17.45 | 16.7 (32.6 to 33.1) |

The V8 heap after a collection was 7.09 to 7.11 MB launched and 7.26 to
7.27 MB attached in every row, so the ratio does not show in it; the drawing
buffer's GPU memory is not measured here. On SwiftShader the interval between
draws has a floor near 50 ms, met at 320x568 and 390x844, and above that grows
with the drawing buffer, to 100 ms at 780x1688 and 200 ms at 1170x2532, while
`render()` stays at 0.4 ms and animation frames keep a median near 16.7 ms: the
cost is in rasterising the pixels, not on the main thread. On the RTX 4090 every row kept pace with one draw per touch event
at about one 60 Hz frame each, so at this input rate the ratio costs nothing
this check can see on that GPU. Neither backend is a phone GPU: this does not
show what a 3x phone pays, and it is no basis for a default cap.
`maxPixelRatio` stays an opt-in until a real device shows a cost. DagrCanvas
ignoring `maxPixelRatio` in the built package failed the launched run at the
first capped row.

On 2026-12-16, on an Apple M4 Mac mini (macOS 27.2.1), all six rows passed
twice in Playwright 1.66's WebKit 27.2 headless with `--browser=webkit`, the
canvas on `webgpu`, adapter `apple` `apple` (vendor and architecture), not a
fallback, with every drawing buffer the
viewport at `min(devicePixelRatio, maxPixelRatio)` (1170x2532, 780x1688 and
390x844 at DPR 3) and nothing drawn over 120 idle frames, whose interval had a
median of 17 ms (WebKit's frame timestamps are whole milliseconds). The same
`maxPixelRatio` mutation failed the WebKit run at the first capped row, and
Chromium 160.0.8195.19 launched on the same Mac still passed all six, on
`webgl2`. Those two runs recorded the backend and adapter without checking
them. Later that day the six rows passed twice more with `--require-webgpu`,
which failed at the first row when `forceWebGLFor` in the render source
returned true (the same run without the flag passed, on `webgl2`), when a
scratch copy of the check read the adapter as a fallback, and in launched
Chromium. The WebKit runs show WebKit's sizing on a desktop GPU, not Safari
on a phone: the drawing buffer's GPU memory and a phone's frame budget stay
unmeasured.

## Visible frame check

`visible-frame-check.mjs` embeds DagrCanvas and Explorer mid-page, selects an
Explorer node, and checks M5.8b's visible-frame contract (see
`docs/docs/mobile.md`) at 390 by 844 / DPR 3 and 320 by 568 / DPR 1:

| Scenario | How it is produced | Checked |
| --- | --- | --- |
| `page-scroll` | `scrollTo` past the canvas top, then page scale 1.5 and back so the observers run (in WebKit, a viewport 100 px shorter and back) | a `visualViewport` resize observed while scrolled; both cameras, the selection and DagrCanvas's frame unchanged |
| `pinch-zoom` | `Emulation.setPageScaleFactor` 2, a protocol touch drag on the page, then scale 1 | a `visualViewport` resize and scrolls observed, part of the canvas hidden, everything unchanged |
| `layout-shrink` | `Emulation.setDeviceMetricsOverride` at 60% height (in WebKit, `setViewportSize`) | a `visualViewport` resize observed, the layout viewport shorter and the canvas partly below it, everything unchanged |
| `zoom-200-emulated` | metrics override at half the CSS size and twice the DPR | DagrCanvas takes the new ratio, resizes its buffer, keeps its camera; Explorer keeps the selection |
| `visual-shrink-attempt` | `Emulation.setVisibleSize` at 60% height | recorded as reproduced or not; if it was, part of the canvas hidden and DagrCanvas's frame shorter, otherwise everything unchanged |

Run it with the same dependencies as the input check:
`DAGR_BROWSER_DEPS=/tmp/dagr-browser node bench/browser/visible-frame-check.mjs`,
with `--browser=webkit` for WebKit. `--require-webgpu` fails every row
unless DagrCanvas drew on `webgpu` and the page's default adapter reports
`isFallbackAdapter: false`.

The 2026-11-01 run on Linux (WSL2), Chromium 148.0.7778.96 headless with
SwiftShader, DagrCanvas on WebGL2, passed all ten rows (five scenarios at
two sizes).
`setVisibleSize` did not change `visualViewport` at either size, so a visual
viewport smaller than the layout viewport at scale 1, the shape of an
overlaying software keyboard, was not reproduced. Neither was real browser
zoom: the 200% case is a metrics override, not Ctrl-plus. Removing
`visualViewportInset`'s pinch-zoom guard, or its subtraction of what the
layout viewport hides, each fails the run. This is Chromium emulation, not
iOS, Android, Safari or software-keyboard evidence, and not a WebGPU result.

On 2026-12-17 on an Apple M4 (macOS 27.2.1), Chromium 160.0.8195.19 headless
shell with SwiftShader, DagrCanvas on WebGL2, the check failed 7 runs of 7,
each at one row: a `visualViewport` resize not yet observed, or DagrCanvas
not yet on the new pixel ratio. Two reads 120 ms apart could agree before
the browser had rendered a frame after the change, so the check now waits
two animation frames before its first read. It then passed 8 runs of 8, with
`setVisibleSize` again not reproduced at either size, and still fails when
the page stops listening for `visualViewport` events.

`--browser=webkit` launches Playwright's WebKit, which has no DevTools
protocol: `page-scroll` and `layout-shrink` resize the viewport through
Playwright instead, and the three rows that need the protocol are recorded as
`n/a`. On 2026-12-17 on the same Apple M4, WebKit 27.2 (Playwright 1.66)
headless passed 4 with 6 `n/a` in 4 runs of 4, DagrCanvas on WebGPU (recorded,
not required): each viewport resize fired a `visualViewport` resize, with the
page scrolled 100 px past the canvas's top (checked both shorter and restored)
or the canvas running below the shorter layout viewport, and both cameras, the
selection and DagrCanvas's frame stayed put. Taking out
`visualViewportInset`'s subtraction of what the layout viewport hides fails
the WebKit run at `page-scroll`. Chromium 160 still passed all ten rows.
Later that day the WebKit run passed 4 with 6 `n/a` in 6 runs of 6 with
`--require-webgpu`, so DagrCanvas's `webgpu` backend and a non-fallback
adapter (`report.json` names it: `apple`) are now required rather than
recorded; the same flag fails the
Chromium 160 SwiftShader run at its first row, where DagrCanvas draws on
WebGL2.
WebKit on a desktop is not Safari on a phone: pinch-zoom, real zoom and a
software keyboard stay unverified there.

## Running the overlay harness

```
pnpm --filter @prnt/dagr-render build          # the page imports from dist
python3 -m http.server 8733               # from the REPO ROOT
DAGR_BROWSER_DEPS=/tmp/dagr-browser node bench/browser/label-throughput.mjs '[{"count":6000,"cap":20000,"zoom":0.387}]'
```

Like the other runners here, it loads `playwright-core` from
`DAGR_BROWSER_DEPS` (installed as in the
[shared mobile input check](#shared-mobile-input-check)) and launches Playwright's own Chromium unless
`DAGR_CHROMIUM` names another. `card-heights.mjs` still wants a fixed
Chromium path, at its launch call. Each plan step takes 90 frames, discards the first 30, and
reports medians; one warm-up run happens before the plan, which is the rule
`bench/README.md` already states for a capture.

Plan fields: `count` nodes registered, `cap` the overlay's element cap, `zoom`
(which decides how many of them are on screen), `pan` a multiplier on the two CSS
pixel per frame camera move (0 for a still camera), and `willChange` to promote
the layer.

## The backend probe


On 2026-11-24, all 12 picking rows passed on the same machine in Windows
Chrome 158.0.8127.38 headless, attached through `windows-chrome.mjs`:
WebGPU reported `webgpu`, WebGL2 reported `webgl2`, and the adapter reported
NVIDIA `lovelace`, `isFallbackAdapter: false`. Each row checked 9,467 to
9,550 pointers with zero mismatches. The four stale-camera controls at DPR 1
failed with 688 mismatches at zoom 0.5 and 826 at zoom 1.2 on each backend.
Screenshots were captured before disposal for all 12 rows. No supported
backend difference was observed in this static-camera picking case.



The `--pick` sweep also checks zoom 0.5 and 1.2, with camera center
`{ x: 12, y: -8 }`, alongside the original zoom 1 centered row. Each runs
on both requested backends at DPR 1 and 2. The expected world coordinate is
computed explicitly from the CSS pointer, zoom and center, independently of
the renderer camera conversion. A one CSS pixel boundary margin is excluded
at every zoom; all remaining picks must match exactly, and every fixture node
must be hit. At DPR 1, each added zoom also runs a stale-camera negative
control: the oracle expects zoom 1 and center zero while the renderer uses
the changed camera. Each control must report the requested backend and at
least one mismatched pick. The fixture retains its overlap to check draw order. Passing a
screenshot path writes a separate `.pick-BACKEND-dprDPR-zoomZOOM.png` for each
row before disposal. These rows test picking of static geometry under a changed
camera, not picking during node animation or actual pointer event dispatch.


```
pnpm --filter @prnt/dagr-render build          # the page imports from dist
npm --prefix bench/browser install --no-save playwright-core
python3 -m http.server 8733               # from the REPO ROOT
node bench/browser/backend-probe.mjs [screenshot.png] [--headed] [--browser=webkit]
```

The browser is Playwright's default Chromium (`npx playwright-core install
chromium` fetches it) unless `DAGR_CHROMIUM` names another executable.
`DAGR_CHROMIUM_ARGS` adds launch flags, split on spaces, so no flag can contain
one. A box without a GPU still needs the flags the 2026-08-23 run below used:
`DAGR_CHROMIUM_ARGS="--no-sandbox --use-angle=swiftshader --enable-unsafe-swiftshader"`.
`DAGR_BROWSER_DEPS` points at a directory whose `node_modules` holds
`playwright-core`, if not this one. `DAGR_CDP` attaches to a Chrome that is
already running instead; see the WSL2 section below. `--browser=webkit`
launches Playwright's WebKit instead (`playwright-core install webkit`), and
refuses the three Chromium variables. The output starts with
the browser version, executable, mode and flags (when attached: the endpoint
and the user agent, with the flags in the helper's own output), and the
adapter's vendor and architecture, because a backend result without them
cannot be reproduced.

It builds a renderer three times, once per `backend` preference, on a fresh
canvas each time (a canvas holds one context for its whole life, so reusing one
gets a `TypeError` out of three rather than an answer about backends). For each
it reports the backend that came up, the drawing buffer size, three pixel counts
read back off the canvas, and what two of those counts SHOULD be.

**The counts are the point, and the expected areas are what make them mean
something.** "It drew", asserted from the absence of a thrown error, is a claim
an empty canvas satisfies, which is the trap D1 already named about the demo's
own check: the DOM tiers are satisfied by a blank canvas, so that check gates on
a floor over the canvas PNG. A count of amber pixels
fixes that much. A count that agrees with the area of a 90 by 50 rounded
rectangle inset by its 2 device pixel outline fixes the next question too, which
is whether the shape on screen is the shape that was asked for. Both expectations
are derived in the page from the same node records the renderer is given, so
there is no copy of the numbers to drift.

Pass a path to also write the frame as a PNG, which is drawn a fourth time and
left undisposed, because a disposed renderer releases its context and the canvas
goes white.

The page's import map is filled in by the runner from its own
`require.resolve`, so nothing here names a pnpm store path: one would carry the
three version in it and 404 silently after the next bump.

**What it found on 2026-08-23**, on this box, headless Chromium through
swiftshader with no GPU and no WebGPU adapter. `'gpu' in navigator` is `true`
and `requestAdapter()` returns `null`, which is why `@prnt/dagr-render` reads the
backend after `init()` rather than probing before it. `'auto'` came up on
`'webgl2'` and drew 10,780 pixels above the clear colour in a 480 by 320 buffer,
3,908 of them the rounded rectangle's amber fill against 3,901 of expected area,
and 2,432 the circle's blue against 2,463. `'webgpu'` was refused with
`BACKEND_UNAVAILABLE`. `'webgl2'` drew the identical counts. The frame is
`assets/screenshots/m4.9a-webgl2-shapes.png`.

Both counts run UNDER their expectation, by 0.2% on the rectangle and 1.3% on
the circle, and the direction and the ordering are both what they should be:
antialiased boundary pixels blend toward the halo and fail the hue test, and a
60 pixel circle is far more boundary per unit area than a 90 by 50 rectangle is.
A count OVER the area would be the interesting result, and it is not what
happened.

**What it found on 2026-10-17**, on an Apple M4 Mac mini (macOS 26.6.2), with
no launch flags. In Google Chrome 155.0.8059.82
(`DAGR_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`),
headless and `--headed` alike, the adapter is vendor `apple`, architecture
`metal-3`, not a fallback adapter; `'auto'` and `'webgpu'` both came up on
`'webgpu'`, and `'webgl2'` on `'webgl2'`. All three drew the same 10,780 lit,
3,908 amber and 2,432 blue pixels as the swiftshader run. Chrome for Testing
153.0.8010.12 from Playwright's cache also has the adapter. THE HEADLESS SHELL
`playwright-core` 1.60 LAUNCHES BY DEFAULT DOES NOT: on the same machine its
Chromium 148.0.7778.96 logs "No available adapters", `'auto'` falls back to
`'webgl2'` and `'webgpu'` is refused with `BACKEND_UNAVAILABLE`. So a
WebGPU result needs `DAGR_CHROMIUM` set to a full Chrome, and the `launch` and
`reported` fields are what to check before calling one.

**What it found on 2026-10-26**, on a Windows machine's WSL2 (Linux 6.18,
x86_64), whose GPU is exposed only as `/dev/dxg`. Chrome for Testing
145.0.7632.6 from Playwright's cache (`chromium-1208`), with no flags, has no
adapter: `'auto'` came up on `'webgl2'` and `'webgpu'` was refused. With
`DAGR_CHROMIUM_ARGS="--enable-unsafe-webgpu --enable-features=Vulkan"`,
headless (`--headed` exits with "Missing X server or $DISPLAY"), and with
`--use-angle=vulkan`, `--use-vulkan=native` or `--ignore-gpu-blocklist`
added, the only adapter is vendor `google`, architecture `swiftshader`,
`isFallbackAdapter: true`.
Through it `'auto'` came up on `'webgpu'` and drew no pixels at all, `'webgpu'`
on the next canvas was refused with `BACKEND_UNAVAILABLE`, having come up on
`'webgl2'`, and `'webgl2'` drew
the 10,780, 3,908 and 2,432 above. The frame profile on the same flags prints
its fallback adapter message, then fails on its first measurement with
"Resulting promise was garbage collected". The installed Vulkan drivers
(Ubuntu's `mesa-vulkan-drivers` 26.0.8) have no `dzn` (Vulkan on D3D12)
driver, so Vulkan cannot see the GPU. A WebGPU result
from this WSL2 machine needs a Mesa built with `dzn`, or a Chrome on the Windows side.
The next section does the second.

### From WSL2, through the Windows side's Chrome

```
python3 -m http.server 8733               # from the REPO ROOT; leave running in another terminal
node bench/browser/windows-chrome.mjs --headless   # leave running; Ctrl-C closes Chrome
DAGR_CDP=http://127.0.0.1:9445 node bench/browser/backend-probe.mjs --parity
DAGR_CDP=http://127.0.0.1:9445 node bench/browser/frame-profile.mjs
```

`windows-chrome.mjs` starts Google Chrome on the Windows side through WSL's
interop, with the timing and colour switches Playwright would have passed it,
and relays its DevTools port into WSL. The relay needs Node on the Windows
side too: Chrome binds its DevTools port to Windows loopback, which WSL2 in its
default NAT networking cannot reach, so a Windows Node process dials into WSL
(which Windows can reach) and joins each dial to Chrome. Running the benches on
the Windows side's Node instead fails, because it cannot follow pnpm's
symlinks over `\\wsl.localhost`. `DAGR_WINDOWS_CHROME` and `DAGR_WINDOWS_NODE`
override the two install paths, and `DAGR_CHROMIUM_ARGS` adds Chrome flags.
`DAGR_JS_FLAGS` passes V8 flags as one `--js-flags` value, since
`DAGR_CHROMIUM_ARGS` splits on spaces. A Chrome already running on the
helper's profile takes the launch over and keeps its own flags; the helper
checks only the mode, so close it first (`chrome://version` in the attached
Chrome shows the command line it actually has).

`DAGR_CDP` makes either script attach to that Chrome instead of launching one,
and records `attached` and the user agent in place of the executable, mode and
flags, which the helper prints when it starts. `--headed` and `--headless`
are refused while attached, because the helper chose the mode. Their page
still comes from the static server in WSL, which the Windows side reaches as
`127.0.0.1:8733`. When the helper runs from an SSH session, its Chrome,
headed or headless, lands in Windows session 0, where a WebGPU canvas
presents nothing and `frame-profile.mjs` exits non-zero; [the NVIDIA
rows below 10,000](#sizes-below-10000-on-the-nvidia-rtx-4090-2026-11-17) say
how to start it in the signed-in session. `gpu-hover.mjs`,
`mobile-core-check.mjs` and `mobile-budget.mjs` also attach through
`DAGR_CDP`, but serve their pages through Playwright routes, so they need no
static server. The `machine` block
of a frame profile describes WSL, where Node runs: the CPU is the host's, the
memory is the VM's share of it.

**What it found on 2026-10-26**, on a Windows 11 desktop (build 26100) with
an AMD Ryzen 9 9900X, whose integrated Radeon graphics (driver 32.0.21042.62)
is the only GPU Chrome lists beside Microsoft's Basic Render Driver. In Google
Chrome 156.0.8078.48 on the Windows side, headless, with no flags beyond the
helper's, the adapter is vendor `amd`, architecture `rdna-2`, not a fallback
adapter. `'auto'` and `'webgpu'` came up on `'webgpu'` and `'webgl2'` on
`'webgl2'`, all three drawing the 10,780, 3,908 and 2,432 above. A page opened
on `about:blank` has no `navigator.gpu` at all, since it is not a secure
context, so the adapter question has to be asked from the served page, as the
probe does. A short frame profile (1,000 nodes, 120 frames) came up on
`webgpu` on every row, with a steady headless tick of 17.6 ms, so the headless
pacing that made the frame profile run headed on the Apple M4 did not show
here; a profile meant for publication should still be compared with a headed
run. The 2026-10-26 M4.10 profile, "All moving and a tenth moving on an AMD
GPU" below, was taken headed,
with a tick of 17.8 to 17.9 ms.

## Backend parity (M4.9b)

```
DAGR_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  node bench/browser/backend-probe.mjs --parity
```

`--parity` draws the probe's two shapes, two solid edge ribbons, three dashed
ones, a smooth one, a smooth dashed one and one above the nodes, over three
frames with the dashes' flow advancing from 4.5 pixels, through `'webgpu'` and
through `'webgl2'` and compares each frame pixel by pixel with the other
backend's. It exits non-zero unless both backends came up as named, the
comparison passes on every frame with the ribbons, dashes and curves drawn
where the page expects them, the above-nodes one over the circle's fill, and
the group outline and the rich-node tiers composed over the first frame land
where the page expects them and add no difference between the backends, the
shapes alone at zoom 0.5 and 2 compare within tolerance with every fill
pixel in its fill colour, the solid straight ribbons alone at zoom 0.5 and
1.5 compare within tolerance with the edge colour inside them and the clear
colour just outside, the three dashed ribbons alone at zoom 0.5 and 1.2
compare within tolerance with the edge colour inside the dashes and the clear
colour inside the gaps, the solid smooth ribbon alone at zoom 0.5 and 1.2
compares within tolerance with the edge colour inside it and the clear colour
just outside, the smooth dashed ribbon alone at zoom 0.5 and 1.2 compares
within tolerance with the edge colour inside its dashes and the clear colour
inside its gaps, the above-nodes ribbon with the circle alone at zoom 0.5 and
2 compares within tolerance with the edge colour inside the ribbon and the
fill colour inside the circle's fill clear of it, the shapes alone at device
pixel ratio 2, at zoom 1 and at zoom 0.5 and 2, compare within tolerance
with every fill pixel in its fill colour, the solid straight ribbons alone
at device pixel ratio 2, at zoom 1 and at zoom 0.5 and 1.5, compare within
tolerance with the edge colour inside them and the clear colour just outside,
the three dashed ribbons alone at device pixel ratio 2, at zoom 1 and at
zoom 0.5 and 1.2, compare within tolerance with the edge colour inside their dashes and the clear
colour inside their gaps, the solid smooth ribbon alone at device pixel
ratio 2, at zoom 1 and at zoom 0.5 and 1.2, compares within tolerance with the edge colour inside it and the
clear colour just outside, the smooth dashed ribbon alone at device pixel
ratio 2, at zoom 1 and at zoom 0.5 and 1.2, compares within tolerance with the edge colour inside its dashes and
the clear colour inside its gaps, the above-nodes ribbon with the circle
alone at device pixel ratio 2, at zoom 1 and at zoom 0.5 and 2, compares within tolerance with the edge colour
inside the ribbon and the fill colour inside the circle's fill clear of it,
the group outline at device pixel ratio 2, at zoom 1 and at zoom 0.5 and
1.5, lands where the page expects it and adds no difference between the backends, the rich-node tiers at device
pixel ratio 2, at zoom 1 and at zoom 0.5 and 2, land where the page expects
them, show ratio 1's tiers at the same zoom and add no difference between
the backends, the whole scene at device pixel ratio 2
compares within tolerance on every frame with the same colour checks as at
ratio 1, and all one hundred and forty controls (one moves a shape, one every ribbon, the curves included,
one the dash pattern, one draws the curves as polylines, one holds the flow,
one draws the above-nodes ribbon below the nodes, one widens one side's
outline, one the outline the page expects, one moves one side's tier boxes,
one widens the boxes the page expects, one swaps the tiers the page expects,
at zoom 0.5 and at zoom 2 one moves one side's tier boxes, one widens the
boxes the page expects and one expects zoom 1's tiers, and at zoom 0.5 and
at zoom 1.5 one widens one side's outline, one widens the outline the page
expects and one expects zoom 1's outline, at zoom 0.5 and at zoom 2
one moves a shape and one expects zoom 1's shapes, and at zoom 0.5 and at
zoom 1.5 one moves the ribbons and one expects zoom 1's ribbons, and at
zoom 0.5 and at zoom 1.2 one flows one side's dashes further and one expects
a period in world units, and at zoom 0.5 and at zoom 1.2 one moves the
smooth ribbon, one expects zoom 1's curve and one draws one side's as a
polyline, and at zoom 0.5 and at zoom 1.2 one flows one side's smooth dashes
further, one expects a period in world units and one draws one side's as a
polyline, and at zoom 0.5 and at zoom 2 one moves the above-nodes ribbon, one
expects zoom 1's circle and ribbon and one draws one side's below the nodes,
and at device pixel ratio 2 and zoom 1 one moves a shape and one expects
ratio 1's shapes, at that ratio and at zoom 0.5 and at zoom 2 one moves a
shape, one expects ratio 1's shapes and one expects zoom 1's shapes, at
that ratio and zoom 1 one moves the ribbons and one expects ratio 1's
ribbons, at that ratio and at zoom 0.5 and at zoom 1.5 one moves the
ribbons, one expects ratio 1's ribbons and one expects zoom 1's ribbons, at
that ratio and zoom 1 one flows one side's dashes further and one expects a
period that doubles with the ratio, at that ratio and at zoom 0.5 and at
zoom 1.2 one flows one side's dashes further, one expects a period that
doubles with the ratio and one expects a period in world units, at that
ratio and zoom 1 one moves the smooth ribbon, one expects ratio 1's curve and
one draws one side's as a polyline, at that ratio and at zoom 0.5 and at
zoom 1.2 one moves the smooth ribbon, one expects ratio 1's curve, one
expects zoom 1's curve and one draws one side's as a polyline, at that
ratio and zoom 1 one flows one side's smooth dashes further, one expects a
period that doubles with the ratio and one draws one side's smooth dashed
ribbon as a polyline, at that ratio and at zoom 0.5 and at zoom 1.2 one
flows one side's smooth dashes further, one expects a period that doubles
with the ratio, one expects a period in world units and one draws one
side's smooth dashed ribbon as a polyline, at that ratio and zoom 1 one
moves the above-nodes ribbon, one expects ratio 1's circle and ribbon and
one draws one side's below the nodes, at that ratio and at zoom 0.5 and at
zoom 2 one moves the above-nodes ribbon, one expects ratio 1's circle and
ribbon, one expects zoom 1's circle and ribbon and one draws one side's
below the nodes, at that ratio and zoom 1 one widens one side's outline,
one widens the outline the page expects and one expects ratio 1's outline,
at that ratio and at zoom 0.5 and at zoom 1.5 one widens one side's
outline, one widens the outline the page expects, one expects ratio 1's
outline and one expects zoom 1's outline, at that ratio and zoom 1 one
moves one side's tier boxes, one widens the boxes the page expects, one
swaps the tiers the page expects and one expects ratio 1's boxes, at that
ratio and at zoom 0.5 and at zoom 2 one moves one side's tier boxes, one
widens the boxes the page expects, one expects ratio 1's boxes and one
expects zoom 1's tiers, and over the whole scene one moves a shape, one every
ribbon, one the dash pattern, one draws the curves as polylines, one holds
the flow, one draws the above-nodes ribbon below the nodes and one expects
ratio 1's scene) fail on what they change, and says on stderr which of these did not hold. It also exits non-zero, saying why on
stderr before it compares, when the adapter reports `isFallbackAdapter`,
because a software adapter such as SwiftShader comes up on `'webgpu'` too and
its frame is not a GPU's.

**The tolerance comes from the antialiasing ramp.** `fillCoverage` and
`outlineCoverage` in `sdf.ts` are smoothsteps one `aaWidth` wide, centred on
the shape's boundary and on the outline's inner edge, and `aaWidth` comes from
screen-space derivatives, the one input two backends may compute differently;
at zoom 1 and DPR 1 it is one device pixel. A pixel centre more than one device
pixel from both edges has coverage exactly 0 or 1 for any `aaWidth` up to 1.2
(the inner edge sits at `outlinePixels * aaWidth`, so it moves with the width),
and the glow ignores `aaWidth` while `glowWorld` exceeds it. The rest of that
pixel's colour is the same arithmetic on both backends, so it is expected to
differ by 8-bit rounding at most: 1 per channel. Inside the band any difference
is allowed, and it is counted. The page computes each pixel's distance from the
same node records the renderer draws.

**The control is what makes a pass mean something.** It reruns the comparison
with the rectangle moved a third of a device pixel on the WebGL2 side only. If
that passes, the check cannot see a real geometry error, and the run fails. It
fails through the glow: a sub-pixel shift moves the fill and outline edges only
inside the band, so a shape without glow shifted the same way would pass. It
has to fail on that shift: a control that threw, drew on the wrong backend or
compared frames of different sizes fails the run too.

**What it found on 2026-10-17**, on the Apple M4 Mac mini in Google Chrome
155.0.8059.82, headless, no flags: the two frames are byte-identical. Of
153,600 pixels, 1,760 are in the edge band (the perimeters of the rectangle,
its outline's inner edge, the circle and its inner edge come to 877.5 pixels,
times a band two pixels wide is 1,755, which checks the page's distance
arithmetic but not that it lines up with the shader's) and 151,840 are not, and none of either
differ. The control failed as it should: 308 band pixels differ, by up to 137,
and 1,036 glow pixels away from any edge, by up to 13.

**What it found on 2026-10-26**, on the same machine in Chrome 155.0.8059.85,
headless. With no flags the frames are byte-identical again and the control
fails the same way. With `DAGR_CHROMIUM_ARGS="--enable-unsafe-webgpu
--use-webgpu-adapter=swiftshader"` the adapter is `google` `swiftshader`,
`isFallbackAdapter: true`, and the `'webgpu'` preference still comes up on
`'webgpu'`. The comparison passes there too (28 band and 56 interior pixels
differ, by 1 at most) and the control fails, so before the fallback check a
CPU-rasterised run exited 0 as if it were backend parity. It now exits 1.

**What it found on 2026-10-26 on an AMD GPU**, the Windows desktop's
integrated RDNA 2 graphics in Chrome 156.0.8078.48, headless, attached from
WSL2 [as above](#from-wsl2-through-the-windows-sides-chrome): the check passes
and exits 0. The frames are not byte-identical as on the Apple M4: 4 of the
1,760 band pixels differ, by 1, and none of the 151,840 interior pixels do. The
control fails, with 310 band pixels differing by up to 137 and 1,042 interior
pixels by up to 12.

**Edge ribbons joined the compared scene on 2026-11-17.** Two solid ribbons,
`halfWidthPixels` 2, run under the shapes: an elbow from the rectangle to the
circle with two right-angle joins, and a diagonal into the rectangle. The
earlier results above are for the two shapes alone. A ribbon's coverage
(`ribbonCoverage` in `ribbon.ts`) ramps over one device pixel centred on its
visible boundary, half a pixel either side, from interpolated geometry rather
than derivatives. The band reuses the shapes' one pixel either side as a
margin, so a ribbon moved by up to a pixel along an axis can still pass.
Everything within `halfWidthPixels + 2` of a route point is in the band too,
because the distance to the centreline is not what is drawn there: a butt cap
is a hard edge resolved by multisampling, and a right-angle join is mitred, a
square corner whose ramp ends within 2.5 times the square root of 2 pixels of
the point. Two more conditions guard the derivation:

- Every pixel inside a ribbon, clear of its band, its caps, its joins and any
  glow, must hold the edge colour on WebGPU within 1 per channel. Otherwise the
  run fails, because the band was derived for a ribbon somewhere else. With the
  page's y axis flipped, the comparison alone still passed (both backends drew
  the same frame), and this condition failed it: 0 of 717.
- A second control moves every ribbon 2 device pixels in x and y on the WebGL2
  side. A ribbon has no glow, so a shift inside the band would pass; at 2 px,
  pixels outside the band change, and the run fails if this control passes.
  Like the shape control, it counts as failing on its shift when any interior
  pixel differs, so it does not by itself tell a shifted ribbon from a missing
  one; the main check, which must pass, does.

**What it found on 2026-11-17**, on the same Apple M4 Mac mini in Google
Chrome 157.0.8103.79, headed five times and headless once, no flags. The adapter
was `apple` `metal-3`, not a fallback. The two frames are byte-identical
again, ribbons included. Of 153,600 pixels, 3,517 are in the band and 150,083
are not, and none of either differ. All 717 ribbon pixels clear of the band
hold the edge colour. The shape control fails as before (308 band pixels by up
to 137, 1,036 interior by up to 13). The edge control fails with 1,071 band
pixels differing by up to 158 and 1,148 interior pixels by up to 158. `--pick`,
added to two of the headed runs, still passed on both backends at DPR 1 and 2,
9,532 picks each.

**Dashed ribbons joined the compared scene on 2026-11-21 UTC.** A second edge
group, `halfWidthPixels` 2 with a 12 px dash period at duty 0.5 and no flow,
draws two straight ribbons clear of the shapes and their glow: one horizontal,
one diagonal. Each is a single segment, because near a join the arc the
fragment stage interpolates is not the arc of the nearest centreline point, so
the page could not place a dash end there. The page keeps its own copy of
`ribbon.ts`'s `dashDistance`, and a pixel within one device pixel of a dash
end is in the band. Two more conditions and a third control come with it:

- Every pixel inside a dash, clear of the band and the caps, must hold the edge
  colour on WebGPU, as a solid ribbon's must, and every pixel inside a gap must
  hold the clear colour. With the page's dash phase moved half a period, so the
  page expects dashes where the renderer draws gaps, the run fails: 0 of 358
  gap pixels hold the clear colour.
- The dash control flows the dashed group's pattern 3 device pixels, a quarter
  period, on the WebGL2 side only. That moves dash ends out of the band and
  nothing else, and the run fails if this control passes.

**What it found on 2026-11-21 UTC**, on the same Apple M4 Mac mini in Google
Chrome 157.0.8103.79, headless once and headed twice, no flags, adapter `apple`
`metal-3`, not a fallback: the two frames are byte-identical, dashes included.
Of 153,600 pixels, 6,221 are in the band and 147,379 are not, and none of
either differ. All 1,075 ribbon and dash pixels hold the edge colour and all
356 gap pixels the clear colour. The shape control fails as before, with 308
band pixels by up to 137 and 1,036 interior pixels by up to 13. The edge
control fails with 2,111 band pixels by up to 158 and 1,829 interior pixels by
up to 158, and the dash control with 879 band pixels and 385 interior pixels,
each by up to 158. `--pick`, added to one headed run, still passed on both
backends at DPR 1 and 2, 9,532 picks each.

**A smooth ribbon joined the compared scene on 2026-11-21 UTC.** A third edge
group, `curve: 'smooth'` at `halfWidthPixels` 2, draws one S through four
points above the shapes, clear of them, their glow and the other ribbons. The
renderer draws the flattened curve, and its default chord tolerance (1% of the
mean span, 0.74 world units here) is wider than the band, so the page derives
the band from the renderer's own `smoothCentreline` at that tolerance rather
than from the true curve. The 19 flattened points turn by at most 43 degrees at
a join, where the mitre sits 0.15 device pixels outside the distance to the
centreline, inside the band, so only the two butt caps go in the band whole.
One more condition and a fourth control come with it:

- Every pixel inside the curve, clear of the band and the caps, must hold the
  edge colour on WebGPU, counted apart from the straight ribbons.
- The curve control draws the smooth group as a polyline through the same four
  points on the WebGL2 side, and the run fails if this control passes.

**What it found on 2026-11-21 UTC**, on the same Apple M4 Mac mini in Google
Chrome 157.0.8103.79, headless once and headed twice, no flags, adapter `apple`
`metal-3`, not a fallback: the check passes, but the frames are no longer
byte-identical. Of 153,600 pixels, 7,197 are in the band and 146,403 are not.
No interior pixel differs. 37 band pixels do, all on the smooth ribbon: 6 at
its butt caps by 25 to 35, and 31 along its sides by 1 to 7. The straight
ribbons and the dashes still differ nowhere. The cause is not established; a
cap is a hard edge that multisampling resolves, and the sides' ramp comes from
interpolated geometry across segments a few pixels long. All 1,075 straight
ribbon and dash pixels and all 436 curve pixels hold the edge colour, and all
356 gap pixels the clear colour. The shape control fails with 345 band pixels
by up to 137 and 1,036 interior pixels by up to 13. The edge control fails
with 2,807 band pixels and 2,295 interior pixels, the dash control with 916
band pixels and 385 interior pixels, and the curve control with 692 band
pixels and 692 interior pixels, each by up to 158. `--pick`, added to one
headed run, still passed on both backends at DPR 1 and 2, 9,532 picks each.

**Dashes across a join joined the compared scene on 2026-11-21 UTC.** The
dashed group gains a third route, from (105, -45) right to (165, -45), down to
(165, -110) through a mitred right angle, and up to (225, -60) through a 130
degree turn, which the tessellator fans because it is past the 120 degree
mitre limit. The dash phase runs on through both joins. Near a join the
centreline cannot place a dash end, so the page no longer tries: it
tessellates the dashed group with the renderer's own `tessellateRibbons`,
interpolates `arc` and `across` over each triangle at every pixel centre as
the fragment stage does, and classes the pixel as dash, gap, outside or band
with the same one-pixel margins as before. A triangle within half a pixel
diagonal of the centre counts, since multisampling can let it reach the pixel,
and where two triangles disagree, as where the segments overlap inside the
fanned turn, the pixel goes in the band. Only the butt caps still go in the
band whole. The straight dashed routes are classed the same way, and there it
is the same answer as before. With the page's dash phase moved half a period
the run fails: 0 of 486 gap pixels hold the clear colour.

**What it found on 2026-11-21 UTC**, on the same Apple M4 Mac mini in Google
Chrome 157.0.8103.79, headless once and headed twice, no flags, adapter `apple`
`metal-3`, not a fallback: the check passes. Of 153,600 pixels, 8,206 are in
the band and 145,394 are not, and no interior pixel differs. 49 band pixels
do: the smooth ribbon's 37 as before, and 12 on the joined dashed route by 1
to 35, at dash ends along its first two segments and at its fanned turn. The
cause of those 12 is not established either. All 1,203 ribbon and dash pixels
and all 436 curve pixels hold the edge colour, and all 482 gap pixels the
clear colour. The shape control fails with 357 band pixels by up to 137 and
1,036 interior pixels by up to 13. The edge control fails with 3,258 band
pixels and 2,479 interior pixels, the dash control with 1,313 band pixels and
549 interior pixels, and the curve control with 704 band pixels and 692
interior pixels, each by up to 158. `--pick`, added to one headed run, still
passed on both backends at DPR 1 and 2, 9,532 picks each.

**Flowing dashes joined the compared scene on 2026-11-22 UTC.** Both sides
now draw the dashed group flowed by 4.5 device pixels through `setEdgeStyle`'s
`dashFlowPixels`, a value `advanceDashFlow` can return, and the page classes
dash, gap and band at that flow. 4.5 pixels is more than the band and less
than a dash, so a backend that dropped the flow would draw edge colour where
the page expects a gap: with the renderer left at rest on both sides and the
page at 4.5, the run fails, 22 of 449 gap pixels holding the clear colour and
749 of 1,181 ribbon and dash pixels the edge colour. The dash control now
flows the WebGL2 side 3 pixels further than the WebGPU side.

**What it found on 2026-11-22 UTC**, on the same Apple M4 Mac mini in Google
Chrome 157.0.8103.79, headless once and headed three times, no flags, adapter
`apple` `metal-3`, not a fallback: the check passes. Of 153,600 pixels, 8,263 are in
the band and 145,337 are not, and no interior pixel differs. 49 band pixels
do: the smooth ribbon's 37 as before, and 12 on the joined dashed route by 2
to 40, at dash ends along its first two segments and at its end cap, the
largest at a dash end on its vertical segment, none at its fanned turn. The
two straight dashed routes differ nowhere. All 1,181 ribbon and dash pixels and all 436
curve pixels hold the edge colour, and all 449 gap pixels the clear colour.
The shape control fails with 357 band pixels by up to 137 and 1,036 interior
pixels by up to 13. The edge control fails with 3,492 band pixels and 2,530
interior pixels, the dash control with 1,566 band pixels and 577 interior
pixels, and the curve control with 704 band pixels and 692 interior pixels,
each by up to 158. `--pick`, added to the third headed run, still passed on
both backends at DPR 1 and 2, 9,532 picks each. The comparison is of one flow value
in one frame; a flow advancing between frames was not compared.

**A smooth dashed ribbon joined the compared scene on 2026-11-22 UTC.** A
fourth edge group, the dashed style with `curve: 'smooth'`, draws one S
through (-220, -55), (-185, -105), (-145, -55) and (-105, -100), below and
left of the shapes, clear of them, their glow and the other ribbons, flowed by
4.5 pixels as the straight dashes are. The page classes it as it classes the
dashed group, from the renderer's own `tessellateRibbons`, here with `curve:
'smooth'` as the group is given it, so the flattened curve's short joins place
their dash ends as drawn, and its two butt caps go in the band whole. One more
condition comes with it, and the curve control now draws both smooth groups as
polylines and the dash control flows its pattern 3 pixels further on the
WebGL2 side too:

- Every pixel inside one of its dashes, clear of the band and the caps, must
  hold the edge colour on WebGPU, and every pixel inside one of its gaps the
  clear colour, counted apart from the straight dashes. With the page's phase
  for it moved half a period, the run fails: 0 of 125 dash pixels hold the
  edge colour and 0 of 119 gap pixels the clear colour (the shift swaps which
  pixels the page calls dashes and gaps, hence 125 and 119).
- With only this group drawn as a polyline on the WebGL2 side, the curve
  control still fails, with 577 band pixels and 315 interior pixels differing
  by up to 158, so the control can see this curve on its own.

**What it found on 2026-11-22 UTC**, on the same Apple M4 Mac mini in Google
Chrome 157.0.8103.79, headless once and headed twice, no flags, adapter
`apple` `metal-3`, not a fallback: the check passes, the same numbers on all
three runs. Of 153,600 pixels, 9,216 are in the band and 144,384 are not, and
no interior pixel differs. 81 band pixels do: the 49 above, and 32 on the
smooth dashed ribbon, 4 at its first butt cap by 20 to 77 and 28 along the
rest of the curve by 1 to 16. The cause is not established, as for the solid
smooth ribbon. All 1,181 ribbon and dash pixels and all 436 curve pixels hold
the edge colour, and all 449 gap pixels the clear colour; on the smooth dashed
ribbon all 119 dash pixels hold the edge colour and all 125 gap pixels the
clear colour. The shape control fails with 389 band pixels by up to 137 and
1,036 interior pixels by up to 13. The edge control fails with 3,994 band
pixels and 2,823 interior pixels, the dash control with 2,011 band pixels and
728 interior pixels, and the curve control with 1,232 band pixels and 1,007
interior pixels, each by up to 158. `--pick`, added to the second headed run,
still passed on both backends at DPR 1 and 2, 9,532 picks each.

**An advancing flow joined the comparison on 2026-11-22 UTC.** Each backend's
renderer now draws three frames, an animation frame apart, and each is compared
with the other backend's frame at the same flow. The first frame is flowed by
4.5 pixels as before, and each later one by what `advanceDashFlow` returns for
the dashed style's 270 pixels a second over one 60 Hz frame: 9 pixels, then
1.5, wrapped past the 12 pixel period. The flow reaches the renderer through
`setEdgeStyle` before each frame, as an animation loop would set it, and the
page classes dash, gap and band at each frame's flow. A step of 4.5 pixels is
more than the band and less than a dash, so a renderer that kept a frame's
flow into the next would draw edge colour where the page expects a gap: with
both sides held at 4.5 and the page advancing, the run fails, 606 of 1,382 gap
pixels holding the clear colour and 2,793 of 3,535 ribbon and dash pixels the
edge colour over the three frames. A fifth control comes with it:

- The flow control holds the WebGL2 side's flow at its first frame's while the
  WebGPU side advances, and the run fails if this control passes. Its first
  frame is the check's own, so only the later two can fail it.

Every count is now summed over the three frames. The wrap itself is not
visible: a pattern flowed by 13.5 pixels draws as one flowed by 1.5, so the
third frame checks that `advanceDashFlow`'s wrapped value draws as the page
expects, not the precision the wrap protects.

**What it found on 2026-11-22 UTC**, on the same Apple M4 Mac mini in Google
Chrome 157.0.8103.79, headless once and headed twice, no flags, adapter
`apple` `metal-3`, not a fallback: the check passes, the same numbers on all
three runs. Of 460,800 pixel comparisons, 27,632 are in the band and 433,168
are not, and no interior pixel differs on any frame. 245 band pixels differ:
81 by up to 77 on the first frame, the same as the single frame above, 87 by
up to 35 on the second and 77 by up to 45 on the third. All 3,535 ribbon and
dash pixels and all 1,308 curve pixels hold the edge colour, and all 1,382 gap
pixels the clear colour; on the smooth dashed ribbon all 355 dash pixels hold
the edge colour and all 362 gap pixels the clear colour. The flow control
fails on its second and third frames, with 2,457 and 2,005 band pixels and
1,186 and 733 interior pixels differing, by up to 158. The shape control fails
with 1,169 band pixels by up to 137 and 3,108 interior pixels by up to 13, the
edge control with 11,800 band and 8,397 interior pixels, the dash control with
5,819 and 2,130, and the curve control with 3,695 and 3,001, each by up to
158. `--pick`, added to the second headed run, still passed on both backends
at DPR 1 and 2, 9,532 picks each.

**The above-nodes layer joined the comparison on 2026-11-22 UTC.** One solid
ribbon in a group of its own, declared with `layer: 'above-nodes'`, crosses the
circle 8 pixels above its centre, from x 20 to x 110, so it is drawn over the
circle's fill, outline and glow. Its band is the straight ribbons' band, and
its interior counts with theirs where no glow lies under it. Where the circle's
fill lies under the ribbon's interior, the pixel must hold the edge colour on
WebGPU too, or the ribbon is not above the nodes however closely the two
backends agree. A sixth control comes with it:

- The layer control declares that group on the default layer on the WebGL2
  side only, so there the circle covers the ribbon, and the run fails if this
  control passes.

**What it found on 2026-11-22 UTC**, on the same Apple M4 Mac mini in Google
Chrome 157.0.8103.79, headless twice and headed twice, no flags, adapter
`apple` `metal-3`, not a fallback: the check passes, the same numbers on all
four runs. Over the three frames, 28,832 pixel comparisons are in the band
and 431,968 are not, 1,200 more in the band than without the ribbon, and no
interior pixel differs. Band pixels differ exactly as before, 81, 87 and 77 on
the three frames, and the 245 that differed before were all on the smooth
and joined dashed ribbons, away from the new one. All 3,583 ribbon and dash
pixels hold the edge colour, 48 more than before, and so do all 312 pixels
over the circle's fill. The layer control fails on every
frame, with 734 band pixels by up to 139 and 387 interior pixels by up to 56
differing: 56 is the largest channel difference between the edge colour
`0x8d99ae` and the circle's fill `0x8ecae6`. The edge control, which now
shifts this ribbon too, fails with 12,454 band and 8,847 interior pixels; the
other controls fail with the numbers above. `--pick`, added to the second
headed run, still passed on both backends at DPR 1 and 2, 9,532 picks each.

**A group outline joined the comparison on 2026-11-23 UTC.** The outline is
`createNodeGroupLayer`'s SVG, drawn by the browser over the canvas rather than
by either backend, so the two backends cannot draw it differently. What can
differ is the frame it is composed into: where the layer lands over the canvas
and what it covers there. So the runner draws the scene's first frame on each
backend, leaves the renderer alive, mounts one group around the rectangle
(padding 24, titled `group`, so its outline crosses three ribbons), and
screenshots the canvas and layer together, once with the layer shown and once
without it. Each screenshot without the layer must match the canvas read back
from the same renderer, pixel for pixel, or a blank screenshot on one side
would make the bare frames differ everywhere and excuse anything the layer
adds. On each backend, every pixel the layer changes must lie within 2 device
pixels of the outline's rounded rectangle (half the 1.5 pixel stroke and a pixel
of antialiasing, rounded up) or inside the title's box, and the changed pixels
on the outline must span that rectangle to within the same 2 pixels. Between
the backends, a pixel that differs in the composed frames must already differ
in the bare ones, so the layer adds no difference. Two controls come with it,
each 1.5 pixels, inside the 2 pixel ring, so only the check it is aimed at can
see it:

- The outline control widens the WebGL2 side's padding, and the page's
  expected rectangle on that side with it. The run fails if this control passes
  or fails on anything but a difference the layer adds between the backends.
- The placement control reuses the check's screenshots and widens the
  rectangle the page expects on both sides. The run fails if this control
  passes or fails on anything but the outline's placement.

**What it found on 2026-11-23 UTC**, on the same Apple M4 Mac mini in Google
Chrome 157.0.8103.79, headless four times and headed twice (the match against
the canvas and the placement control on the last two headless runs and the
last headed one), no flags, adapter `apple` `metal-3`, not a fallback: the
check passes, and the canvas comparison's numbers are unchanged. On both
backends the layer changes 621 pixels on the outline, spanning x 110.5 to
249.5 and y 86.5 to 209.5 against a rectangle from 111 to 249 and 87 to 209,
190 in the title headless and 195 headed, and none elsewhere. Every screenshot without the layer matches its canvas read back.
The composed frames differ in 81 pixels by up to 77, the same 81 as the bare
frames and as the canvas comparison's first frame, so the layer adds none. The
outline control fails with the layer adding 1,568 differing pixels headless
and 1,592 headed, by up to 204, and the placement control with 27 of the
changed pixels outside the wider ring on each side. `--pick`, added to the
last headless run, still passed on both backends at DPR 1 and 2, 9,532 picks
each.

**Rich-node tiers joined the comparison on 2026-11-23 UTC**, composed over the
first frame the same way. `createRichNodes` registers one `createHtmlOverlay`
box entry per node per tier, sized to the node's bounds and gated by its width
on screen, so the browser draws the tiers and the renderer's camera places
them. The page gives each tier one opaque colour and no text, so a pixel names
the tier over it: a label up to 75 CSS pixels wide and a card from there. At
zoom 1 the rectangle is 90 pixels wide and shows the card, the circle is 60 and
shows the label, and neither shows the bottom tier (the shape alone, below 24).
Each screenshot without the tiers must match its canvas read back, as for the
outline, and between the backends the tiers may add no differing pixel. On each
backend, every pixel the tiers change must lie within 1 device pixel of a
node's box, the changed pixels must span each box to within that pixel, and
every pixel more than a pixel inside a box must hold the colour of the tier
that node should show. Three controls, each 1.5 pixels or a swap:

- The bounds control moves every box on the WebGL2 side, and the boxes the page
  expects there with it. The run fails if it passes or fails on anything but a
  difference the tiers add between the backends.
- The placement control reuses the check's screenshots and widens the boxes the
  page expects on both sides. The run fails if it passes or does not fail on
  placement; a wider box also takes uncovered pixels into the colour test, so
  that may fail with it.
- The tier control reuses them too and expects each node's tier on the other
  node. The run fails if it passes or fails on anything but the colours.

**What it found on 2026-11-23 UTC**, on the same Apple M4 Mac mini in Google
Chrome 157.0.8103.79, headless and headed, no flags, adapter `apple`
`metal-3`, not a fallback: the check passes, and the canvas comparison's and
the outline's numbers are unchanged. On both backends the card changes the
rectangle's 4,500 pixels (90 by 50) and the label the circle's box of 3,600
(60 by 60), spanning each box to the pixel, with none elsewhere, and all 4,224
and 3,364 pixels inside them hold their tier's colour. The composed frames
differ in the same 81 pixels as the bare ones, so the tiers add none. The
bounds control fails with the tiers adding 1,032 differing pixels by up to
228, the placement control on both boxes' spans, and the tier control with no
pixel inside either box in the swapped tier's colour.

The tiers are also checked at zoom 0.5 and 2, the same day. Both backends draw
the first frame at that zoom, and the overlay's layer carries `scale(zoom)`,
which the browser composes with each box's own transform, so this is the
first check that renders that composition. The gates are read on screen: at
0.5 the rectangle is 45 pixels wide and the circle 30, so both show the label;
at 2 they are 180 and 120, so both show the card. Each zoom runs the check and
three controls of its own: the bounds and placement controls above, each still
1.5 device pixels (the bounds shift is 1.5 divided by the zoom, in world
units), and a zoom control that expects zoom 1's tiers, in place of the tier
control, which would expect the same tier on both nodes. The run fails if the
zoom control passes or fails on anything but the colours.

At zoom 0.5, on the same machine and browser, headless and headed: the check
passes. On both backends the label changes 1,196 pixels on the rectangle (its
45 by 25 box has edges on half pixels, so 46 by 26 are touched) and 900 on the
circle (30 by 30), spanning each box to the pixel, with none elsewhere, and
all 1,056 and 784 pixels inside hold the label colour. The composed frames
differ in the same 53 pixels as the bare ones. The bounds control fails with
the tiers adding 512 differing pixels by up to 228, the placement control on
the spans, and the zoom control with no pixel inside the rectangle in the card
colour. At zoom 2: the check passes, the card changing 18,000 pixels (180 by
100) and 14,400 (120 by 120) with none elsewhere, all 17,444 and 13,924
inside in the card colour, the composed frames differing in the same 12 pixels
as the bare ones. The bounds control fails with 2,072 added pixels by up to
158, the placement control on the spans, and the zoom control with no pixel
inside the circle in the label colour.

The group outline was checked at zoom 0.5 and 1.5 on 2026-11-23 UTC, on the
same Apple M4 in Chrome 158.0.8127.37 (`apple` `metal-3`, not a fallback
adapter), headless and headed. The layer places the outline through the
camera, scales its corner radius below zoom 1 (5 pixels at 0.5) and keeps its
title at its own pixel size, so the page's expected outline does the same.
Zoom 2 would put the outline's left side off the frame, so the zooms are 0.5
and 1.5 rather than the tiers' 0.5 and 2. Each zoom runs the check and three
controls: the outline and placement controls above, each still 1.5 device
pixels (1.5 divided by the zoom, in world units), and a zoom control that
expects zoom 1's outline and must fail on placement alone.

At zoom 0.5 the check passes: on both backends the layer changes 425 pixels
on the outline, spanning its 69 by 61 pixel rectangle to within a pixel, and
188 in the title headless (202 headed), with none elsewhere, and the composed
frames differ in the same 53 pixels as the bare ones. The outline control
fails with the layer adding 945 differing pixels by up to 204 (964 headed),
the placement control with 149 changed pixels off the expected outline (147
headed), and the zoom control with every changed pixel off it. At zoom 1.5:
the check passes with 1,280 pixels on the outline (207 by 183) and the same
title counts, none elsewhere, the composed frames differing in the same 44
pixels as the bare ones; the outline control fails with 2,255 added pixels by
up to 204 (2,274 headed), the placement control with 435 pixels off the
outline (433 headed), and the zoom control with every changed pixel off it.
Every earlier check and control in the run still passes or fails as before on
Chrome 158.

The group outline was checked at device pixel ratio 2 and zoom 1 on
2026-11-27 UTC, on the same Apple M4 in Chrome 158.0.8127.37 (`apple`
`metal-3`, not a fallback adapter), headless and headed. A screenshot is
taken at its page's device scale factor, so the runner opens a second page
whose factor is 2 and composes the outline there: each frame is 960 by 640,
the canvas is drawn at the same ratio, and each hidden screenshot still
matches its canvas read back pixel for pixel. The layer is laid out in CSS
pixels, so the expected rectangle, its corners and the title's box scale by
the ratio, and the ring the changed pixels must lie in widens from 2 device
pixels to 3 with the 1.5 pixel stroke. With it, an outline up to about 1.5
device pixels off would still pass, and a placement control of 1.5 device
pixels failed on 42 antialiased pixels alone, so the outline and placement
controls move by 1.5 CSS pixels here (3 device pixels, 1.5 world units). A
ratio control expects ratio 1's outline and must fail on placement alone.

The check passes: on both backends the layer changes 2,307 pixels on the
outline, spanning its 276 by 244 device pixel rectangle to within 1.5 pixels,
and 582 in the title headless (623 headed), with none elsewhere, and the
composed frames differ in the same 129 pixels (by up to 77) as the bare
ones. The outline control fails with the layer adding 5,034 differing pixels
by up to 204 (5,126 headed), the placement control with 1,213 changed pixels
off the expected outline (1,216 headed), and the ratio control with every
changed pixel off it. Every earlier check and control in the run still
passes or fails as before.

The rich-node tiers were checked at device pixel ratio 2 and zoom 1 on
2026-11-27 UTC, on the same Apple M4 in Chrome 158.0.8127.37 (`apple`
`metal-3`, not a fallback adapter), headless and headed, composed on the
page whose device scale factor is 2 as the outline is. The overlay is laid
out in CSS pixels, so the expected boxes scale by the ratio, while the
gates, read in CSS pixels, still show the card on the rectangle (90 CSS
pixels wide) and the label on the circle (60). The bounds and placement
controls move an edge 1.5 device pixels, as at the other zooms, the tier
control swaps the tiers expected, and a ratio control expects ratio 1's
boxes and must fail on placement.

The check passes: on both backends the rectangle's tier changes 18,000
pixels spanning its 180 by 100 device pixel box to the half pixel and the
circle's 14,400 spanning its 120 by 120, with none elsewhere, every pixel
further inside a box than one pixel in its tier's colour (17,444 and
13,924), and the composed frames differ in the same 129 pixels (by up to
77) as the bare ones, headless and headed alike. The bounds control fails
with the tiers adding 2,072 differing pixels, the placement control with
each span 1.5 pixels inside the wider box, the tier control with none of
the pixels inside either box in the swapped tier's colour, and the ratio
control with 26,526 changed pixels off the expected boxes. Every earlier
check and control in the run still passes or fails as before.

The whole scene was compared at device pixel ratio 2 and zoom 1 on
2026-11-27 UTC, on the same Apple M4 in Chrome 158.0.8127.37 (`apple`
`metal-3`, not a fallback adapter), headless and headed with the same
counts: the shapes, every ribbon and the above-nodes layer drawn together
over the three frames of advancing flow, as `parity` compares them at ratio
1, over a 960 by 640 drawing buffer. The page places every record in device
pixels at the ratio, so the band, the outline, the ribbons' widths and the
dash period stay in device pixels while the routes and shapes double. The
six controls of ratio 1 run there too, the shape and ribbon shifts given as
the same device pixels as at ratio 1, and a ratio control expects ratio 1's
scene and must fail on the colour checks alone.

The check passes: 372 band pixels differ over the three frames (129, 123
and 120, up to 77, 46 and 44) and none of 1,787,290 interior ones; all
7,570 pixels inside the solid straight ribbons, the above-nodes one and the
straight dashes, clear of the shapes' glow, hold the edge colour, all
3,002 inside the straight dashes' gaps the clear colour, all 2,679 inside
the smooth ribbon and all 734 inside the smooth dashes the edge colour, all
736 inside its gaps the clear colour, and all 660 inside the above-nodes
ribbon over the circle's fill the edge colour. The shape control fails with
12,702 interior pixels differing (up to 7), the edge control with 18,233,
the dash control with 4,510, the curve control with 9,561, the flow control
with none on its first frame and 4,002 over the other two, and the layer
control with 828 (up to 56), each with every colour check holding; the
ratio control fails with 16 of 3,583 expected ribbon pixels in the edge
colour and no interior pixel differing. The scene at ratio 1 still passes
with the same counts as before (245 band pixels over the frames, none
inside), and every earlier check and control in the run still passes or
fails as before.

The shapes alone were compared at zoom 0.5 and 2 on 2026-11-23 UTC, on the
same Apple M4 in Chrome 158.0.8127.37 (`apple` `metal-3`, not a fallback
adapter), headless and headed with the same counts. `shapeParity` draws the
two shapes with no ribbons at that zoom on each backend, maps each device
pixel centre into the world through the zoom, and puts in the band every
pixel within one device pixel of a boundary or of the outline's inner edge,
which stays 2 device pixels inside the boundary at every zoom. The glow is in
world units and still wider than `aaWidth` at both zooms, so it stays outside
the band. Every pixel further inside a fill than the band must hold the fill
colour on WebGPU. Each zoom runs the check and two controls: the shape
control, one shape shifted 1/3 of a device pixel (1/3 divided by the zoom, in
world units), which must fail on the interior, and a zoom control that
expects zoom 1's shapes and must fail on the fills alone.

At zoom 0.5 the check passes byte-identical: none of 656 band pixels or
152,944 interior pixels differ, and all 1,132 fill pixels hold the fill
colour. The shape control fails with 244 interior pixels differing by up to
23, and the zoom control with 790 of 5,948 expected fill pixels holding it.
At zoom 2 it passes byte-identical over 3,552 band and 150,048 interior
pixels with all 26,328 fill pixels in the fill colour; the shape control
fails with 4,234 interior pixels differing by up to 7, and the zoom control
with 3,966 of 5,948.

The shapes alone were compared at device pixel ratio 2 and zoom 1 on
2026-11-25 UTC, on the same Apple M4 in Chrome 158.0.8127.37 (`apple`
`metal-3`, not a fallback adapter), headless and headed with the same counts.
`shapeParity` passes `devicePixelRatio: 2` to the renderer camera's
`setViewport`, so each backend's drawing buffer is 960 by 640, and maps each device pixel centre into the world
through the zoom times the ratio. The outline and the band stay in device
pixels. The check runs with two controls: the shape control, one shape shifted
1/3 of a device pixel (1/6 of a world unit), which must fail on the interior,
and a ratio control that expects ratio 1's shapes and must fail on the fills
alone.

The check passes byte-identical: none of 3,552 band pixels or 610,848 interior
pixels differ, and all 26,328 fill pixels hold the fill colour. The shape
control fails with 4,234 interior pixels differing by up to 7, and the ratio
control with 3,966 of 5,948 expected fill pixels holding it. The band, fill
and control counts are zoom 2's at ratio 1, as they should be: a device pixel
is half a world unit in both, and only the frame around the shapes is larger.
The browser's own device scale factor stays 1, so the renderer's default of
reading `window.devicePixelRatio` is not what this exercises.

The shapes alone were compared at device pixel ratio 2 and zoom 0.5 and 2 on
2026-11-27 UTC, on the same Apple M4 in Chrome 158.0.8127.37 (`apple`
`metal-3`, not a fallback adapter), headless twice and headed once with the
same counts. The drawing buffer is 960 by 640 as at zoom 1, and the frame
covers the same world as at ratio 1 and the same zoom. Each zoom runs three
controls. The shape control shifts one shape 1/3 of a device pixel (1/3 of a
world unit at zoom 0.5, 1/12 at 2) and must fail on the interior. The ratio
control expects ratio 1's shapes at that zoom, and the zoom control expects
zoom 1's shapes at ratio 2; both must fail on the fills alone. At zoom 2 the ratio and zoom controls
expect the same scale, 2 device pixels per world unit, so they fail with the
same counts.

At zoom 0.5 the check passes byte-identical: none of 1,760 band pixels or
612,640 interior pixels differ, and all 5,948 fill pixels hold the fill
colour. The shape control fails with 1,036 interior pixels differing by up to
13, the ratio control with 724 of 1,132 expected fill pixels holding it, and
the zoom control with 4,092 of 26,328.

At zoom 2, 4 device pixels per world unit and the largest scale the check has
drawn, it passes within tolerance rather than byte-identical: 8 of 7,168 band
pixels and 120 of 607,232 interior pixels differ, each by 1, the rounding
tolerance, and all 110,524 fill pixels hold the fill colour. The shape control
fails with 15,801 interior pixels differing by up to 4, and the ratio and zoom
controls with 17,820 of 26,328 expected fill pixels holding it.

The two solid straight ribbons alone were compared at zoom 0.5 and 1.5 on
2026-11-24 UTC, on the same Apple M4 in Chrome 158.0.8127.37 (`apple`
`metal-3`, not a fallback adapter), headless and headed with the same
counts. `ribbonParity` draws the elbow and the diagonal with no shapes at
that zoom on each backend. A route point is in world units but
`halfWidthPixels` is in device pixels, so the page scales the routes into
device pixels by the zoom and bands them as at zoom 1: one device pixel
either side of the visible edge, and the caps and joins whole. Every pixel
further inside a ribbon than the band must hold the edge colour on WebGPU,
and every pixel in a strip from the band out to 3 device pixels beyond the
edge, at least 6 from a route point so clear of the mitred corners, the
clear colour, so a ribbon whose width followed the zoom cannot pass; one
drawn with `halfWidthPixels` times the zoom fails at both zooms. Zoom 2 is
not used because the elbow's middle run leaves the frame there; at 1.5 the
diagonal's first cap, and about 100 device pixels of the diagonal, are
outside it. Each zoom
runs the check and two controls: the edge control, both ribbons shifted 2
device pixels along each axis (2 divided by the zoom, in world units), which
must fail on the interior, and a zoom control that expects zoom 1's ribbons
and must fail on the edge colour alone.

At zoom 0.5 the check passes byte-identical: none of 1,017 band pixels or
152,583 interior pixels differ, all 348 pixels inside the ribbons hold the
edge colour and all 683 beside them the clear colour. The edge control fails
with 546 interior pixels differing by up to 158, and the zoom control with
none of 758 expected ribbon pixels in the edge colour. At zoom 1.5 it passes
byte-identical over 2,244 band and 151,356 interior pixels, with all 984
inside and all 1,965 beside in their colours; the edge control fails with
1,355 interior pixels differing by up to 158, and the zoom control with none
of 758.

The same two ribbons alone were compared at device pixel ratio 2 and zoom 1
on 2026-11-25 UTC, on the same Apple M4 in Chrome 158.0.8127.37 (`apple`
`metal-3`, not a fallback adapter), headless and headed with the same counts.
`ribbonParity` passes the ratio to the camera's `setViewport` as
`shapeParity` does, so each drawing buffer is 960 by 640, and scales the
routes into device pixels by the zoom times the ratio; the width, the band
and the strip beside stay in device pixels. The frame covers the same world
as at ratio 1, so both ribbons are whole inside it. The edge control shifts
both ribbons 2 device pixels (1 world unit) along each axis and must fail on
the interior, and a ratio control that expects ratio 1's ribbons must fail on
the edge colour alone.

The check passes byte-identical: none of 3,498 band pixels or 610,902
interior pixels differ, all 1,578 pixels inside the ribbons hold the edge
colour and all 3,152 beside them the clear colour. The edge control fails
with 2,353 interior pixels differing by up to 158, and the ratio control with
none of 758 expected ribbon pixels in the edge colour.

The same two ribbons alone were compared at device pixel ratio 2 and zoom 0.5
and 1.5 on 2026-11-28 UTC, on the same Apple M4 in Chrome 158.0.8127.37
(`apple` `metal-3`, not a fallback adapter), headless twice and headed once
with the same counts. The drawing buffer is 960 by 640 as at zoom 1, the frame
covers the same world as at ratio 1 and the same zoom, and the routes scale
into device pixels by the zoom times the ratio, 1 at zoom 0.5 and 3 at 1.5.
So at 1.5 the diagonal's first cap is outside the frame, as at ratio 1, and
both of the elbow's joins are inside it.
Each zoom runs three controls. The edge control shifts both ribbons 2 device
pixels along each axis (2 world units at zoom 0.5, 2/3 at 1.5) and must fail
on the interior. The ratio control expects ratio 1's ribbons at that zoom, and
the zoom control expects zoom 1's ribbons at ratio 2; both must fail on the
edge colour alone.

At zoom 0.5 the check passes byte-identical: none of 1,848 band pixels or
612,552 interior pixels differ, all 758 pixels inside the ribbons hold the
edge colour and all 1,502 beside them the clear colour. The edge control fails
with 1,148 interior pixels differing by up to 158, the ratio control with none
of 348 expected ribbon pixels in the edge colour, and the zoom control with
none of 1,578. At zoom 1.5 it passes byte-identical over 4,337 band and
610,063 interior pixels, with all 2,024 inside and all 4,049 beside in their
colours; the edge control fails with 2,750 interior pixels differing by up to
158, the ratio control with none of 1,168 and the zoom control with none of
1,578.

The three dashed ribbons alone, the joined one included, were compared at zoom 0.5 and 1.2
on 2026-11-24 UTC, on the same Apple M4 in Chrome 158.0.8127.37 (`apple`
`metal-3`, not a fallback adapter), headless and headed with the same
counts. `dashParity` draws them with no shapes at that zoom on the first
frame's flow of 4.5 pixels on each backend. The arc a vertex carries is in
world units while the dash period and flow are device pixels, so the
renderer converts the arc by the zoom and the pattern keeps its size while
the routes scale. The page's `dashedClasses` does the same: it scales the
renderer's own triangles' positions and arc into device pixels by the zoom,
then classes each pixel as at zoom 1, and the caps go in the band whole.
Every pixel further inside a dash than the band must hold the edge colour
on WebGPU and every pixel further inside a gap the clear colour. Zoom 1.2,
not 1.5, keeps the dashed joins' right angle and fanned turn in the frame;
above about 1.21 the horizontal ribbon's lower edge leaves it, and at 1.2 the
diagonal's first cap and the joined route's last run are already outside. Each zoom runs the check
and two controls: the dash control, one side's dashes flowed 3 pixels
further, which must fail on the interior, and a zoom control that expects
the arc unscaled, a period in world units, and must fail on the dash and gap
colours alone. The width at a zoom is the solid ribbons' check above.

At zoom 0.5 the check passes with 7 of 2,016 band pixels differing, by up
to 41, and none of 151,584 interior pixels; all 234 pixels inside the dashes
hold the edge colour and all 226 inside the gaps the clear colour. The dash
control fails with 285 interior pixels differing by up to 158, and the zoom
control with 111 of 225 expected dash pixels in the edge colour and 62 of
215 gap pixels clear. At zoom 1.2 it passes with 15 of 4,042 band pixels
differing, by up to 22, and none of 149,558 interior pixels, with all 547
dash and all 556 gap pixels in their colours; the dash control fails with
690 interior pixels differing by up to 158, and the zoom control with 218 of
555 and 227 of 556.

The same three dashed ribbons alone were compared at device pixel ratio 2
and zoom 1 on 2026-11-26 UTC, on the same Apple M4 in Chrome 158.0.8127.37
(`apple` `metal-3`, not a fallback adapter), headless and headed with the
same counts. `dashParity` passes the ratio to the camera's `setViewport` as
`ribbonParity` does, so each drawing buffer is 960 by 640, and
`dashedClasses` scales the triangles' positions and arc into device pixels
by the zoom times the ratio; the period, the flow, the width and the band
stay in device pixels. The frame covers the same world as at ratio 1, so
all three ribbons are whole inside it. The dash control flows one side's
dashes 3 device pixels further and must fail on the interior, and a ratio
control that scales the expected arc by the zoom alone, a period that
doubles with the ratio, must fail on the dash and gap colours alone.

The check passes with 31 of 7,160 band pixels differing, by up to 42, and
none of 607,240 interior pixels; all 1,012 pixels inside the dashes hold the
edge colour and all 1,019 inside the gaps the clear colour. The dash control
fails with 1,264 interior pixels differing by up to 158, and the ratio
control with 617 of 981 expected dash pixels in the edge colour and 248 of
989 gap pixels clear.

The same three dashed ribbons alone were compared at device pixel ratio 2
and zoom 0.5 and 1.2 on 2026-11-28 UTC, on the same Apple M4 in Chrome
158.0.8127.37 (`apple` `metal-3`, not a fallback adapter), headless and
headed with the same counts. The drawing buffer is 960 by 640 as at zoom 1,
the frame covers the same world as at ratio 1 and the same zoom, and
`dashedClasses` scales the triangles' positions and arc into device pixels by
the zoom times the ratio, 1 at zoom 0.5 and 2.4 at 1.2. So at 1.2 the
diagonal's first cap and the joined route's last run are outside the frame,
as at ratio 1, and the right angle and the fanned turn are inside it. Each
zoom runs three controls. The dash control flows one side's dashes 3 device
pixels further and must fail on the interior. The ratio control scales the
expected arc by the zoom alone, a period that doubles with the ratio, and the
zoom control by the ratio alone, a period in world units; both must fail on
the dash and gap colours alone.

At zoom 0.5 the check passes with 12 of 3,770 band pixels differing, by up
to 40, and none of 610,630 interior pixels; all 464 pixels inside the dashes
hold the edge colour and all 449 inside the gaps the clear colour. The dash
control fails with 577 interior pixels differing by up to 158, the ratio
control with 306 of 487 expected dash pixels in the edge colour and 124 of
487 gap pixels clear, and the zoom control with 237 of 487 and 136 of 467.
At zoom 1.2 it passes with 38 of 8,068 band pixels differing, by up to 39,
and none of 606,332 interior pixels, with all 1,095 dash and all 1,091 gap
pixels in their colours; the dash control fails with 1,368 interior pixels
differing by up to 158, the ratio control with 692 of 1,113 and 286 of
1,138, and the zoom control with 465 of 1,114 and 473 of 1,141.

The solid smooth ribbon alone was compared at zoom 0.5 and 1.2 on 2026-11-24
UTC, on the same Apple M4 in Chrome 158.0.8127.37 (`apple` `metal-3`, not a
fallback adapter), headless and headed with the same counts. `ribbonParity`
with `smooth` draws it with no shapes at that zoom on each backend and
measures it as the solid straight ribbons are measured, against the
flattened curve the renderer draws, which the page flattens with the
renderer's own `smoothCentreline`. The renderer flattens in world units, so
the chords keep their turns at every zoom, and a mitre's overshoot is a
fraction of the width, which stays in device pixels, so the 0.15 device
pixels it reaches at zoom 1 hold at every zoom; only the caps go in the band
whole. The chords' length on screen follows the zoom, though: at 0.5 two of
them (1.15 and 1.26 device pixels) are shorter than the bound in
`ribbon.ts` below which a quad between two joins folds into a bow tie, and
the check finds no hole there, but below 0.5 more of them fold, so a lower
zoom could fail the inside check on both backends.
Zoom 1.2 keeps the whole curve in the frame; above about 1.21 its top
leaves it. Each zoom runs the check and three controls: the edge control,
the WebGL2 side's ribbon shifted 2 device pixels along each axis, and the
curve control, the WebGL2 side's ribbon drawn as a polyline through its four
points, which must both fail on the interior, and a zoom control that
expects zoom 1's curve and must fail on the edge colour alone.

At zoom 0.5 the check passes with 15 of 526 band pixels differing, by up to
34, and none of 153,074 interior pixels; all 210 pixels inside the ribbon
hold the edge colour and all 411 beside it the clear colour. The edge
control fails with 225 interior pixels differing by up to 158, the curve
control with 143, and the zoom control with none of 436 expected ribbon
pixels in the edge colour. At zoom 1.2 it passes with 27 of 1,167 band
pixels differing, by up to 35, and none of 152,433 interior pixels, with
all 527 inside and all 1,049 beside in their colours; the edge control fails
with 559 interior pixels differing by up to 158, the curve control with 971,
and the zoom control with 71 of 436.

The same smooth ribbon alone was compared at device pixel ratio 2 and zoom 1
on 2026-11-26 UTC, on the same Apple M4 in Chrome 158.0.8127.37 (`apple`
`metal-3`, not a fallback adapter), headless and headed with the same
counts. `ribbonParity` with `smooth` passes the ratio to the camera's
`setViewport` as it does for the solid straight ribbons, so each drawing
buffer is 960 by 640, and scales the flattened curve into device pixels by
the zoom times the ratio; the width, the band and the strip beside stay in
device pixels. The frame covers the same world as at ratio 1, so the whole
curve is inside it, and its chords are twice as long on screen as at ratio
1, so none folds: the one closest to folding clears the bow-tie bound by
about 2.7 device pixels, against 0.44 at ratio 1. The check runs with three
controls: the edge control shifts the WebGL2 side's ribbon 2 device pixels
(1 world unit) along each axis and the curve control draws it as a
polyline, which must both fail on the interior, and a ratio control that
expects ratio 1's curve must fail on the edge colour alone.

The check passes with 48 of 1,880 band pixels differing, by up to 35, and
none of 612,520 interior pixels; all 893 pixels inside the ribbon hold the
edge colour and all 1,793 beside it the clear colour. The edge control fails
with 939 interior pixels differing by up to 158, the curve control with
2,214, and the ratio control with none of 436 expected ribbon pixels in the
edge colour.

The same smooth ribbon alone was compared at device pixel ratio 2 and zoom
0.5 and 1.2 on 2026-11-28 UTC, on the same Apple M4 in Chrome 158.0.8127.37
(`apple` `metal-3`, not a fallback adapter), headless and headed with the
same counts. The drawing buffer is 960 by 640 as at zoom 1, and the frame
covers the same world as at ratio 1 and the same zoom, so the whole curve is
inside it at both zooms. At zoom 0.5 the curve is scaled into device pixels
by 1, as at zoom 1 and ratio 1, so its chords clear the bow-tie bound by the
same 0.44 device pixels; at 1.2 the scale is 2.4 and they clear it by more
than at zoom 1. Each zoom runs the check and four controls. The edge control
shifts the WebGL2 side's ribbon 2 device pixels along each axis and the
curve control draws it as a polyline, which must both fail on the interior;
the ratio control expects ratio 1's curve and the zoom control zoom 1's, and
both must fail on the edge colour alone.

At zoom 0.5 the check passes with 37 of 976 band pixels differing, by up to
35, and none of 613,424 interior pixels; all 436 pixels inside the ribbon
hold the edge colour and all 883 beside it the clear colour. The edge
control fails with 466 interior pixels differing by up to 158, the curve
control with 692, the ratio control with none of 210 expected ribbon pixels
in the edge colour and the zoom control with none of 893. At zoom 1.2 it
passes with 29 of 2,253 band pixels differing, by up to 35, and none of
612,147 interior pixels, with all 1,060 inside and all 2,161 beside in their
colours; the edge control fails with 1,120 interior pixels differing by up
to 158, the curve control with 2,813, the ratio control with none of 527 and
the zoom control with 97 of 893.

The smooth dashed ribbon alone was compared at zoom 0.5 and 1.2 on
2026-11-25 UTC, on the same Apple M4 in Chrome 158.0.8127.37 (`apple`
`metal-3`, not a fallback adapter), headless and headed with the same
counts. `dashParity` with `smooth` draws it with no shapes at that zoom on
the first frame's flow of 4.5 pixels on each backend, and classes it as the
three dashed ribbons are classed at a zoom, from the renderer's own
triangles tessellated with `curve: 'smooth'`, so the flattened curve's
short joins place their dash ends as drawn and a chord that folds at the
zoom is skipped as the renderer skips it. Zoom 1.2 keeps both of the
curve's turns in the frame; above about 1.08 its first cap starts to leave
it, and at 1.2 so does about two thirds of the way to its first turn. Each
zoom runs the check and three controls: the dash control and the zoom
control of the three dashed ribbons, and the curve control, the WebGL2
side's ribbon drawn as a polyline through its four points, which must fail
on the interior.

At zoom 0.5 the check passes with 31 of 518 band pixels differing, by up to
43, and none of 153,082 interior pixels; all 51 pixels inside the dashes
hold the edge colour and all 58 inside the gaps the clear colour. The dash
control fails with 65 interior pixels differing by up to 158, the curve
control with 66, and the zoom control with 25 of 57 expected dash pixels in
the edge colour and 19 of 52 gap pixels clear. At zoom 1.2 it passes with 25
of 876 band pixels differing, by up to 13, and none of 152,724 interior
pixels, with all 113 dash and all 120 gap pixels in their colours; the dash
control fails with 145 interior pixels differing by up to 158, the curve
control with 368, and the zoom control with 58 of 118 and 58 of 123.

The same smooth dashed ribbon alone was compared at device pixel ratio 2 and
zoom 1 on 2026-11-26 UTC, on the same Apple M4 in Chrome 158.0.8127.37
(`apple` `metal-3`, not a fallback adapter), headless and headed with the
same counts. `dashParity` with `smooth` passes the ratio to the camera's
`setViewport` as it does for the three dashed ribbons, so each drawing
buffer is 960 by 640, and classes the dashes from the renderer's own smooth
triangles scaled into device pixels by the zoom times the ratio; the
period, the flow, the width and the band stay in device pixels. The frame
covers the same world as at ratio 1, so both of the curve's turns and both
caps are inside it. The check runs with three controls: the dash control
flows one side's dashes 3 device pixels further and the curve control draws
the WebGL2 side's ribbon as a polyline, which must both fail on the
interior, and a ratio control that expects a period that doubles with the
ratio must fail on the dash and gap colours alone.

The check passes with 50 of 1,846 band pixels differing, by up to 77, and
none of 612,554 interior pixels; all 246 pixels inside the dashes hold the
edge colour and all 241 inside the gaps the clear colour. The dash control
fails with 304 interior pixels differing by up to 158, the curve control
with 959, and the ratio control with 152 of 243 expected dash pixels in the
edge colour and 61 of 251 gap pixels clear.

The same smooth dashed ribbon alone was compared at device pixel ratio 2 and
zoom 0.5 and 1.2 on 2026-11-28 UTC, on the same Apple M4 in Chrome
158.0.8127.37 (`apple` `metal-3`, not a fallback adapter), headless and
headed with the same counts. The drawing buffer is 960 by 640 as at zoom 1,
and the frame covers the same world as at ratio 1 and the same zoom, so
both of the curve's turns are inside it at both zooms, and at 1.2 its first
cap and about two thirds of the way to its first turn are outside it as at
ratio 1. Each zoom runs the check and four controls. The dash control flows
one side's dashes 3 device pixels further and the curve control draws the
WebGL2 side's ribbon as a polyline, which must both fail on the interior;
the ratio control expects a period that doubles with the ratio and the zoom
control a period in world units, and both must fail on the dash and gap
colours alone. The zoom 1 entry at this ratio gave the same counts as on
2026-11-26.

At zoom 0.5 the check passes with 32 of 953 band pixels differing, by up to
77, and none of 613,447 interior pixels; all 119 pixels inside the dashes
hold the edge colour and all 125 inside the gaps the clear colour. The dash
control fails with 151 interior pixels differing by up to 158, the curve
control with 315, the ratio control with 66 of 110 expected dash pixels in
the edge colour and 31 of 131 gap pixels clear, and the zoom control with
59 of 121 and 35 of 117. At zoom 1.2 it passes with 33 of 1,716 band pixels
differing, by up to 11, and none of 612,684 interior pixels, with all 230
dash and all 232 gap pixels in their colours; the dash control fails with
285 interior pixels differing by up to 158, the curve control with 1,033,
the ratio control with 143 of 230 and 59 of 239, and the zoom control with
108 of 247 and 102 of 236.

The above-nodes ribbon was compared at zoom 0.5 and 2 on 2026-11-25 UTC, on
the same Apple M4 in Chrome 158.0.8127.37 (`apple` `metal-3`, not a fallback
adapter), headless and headed with the same counts. `aboveParity` draws the
circle alone and the ribbon on `layer: 'above-nodes'` at that zoom on each
backend. The band is the shapes' band and the straight ribbons' band through
the zoom, with the ribbon's butt caps in it whole. On WebGPU every pixel
inside the ribbon, over the circle's fill, outline and glow alike, must hold
the edge colour, and every pixel further inside the fill than the band, and
clear of the ribbon by it, must hold the fill colour, so a ribbon drawn under
the circle, or at zoom 2 one whose width followed the zoom, cannot pass. Zoom 2 keeps the circle, its glow and
the whole ribbon in the frame; above about 2.18 the ribbon's end leaves it.
Each zoom runs the check and three controls: the edge control, the WebGL2
side's ribbon moved 2 device pixels along each axis, which must fail on the
interior; a zoom control expecting zoom 1's circle and ribbon, which must
fail on the ribbon's colour alone; and the layer control, the WebGL2 side's ribbon declared on
`below-nodes`, which must fail on the interior.

Both zooms are byte-identical: no pixel differs in the band (586 pixels at
0.5, 2,232 at 2) or the interior. At zoom 0.5 all 74 pixels inside the
ribbon hold the edge colour, 44 of them over the fill, and all 314 fill
pixels clear of it the fill colour; the edge control fails with 58 interior
pixels differing by up to 158, the layer control with 50 by up to 56, and
the zoom control with none of 164 expected ribbon pixels in the edge colour
and 95 of 1,984 fill pixels in the fill colour. At zoom 2 all 344 ribbon
pixels, 220 of them over the fill, and all 9,560 fill pixels hold their
colours; the edge control fails with 332 interior pixels differing by up to
158, the layer control with 276 by up to 56, and the zoom control with none of 164 and 702 of
1,984.

The same circle and ribbon alone were compared at device pixel ratio 2 and
zoom 1 on 2026-11-26 UTC, on the same Apple M4 in Chrome 158.0.8127.37
(`apple` `metal-3`, not a fallback adapter), headless and headed with the
same counts. `aboveParity` passes the ratio to the camera's `setViewport` as
`shapeParity` and `ribbonParity` do, so each drawing buffer is 960 by 640,
and scales the circle and the route into device pixels by the zoom times the
ratio while the outline, the ribbon's width and the band stay in device
pixels. The edge control moves the WebGL2 side's ribbon by 2 device pixels,
1 world unit at this ratio, and the ratio control expects ratio 1's circle
and ribbon; the layer control is unchanged.

The ratio is byte-identical: no pixel differs in the 2,232 band pixels or
the 612,168 interior ones. All 344 pixels inside the ribbon hold the edge
colour, 220 of them over the fill, and all 9,560 fill pixels clear of it the
fill colour, the same counts as at zoom 2, which draws the circle and
ribbon at the same size in device pixels into a frame a quarter as large. The edge control fails with 332 interior pixels
differing by up to 158, the layer control with 276 by up to 56, and the
ratio control with none of 164 expected ribbon pixels in the edge colour and
702 of 1,984 fill pixels in the fill colour.

The same circle and ribbon alone were compared at device pixel ratio 2 and
zoom 0.5 and 2 on 2026-11-29 UTC, on the same Apple M4 in Chrome
158.0.8127.37 (`apple` `metal-3`, not a fallback adapter), headless and
headed with the same counts. The drawing buffer is 960 by 640 as at zoom 1,
and the frame covers the same world as at ratio 1 and the same zoom, so
zoom 2 still keeps the circle, its glow and the whole ribbon inside it.
Each zoom runs the check and four controls: the edge control moves the
WebGL2 side's ribbon by 2 device pixels along each axis and the layer
control declares it on `below-nodes`, which must both fail on the interior; the ratio control
expects ratio 1's circle and ribbon and the zoom control zoom 1's, and both
must fail on the ribbon's colour alone. At zoom 2 both of those expect the
circle and ribbon drawn at twice the world's size in device pixels, so they
are the same run there and fail with the same counts; each still names a
different mistake. The zoom 1 entry at this ratio gave the same counts as
on 2026-11-26.

Both zooms are byte-identical: no pixel differs in the band (1,132 pixels
at 0.5, 4,472 at 2) or the interior (613,268 and 609,928). At zoom 0.5 all
164 pixels inside the ribbon hold the edge colour, 104 of them over the
fill, and all 1,984 fill pixels clear of it the fill colour, the same
ribbon and fill counts as at ratio 1 and zoom 1; the edge control fails
with 150 interior pixels differing by up to 158, the layer control with 129
by up to 56, the ratio control with none of 74 expected ribbon pixels in
the edge colour and 85 of 314 fill pixels in the fill colour, and the zoom
control with none of 344 and 717 of 9,560. At zoom 2 all 704 ribbon pixels,
450 of them over the fill, and all 41,670 fill pixels hold their colours;
the edge control fails with 690 interior pixels differing by up to 158, the
layer control with 566 by up to 56, and the ratio and zoom controls each
with none of 344 and 3,843 of 9,560.

The group outline was checked at device pixel ratio 2 and zoom 0.5 and 1.5
on 2026-11-29 UTC, on the same Apple M4 in Chrome 158.0.8127.37 (`apple`
`metal-3`, not a fallback adapter), headless and headed, composed on the
page whose device scale factor is 2 as at zoom 1. The expected rectangle
and its corners scale by the zoom times the ratio, the corners still scaled
down below zoom 1, the title's box sits at the rectangle's corner at its
own CSS pixel size times the ratio, and the ring stays 3 device pixels. The outline and placement
controls move by 1.5 / zoom world units, 3 device pixels at either zoom, as
at zoom 1. Each zoom also runs a ratio control, which expects ratio 1's
outline at that zoom, and a zoom control, which expects zoom 1's at ratio 2,
and both must fail on placement alone. Unlike the above-nodes ribbon at
zoom 2, neither zoom here makes the two the same run.

Both checks pass. At zoom 0.5 the layer changes 1,145 pixels on the outline,
spanning its 138 by 122 device pixel rectangle to within 1.5 pixels, and at
1.5 it changes 3,488, spanning 414 by 366, with 582 in the title at both
headless (623 headed), as at zoom 1, and none elsewhere. The composed frames
differ in the same pixels as the bare ones: 81 (by up to 77) at 0.5 and 57
(by up to 34) at 1.5. At 0.5 the outline control fails with the layer
adding 2,991 differing pixels by up to 204 (3,085 headed), the placement
control with 595 changed pixels off the expected outline (598 headed), the
ratio control with 1,599 off it (1,649 headed) and the zoom control with
every changed pixel off it. At 1.5 the outline control fails with 7,085 (7,177
headed), the placement control with 1,798 (1,801 headed), and the ratio and
zoom controls each with every changed pixel off the expected outline. The
zoom 1 entry at this ratio gave the same counts as on 2026-11-27, and every
earlier check and control in the run still passes or fails as before.

The rich-node tiers were checked at device pixel ratio 2 and zoom 0.5 and 2
on 2026-11-29 UTC, on the same Apple M4 in Chrome 158.0.8127.37 (`apple`
`metal-3`, not a fallback adapter), headless and headed, composed on the
page whose device scale factor is 2 as at zoom 1. The expected boxes scale
by the zoom times the ratio, while the gates, read in CSS pixels, pick
ratio 1's tiers at the same zoom: the label on both nodes at 0.5 (45 and 30
CSS pixels wide) and the card on both at 2 (180 and 120). The bounds and
placement controls move an edge 1.5 device pixels, the bounds control by
1.5 / (zoom times ratio) world units. With both nodes on one tier, swapping
the tiers expected would expect what is already expected, so, as at ratio
1, a zoom control stands in for the tier control there: it expects zoom 1's
tiers and must fail on the tiers alone. A ratio control expects ratio 1's
boxes at that zoom and must fail on placement.

Both checks pass, headless and headed alike. At zoom 0.5 the rectangle's
tier changes 4,500 pixels spanning its 90 by 50 device pixel box to the half
pixel and the circle's 3,600 spanning its 60 by 60, and at 2 they change
72,000 spanning 360 by 200 and 57,600 spanning 240 by 240, with none
elsewhere and every pixel further inside a box than one pixel in its tier's
colour. At 0.5 the composed frames differ in the same 81 pixels as the bare
ones (by up to 77), and at 2 in 133 of the bare ones' 141 (by up to 34),
the cards covering the other 8. The bounds control fails
with the tiers adding 1,032 differing pixels at 0.5 and 4,152 at 2, the
placement control with each span 1.5 pixels inside the wider box, the zoom
control with none of the rectangle's 4,224 inside pixels in the card's
colour at 0.5 and none of the circle's 56,644 in the label's at 2, and the
ratio control with 6,496 and 106,756 changed pixels off the expected boxes.
The zoom 1 entry at this ratio gave the same counts as on 2026-11-27, and
every earlier check and control in the run still passes or fails as before.

**The whole run on the NVIDIA RTX 4090, 2026-11-27 UTC**, on main
`9949b1c`: the WSL2 machine's RTX 4090 (`nvidia` `lovelace`, not a fallback
adapter) in Google Chrome 158.0.8127.38 on the Windows side, attached through
`windows-chrome.mjs` from WSL2 with `WSL_INTEROP=/run/WSL/1_interop` so that
Chrome started in the signed-in session rather than session 0 (see
[the NVIDIA rows below 10,000](#sizes-below-10000-on-the-nvidia-rtx-4090-2026-11-17)).
`'auto'` and `'webgpu'` came up on `'webgpu'` and `'webgl2'` on `'webgl2'`,
each lighting 10,780 pixels.
Headless and headed gave the same output apart from the user agent. All 28
checks pass and all 82 controls fail, no interior pixel differs in any
check that counts them, and the outline and tiers add none. Every check added after 2026-11-17 had run only on the Apple M4
before this; the band counts here are against the Apple M4 runs above
(differing pixels, largest difference in brackets):

| Piece | Zoom, DPR | Apple M4 | RTX 4090 |
| --- | --- | --- | --- |
| Whole scene, three frames | 1, 1 | 245 (81, 87, 77) | 168 (53, 61, 54; up to 77, 34, 34) |
| Whole scene, three frames | 1, 2 | 372 (129, 123, 120; up to 77, 46, 44) | 210 (73, 68, 69; up to 77, 34, 34) |
| Shapes alone | 0.5 and 2 at DPR 1, 1 at DPR 2 | none | none |
| Solid straight ribbons alone | 0.5, 1.5 | none | none |
| Solid straight ribbons alone | 1, 2 | none | 12 (1) |
| Three dashed ribbons alone | 0.5, 1.2 | 7 (41), 15 (22) | 2 (21), 8 (14) |
| Three dashed ribbons alone | 1, 2 | 31 (42) | 7 (21) |
| Solid smooth ribbon alone | 0.5, 1.2 | 15 (34), 27 (35) | 12 (34), 19 (34) |
| Solid smooth ribbon alone | 1, 2 | 48 (35) | 21 (34) |
| Smooth dashed ribbon alone | 0.5, 1.2 | 31 (43), 25 (13) | 19 (34), 14 (7) |
| Smooth dashed ribbon alone | 1, 2 | 50 (77) | 34 (77) |
| Above-nodes ribbon with the circle | 0.5 and 2 at DPR 1, 1 at DPR 2 | none | none |

The group outline at zoom 0.5, 1 and 1.5 and at DPR 2 and zoom 1, and the
rich-node tiers at zoom 0.5, 1 and 2 and at DPR 2 and zoom 1, land where the page expects them on
both backends and add no differing pixel, as on the Apple M4. The one place
this GPU differs where the Apple M4 did not is the solid straight ribbons at
DPR 2: 12 band pixels, each by 1, with every pixel inside the ribbons in the
edge colour and the strip beside them clear.

**The whole run again on the NVIDIA RTX 4090, 2026-11-30 UTC**, on main
`02b4bcd`, with every check at DPR 2 and a zoom other than 1 that had
joined since: the same machine, the same Chrome 158.0.8127.38 and the same
attachment, `'auto'` and `'webgpu'` on `'webgpu'` and `'webgl2'` on
`'webgl2'`, each lighting 10,780 pixels, not a fallback adapter. Headless and
headed gave the same output apart from the user agent. All 44 checks pass and
all 140 controls fail, no interior pixel differs in any check that counts
them, the outline and tiers add none, and the first run's table came out the
same. The pixels differing in the DPR 2 checks at zooms other than 1, on the
edge band unless marked, against the Apple M4 runs above:

| Piece alone, at DPR 2 | Zoom | Apple M4 | RTX 4090 |
| --- | --- | --- | --- |
| Shapes | 0.5, 2 | none, 8 (1) and 120 interior (1) | none, none |
| Solid straight ribbons | 0.5, 1.5 | none, none | none, 11 (1) |
| Three dashed ribbons | 0.5, 1.2 | 12 (40), 38 (39) | 4 (40), 4 (3) |
| Solid smooth ribbon | 0.5, 1.2 | 37 (35), 29 (35) | 32 (34), 21 (34) |
| Smooth dashed ribbon | 0.5, 1.2 | 32 (77), 33 (11) | 17 (77), 25 (4) |
| Above-nodes ribbon with the circle | 0.5, 2 | none | none |

The group outline at zoom 0.5 and 1.5 and the rich-node tiers at zoom 0.5 and
2 land where the page expects them at DPR 2 on both backends and add no
differing pixel, as on the Apple M4. Again only the solid straight ribbons
differ where the Apple M4's do not: 11 band pixels at zoom 1.5, each by 1,
with every pixel inside the ribbons in the edge colour and the strip beside
them clear.

**Not a gate.** `bench/README.md`'s argument against a browser measurement in
`bench:ci` is about timings, and a parity check is not a timing, so that
argument does not carry. What does is the runner: the check needs a full Chrome
with a WebGPU adapter, and CI runs on a GitHub `ubuntu-latest` runner with no
GPU and no browser step. It is run by hand like the probe, and its scope is what it compared:
an Apple M4 (the original probe also on AMD RDNA 2 on 2026-10-26, and
the whole run on an NVIDIA RTX 4090 on 2026-11-30), the probe's two shapes with two solid straight ribbons since
2026-11-17, two dashed straight ones, a dashed one through two joins and a
smooth one since 2026-11-21, the dashes flowed by 4.5 pixels since
2026-11-22 (so the dashes at rest are no longer compared), a smooth dashed
one, the flow advancing over three frames and a ribbon on the above-nodes
layer since that day, and a group outline and rich-node tiers composed over
the first frame since 2026-11-23, DPR 1 (the shapes alone and the solid
straight ribbons alone also at DPR 2 and zoom 1 since 2026-11-25, and the
three dashed ones alone, the solid smooth one alone, the smooth dashed
one alone and the above-nodes one with the circle since 2026-11-26, and
the group outline, the rich-node tiers and the whole scene since
2026-11-27, and the shapes alone at DPR 2 and zoom 0.5 and 2 since that
day, and the solid straight ribbons alone at DPR 2 and zoom 0.5 and 1.5
and the three dashed ones, the solid smooth one and the smooth dashed one
alone at DPR 2 and zoom 0.5 and 1.2 since 2026-11-28, and the above-nodes
one with the circle at DPR 2 and zoom 0.5 and 2, the group outline at
DPR 2 and zoom 0.5 and 1.5 and the rich-node tiers at DPR 2 and zoom 0.5
and 2 since 2026-11-29).
The canvas comparison is at zoom
1, the shapes alone also at zoom 0.5 and 2, the solid straight ribbons
alone at zoom 0.5 and 1.5 and the three dashed ones and the solid smooth
one at 0.5 and 1.2 since 2026-11-24, the smooth dashed one at 0.5 and 1.2
since 2026-11-25, the above-nodes one with the circle at 0.5 and 2 since
that day, the outline at zoom 0.5, 1 and 1.5, and the tiers at zoom 0.5, 1
and 2. At DPR 2 only the shapes alone, the solid straight ribbons alone,
the three dashed ones alone, the solid smooth one alone, the smooth
dashed one alone, the above-nodes one with the circle and, since
2026-11-27, the group outline, the rich-node tiers and the whole scene, at
zoom 1, are compared, the shapes alone also at zoom 0.5 and 2 since
that day, and the solid straight ribbons alone also at zoom 0.5 and 1.5 and
the three dashed ones, the solid smooth one and the smooth dashed one alone
also at zoom 0.5 and 1.2 since 2026-11-28, and the above-nodes one with the
circle also at zoom 0.5 and 2, the group outline also at zoom 0.5 and
1.5 and the rich-node tiers also at zoom 0.5 and 2 since 2026-11-29.

## Node picking (M4.8b)

```
DAGR_CDP=http://127.0.0.1:9445 node bench/browser/backend-probe.mjs --pick
```

`--pick` builds a scene of five nodes, asymmetric in both axes and with one
rounded rectangle under a circle, and calls `renderer.pickNode` at every fourth
CSS pixel of the 480 by 320 canvas, a row of picks in flight at once. Each
answer is compared with the node the shapes' own distance functions put there,
the last drawn winning (rounded rects, then circles). A pointer within one
world unit of any boundary is skipped. It runs on `'webgpu'` and `'webgl2'`,
each at device pixel ratio 1 and 2, and exits non-zero on any disagreement, on
a node never hit, or on a fallback adapter, as `--parity` does, naming each
failing run on stderr.

The pass draws the world rectangle of the one device pixel under the pointer
into a one-pixel target, rather than reading one row of a full-size target,
because three 0.185's `readRenderTargetPixelsAsync` counts rows from the top on
its WebGPU backend and from the bottom on its WebGL2 backend.

**What it found on 2026-10-28**, on the Windows desktop's AMD RDNA 2 graphics
in Chrome 156.0.8078.48, headless, attached from WSL2
[as above](#from-wsl2-through-the-windows-sides-chrome), adapter `amd`
`rdna-2`, `isFallbackAdapter: false`: every run passes, 9,532 picks checked
and 68 skipped in each, none disagreeing, on `'webgpu'` and `'webgl2'` at both
ratios, with every node hit. As a control, `pickPixelBounds` was rebuilt with
its row counted from the top (`visible.minY + (bufferSize.height - 1 -
pixel.y) * height`), and every run then failed, with 544 to 546
disagreements.

**On a second GPU, 2026-10-28**, the Apple M4 Mac mini (macOS 26.6.2) in
Google Chrome 156.0.8078.48, launched with
`DAGR_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`
and `DAGR_CHROMIUM_ARGS=--enable-webgpu-developer-features`, once headless and
once `--headed`, adapter `apple` `metal-3` (`Apple M4`), `isFallbackAdapter:
false`: both runs pass with the same counts as on the AMD GPU, 9,532 picks
checked and 68 skipped on each of `'webgpu'` and `'webgl2'` at both ratios,
none disagreeing, every node hit, and `renderer.backend` reporting the backend
asked for in each. The flipped-row control was not rerun there. These are
historical results from the 2026-10-28 source, not a rerun of current source
or evidence for the current PC.

This checks which node a pick names, not what a pick costs or when the pass
should run, which
["What a pick costs a frame"](#what-a-pick-costs-a-frame-m48b) prices. Hover
at 10,000 nodes is the next section.

### Hover and click at 10,000 nodes (M4.8b)

```
pnpm build
npm --prefix bench/browser install --no-save playwright-core esbuild
DAGR_CDP=http://127.0.0.1:9445 node bench/browser/gpu-hover.mjs   # [--nodes=10000] [--samples=200] [--dpr=1,2] [--control]
node bench/browser/gpu-hover.mjs --browser=webkit                  # [--control]
```

`gpu-hover.mjs` checks the path a consumer gets rather than the pass alone:
`DagrCanvas` with `hitTesting="gpu"`, bundled with esbuild from
`gpu-hover-page.mjs` against the built packages, over a laid-out graph of
10,000 nodes (every third a circle) filling a 1280 by 720 viewport at the
fit zoom, where a rounded rect is about 8 by 3 CSS pixels. Playwright's mouse
rests on a node's centre, the run waits for `onNodeHover` to name the node,
then presses and releases and waits for `onNodeClick`; a quarter as many
samples rest on empty canvas and wait for `null` and `onBackgroundClick`.
Between samples the mouse goes to a point with the other answer, so each
sample is a change the canvas has to report. The reference is the CPU index
over the same scene nodes. A node centre is skipped when the corners of its
device pixel disagree there (ambiguous) or name no node (empty). It exits
non-zero unless the canvas came up on `webgpu` on an adapter that reports
`isFallbackAdapter: false`, with no page error, `pickNode` ran at least once
per sample, and every sample was answered correctly within 3 seconds. Console
warnings and errors are printed, not gated; a page error fails the run.
The adapter recorded is the one `requestAdapter()` returns with no options,
asked from the page; on 2026-10-28 Chrome listed one GPU on this machine, so
it was the renderer's. The machine has had a second GPU since, so that is no
longer proof on it. `--control` reads the reference 9 CSS pixels right of the pointer,
about one rounded rect's pitch, and exits non-zero unless that run fails.

**What it found on 2026-10-28**, on the machine
[above](#from-wsl2-through-the-windows-sides-chrome) (AMD RDNA 2 integrated
graphics, Chrome 156.0.8078.48 headless on the Windows side, attached from
WSL2, no flags beyond the helper's), `renderer.backend` `webgpu`, adapter
`amd` `rdna-2`, `isFallbackAdapter: false`: at device pixel ratio 1 and 2,
200 node samples and 50 background samples each, every hover and every click
named the expected node or background, with 500 `pickNode` calls per run
(one for the reset move and one for the sample). 59 node centres were skipped
as ambiguous at ratio 1, none at 2, and none as empty. From the `pointermove`
to the `onNodeHover` call took 3.9 ms at the median, 4.1 ms at the 95th
percentile and 38 ms at most at ratio 1 (3.9, 4.1 and 34 ms at ratio 2), with
the canvas otherwise at rest. The page logged three's `Vertex attribute
"position" not found on geometry` warning once per run, which the frame
profile below also logs, and no page error. The control failed every one of
its 25 samples at both ratios.

**On a second GPU, 2026-10-29:** the Apple M4 Mac mini (macOS 26.6.2), Google
Chrome 156.0.8078.48 launched by the script rather than attached
(`DAGR_CHROMIUM` set to the Chrome binary, `DAGR_CHROMIUM_ARGS` set to
`--enable-webgpu-developer-features`, no `DAGR_CDP`), `renderer.backend`
`webgpu`, adapter `apple` `metal-3` (`Apple M4`), `isFallbackAdapter: false`.
Two headless runs and one headed, each at device pixel ratio 1 and 2 with the
same 200 node and 50 background samples, all passed: every hover and every
click named the expected node or background, with 500 `pickNode` calls per
run and the same skips as the AMD run (59 ambiguous at ratio 1, none at 2,
none empty). From the `pointermove` to the `onNodeHover` call took 1.8 to
1.9 ms at the median and 2.2 to 2.5 ms at the 95th percentile in every run,
and at most 3.3 to 12.4 ms. The page logged the same `Vertex attribute
"position"` warning once per run and no page error. The control, run
headless with the full 250 samples, failed all 250 at both ratios. These are
historical results from the 2026-10-29 source and Apple M4, not a rerun of
current source or evidence for the current PC.

**In WebKit, 2026-12-21:** `--browser=webkit` launches Playwright's WebKit
instead of Chromium (`playwright-core install webkit`), and takes none of
`DAGR_CDP`, `DAGR_CHROMIUM` or `DAGR_CHROMIUM_ARGS`. On the same Apple M4 Mac
mini, now on macOS 27.2.1, Playwright 1.66.1's WebKit 27.2 headless (a desktop
WebKit, not Safari on a phone), `renderer.backend` `webgpu`, adapter `apple`
(WebKit names no architecture or device), `isFallbackAdapter: false`: three
runs, each at device pixel ratio 1 and 2 with 200 node and 50 background
samples, all passed, every hover and every click naming the expected node or
background, with 500 `pickNode` calls per run and the same skips as Chrome
(59 ambiguous at ratio 1, none at 2, none empty). From the `pointermove` to
the `onNodeHover` call took 2 ms at the median, 2 to 3 ms at the 95th
percentile and at most 3 to 5 ms; WebKit's `performance.now()` here steps in
whole milliseconds, so these are coarser than the Chrome figures. The page
logged the same `Vertex attribute "position"` warning once per run and no
page error. The control failed all 250 samples at both ratios.

This is the hover demonstration, not the pricing: the latency is what a user
waits for with nothing else moving, not what a pick costs a frame, and it
says nothing about picks run back to back under a resting mouse while the
drawing glides, or about memory. The next section prices those.

### What a pick costs a frame (M4.8b)

```
DAGR_CDP=http://127.0.0.1:9445 node bench/browser/frame-profile.mjs \
  --sizes=10000 --edges=straight,smooth --motion=springs --pick   # [--dpr=2]
DAGR_CDP=http://127.0.0.1:9445 node bench/browser/frame-profile.mjs \
  --memory --sizes=10000 --hit --pick                             # [--dpr=2]
```

`--pick` (described with `--hit` [below](#frame-profile-on-webgpu-m410a)) keeps
one `pickNode` in flight on every frame, the next started on the first frame
after the last settles. That is what `DagrCanvas`'s `hitTesting="gpu"` runs
while the drawing moves under a resting mouse, and the most a moving mouse can
ask of it, so it prices both ways of scheduling the pass: a pass run every
frame costs this on every frame, and a pass run on pointer moves costs this on
the frames the pointer or the drawing moves and nothing at rest.

**What it found on 2026-10-28**, on the machine
[above](#from-wsl2-through-the-windows-sides-chrome) (AMD Ryzen 9 9900X with
its integrated AMD RDNA 2 graphics), Chrome 156.0.8078.48 headed on the
Windows side, attached from WSL2, no flags beyond the helper's, adapter `amd`
`rdna-2`, `isFallbackAdapter: false`, `renderer.backend` `webgpu` on every
row, tick 17.6 to 17.8 ms, load average 0.1 to 0.5. 10,000 nodes with springs
in flight and every node moving, alternating runs without and with `--pick`:
three pairs at DPR 1 and two at DPR 2. Times are median / 95th percentile in
milliseconds. A pick's frames to settle count the animation frames between the
one that started it and its answer, so 0 means it settled before the next
frame.

| DPR | Edges | Mode | Past one tick, without | Past one tick, with `--pick` | `pick` | Picks per run | Frames to settle (median / max) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | straight | still | 0%, 0%, 0% | 0%, 0%, 0% | 0.1 / 0.2 | 357 | 0 / 3 |
| 1 | straight | animated | 0%, 0%, 0% | 0%, 0%, 0% | 0.1 / 0.2 | 343 to 345 | 0 / 2 |
| 1 | smooth | animated | 5.0%, 2.7%, 5.0% | 5.3%, 4.0%, 4.0% | 0.1 to 0.2 / 0.2 | 123 to 134 | 2 / 2 |
| 2 | straight | animated | 0%, 0% | 0%, 0% | 0.1 / 0.2 | 223 to 224 | 1 / 2 |
| 2 | smooth | animated | 6.7%, 5.3% | 3.7%, 4.0% | 0.2 / 0.2 to 0.3 | 130 to 132 | 2 / 3 |

The still rows at DPR 2 and with smooth edges matched the one shown (0% past
one tick, `pick` 0.1 / 0.2, 353 to 358 picks per run, settling in 0 frames at
the median and up to 4). Every pick settled, with no error. `render` was the
same with and without picks on every row (animated 0.5 ms straight and 1.0 to
1.1 smooth, still 0.1 to 0.2). For comparison, `--hit` on the same plan at
DPR 1, twice, rebuilt the CPU index every animated frame in 1.5 to 1.6 ms
(95th percentile 3.4 to 4.1), and the smooth rows then missed 13.0% and 14.3%
of ticks.

`--memory --pick` adds a step after the hit index that runs `--frames` picks
back to back over the still scene. Two runs at each ratio gave identical GPU
figures. The first pick leaves 196,868 bytes live: each family's pick id
attribute (three floats per instance slot, 98,304 bytes for a family's 8,192
slots), three uniform buffers and the one-pixel target, the same at DPR 1 and
2, since nothing in it is the size of the canvas. Each pick then creates a
4-byte readback buffer and destroys it once read, so 301 picks left nothing
else live. The heap retained after the step grew by 0.28 to 0.33 MB, with the
pick pass's pipelines compiled in it.

- **A pick costs 0.1 to 0.2 ms of CPU on the frame that starts it, and its
  frame-time effect did not separate from run-to-run noise.** Missed ticks
  with a pick always in flight overlapped the runs without it on every row, where rebuilding the CPU index
  every frame raised them on the smooth rows.
- **A pick's answer arrives later as the frame gets busier.** With straight
  edges a pick settled before the next frame at DPR 1 and one frame later at
  DPR 2; with smooth edges and every node moving, two frames later, so about
  one pick every three frames. That bounds how far a hover can trail a gliding
  drawing, not the frame.
- **Memory is small and fixed.** About 0.2 MB at 10,000 nodes, against the
  empty renderer's 55.3 MB of render targets at DPR 1 in the same `--memory`
  runs, with nothing retained per pick.

So the pass stays on pointer moves, as `DagrCanvas` runs it: per frame would
pay the same cost on a moving drawing and pay it at rest for nothing. The
default stays `'cpu'`. Cost does not decide it, since both fit this frame; the
GPU path's gaps do: a click while nodes glide and a press not hovered first
are ignored, and touch and pen use the CPU index anyway. This ran WebGPU only;
the WebGL2 fallback's pick cost is not measured.

**On a second GPU, 2026-10-29:** the Apple M4 Mac mini (10 cores, 16 GB,
macOS 26.6.2), Google Chrome 156.0.8078.48 headed, launched by the script
rather than attached (`DAGR_CHROMIUM` set to the Chrome binary,
`DAGR_CHROMIUM_ARGS` set to `--enable-webgpu-developer-features`, no
`DAGR_CDP`), adapter `apple` `metal-3` (`Apple M4`), `isFallbackAdapter:
false`, `renderer.backend` `webgpu` on every row, tick 16.7 ms, load average
2.9 to 5.2 with a virtual machine holding one core busy. Headless Chrome on
this machine paced the control at 33.3 ms, which the runner refuses, so
every run here is headed. The same plan, alternating runs without and with
`--pick`: three pairs at DPR 1 and two at DPR 2.

| DPR | Edges | Mode | Past one tick, without | Past one tick, with `--pick` | `pick` | Picks per run | Frames to settle (median / max) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | straight | still | 0%, 0%, 0% | 0%, 0%, 0% | 0.2 / 0.4 | 357 to 359 | 0 / 1 to 2 |
| 1 | straight | animated | 0%, 0%, 0% | 0%, 0%, 0% | 0.0 / 0.1 | 345 to 347 | 0 / 2 |
| 1 | smooth | animated | 1.3%, 1.0%, 0% | 0%, 1.0%, 0% | 0.0 to 0.1 / 0.1 to 0.2 | 245 to 295 | 0 / 2 |
| 2 | straight | animated | 0%, 0% | 0%, 0% | 0.0 / 0.1 | 347 | 0 / 2 |
| 2 | smooth | animated | 0.3%, 1.7% | 0.7%, 1.3% | 0.0 / 0.1 | 158 to 262 | 0 to 1 / 2 |

A `pick` of 0.0 is under the browser's 0.1 ms resolution. The other still
rows were close to the one shown (0% to 0.7% past one tick either way, `pick`
0.2 / 0.3 to 0.4, 355 to 359 picks per run, settling in 0 frames at the
median and up to 4). Every pick settled, with no error. `render` was the same
with and without picks on every row (animated 0.3 ms straight and 0.7
smooth, still 0.4 to 0.5). The page logged the same `Vertex attribute
"position"` warning as on AMD and no page error.

`--memory --pick`, twice at each ratio, gave the AMD run's GPU figures to the
byte: the first pick leaves 196,868 bytes live at DPR 1 and 2, and each pick
creates a 4-byte readback buffer and destroys it once read, so 300 to 301
picks left nothing else live. The heap retained after the
step grew by 0.27 to 0.35 MB. The empty renderer held 55.3 MB of render
targets at DPR 1 and 221.2 MB at DPR 2.

- **Same conclusion on the M4.** A pick costs at most 0.2 ms of CPU at the
  median (on the still scene, 0.2 against AMD's 0.1, with a 95th percentile
  of 0.4 against 0.2), and missed ticks with a pick always in flight
  overlapped the runs without it on every row. That is weaker evidence than
  on AMD, since this machine missed almost no ticks either way, and at 300
  frames a run one missed tick is 0.3%.
- **Answers came sooner, on a less busy frame.** At the median a pick
  settled before the next frame on every row but one smooth DPR 2 run, where
  it took one frame; on AMD, smooth edges with every node moving took two,
  on a frame that missed 2.7% to 6.7% of ticks against this one's 0% to 1.7%.
  Picks per run on the smooth animated rows varied from 158 to 295, so a
  hover can still trail a gliding drawing by a frame or two when it is busy.

These Apple M4 pricing results describe the 2026-10-29 source and machine,
not a rerun of current source or evidence for the current PC.

### What an edge hit costs a frame (M4.8b)

```
DAGR_CDP=http://127.0.0.1:9445 node bench/browser/frame-profile.mjs \
  --sizes=10000 --edges=straight,smooth --motion=springs --edge-hit   # [--dpr=2]
```

`--edge-hit` does for `createEdgeHitIndex` what `--hit` does for nodes, over
the edges each frame hands `setEdges`: a still frame queries one index built
before the clock starts, and an animated frame rebuilds the index over that
frame's points, timed as `edgeHitIndex`, then queries it, timed as `edgeHit`.
The tolerance is `DagrCanvas`'s for a mouse: half the ribbon (1 device pixel)
over the device pixel ratio, plus 4 CSS pixels, over the zoom. The query does
not ask the node index first, so it also answers under nodes. A rebuild every
frame is what a click costs on the frame it lands; `DagrCanvas`'s hover reuses
an index up to 100 ms old, so it rebuilds on about one frame in six. The
report's `edgeHit` gives the untimed build and how many queries, warm-up
included, landed on an edge. A `smooth` group is drawn as a curve through its
points and the index tests the chords, so those rows price the index, not
its accuracy on that curve.

The report also lists `deviceAdapters`, the adapter behind every device the
page created, and exits non-zero unless there is at least one and each
reports `isFallbackAdapter: false`. With two GPUs, the adapter a bare
`requestAdapter()` returns is not proof of which one drew. `--memory` runs
do not check it.

**What it found on 2026-10-31**, on the Windows desktop
[above](#from-wsl2-through-the-windows-sides-chrome), which now also has an
NVIDIA GeForce RTX 4090 (driver 32.0.16.2101) beside the AMD Radeon
integrated graphics, Windows build 26300. Chrome 156.0.8078.48 headed on the
Windows side, attached from WSL2, no flags beyond the helper's. The adapter
was `nvidia` `lovelace`, `isFallbackAdapter: false`, both from
`requestAdapter()` and behind the renderer's device, and `renderer.backend`
was `webgpu` on every row. Tick 18 ms, load average 0.0 to 1.3 (falling from
the build before the first pair). 10,000 nodes and 13,169 edges with springs
in flight and every node moving, alternating runs without and with
`--edge-hit`: three pairs at DPR 1 and two at DPR 2. Times are median / 95th
percentile / max in milliseconds. In flight, a straight edge has 2 points and
a smooth one at most 4: one frame of the same graph and retarget, advanced
outside the browser, held 13,169 and 39,190 segments.

| DPR | Edges | Past one tick, without | Past one tick, with `--edge-hit` | `edgeHitIndex` | `edgeHit` |
| --- | --- | --- | --- | --- | --- |
| 1 | straight | 0%, 0%, 0% | 0%, 0%, 0% | 2.0 / 4.7 to 4.9 / 5.9 to 6.0 | 0.0 / 0.0 to 0.1 / 0.1 |
| 1 | smooth | 3.7%, 5.3%, 4.7% | 71.7%, 64.0%, 75.7% | 12.0 to 14.1 / 17.5 to 21.5 / 24.7 to 27.5 | 0.0 / 0.1 / 0.1 |
| 2 | straight | 0%, 0% | 0%, 0% | 2.0 / 4.8 / 5.4 to 5.8 | 0.0 / 0.1 / 0.1 |
| 2 | smooth | 5.0%, 6.7% | 70.0%, 68.7% | 12.4 to 12.7 / 19.6 to 20.5 / 26.1 to 28.1 | 0.0 / 0.1 / 0.1 |

Still frames missed no ticks with or without it, and a still query took 0.0
ms at the median and at most 0.2. The untimed first build took 5.4 to 6.2 ms
for straight edges and 5.0 to 10.1 for smooth. 38% to 50% of queries landed
on an edge. `setEdges`, `render` and `advance` overlapped between runs with
and without it (smooth `setEdges` 8.4 to 9.8 ms at the median). The page
logged three's `Vertex attribute "position" not found on geometry` warning
once per row, and no page error.

- **A query is free; the rebuild is not.** Every query took 0.2 ms or less.
  The cost is the rebuild over the frame's points.
- **The rebuild cost more than the segment count alone explains.** Three
  times the segments took six to seven times as long, 2 ms against 12 to 14
  at the median, in frames that also do more `setEdges` work.
- **Rebuilt every frame, it fits at one segment per edge and not at three.**
  With straight edges no tick was missed. With three segments per edge, in a
  frame whose `setEdges` already takes about half the 18 ms tick, about 70%
  of ticks were missed against about 5% without it. `DagrCanvas` draws its
  routes as a polyline group, not `smooth`, so what transfers is the segment
  count, not the curve.

This prices rebuilding on every frame, the most a click while edges glide
asks for. Hover's one rebuild in six frames was not run, nor were
`DagrCanvas`'s own routes, whose point counts depend on the layout. It ran on
the RTX 4090 only, so it does not compare with the AMD rows above, and the
WebGL2 fallback is not measured. Whether edges need a GPU pick id, or a
cheaper CPU rebuild, is the next decision, not this one.

**A cheaper build, 2026-11-06 UTC, in Node only.** The extra cost was the
grid's storage, not its cell count. The cell is the median segment extent, so
three segments per edge shrink it to about a third, and the grid's `Map` grew
from about 12,000 buckets to 71,000, each its own array, while each segment
still landed in about 3.4 cells. The index now keeps its grid in flat typed
arrays over the segments' bounds: segments in one
`Float64Array`, and each cell's members counted, then filled, in one
`Int32Array`. The cells are the same unless the grid would exceed about four
cells a segment, when they coarsen; on this graph they never did, though the
four-segment row used 98% of that limit. Node 22.22.1 in WSL2 on an AMD Ryzen 9 9900X, the frame
profile's 10,000-node graph and 13,169 edges with each end jittered, and a
bend for each extra segment, 60 builds after 30 warm-up, two runs of each
build alternating on a shared host:

| Segments per edge | Before, median ms | After, median ms |
| --- | --- | --- |
| 1 | 5.1, 5.3 | 1.4, 1.4 |
| 2 | 15.0, 14.8 | 3.2, 3.0 |
| 3 | 26.7, 27.7 | 4.8, 4.5 |
| 4 | 37.1, 36.4 | 6.1, 6.1 |

Both builds gave the same answer to each of 80,000 queries per row (20,000
points at each of tolerances 1, 4, 40 and 400 world units). This is not a
browser number: the 2026-10-31 rows above predate it. The browser run follows.

**The cheaper build on the device, 2026-11-06 UTC.** The same command, on the
same desktop: the NVIDIA GeForce RTX 4090 now on driver 32.0.16.2114, Windows
build 26300, Chrome 157.0.8103.38 headed on the Windows side, attached from
WSL2, no flags beyond the helper's, built from main at 8b10e58. The adapter
was `nvidia` `lovelace`, `isFallbackAdapter: false`, both from
`requestAdapter()` and behind every device the page created, and
`renderer.backend` was `webgpu` on every row. The display now runs at 60 Hz,
so the control's tick was 16.7 ms against 18 ms on 2026-10-31: missed ticks
compare within each date's pairs, not across the two dates. Load average 0.2
to 0.9, the whole run in one exclusive compute window. Three pairs at DPR 1
and two at DPR 2, alternating without and with `--edge-hit`:

| DPR | Edges | Past one tick, without | Past one tick, with `--edge-hit` | `edgeHitIndex` | `edgeHit` |
| --- | --- | --- | --- | --- | --- |
| 1 | straight | 0%, 0%, 0% | 0%, 0%, 0% | 1.8 / 2.0 / 2.8 to 5.2 | 0.0 / 0.0 to 0.1 / 0.1 |
| 1 | smooth | 6.0%, 13.0%, 12.7% | 43.7%, 50.7%, 43.3% | 4.9 / 5.6 to 5.9 / 9.8 to 15.0 | 0.0 / 0.1 / 0.1 to 3.2 |
| 2 | straight | 0%, 0% | 0%, 0% | 1.8 / 1.9 to 2.0 / 2.8 to 4.8 | 0.0 / 0.1 / 0.1 |
| 2 | smooth | 10.0%, 7.0% | 41.7%, 43.3% | 4.8 to 4.9 / 5.7 / 8.6 to 8.8 | 0.0 / 0.1 / 0.1 |

Still frames missed no ticks, and a still query took 0.0 ms at the median and
at most 0.2. The untimed first build took 5.5 to 6.4 ms for straight edges and
3.3 to 4.2 for smooth. 41% to 47% of queries landed on an edge. Smooth
`setEdges` took 8.9 to 9.5 ms at the median without and 9.4 to 10.5 with. The
page logged three.js's `Vertex attribute "position" not found on geometry`
warning as before, and no page error.

- **The rebuild is now about what the segment count predicts.** Three
  segments per edge took 2.7 times as long as one, 4.8 to 4.9 ms against 1.8,
  where on 2026-10-31 it took six to seven times as long. That matches the
  Node numbers (4.5 to 4.8 ms).
- **Rebuilt every frame at three segments, it still does not fit a 60 Hz
  frame that already spends about 9.5 ms in `setEdges`.** About 44% of ticks
  were missed against about 10% without it. At one segment per edge it fits.

**Decision: edges stay on the CPU index; no GPU pick id per edge group.** A
query is free, and the build is now a few milliseconds, paid only on a frame
where a pointer needs a fresh index: a click lands on one frame, and hover
reuses an index up to 100 ms old, so at most about one frame in six while
edges glide, and none at rest. The every-frame rows above are the worst case,
not what `DagrCanvas` does. A GPU id would not remove the cost that remains
either: the pick pass reads one device pixel, while a mouse's edge tolerance
reaches 4 CSS pixels past the ribbon's edge, so a GPU edge pick would
need wider pick geometry or a neighbourhood read, and it would answer 0 to 2
frames late, as node picks do. Revisit this if a measured hover or click
workload on `DagrCanvas`'s own routes misses ticks, or for graphs well past
10,000 nodes. Not measured: hover's one rebuild in six frames, `DagrCanvas`'s
routes, the AMD integrated graphics, and WebGL2.

## Parity and picking in WebKit

```
node bench/browser/backend-probe.mjs --browser=webkit --pick
node bench/browser/backend-probe.mjs --browser=webkit --parity
```

On 2026-12-20, on an Apple M4 Mac mini (macOS 27.2.1) in Playwright 1.66.1's
WebKit 27.2, headless (a desktop WebKit, not Safari on a phone): `navigator.gpu` gives an adapter that is not a fallback
(vendor `apple`), and `'auto'` and `'webgpu'` both come up on `webgpu`, with
the same three pixel counts as `'webgl2'` (10,780 lit, 3,908 amber, 2,432
blue).

**`--pick` passes there.** In 2 of 2 runs every pick agreed with the shapes'
distance functions on both backends, at device pixel ratio 1 and 2 and at
zoom 1, 0.5 and 1.2 (9,532, 9,550 and 9,467 picks per row), and the
stale-camera control failed on both backends at both zooms, as it must.

**`--parity` passes there since 2026-12-21, after it first did not.** The
page now draws each WebGPU frame, waits for the device's queue to drain
(`onSubmittedWorkDone`), then draws the same frame again and reads it in that
task. Reading later instead fails in Chrome, whose WebGPU canvas reads back
transparent once the task ends, and a read one frame behind now returns the
same frame. On the same machine and WebKit, 7 of 7 runs passed every check
and control, and repeating the three-frame check on one page failed 0 of 30,
0 of 30 and 0 of 100 times, where the page before the change failed 2 and 1
of 30 (and one of two whole runs that day). In Chrome 159.0.8154.110 headless (`DAGR_CHROMIUM` naming Google
Chrome) the whole `--parity` output was byte-identical before and after the
change, and 0 of 100 repeated checks failed. `--pick` still passes in both.

What the first runs found, on 2026-12-20: in 3 runs, one passed every check
and control. The other two each failed three or four of the fifteen calls that
draw the scene over three frames: the check itself once, and the curve, layer and ratio controls failing
on more than what each changes. Every check that draws a single frame passed
in all three runs. The failures all sit on the second frame, the first drawn
after a `requestAnimationFrame`. Repeating the three-frame check 30 times on
one page failed 7 and 6 times in two runs, each identically. A diagnostic
page that kept both sides' frames showed the cause: WebGPU's second frame,
read back through `drawImage` straight after `render()`, was byte-identical to
its first, while the WebGL2 side's matched its own flow. With the read
moved two frames after the draw, none of 30 runs returned a stale frame, and
neither did 30 runs of the WebGPU side drawn alone with the page's own timing.
So the miss depended on timing the page did not control, and the comparison
could not tell a stale read from a wrong frame, which is what the change above
removes.

## Frame profile on WebGPU (M4.10a)

```
pnpm --filter @prnt/dagr-render --filter @prnt/dagr-react build   # the page imports from dist
npm --prefix bench/browser install --no-save playwright-core
python3 -m http.server 8733               # from the REPO ROOT
DAGR_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  node bench/browser/frame-profile.mjs
  # [--sizes=1000,2500] [--edges=straight,dashed,smooth] [--nodes=shapes,rich]
  # [--zoom=fit|1] [--dpr=2] [--frames=300] [--warmup=60] [--hit] [--memory] [--headless]
  # [--gpu] [--parts=all,nodes,edges] [--motion=sway,springs] [--moving=1,0.1] [--pick]
  # [--edge-hit] [--backend=webgpu|webgl2] [--browser=webkit]
```

`frame-profile.mjs` draws a grid of alternating rounded rectangles and circles
with about 1.3 straight edges per node, through a renderer that by default asks
for `backend: 'webgpu'`, so a browser without an adapter fails with
`BACKEND_UNAVAILABLE` instead of measuring the fallback. A software WebGPU
adapter, such as SwiftShader, gets past that check, because the renderer can
come up on `webgpu` through it. So when the adapter reports
`isFallbackAdapter` the runner says so on stderr before it measures, and exits
non-zero even if every row then comes up on `webgpu`. On `webgpu`, outside
`--memory`, it also exits non-zero unless every device the page created reports
`isFallbackAdapter: false`. A hardware adapter and `renderer.backend`
`webgpu` are still not enough: a Chrome in Windows session 0 has both and
presents nothing (see [the NVIDIA rows below
10,000](#sizes-below-10000-on-the-nvidia-rtx-4090-2026-11-17)). So outside
`--memory` each row reports `lit`, the pixels its first frame drew brighter than the clear colour,
by `backend-probe.html`'s margin, and the runner exits non-zero when a row lit
none. Started from SSH in session 0 on the RTX 4090 on 2026-11-17 UTC, a
1,000 and 10,000 node run lit 0 on both rows and exited 1 on that alone,
with intervals that looked healthy (p95 16.7 and 16.8 ms); started in the
signed-in session, the same run lit 249,599 and 348,126 and passed. Each size, edge style, node mode, part and motion runs two modes for 300 frames after 60 of warm-up. `still` calls `render()` every frame.
`animated` also replaces every node centre and every edge route each frame
through `setNodes` and `setEdges`, from a sway computed from the clock: the
renderer's half of a frame with every spring in flight, without the scene
motion's own cost (see "Springs in flight" below for that). The
arrays are built before the clock starts on those two calls and timed as
`input`. The report gives the interval between animation frames and the CPU
time of each step (and, in `rich` rows, how many overlay elements were attached
at the end of each mode), and the runner prints the machine, browser, launch
mode and adapter with them. It runs headed by default, for the pacing reason the
explorer ceiling below gives. The control, measured last, is a page moving one
8 pixel square a frame, and its median interval is the tick: "past one tick"
is the share of intervals that rounded to two ticks or more. The runner exits
non-zero if that tick is not within 10% of 60 or 120 Hz, since a throttled
control would make every row look clean.

`--backend=webgl2` asks for `backend: 'webgl2'` instead, so the same scene is
drawn through the WebGL2 fallback. A WebGL2 context names its GPU only through
`WEBGL_debug_renderer_info`, so the page records the unmasked vendor and
renderer of every `webgl2` context it creates as `glRenderers`, and the runner
exits non-zero unless every row came up on `webgl2` and every context named a
renderer that does not match SwiftShader, llvmpipe, `software`, WARP or
Microsoft Basic Render Driver. Launched
with `--use-angle=swiftshader` on the Apple M4, `renderer.backend` still read
`webgl2` and the runner exited 1 on the renderer string. `--memory` counts
WebGPU buffers and textures, so it takes only `--backend=webgpu`; `--gpu` on
the fallback is described [below](#gpu-time-per-frame-on-the-webgl2-fallback).

`--browser=webkit` launches Playwright's WebKit instead of Chromium
(`playwright-core install webkit`), and takes none of `DAGR_CDP`,
`DAGR_CHROMIUM` or `DAGR_CHROMIUM_ARGS`. It refuses `--memory`, which needs the
DevTools protocol, and `--gpu`: WebKit 27.2 offers `timestamp-query` but its
passes read 0 or 1 ms and nothing between, while `grainNs` still read 64, and
its WebGL2 has no timer query. Its results are
[below](#the-same-matrix-in-webkit-on-the-apple-m4-2026-12-22).

`--edges` runs every size once per edge style, `straight` by default.
`dashed` gives the group an 8 pixel dash at half duty, and its animated mode
also flows the dash 40 pixels a second through `advanceDashFlow` and
`setEdgeStyle`, timed as `setEdgeStyle`. `smooth` sets the group's `curve` to
`'smooth'`, and because a two-point route has nothing to curve through, each
smooth edge gets a bend point 25 world units to the right of its chord's middle.

`--nodes` runs every size and edge style once per node mode, `shapes` by
default. `rich` adds M4.12's semantic zoom over the same scene:
`createRichNodes` binds a one-line title label from 24 to 160 CSS pixels and a
three-line card from 160 up, through `createHtmlOverlay` on the renderer's
camera with its default cap of 200 elements, and every frame calls
`overlay.sync()` before `render()`, timed as `sync`. Its animated mode also
moves every node's box with `setNode`, which is the `setNode` half of
`DagrCanvas`'s tier feed step when every node is in flight (the feed's own
change check is not included), timed as `richNodes`. The tier a node reaches
depends on the zoom, so the harness is run once per `--zoom`.

`--hit` adds node hit testing to every row, through `createNodeHitIndex`, the
CPU index `DagrCanvas` builds over the nodes as drawn (the page imports its
module file, since the package index imports React). Every frame queries a
pointer sweeping the viewport, with `DagrCanvas`'s 4 CSS pixel mouse tolerance,
timed as `hit`. A still frame queries one index built before the clock starts,
as `DagrCanvas`'s cache by the drawn array's identity does. An animated frame
first rebuilds the index over that frame's nodes, timed as `hitIndex`: a click
pays that on the frame it lands, and hover, which reuses an index up to 100 ms
old, on about one frame in six. The report's `hit` gives the untimed build and
how many queries, warm-up included, landed on a node. With `--nodes=rich` the
still query runs just before `sync`, so do not compare those rows' still `sync`
with the rich-node table below.

`--edge-hit` does the same for edges through `createEdgeHitIndex`, timed as
`edgeHitIndex` and `edgeHit`. It takes only `--parts=all` and is refused with
`--memory`; see
["What an edge hit costs a frame"](#what-an-edge-hit-costs-a-frame-m48b).

`--pick` adds GPU node picks to every row through `renderer.pickNode` at the
same sweeping pointer, started after `render()` and timed as `pick`, which is
the call's synchronous part: the pick pass's draw and the readback's request.
It is timed only on frames that start a pick, and the answer's callback and
the pass's GPU time are not, so the missed ticks are what price those;
`--gpu` is refused with it, since the pick pass would land in the passes that
mode times.
One pick is in flight at a time, so a frame starts one only if the last has
settled. The report's `pick` gives, per mode and warm-up included, how many
picks started and settled, how many named a node, any errors, and how many
frames each took to settle. The runner exits non-zero if a pick failed or none
settled. With `--memory` it adds a `pick` step, which fails the run if a pick
fails; see
["What a pick costs a frame"](#what-a-pick-costs-a-frame-m48b).

`render()` returns once the frame is submitted, so its time is CPU time, not
GPU time. A GPU that fell behind would show in the interval, not in `render`;
`--gpu` (below) times the passes themselves.

**What it found on 2026-10-17**, Apple M4 Mac mini (10 cores, 16 GB, macOS
26.6.2), Google Chrome 155.0.8059.82 headed with no flags, adapter `apple`
`metal-3`, not a fallback, `renderer.backend` `webgpu` on every row, tick 16.7
ms. Viewport 1280 by 720 CSS pixels at DPR 1, camera fitted to the graph, so at
10,000 nodes a rectangle is 6.4 pixels wide. Load average 4.2 to 5.1 from other
work on the machine. Times are median / 95th percentile in milliseconds.

| Nodes | Edges | Still frame | Animated frame | Animated past one tick | `input` | `setNodes` | `setEdges` | `render` (animated) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| control | | 16.7 / 18.5 | | 0% | | | | |
| 1,000 | 1,281 | 16.7 / 18.6 | 16.7 / 18.6 | 0% | 0.1 / 0.2 | 0.3 / 0.6 | 0.3 / 0.6 | 0.2 / 0.3 |
| 2,500 | 3,238 | 16.7 / 18.6 | 16.7 / 18.6 | 0% | 0.2 / 0.4 | 0.6 / 1.6 | 0.8 / 1.9 | 0.2 / 0.4 |
| 5,000 | 6,551 | 16.7 / 18.6 | 16.7 / 18.6 | 0% | 0.4 / 0.8 | 1.3 / 2.9 | 1.3 / 1.8 | 0.2 / 0.3 |
| 10,000 | 13,169 | 16.7 / 18.6 | 16.7 / 18.4 | 0% | 0.6 / 1.0 | 2.4 / 2.7 | 2.6 / 3.3 | 0.4 / 0.5 |

A second run of the same plan matched every row to within one interval past
one tick, except 10,000 nodes animated: the load rose to 14.6 during that row,
2.7% of its intervals ran past one tick, and `setNodes` and `setEdges` reached
10.3 and 12.0 ms at the 95th percentile. At 10,000 nodes and DPR 2 the animated
frame was 16.7 / 18.5, 0% past one tick, `setNodes` 2.4 / 2.9 and `setEdges`
3.1 / 3.7. At DPR 2 and zoom 1, where a rectangle is 180 device pixels wide and
the shapes cover about 28% of the screen (40% with their glow), it was 16.7 /
18.4 and 0%.

Three things follow.

- **On this machine and this scene, 10,000 nodes animate at 60 frames a
  second on WebGPU**, still and with every node and edge moving. That is not
  M4.10: the scene has no rich nodes and no dashed or smooth edges (the
  edge-style and rich-node tables below add them) and no GPU picking pass,
  and this slice did not measure GPU time per pass (M4.10 below does).
- **The CPU cost per frame is the update.** At 10,000 nodes `setNodes` and
  `setEdges` take about 5 ms together and `render` 0.4 ms of CPU, so the
  updates are what M3.9b and M4.10 should price first.
- **The tail grows under load, and it is the update that grows.** The still
  rows held one tick in both runs; the animated 10,000-node row did not when
  the machine got busy.

**Edge styles, on 2026-10-18**, same machine, browser, adapter, viewport and
zoom, `renderer.backend` `webgpu` on every row, tick 16.7 ms, load average 3.5
to 4.3. Two runs of `--edges=straight,dashed,smooth` agreed on every row
within 0.5 ms in the update medians and 0.7 points past one tick; the table is
the second. Times are median / 95th percentile in milliseconds, and `render`
is the animated mode's.

| Nodes | Edges | Style | Still frame | Animated frame | Animated past one tick | `setEdges` | `setNodes` | `render` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| control | | | 16.7 / 18.6 | | 0% | | | |
| 1,000 | 1,281 | straight | 16.7 / 18.6 | 16.7 / 18.6 | 0% | 1.2 / 1.7 | 1.3 / 1.6 | 0.4 / 0.5 |
| 1,000 | 1,281 | dashed | 16.7 / 18.6 | 16.7 / 18.6 | 0% | 1.1 / 1.6 | 1.0 / 1.5 | 0.4 / 0.5 |
| 1,000 | 1,281 | smooth | 16.7 / 18.6 | 16.7 / 18.4 | 0% | 2.5 / 4.6 | 0.3 / 0.7 | 0.2 / 0.2 |
| 2,500 | 3,238 | straight | 16.7 / 18.7 | 16.7 / 18.6 | 0% | 1.8 / 2.1 | 1.5 / 1.7 | 0.3 / 0.4 |
| 2,500 | 3,238 | dashed | 16.7 / 18.6 | 16.7 / 18.6 | 0% | 1.8 / 2.0 | 1.5 / 1.7 | 0.2 / 0.4 |
| 2,500 | 3,238 | smooth | 16.7 / 18.7 | 16.7 / 18.4 | 0% | 5.7 / 6.0 | 0.6 / 0.7 | 0.3 / 0.3 |
| 5,000 | 6,551 | straight | 16.7 / 18.6 | 16.7 / 18.6 | 0% | 1.5 / 2.2 | 1.8 / 3.0 | 0.2 / 0.3 |
| 5,000 | 6,551 | dashed | 16.6 / 18.7 | 16.7 / 18.7 | 0% | 1.5 / 2.1 | 1.2 / 3.0 | 0.2 / 0.3 |
| 5,000 | 6,551 | smooth | 16.7 / 18.6 | 16.7 / 18.2 | 0% | 11.9 / 12.5 | 1.2 / 1.3 | 0.4 / 0.5 |
| 10,000 | 13,169 | straight | 16.7 / 18.6 | 16.7 / 18.6 | 0% | 3.3 / 3.8 | 2.3 / 2.4 | 0.3 / 0.4 |
| 10,000 | 13,169 | dashed | 16.7 / 18.6 | 16.7 / 18.2 | 0% | 3.3 / 3.8 | 2.2 / 2.4 | 0.3 / 0.4 |
| 10,000 | 13,169 | smooth | 16.7 / 18.6 | 33.3 / 50.0 | 81% | 25.9 / 30.7 | 2.5 / 2.7 | 0.8 / 1.0 |

`setEdgeStyle` was 0.0 / 0.1 ms or less on every dashed row. The straight rows
sit above the first slice's table at the small sizes (`setEdges` 1.2 against
0.3 ms at 1,000 nodes), and that is the machine, not the change: the first
slice's harness from `main`, run twice alternating with this one in the same
session, gave 0.7 and 1.3 ms there and 3.0 and 3.6 ms at 10,000 nodes. So
compare rows within one table, not across the two, and read `setNodes` (which
no edge style touches, and which moves by about 1 ms between rows) as noise at
that size.

- **A dash is free.** Dashed rows match straight ones in `setEdges`, `render`
  and the frame columns: the pattern is fragment arithmetic and its flow is one
  uniform a frame.
- **A smooth curve is not, and it is the CPU that pays.** Its `setEdges` grows
  about linearly with the edge count, 1.8 to 2.0 ms per thousand edges, and at
  10,000 nodes and 13,169 edges it alone is longer than a frame, so the
  animated frame drops to 30 frames a second with 81% of intervals past one
  tick. Holding the same graph still costs nothing extra: the still rows hold
  one tick, because a still frame does not tessellate.
- **The cost is the curve, not the extra point.** A one-off run of the same
  10,000-node scene with the bent routes drawn as polylines (the `smooth` edges'
  points under `straight`'s group, not a committed mode) took 4.2 / 4.7 ms in
  `setEdges`, with an animated frame of 16.7 / 18.4; smoothing the same
  points takes 25.9.

So re-tessellating smooth edges every frame is the first thing past the 60 Hz
budget at 10,000 nodes on this machine, and it is what M3.9b's fast paths and
M4.10 should price first; motion that moves only the edges whose ends moved
would pay it for those edges alone.

**Rich-node tiers, on 2026-10-18**, same machine, browser, adapter and viewport,
`renderer.backend` `webgpu` on every row, straight edges, tick 16.7 ms, load
average 3.2 to 4.3. Run once per zoom: at `fit` every node is under 24 CSS
pixels (a rectangle is 6.4 to 20 pixels wide), so no tier is open; at zoom 1
rectangles and circles are 90 and 50 pixels wide and carry labels; at zoom 2
rectangles are 180 pixels and carry cards while circles keep labels. Two runs of
`--nodes=shapes,rich` at each zoom agreed on every row's median within 0.2 ms in
`richNodes` and the animated `sync`, 0.5 ms in the still `sync` (1.0 against 0.5
at 10,000 nodes and zoom 2) and 0.7 points past one tick; the table is the
second run. Times are median / 95th percentile in milliseconds. "Elements" is
what the overlay had attached at the end of the animated mode; at zoom 1 they
are all labels, and at zoom 2 the geometry makes about half of them cards.

| Nodes | Zoom | Elements | Still frame | Animated frame | Animated past one tick | `sync` (still) | `richNodes` | `sync` (animated) | `setNodes` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1,000 | fit | 0 | 16.7 / 18.7 | 16.7 / 18.6 | 0% | 0.1 / 0.2 | 0.4 / 0.6 | 0.0 / 0.1 | 0.9 / 1.5 |
| 2,500 | fit | 0 | 16.7 / 18.6 | 16.7 / 18.7 | 0% | 0.3 / 0.4 | 0.4 / 0.9 | 0.1 / 0.2 | 1.5 / 1.6 |
| 5,000 | fit | 0 | 16.7 / 18.6 | 16.7 / 18.6 | 0% | 0.5 / 0.6 | 0.6 / 0.7 | 0.1 / 0.2 | 1.2 / 2.5 |
| 10,000 | fit | 0 | 16.7 / 18.6 | 16.7 / 18.2 | 0% | 1.0 / 1.1 | 1.1 / 1.3 | 0.1 / 0.2 | 2.3 / 2.4 |
| 1,000 | 1 | 86 | 16.7 / 18.6 | 16.7 / 18.6 | 0% | 0.1 / 0.2 | 0.4 / 0.6 | 0.3 / 0.4 | 0.8 / 1.1 |
| 2,500 | 1 | 90 | 16.7 / 18.6 | 16.7 / 18.7 | 0% | 0.2 / 0.3 | 0.3 / 1.0 | 0.1 / 0.2 | 1.4 / 1.7 |
| 5,000 | 1 | 86 | 16.7 / 18.6 | 16.7 / 18.6 | 0% | 0.3 / 0.5 | 0.6 / 0.7 | 0.1 / 0.2 | 1.2 / 2.6 |
| 10,000 | 1 | 88 | 16.7 / 18.6 | 16.7 / 18.6 | 0% | 0.6 / 0.7 | 1.3 / 1.4 | 0.2 / 0.6 | 2.3 / 2.5 |
| 1,000 | 2 | 20 | 16.7 / 18.7 | 16.7 / 18.6 | 0% | 0.1 / 0.2 | 0.4 / 0.6 | 0.1 / 0.2 | 0.8 / 1.4 |
| 2,500 | 2 | 30 | 16.7 / 18.6 | 16.7 / 18.7 | 0% | 0.2 / 0.3 | 0.4 / 0.9 | 0.1 / 0.2 | 1.4 / 1.6 |
| 5,000 | 2 | 20 | 16.7 / 18.6 | 16.7 / 18.4 | 0% | 0.4 / 0.5 | 0.7 / 0.8 | 0.1 / 0.2 | 1.2 / 2.5 |
| 10,000 | 2 | 20 | 16.7 / 18.6 | 16.7 / 18.0 | 0% | 0.5 / 0.8 | 1.2 / 1.3 | 0.1 / 0.2 | 2.3 / 2.5 |

The `shapes` rows of the second run held one tick at the 95th percentile at
every size and zoom as well (one animated row, 5,000 nodes at zoom 2, had 0.7%
of intervals past it), with `setNodes` and `render` matching the rich rows
within 0.4 ms (0.7 in the first run).

- **The tiers fit in the frame at every size measured.** No rich row's
  animated frame ran past one tick, and one still row (1,000 nodes, zoom 2) had
  a single interval past it, 0.3%, with up to 90 elements attached.
- **What they cost scales with the nodes, not with what is on screen.** At
  10,000 nodes `richNodes` is 1.1 to 1.3 ms whether 0, 20 or 88 elements are
  attached, and about 0.1 ms per thousand nodes across sizes. That is
  `setNode` re-placing two overlay entries per node; the cull in `sync`, which
  the M4.12 entry in `specs/roadmap-notes.md` prices as entries scaling with
  tiers times nodes, is 0.1 to 0.2 ms of an animated frame.
- **The still `sync` reads high, and part of that is likely the machine.** It
  is the same full scan of 20,000 entries in both modes, yet costs 0.5 to 1.0
  ms on a still frame and 0.1 to 0.2 ms on an animated one. In one-off runs at
  10,000 nodes and `fit` (not a committed mode), timing a second `sync`
  straight after the first still gave 0.7 ms, so it is not a cold first pass;
  three milliseconds of unrelated arithmetic before it brought it from 0.8 to
  0.3, and calling `setNode` for every node with its unchanged box (which
  walks every entry without re-placing any) brought it to 0.4. So a frame that
  does almost nothing else pays more for the same scan, and the still column is
  an upper bound rather than the scan's cost. The rest of the gap is not
  traced. Every entry is in view at `fit` and reaches the width gate, which is
  why those rows tend to cost the most.

So at 10,000 nodes on this machine, rich-node tiers add 1.2 to 1.5 ms to an
animated frame, on top of the 5 ms of `setNodes` and `setEdges`. Neither the
overlay's cap nor its DOM work is near a limit at a readable zoom. The part
that grows is the per-node `setNode` work, which motion that moves only the
nodes in flight would pay for those nodes alone; a spatial index in `sync`,
the remedy the M4.12 entry names, would only shorten the still frame's scan.

**Node hit testing, on 2026-10-18**, same machine, browser, adapter and
viewport, `renderer.backend` `webgpu` on every row, straight edges, shape
nodes, tick 16.7 ms, load average 3.3 to 4.3. Run twice at `fit` and twice at
zoom 1; the two runs agreed on every median within 0.1 ms, and the table is the
second, at `fit`. Times are median / 95th percentile in milliseconds. The
untimed build is the one before the still mode; the 1,000-node row's is the
page's first call of `createNodeHitIndex`, before the JIT has warmed it, which
is likely why it reads higher than 2,500 in this run.

| Nodes | Still frame | Animated frame | Animated past one tick | `hit` (still) | `hitIndex` | `hit` (animated) | Untimed build | `setNodes` | `setEdges` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1,000 | 16.7 / 18.7 | 16.7 / 18.6 | 0% | 0.0 / 0.1 | 0.5 / 0.6 | 0.0 / 0.0 | 0.8 | 1.1 / 1.5 | 1.1 / 1.6 |
| 2,500 | 16.7 / 18.6 | 16.7 / 18.6 | 0% | 0.0 / 0.1 | 0.4 / 0.8 | 0.0 / 0.0 | 0.4 | 1.5 / 1.7 | 1.7 / 2.0 |
| 5,000 | 16.7 / 18.6 | 16.7 / 18.6 | 0% | 0.0 / 0.1 | 0.7 / 1.2 | 0.0 / 0.0 | 0.9 | 1.2 / 2.6 | 1.4 / 1.7 |
| 10,000 | 16.7 / 18.6 | 16.7 / 18.4 | 0% | 0.0 / 0.1 | 1.5 / 1.6 | 0.0 / 0.0 | 1.6 | 2.3 / 2.4 | 3.1 / 3.6 |

At zoom 1 every row matched these within 0.1 ms in `hitIndex` and the update
medians, also with no interval past one tick. Between 10% and 38% of queries
landed on a node, depending on size and zoom, so both the exact test and the
tolerance search ran.

- **A query is free.** It reads 0.0 ms at the median on every row because it
  is under the 0.1 ms the page's clock resolves, which agrees with the Node
  bench's 0.000083 ms in `bench/README.md`: the grid makes it independent of
  the node count.
- **Rebuilding the index is the cost, and it grows with the node count above
  2,500**, from about 0.5 ms at 1,000 and 2,500 nodes to 1.5 ms at 10,000,
  close to the Node bench's 1.86 ms. Its 99th percentile at 10,000 nodes was
  1.6 to 1.8 ms. The maximum reached 7.4 and 7.8 ms on two of the four
  10,000-node rows, but every other step on those rows spiked too (`setEdges`
  to 9.6 and 13.9 ms), so that looks like a pause the rebuild landed in rather
  than its own cost.
- **It fits.** With a rebuild every frame, the animated 10,000-node frame's
  CPU steps add to about 8 ms at the median (`input`, `setNodes`, `setEdges`,
  `hitIndex`, `render`) and every row held one tick. Hover pays the rebuild
  on one frame in six, so this is the click's cost, not the hover's.

So CPU node hits are not what stands between this scene and 60 Hz at 10,000
nodes on this machine; the updates are, as the first slice found. What this
does not cover: edges and ports are not hit targets on the CPU path. GPU
picking (M4.8b) is priced in
["What a pick costs a frame"](#what-a-pick-costs-a-frame-m48b).

**Memory per pass, on 2026-10-19.** `--memory` replaces the frame timing with
a step-by-step build of the same scene, roughly the order `DagrCanvas` builds
it in (which creates its overlay with the renderer rather than after the edges):
the graph, an empty renderer, its nodes, its edges, then (with
`--nodes=rich`) the rich-node tiers and (with `--hit`) one hit index, (with
`--pick`) `--frames` frames of picks back to back over the still scene, then
`--frames` frames moving only the nodes, `--frames` moving only the edges, and
`dispose`. `--warmup` does not apply. One row runs first and is not
reported, since the page's first renderer, overlay and hit index also pay for
loading and compiling what every later one reuses. After each step the runner reads two things.

- GPU memory: every buffer and texture created through
  `GPUDevice.createBuffer` and `createTexture` and not yet destroyed (by itself
  or its device), sized from its descriptor, with the methods wrapped before
  the first renderer exists. Not counted: the canvas's swap-chain texture,
  which comes from its context (about 3.7 MB a frame image at 1280 by 720 and
  DPR 1), query sets and external textures, which three does not create on this
  path, and whatever the driver adds.
- The heap after a forced collection, through `Runtime.getHeapUsage` over the
  DevTools protocol: the V8 heap plus the stores behind typed arrays, so a
  step's figure is what it retains, not what it churned. The DOM heap is read
  too but not published: it moved by up to 0.5 MB on steps that touch no DOM,
  and the same step differed between runs by up to 0.8 MB, so it is noise at
  this scale.

The runner exits non-zero, saying why on stderr, if a row did not come up on
WebGPU, if the adapter is a fallback adapter, if a texture format has no byte
size in the page's table, or if a pick fails in the `pick` step.

Same machine, browser and adapter as above, headed, `renderer.backend`
`webgpu` on every row, viewport 1280 by 720 at DPR 1, zoom `fit`, 301 frames
per move step, load average 3.3 to 4.1. Two runs of
`--edges=straight,dashed,smooth --nodes=shapes,rich --hit` gave identical live
GPU bytes on every step except moving smooth edges, which differed by under 1
KB live (under 4 KB allocated over 301 frames), and retained heaps within 0.1
MB; the table is the second. MB is 10^6 bytes.

| Nodes | Node buffers | Edge buffers, straight | dashed | smooth | GPU bytes a frame, moving nodes | moving edges, straight | moving edges, smooth | Retained heap: graph | nodes | edges | rich tiers | hit index |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1,000 | 0.05 | 0.22 | 0.24 | 1.20 | 0 | 0.22 | 1.22 | 0.10 | 0.19 | 0.28 | 0.98 | 0.28 |
| 2,500 | 0.19 | 0.54 | 0.60 | 3.03 | 0 | 0.54 | 3.08 | 0.24 | 0.45 | 0.79 | 2.51 | 0.69 |
| 5,000 | 0.38 | 1.10 | 1.21 | 6.13 | 0 | 1.10 | 6.16 | 0.48 | 0.88 | 1.59 | 4.99 | 1.38 |
| 10,000 | 0.75 | 2.21 | 2.42 | 12.33 | 0 | 2.21 | 12.50 | 0.96 | 1.72 | 3.23 | 9.99 | 2.76 |

The empty renderer holds 55.3 MB of textures on every row, whatever the graph:
four render targets the size of the canvas, a 4x multisampled `rgba16float`
colour target (29.5 MB) and its `depth24plus` depth (14.7 MB), and
single-sampled copies of both (7.4 and 3.7 MB). They scale with the canvas's
device pixels: one 10,000-node row at DPR 2 held 221.2 MB of them, four times
as much, with node and edge buffers unchanged. The `rich tiers` column comes
from the `rich` rows, the rest from the `shapes` rows (and the other heap
columns from the straight ones), which the `rich` rows matched within 0.04
MB. At `fit` no tier is open, so the rich tiers' figure is their bookkeeping,
not attached elements. After `dispose` no row left a GPU
byte live.

- **The render targets are most of the GPU memory, and multisampling is most
  of those.** At 10,000 nodes with straight edges the scene's buffers are 3.0
  MB against 55.3 MB of targets, and the two multisampled targets are 44.2 MB
  of them (177 MB at DPR 2). `webgpu-renderer.ts` keeps `antialias` on until a
  measurement prices it, since the SDF shapes antialias their own edges; this
  is the memory half of that measurement. The bandwidth half and the visual
  comparison are still missing, so nothing here turns it off.
- **Moving nodes allocates nothing; moving edges reallocates the whole group
  every frame.** `setNodes` writes into the buffers it has. `setEdges`
  rebuilds the group's geometry whole, as `edge-motion.ts` documents, so every
  frame creates six buffers (seven when dashed) the size of the group and
  destroys the last frame's: 2.2 MB a frame at 10,000 nodes with straight
  edges, 12.5 MB with smooth ones, which is 0.13 and 0.75 GB a second at 60
  Hz. Nothing leaks, since the live total after the step is within 0.2 MB of
  before (smooth curves tessellate to slightly more points as they sway), but
  it is allocation churn on top of the `setEdges` CPU time the edge-style
  table measures.
- **A smooth edge costs 5.6 times a straight one**, 936 bytes against 168,
  from the tessellated points; a dash adds 16 bytes an edge. Nodes are 75
  bytes each.
- **The node and edge passes keep a CPU copy of what they upload.** At
  10,000 nodes their typed arrays are 0.79 MB of the nodes' 1.72 MB of
  retained heap and 2.42 of the straight edges' 3.23 MB, about the size of
  their GPU buffers, and 13.4 of the smooth edges' 14.2 MB.
- **Rich tiers are the largest heap item without open tiers**, 1.0 KB a
  node, about ten times the graph's own arrays and 3.6 times the hit index's
  276 bytes. Every heap column grows about linearly with the node count.

Not traced: the retained heap measured after `dispose` grew from 10.6 to 12.2
MB across the 24 rows of a run, about 68 KB a row, with every renderer
disposed and no GPU byte live. It may be the page, the harness or a cache in
three or dagr; a consumer remounting `DagrCanvas` many times should not read
this as zero.

The frame-time report's `heapMb` is the page's JavaScript heap from
`performance.memory`, which Chrome rounds and which includes whatever the
previous row left for the collector, so it is not a memory figure for a pass;
the `--memory` mode is. Every renderer logs `THREE.AttributeNode: Vertex
attribute "position" not found on geometry.` once, which nothing here has
traced yet.

## GPU time per pass on WebGPU (M4.10)

```
DAGR_CHROMIUM_ARGS=--enable-webgpu-developer-features \
DAGR_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  node bench/browser/frame-profile.mjs --gpu --parts=all,nodes,edges --edges=straight,smooth
```

`--gpu` adds the GPU time of every pass the renderer encodes to the frame
profile's rows. Before the first renderer exists, the page wraps
`GPUDevice.createCommandEncoder`, `GPUCommandEncoder.beginRenderPass`,
`beginComputePass` and `finish`, and `GPUQueue.submit`: every pass gets
`timestampWrites` into a query set the page owns, `finish` resolves them, and
after `submit` the page maps the result and files each pass's end minus its
beginning under the frame that submitted it. Nothing in the library changes,
and three requests every feature the adapter has, `timestamp-query` included.
Each mode reports its passes in submission order, with the encoder's label,
whether the pass resolves a multisampled target, and the median and
percentiles of its time, and `sum` adds a frame's passes together.

`--parts` draws the nodes, the edges or both (`all`, the default) over the
same graph, so a pass can be split between them by subtraction: the nodes'
share is `all` minus the edges alone, the edges' is `all` minus the nodes
alone, and what is left is the pass's own cost (its clear, its multisample
resolve and its fixed overhead). A pass is not exactly additive, so the split is
good to a few hundredths of a millisecond, not more. `--parts` other than
`all` is refused with `--hit` or `--nodes=rich`, whose node work would
otherwise run over nodes that are not drawn.

Three things about the timestamps, all first seen in Chrome 155 on the Apple M4, decide
what the page uses and when the runner fails.

- **Chrome rounds them** to 65,536 ns unless WebGPU developer features are on,
  too coarse for passes that take a tenth of a millisecond. The page reports
  the largest power of two dividing every tick as `grainNs`, and the runner
  exits non-zero at 1,000 ns or more. With `--enable-webgpu-developer-features` it
  was 1 ns. On an NVIDIA RTX 4090 the flag takes it to 1,024 ns in
  nearly every mode, which is [not Chrome's
  rounding](#timestamp-steps-and-the-webgl2-timer-query-on-the-nvidia-rtx-4090-2026-12-01).
- **A pass with no draw call gets an end of 0.** That is why there is no
  `--parts` for an empty scene: its scene pass has no draw. The page files such
  a pass as `noReading`, and the runner exits non-zero if any pass has one.
- **Timestamps from different command buffers are not in submission order**,
  sometimes by hundreds of milliseconds, so the page orders passes by when they
  were submitted and never subtracts one pass's timestamp from another's.

It also exits non-zero if a pass ran without timestamps (`untimed`, with the
reason). Time spent between passes, and the queue's buffer writes from
`setNodes` and `setEdges`, are outside every pass and not counted.

**What it found on 2026-10-19**, Apple M4 Mac mini, Google Chrome
155.0.8059.82 headed with `--enable-webgpu-developer-features`, adapter `apple`
`metal-3` (`Apple M4`), not a fallback, `renderer.backend` `webgpu` on every
row, `grainNs` 1, no untimed pass and no missing reading, tick 16.7 ms, load
average 2.6 to 4.3 (read with `uptime` between runs). Every frame has two render passes: the scene, drawn into the
4x multisampled `rgba16float` target and resolved (the `resolves` flag), and
three's output pass, which draws that onto the canvas. Viewport 1280 by 720 CSS
pixels. Two runs of the DPR 1 plan agreed on every GPU median within 0.01 ms;
the table is the second. Times are the still mode's median in milliseconds. The
animated mode matched them within 0.02 ms on every row except the smooth ones
at DPR 2, which miss a tick on most frames and whose animated medians read 0.08
to 0.10 ms lower.

| Nodes | Edges | DPR, zoom | Scene pass: all | nodes alone | edges alone | Output pass | Frame `sum` | Animated past one tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1,000 | straight | 1, fit | 0.18 | 0.17 | 0.16 | 0.10 | 0.27 | 0% |
| 2,500 | straight | 1, fit | 0.21 | 0.18 | 0.17 | 0.10 | 0.32 | 0% |
| 5,000 | straight | 1, fit | 0.27 | 0.20 | 0.20 | 0.10 | 0.37 | 0% |
| 10,000 | straight | 1, fit | 0.40 | 0.24 | 0.27 | 0.10 | 0.50 | 0% |
| 1,000 | smooth | 1, fit | 0.21 | 0.17 | 0.19 | 0.10 | 0.31 | 0% |
| 2,500 | smooth | 1, fit | 0.29 | 0.18 | 0.24 | 0.10 | 0.39 | 0% |
| 5,000 | smooth | 1, fit | 0.42 | 0.20 | 0.34 | 0.10 | 0.52 | 0.3% |
| 10,000 | smooth | 1, fit | 0.75 | 0.23 | 0.61 | 0.10 | 0.86 | 82% |
| 10,000 | straight | 2, fit | 0.81 | 0.67 | 0.65 | 0.40 | 1.21 | 0% |
| 10,000 | smooth | 2, fit | 1.12 | 0.67 | 0.90 | 0.40 | 1.51 | 80% |
| 10,000 | straight | 2, 1 | 0.70 | 0.66 | 0.62 | 0.37 | 1.06 | 0% |
| 10,000 | smooth | 2, 1 | 0.83 | 0.66 | 0.76 | 0.37 | 1.20 | 75% |

Split by subtraction at 10,000 nodes and `fit`, in milliseconds:

| DPR | Edges | Node draw | Edge draw | Scene pass's own cost | Output pass |
| --- | --- | --- | --- | --- | --- |
| 1 | straight | 0.13 | 0.16 | 0.11 | 0.10 |
| 1 | smooth | 0.14 | 0.52 | 0.09 | 0.10 |
| 2 | straight | 0.16 | 0.14 | 0.51 | 0.40 |
| 2 | smooth | 0.22 | 0.45 | 0.45 | 0.40 |

- **The GPU is not what stands between this scene and 60 Hz.** The most any
  frame measured spends in GPU passes is 1.5 ms at the median, 10,000 nodes
  with smooth edges at DPR 2, under a tenth of the 16.7 ms tick. The rows that
  miss a tick are the animated smooth ones, and they miss it on the CPU: their
  `setEdges` is 26 ms, as the edge-style table above found.
- **At DPR 2 most of the GPU time is the canvas, not the graph.** The output
  pass and the scene pass's own cost scale with device pixels, from 0.2 ms
  together at DPR 1 to 0.9 ms at DPR 2, against 0.3 to 0.7 ms for drawing every
  node and edge. That suggests turning off multisampling would save on the
  order of half a millisecond a frame at DPR 2 on this GPU (the output pass
  would stay, and the draws' own share carries some multisample cost too),
  which is the bandwidth half of the question the memory section left open; it
  does not settle it, since the visual comparison is still missing.
- **A smooth edge costs the GPU about three times a straight one** at DPR 1,
  0.52 against 0.16 ms for 13,169 edges, from the tessellated triangles. That is
  small next to the 26 ms it costs the CPU to tessellate them every frame.
- **Drawing follows what is on screen.** At zoom 1 most of the graph is outside
  the viewport: with straight edges the node and edge shares fall to under 0.1
  ms each, and the smooth edges' share falls from 0.45 to 0.17 ms, while the
  per-pixel costs stay.

So on this machine, at 10,000 nodes, M4.10's frame is CPU-bound: about 0.5 ms
of GPU at DPR 1 and 1.2 at DPR 2 with straight edges, against 5 to 7 ms of
`setNodes` and `setEdges` on the CPU in these runs. The next section drives the
same scene through `createSceneMotion`. Still open for M4.10: recording a
local baseline (the ID buffer pass is priced in
["What a pick costs a frame"](#what-a-pick-costs-a-frame-m48b)): the scene
motion's CPU cost has Node bench entries in `bench/README.md`, outside
`baseline.json` until the maintainer records them.

### GPU time per frame on the WebGL2 fallback

```
node bench/browser/frame-profile.mjs --backend=webgl2 --gpu   # with the launch above
```

WebGL2 has no passes to put timestamps in, so with `--backend=webgl2` the
page reads `EXT_disjoint_timer_query_webgl2` instead. It brackets each sampled
frame's callback with one `TIME_ELAPSED_EXT` query on the context the renderer
created, collects finished queries at the start of later frames, and files
each as a single pass of kind `frame`, so `passes` has one entry and `sum`
equals it. That covers every GL command the callback issues, buffer uploads
from `setNodes` and `setEdges` included, which the WebGPU passes leave out;
the compositor's work after the callback is outside both. Reading
`GPU_DISJOINT_EXT` clears it, so once it reads true every query then in
flight on that context is kept as `noReading`, and the runner exits non-zero
as it does for a WebGPU pass without a reading. A context without the
extension is reported as `untimed`. `grainNs` is the largest power of two
dividing every elapsed time.

Chrome 157 on the Apple M4 exposed the extension with no flags, headed and
headless, through ANGLE's Metal backend, with 64 counter bits. Chrome 158 on
an NVIDIA RTX 4090 exposes it through ANGLE's D3D11 backend, but the readings
there mostly step by 1,024 ns and a frame's cannot be read as GPU work time
([the fallback on that
adapter](#the-webgl2-fallback-at-10000-on-the-nvidia-rtx-4090-2026-11-30);
[what was
tried](#timestamp-steps-and-the-webgl2-timer-query-on-the-nvidia-rtx-4090-2026-12-01)).

## Springs in flight on WebGPU (M4.10)

```
DAGR_CHROMIUM_ARGS=--enable-webgpu-developer-features \
DAGR_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  node bench/browser/frame-profile.mjs --motion=sway,springs --edges=straight,smooth --gpu
```

`--motion` picks where the animated mode's centres and routes come from, once
per value, `sway` by default. `sway` is the scripted move the sections above
measured. `springs` builds a `createSceneMotion` over the graph before the
clock starts, and every 500 ms hands it a delta moving every node and
rerouting every edge to a new sway position, timed as `apply` on the frames it
happens. Every frame then calls `advance` with the time since the last frame,
timed as `advance`, and turns its nodes and edges into scene records, timed as
`input`, before `setNodes`, `setEdges` and `render`, which is the order
`DagrCanvas`'s animation frame runs them in. With the default 0.12 s half-life
a 20 world unit move needs about a second to come to rest, so every retargeted
spring is in flight on every frame. The row's `springs` reports how many
frames, warm-up included, `advance` called settled, and how many retargets
ran. Building a retarget's delta from the sway stands in for a layout's output,
timed as `target` since 2026-12-29. `--retarget=split` does what `DagrCanvas`
does instead of one `apply`: it times a `prepare` once a frame has drawn, and a
`commit` at the start of the next. `--moving` takes a share of the nodes, 1 by default, once
per value: each retarget then moves only the first that many nodes in row
order, a contiguous block as a local edit would move, and reroutes only the
edges touching one of them, so the rest stay at rest on their first routes. The row's `springs` reports
`movingNodes` and `movingEdges`. It takes only `--motion=springs`, and
refuses `--nodes=rich`, whose feed hands every node to the tiers each frame.
`--memory` refuses `--motion` and `--moving`.

**What it found on 2026-10-19**, Apple M4 Mac mini, Google Chrome
155.0.8059.82 headed with `--enable-webgpu-developer-features`, adapter `apple`
`metal-3` (`Apple M4`), not a fallback, `renderer.backend` `webgpu` on every
row, tick 16.7 ms, DPR 1, `fit`, load average 3.4 to 5.7 (read with `uptime`
before, between and after the runs). Two runs; the table is the second. CPU
times are animated-mode medians in milliseconds; `apply` is the median over
the retarget frames, about 10 of the 300 timed at 60 Hz. The first run
differed most at 10,000 straight nodes (interval p95 18.6, 3% past one tick),
5,000 smooth (`advance` 28.3, `setEdges` 29.3) and 2,500 smooth (23.3% past
one tick).

| Nodes | Edges | `apply` | `advance` | `setNodes` | `setEdges` | `render` | Interval p95 | Past one tick | Sway past one tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1,000 | straight | 3.1 | 2.0 | 0.4 | 0.6 | 0.2 | 18.3 | 0% | 0% |
| 2,500 | straight | 3.1 | 1.7 | 0.5 | 1.3 | 0.2 | 18.2 | 0% | 0% |
| 5,000 | straight | 5.9 | 3.4 | 1.1 | 2.7 | 0.2 | 18.2 | 0% | 0% |
| 10,000 | straight | 13.4 | 8.8 | 1.9 | 4.7 | 0.4 | 33.3 | 7.7% | 0% |
| 1,000 | smooth | 2.5 | 3.0 | 0.2 | 4.1 | 0.2 | 18.3 | 0% | 0% |
| 2,500 | smooth | 6.8 | 8.9 | 0.5 | 9.3 | 0.3 | 34.3 | 28.3% | 0% |
| 5,000 | smooth | 24.7 | 35.2 | 1.0 | 34.5 | 0.9 | 133.3 | 94.3% | 0.3% |
| 10,000 | smooth | 34.3 | 44.0 | 2.0 | 42.5 | 1.2 | 166.7 | 99.7% | 81.7% |

- **At 10,000 nodes with straight edges the spring frame holds the tick at the
  median and misses it on every retarget and on some frames between.** A frame
  between retargets spends about 16 ms on the CPU (`advance` 8.8, `input` 0.6,
  `setNodes` 1.9, `setEdges` 4.7, `render` 0.4), at the edge of the 16.7 ms
  tick, so jitter tips some of them over. A retarget frame adds 13 to 15 ms of
  `apply` and always misses. The first run missed 3% of frames, about the
  share of retargets; the second missed 7.7%. The scripted sway at the same
  size missed none.
- **The springs, not the renderer, are the new cost.** `advance` is the
  largest per-frame step on every straight row, and `apply` is larger still on
  the frames it runs. With straight edges the
  GPU `sum` matched this run's sway rows (0.52 ms at 10,000 nodes), so there the
  motion changes what the CPU does, not what the GPU draws.
- **Smooth edges miss the tick from 2,500 nodes.** Each smooth route has a bend
  point, and the edge springs hand back more points than the route they were
  given (a bent route retargeted while still moving gained a point per
  retarget, bounded on 2026-10-20; see the next section), so
  `setEdges` has more to tessellate: at 10,000 nodes it is 42 ms
  against the sway's 26, and the GPU `sum` rises from this run's sway 0.85 to
  1.15 ms. At
  2,500 nodes `advance` and `setEdges` reach 15.1 and 16.4 ms at the 95th
  percentile.
- **`settled` stayed false** on every frame except 2 or 3 of the 360 (warm-up
  included) in the 10,000 smooth rows. The cause was not traced.

So on 2026-10-19 M4.10's number was not met with springs in flight: 10,000
nodes with straight edges held 60 Hz at the median with no headroom and dropped
a frame on each retarget and on some between, and smooth edges held it only to
1,000 nodes.
The CPU cost to cut was `advance` and `apply` in the scene motion, then
`setEdges`. Both scene motion calls now have Node bench entries at 10,000 nodes,
in `bench/README.md` under "M4.10 scene motion on the CPU".

### With in-flight route point counts bounded (2026-10-20)

A retarget in `createEdgeMotion` now drops any point of the moving polyline
that has come within the rest tolerance of the line between its neighbours and
moves with them, so a smooth route retargeted in flight no longer gains a point
per retarget (see `packages/render/src/edge-motion.ts`). Same command and Apple
M4 Mac mini, Google Chrome 155.0.8059.85 headed with
`--enable-webgpu-developer-features`, one patch release past the 2026-10-19
run's 155.0.8059.82, so the straight rows, whose routes have no interior point,
are the control for the browser change. Adapter `apple` `metal-3` (`Apple
M4`), not a fallback, `renderer.backend` `webgpu` on every row, tick 16.7 ms,
DPR 1, `fit`, load average 3.7 to 4.2.
Springs only, since the sway path is unchanged. Two runs; the table is the
second, in the 2026-10-19 table's units. The first differed most at 10,000
straight nodes (4% past one tick) and 10,000 smooth (`apply` 21.8, 97.7% past
one tick).

| Nodes | Edges | `apply` | `advance` | `setNodes` | `setEdges` | `render` | Interval p95 | Past one tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1,000 | straight | 3.8 | 2.0 | 0.5 | 0.8 | 0.3 | 18.2 | 0% |
| 2,500 | straight | 3.4 | 1.9 | 0.4 | 1.0 | 0.2 | 18.1 | 0% |
| 5,000 | straight | 5.9 | 4.2 | 0.9 | 1.8 | 0.2 | 18.1 | 0% |
| 10,000 | straight | 14.0 | 8.3 | 1.9 | 3.3 | 0.4 | 18.5 | 1.7% |
| 1,000 | smooth | 2.2 | 1.3 | 0.2 | 2.1 | 0.2 | 18.0 | 0% |
| 2,500 | smooth | 4.4 | 3.3 | 0.5 | 5.5 | 0.3 | 18.2 | 0% |
| 5,000 | smooth | 9.8 | 7.0 | 0.9 | 10.2 | 0.4 | 33.4 | 24.3% |
| 10,000 | smooth | 18.9 | 14.6 | 1.9 | 23.3 | 0.7 | 66.7 | 94.7% |

- **Smooth edges now hold the tick to 2,500 nodes**, where 28.3% of frames
  missed it before. At 10,000 nodes `advance` fell from 44.0 to 14.6 ms and
  `setEdges` from 42.5 to 23.3, and the GPU `sum` from timestamp queries fell
  from 1.15 to 0.98 ms, but the frame still misses almost every tick.
- **Straight rows moved little**: a two-point route has no interior point to
  gain or drop. At 10,000 nodes `setEdges` read 3.3 to 3.4 against 4.7 and
  past one tick 1.7% and 4% against 3% and 7.7%, so a small part of the smooth
  rows' gain may be the browser or the machine's load rather than this change.
- **`settled` stayed false** on every frame of every row.

M4.10's number is still not met with springs in flight. At 10,000 nodes the
CPU cost is now `setEdges` and `advance` with smooth edges, and `apply` and
`advance` with straight ones.

### With typed-array tessellation (2026-10-20)

`tessellateRibbons` now writes into typed arrays that double when full, where
it pushed onto `number[]` and converted at the end, and checks a point is finite
before building the message that would reject it. The output is byte-identical.
In Node on the same machine, the 10,000-node smooth graph above with its
static bend points (13,169 routes, 263,382 vertices) tessellates in 18.7 ms
where it took 32.2, and `SceneEdges.setEdges` takes 21.3 where it took 33.8
(means of 20 calls after 5 warm-up calls, timed with `performance.now()` in a
scratch Vitest file; there is no committed bench entry for it).

Same command, machine, browser and adapter as the section above, `renderer.backend`
`webgpu` on every row, load average 3.1 to 4.6. Springs only. Two runs; the
table is the second. The first differed most at 10,000 straight nodes (2.3%
past one tick) and 5,000 smooth (14.3%).

| Nodes | Edges | `apply` | `advance` | `setNodes` | `setEdges` | `render` | Interval p95 | Past one tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1,000 | straight | 2.4 | 1.8 | 0.3 | 0.5 | 0.2 | 18.1 | 0% |
| 2,500 | straight | 3.3 | 1.7 | 0.5 | 1.1 | 0.2 | 18.1 | 0% |
| 5,000 | straight | 6.1 | 3.6 | 1.0 | 2.1 | 0.3 | 18.3 | 0% |
| 10,000 | straight | 13.3 | 9.5 | 1.9 | 3.1 | 0.4 | 33.3 | 6.7% |
| 1,000 | smooth | 2.2 | 1.3 | 0.2 | 2.1 | 0.2 | 18.0 | 0% |
| 2,500 | smooth | 4.4 | 3.7 | 0.5 | 5.3 | 0.3 | 18.3 | 0% |
| 5,000 | smooth | 9.9 | 7.7 | 1.0 | 9.3 | 0.4 | 34.0 | 24.3% |
| 10,000 | smooth | 18.8 | 16.1 | 2.0 | 19.9 | 0.7 | 66.9 | 91% |

- **At 10,000 smooth nodes `setEdges` fell from 23.3 to 19.9 ms** (19.4 in
  the first run), a 3.4 ms drop against 12.5 in Node. The springs' routes are
  not the static ones the Node figure used, and why the browser gains less was
  not traced. The frame still misses almost every tick: `advance` and
  `setEdges` together are about twice it.
- **Straight rows are within the previous section's run-to-run spread**, as
  they should be: a two-point route spends little time in the tessellator.

`setEdges` is still the largest per-frame step at 10,000 smooth nodes. Where
the rest of it goes has not been profiled; the candidates are the curve
flattening, the walk's per-segment records, and building a new geometry on
every call.

### With centrelines in reused coordinate arrays (2026-10-20)

A CPU profile in Node of `SceneEdges.setEdges` and `tessellateRibbons` on the
same 10,000-node smooth graph (static bend points, 13,169 routes) put the
garbage collector first, at 17% of samples, then the centreline cleaning, the
flattening's chord test and the walk's per-segment records. Every point of a
smooth route was an object, made by the flattening, again by the second clean
and once more inside a segment record. `tessellateRibbons` now carries each
route through those steps in two `Float64Array`s reused from route to route,
and makes no `Vec2` per point. The output is byte-identical: sha256 of every
array and the ranges matched over these routes and 4,000 random ones
(including duplicate and near-duplicate points) under six option sets, and
`shapeEdgePath`, `smoothCentreline` and the non-finite error message matched
too. In Node, alternating the old and new build three times at load 3.0 to
3.3, medians of 60 calls after 10 warm-up calls in a scratch script (there is
still no committed bench entry): tessellation took 17.3 to 21.0 ms before and
13.8 to 13.9 after, `SceneEdges.setEdges` 21.9 to 25.3 before and 15.9 to
16.1 after. The garbage collector fell to 7% of samples; what is left is
arithmetic, the flattening (21%) and the walk (17%) first.

Same command, machine, browser and adapter as the sections above,
`renderer.backend` `webgpu` on every row, load average 3.0 to 4.2. Springs
only. Two runs; the table is the second. The first differed most at 5,000
smooth nodes (10% past one tick), 10,000 straight (5.7%) and 10,000 smooth
(`setEdges` 15.7).

| Nodes | Edges | `apply` | `advance` | `setNodes` | `setEdges` | `render` | Interval p95 | Past one tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1,000 | straight | 3.1 | 2.0 | 0.5 | 0.6 | 0.3 | 18.2 | 0% |
| 2,500 | straight | 3.2 | 1.9 | 0.4 | 0.7 | 0.2 | 18.3 | 0% |
| 5,000 | straight | 7.7 | 3.6 | 0.9 | 1.4 | 0.3 | 17.9 | 0% |
| 10,000 | straight | 12.8 | 8.5 | 1.9 | 2.3 | 0.4 | 18.5 | 2.3% |
| 1,000 | smooth | 2.5 | 1.3 | 0.2 | 1.6 | 0.2 | 18.2 | 0% |
| 2,500 | smooth | 4.6 | 3.2 | 0.4 | 3.9 | 0.3 | 17.9 | 0% |
| 5,000 | smooth | 9.2 | 7.1 | 0.9 | 7.2 | 0.4 | 20.6 | 4.3% |
| 10,000 | smooth | 18.5 | 14.5 | 1.9 | 16.4 | 0.7 | 66.5 | 90.3% |

- **At 10,000 smooth nodes `setEdges` fell from 19.9 to 16.4 ms** (15.7 in
  the first run), and at 5,000 from 9.3 to 7.2. The 5,000 smooth row missed
  4.3% of ticks where the previous section's missed 24.3%, though the first run
  here missed 10%, so part of that is run-to-run spread.
- **10,000 smooth nodes still miss 90% of ticks**: `advance` (14.5 ms) and
  `setEdges` (16.4) are each about one tick on their own.
- **Straight rows are within the earlier sections' run-to-run spread**, and
  the GPU `sum` matched the previous section's on every row (0.98 ms at
  10,000 smooth nodes).

At 10,000 smooth nodes `setEdges` and the scene motion's `advance` now cost
about the same. What is left of `setEdges` is the flattening and walk
arithmetic and building a new geometry on every call; the browser profile of
it has not been taken.

### With the spring step built once per frame (2026-10-20)

A CPU profile in Node of the scene motion's `advance` at 10,000 smooth nodes
put the spring step first: every spring axis recomputed eight logarithms and
exponentials that depend only on the half-life and the frame's `dt`, and built
small arrays for each linear combination, so the garbage collector took 17%
of samples. `advance` now builds those coefficients once per frame
(`springStep` in `packages/render/src/spring.ts`) and steps each spring
without allocating per axis. Frames are byte-identical: sha256 of every frame
matched across three half-lives, both edge styles and clocks from 0 to
10^7 s, and of `stepSpring` and `stepSpring2D` over overflow and underflow
inputs. Node bench figures are in `bench/README.md`.

Same command, machine, browser and adapter as the sections above,
`renderer.backend` `webgpu` on every row, load average 3.8 to 8.2 (8.2 at the
start of the first run). Springs only. Two runs; the table is the second. The
first differed most at 10,000 smooth nodes (59.3% past one tick) and 5,000
smooth (0%).

| Nodes | Edges | `apply` | `advance` | `setNodes` | `setEdges` | `render` | Interval p95 | Past one tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1,000 | straight | 4.2 | 0.9 | 0.6 | 0.8 | 0.4 | 18.1 | 0% |
| 2,500 | straight | 4.0 | 1.6 | 0.7 | 0.5 | 0.2 | 18.2 | 0% |
| 5,000 | straight | 5.8 | 1.1 | 0.9 | 1.0 | 0.2 | 18.1 | 0% |
| 10,000 | straight | 11.9 | 2.4 | 1.9 | 2.5 | 0.4 | 18.2 | 0% |
| 1,000 | smooth | 2.6 | 0.9 | 0.4 | 1.8 | 0.2 | 18.1 | 0% |
| 2,500 | smooth | 4.5 | 1.0 | 0.4 | 3.9 | 0.3 | 18.2 | 0% |
| 5,000 | smooth | 11.0 | 1.8 | 0.9 | 7.4 | 0.4 | 18.2 | 0.3% |
| 10,000 | smooth | 18.4 | 4.1 | 1.9 | 16.5 | 0.7 | 49.5 | 53% |

- **At 10,000 nodes `advance` fell from 8.5 to 2.4 ms with straight edges and
  from 14.5 to 4.1 with smooth ones.** The straight rows missed no tick in
  either run, where the previous section's missed 2.3% and 5.7%: the frames
  between retargets now have headroom, and the retarget frames' `apply` (11.9
  to 12.3 ms) fits beside them.
- **10,000 smooth nodes miss about half the ticks** (53% and 59.3%, from
  90.3%). `setEdges` (16.5 ms) is about one tick on its own, and `apply` (18.4)
  is more than one on the frames it runs.
- **The GPU `sum` matched the previous section's on every row** (0.98 ms at
  10,000 smooth nodes), as it should: nothing drawn changed.

With straight edges, 10,000 nodes now hold 60 Hz with springs in flight in
these two runs. With smooth edges the CPU cost left is `setEdges` on every
frame and `apply` on retarget frames.

### With the tessellation sized from the previous frame (2026-10-21)

A CPU profile in Node of `SceneEdges.setEdges` on the 10,000-node smooth graph
(static bend points, 13,169 routes, 263,382 vertices) put the garbage
collector at 10.4% of samples and the builder's array growth at 4.1%: every
call started the builder at 4,096 vertices and doubled it seven times. Each
edge group now remembers how many vertices and indices its last call made, and
the next call starts its arrays there plus an eighth. The output is
byte-identical: sha256 of every array and the ranges matched the previous
build over these routes and 4,000 random ones under six option sets, with each
call hinted from the one before. In Node, alternating the old and new build
three times at load 4.7 to 4.9, medians of 60 calls after 20 warm-up calls in
a scratch script (still no committed bench entry): `SceneEdges.setEdges` took
16.7 to 17.4 ms before and 14.2 to 14.3 after. The garbage collector fell to
6% of samples and the growth left the profile; what is left is arithmetic,
the flattening (20%), the walk (17%) and the centreline cleaning (9%) first.

Keeping one builder per group instead, which the first version of this change
did, was as fast but held each group's largest arrays for its whole life: on
`--memory` (same machine and browser) the 10,000-node smooth edges' retained
heap went from 14.2 to 29.8 MB. With the hint it is 14.1, within 0.1 MB of
the 2026-10-19 section's 14.2, and the other rows match that section too.

Same command, machine, browser and adapter as the sections above,
`renderer.backend` `webgpu` on every row, load average 3.3 to 4.4. Springs
only. Two runs; the table is the second. The first differed most at 10,000
smooth nodes (`apply` 21.3, `setEdges` 16.0, 52% past one tick).

| Nodes | Edges | `apply` | `advance` | `setNodes` | `setEdges` | `render` | Interval p95 | Past one tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1,000 | straight | 4.1 | 1.0 | 0.6 | 0.8 | 0.4 | 18.2 | 0% |
| 2,500 | straight | 3.2 | 0.8 | 0.5 | 0.7 | 0.2 | 18.2 | 0% |
| 5,000 | straight | 6.4 | 1.6 | 0.9 | 1.4 | 0.2 | 18.2 | 0% |
| 10,000 | straight | 12.3 | 2.7 | 1.9 | 2.7 | 0.4 | 17.9 | 0% |
| 1,000 | smooth | 3.2 | 0.7 | 0.3 | 1.6 | 0.2 | 18.0 | 0% |
| 2,500 | smooth | 4.6 | 1.2 | 0.4 | 3.9 | 0.3 | 18.3 | 0% |
| 5,000 | smooth | 8.2 | 2.2 | 0.9 | 7.1 | 0.4 | 18.3 | 0% |
| 10,000 | smooth | 17.7 | 5.6 | 1.9 | 15.8 | 0.7 | 50.0 | 53.3% |

- **The browser gain is about 1 ms, smaller than Node's 3.** Against the
  previous section's 16.5 ms, `setEdges` at 10,000 smooth nodes read 15.8 and
  16.0, and the share of ticks missed did not move (52% and 53.3%, against
  53% and 59.3%). Run back to back with only that row, alternating three
  times, the old build read 15.6 to 16.1 ms and this one 14.5 to 15.5. The
  springs' route sizes change from frame to frame, which the static Node scene
  does not. `advance` read 5.6 against the previous section's 4.1 with no
  change to it, which is load spread.
- **Straight rows and the GPU `sum` are within the earlier sections'
  run-to-run spread** (0.97 to 0.98 ms at 10,000 smooth nodes), as they should
  be: nothing drawn changed.

10,000 smooth nodes still miss about half the ticks: `setEdges` is about one
tick on its own, and a retarget frame adds 17.7 to 21.3 ms of `apply`.

### With the flatness and cleaning tests decided from squares (2026-10-21)

The flattening's flatness test and the cleaner's minimum-length test each
called `Math.hypot` once per point, about 8 ns a call in Node against 0.65 for
`Math.sqrt(x * x + y * y)`. The two disagree in the last bit for about 38% of
inputs, so swapping one for the other would change the output, but both tests
only compare: the length goes nowhere else. They now answer from the square
whenever it clears the threshold by a relative margin of 1e-9, a million times
either function's rounding error, and call `Math.hypot` only inside that
margin, where squaring would underflow or overflow, or for a segment the
cleaner drops. The output is
byte-identical: sha256 of every array and the ranges matched the previous
build over the 10,000-node smooth routes and 4,000 random ones under six option
sets, and again with the random routes scaled by 1e-12, 1e-3, 1e6 and 1e140.
The new tests compare both decisions against `Math.hypot` at the threshold
itself and at the extremes, and fail with the margin set to zero.

In Node, `tessellateRibbons` alone on the same 13,169 smooth routes, hinted
from the call before, alternating the old and new build three times at load 3
to 4, medians of 60 calls after 20 warm-up calls in a scratch script: 12.8 to
12.9 ms before, 10.4 to 10.6 after. These profile shares are of
`tessellateRibbons` samples, not of `SceneEdges.setEdges` as in the section
above: the flattening fell from 25% to 16% and the cleaning from 10% to 6%,
and the walk, counted here with the vertex and triangle writes it calls
(`tessellateCentreline` alone is 22%), is now the largest cost at about 46%.

Same command, machine, browser (Chrome 155.0.8059.85) and adapter as the
sections above, `renderer.backend` `webgpu` on every row, load average 2.9 to
3.3. Springs only. Two runs; the table is the second. The first differed most
at 10,000 smooth nodes (`apply` 21.0, `setEdges` 13.2, 37.3% past one tick).

| Nodes | Edges | `apply` | `advance` | `setNodes` | `setEdges` | `render` | Interval p95 | Past one tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1,000 | straight | 4.8 | 0.9 | 0.7 | 0.8 | 0.4 | 18.4 | 0% |
| 2,500 | straight | 4.9 | 1.5 | 0.6 | 0.6 | 0.2 | 18.3 | 0% |
| 5,000 | straight | 6.2 | 1.1 | 0.9 | 1.2 | 0.2 | 17.9 | 0% |
| 10,000 | straight | 13.2 | 2.3 | 1.9 | 2.4 | 0.3 | 18.2 | 0% |
| 1,000 | smooth | 3.1 | 0.8 | 0.4 | 1.7 | 0.2 | 18.2 | 0% |
| 2,500 | smooth | 4.7 | 1.0 | 0.4 | 3.2 | 0.3 | 18.1 | 0% |
| 5,000 | smooth | 8.7 | 2.0 | 0.9 | 6.3 | 0.4 | 18.0 | 0% |
| 10,000 | smooth | 20.3 | 4.5 | 1.9 | 13.1 | 0.7 | 34.5 | 38.0% |

- **`setEdges` at 10,000 smooth nodes is about 2 ms faster.** Run back to
  back with only that row, alternating three times at load 3.1 to 4.5, the old
  build read 14.7 to 15.3 ms and this one 12.8 to 13.0. The share of ticks
  missed in those runs was 46% to 54% for the old build and 41% to 44% for
  this one; `advance` moved between 3.8 and 6.1 ms across the six runs with no
  change to it, so the tick count is the noisier of the two numbers.
- **The GPU `sum` matches the earlier sections** (0.97 to 0.98 ms at 10,000
  smooth nodes): nothing drawn changed. The straight rows match too, except
  `apply` at 1,000 and 2,500 nodes (4.8 and 4.9 against at most 4.2), a median
  of about ten retarget frames in code this change does not touch.

10,000 smooth nodes still miss more than a third of the ticks: `setEdges` is
most of a tick on its own, and a retarget frame adds about 20 ms of `apply`.

### With the walk writing a rib and a quad at a time (2026-10-21)

The walk wrote each rib as two `vertex` calls and returned a `{ left, right }`
object, and each quad as two `triangle` calls, so every centreline point paid
an allocation and four capacity checks. A rib is now the index of its left
vertex (the right one is always the next), written by one call with one check,
and a quad is six indices behind one check; a fanned corner no longer collects
its facets in an array first. Nothing computed changed, only where it is
written from, and the output is byte-identical: the same sha256 over every
array and the ranges as the previous build, on the 10,000-node smooth routes
and 4,000 random ones under six option sets, and on the random routes scaled
by 1e-12, 1e-3, 1e6 and 1e140. The new test covers the one new case, a rib
that starts with a single free slot before the arrays grow, and fails with a
capacity check that only grows on a full array.

In Node, `tessellateRibbons` alone on the same 13,169 smooth routes, measured
as in the section above, alternating the old and new build three times at load
3.9: 10.7 to 11.0 ms before, 9.8 to 10.6 after. What is left of the
walk's own time is mostly its two `Math.hypot` calls per point, the segment's
length and the bisector's, and both values reach the output, so the squares
trick of the section above does not apply to them.

On WebGPU, same machine, browser (Chrome 155.0.8059.85, headed,
`--enable-webgpu-developer-features`) and adapter (`apple` `metal-3`, not a
fallback), `renderer.backend` `webgpu` on every run, springs only, 10,000
smooth nodes only, old and new build alternated three times by swapping
`packages/render/dist/ribbon.js`, load average 3.5 to 5.0 with another
process using about 1.5 cores throughout:

| Build | `setEdges` | `advance` | `apply` | Past one tick |
| --- | --- | --- | --- | --- |
| previous | 12.9, 13.0, 13.0 | 6.9, 6.2, 6.2 | 23.2, 24.3, 23.4 | 49.0%, 46.3%, 44.0% |
| this one | 11.8, 11.7, 11.9 | 6.1, 6.1, 5.0 | 23.4, 23.3, 22.7 | 39.3%, 39.0%, 34.3% |

- **`setEdges` is about 1.1 ms faster**, more than Node's 0.3 to 1.0 in
  back-to-back pairs. The GPU `sum` read 0.86 ms in all six runs, old build
  and new alike, so nothing drawn changed. It is lower than the 0.97 to 0.98
  of the full runs above, which ran every size in one session; these runs do
  not isolate why.
- **The ticks missed fell by about ten points**, though `advance` (untouched
  here) moved by over a millisecond between runs, so that is the noisier of
  the two numbers.

10,000 smooth nodes still miss more than a third of the ticks. The largest
single cost left is a retarget frame's `apply`, about 23 ms here.

### With the edge motion's error labels built on failure (2026-10-21)

A CPU profile of the edge half of `apply` (about 85% of it at 10,000 smooth
nodes in Node) put a quarter of its time in the garbage collector. The checks
that guard a retarget built their error messages before checking: a label per
coordinate in `requireRoute`, and four per point and axis in
`prepareRetarget`'s spring coefficient checks, about 30 strings per smooth
edge that nobody read. Each check now runs on the numbers first and builds its
label only when it fails, so the messages are unchanged. A finite
`velocity + w * displacement` stands for the three coefficient checks, since
no non-finite term sums to a finite value. Frames are byte-identical: the same
sha256 over 240 frames of the 10,000-node smooth scene, retargeted every 30
frames while in flight, under the old and new build.

On WebGPU, same machine, browser (Chrome 155.0.8059.85, headed,
`--enable-webgpu-developer-features`) and adapter (`apple` `metal-3`, not a
fallback), `renderer.backend` `webgpu` on every run, springs only, 10,000
smooth nodes only, old and new build alternated three times by swapping
`packages/render/dist/edge-motion.js`, load average 3.8 to 4.8:

| Build | `apply` | `advance` | `setEdges` | Past one tick |
| --- | --- | --- | --- | --- |
| previous | 22.8, 23.3, 23.0 | 6.0, 6.0, 5.9 | 12.0, 12.1, 11.7 | 38.7%, 39.3%, 35.0% |
| this one | 19.9, 19.2, 20.9 | 3.8, 3.8, 4.2 | 12.0, 11.9, 12.4 | 25.7%, 25.3%, 30.3% |

- **`apply` is about 3 ms faster**, in line with Node (see `bench/README.md`).
  The GPU `sum` read 0.97 to 0.98 ms in all six runs.
- **`advance` fell by about 2 ms too**, though nothing it runs changed, and the
  Node bench's `advance` did not move. Less garbage from each retarget leaving
  less collection for the frames between is the likely reading; it was not
  traced.

10,000 smooth nodes still miss a quarter of the ticks, and a retarget frame's
`apply`, about 20 ms, is still the largest single cost.

### With an edge retarget's sampled points shared (2026-10-22)

A CPU profile of `apply` at 10,000 smooth nodes in Node still put a fifth of
its time in the garbage collector, and about as much in the edge half's map
bookkeeping. A retarget resampled the current polyline, its velocities and
the new route, and copied every point it sampled, though nothing in the module
ever changes a `Vec2` after making it. The samples are now the same objects
they were sampled from, so the springs, targets and drawn points share them;
`alignRoutes`, which hands its result to a caller, copies it there. A removal
or a reroute now carries its entry and its prepared transition from the plan
to the commit, instead of the commit looking every id up again and a second
map holding the transitions. Frames are byte-identical: the same sha256 over
240 frames of 10,000 nodes, straight and smooth, with three and four point
routes mixed and retargeted every 30 frames while in flight, under the old and
new build.

On WebGPU, same machine, browser (Chrome 155.0.8059.85, headed,
`--enable-webgpu-developer-features`) and adapter (`apple` `metal-3`, not a
fallback), `renderer.backend` `webgpu` on every run, springs only, 10,000
smooth nodes only, old and new build alternated three times by swapping
`packages/render/dist/edge-motion.js`, load average 3.4 to 5.0:

| Build | `apply` | `advance` | `setEdges` | Past one tick |
| --- | --- | --- | --- | --- |
| previous | 18.8, 18.4, 19.2 | 5.6, 3.8, 4.0 | 11.9, 12.3, 11.9 | 35.3%, 27.0%, 24.7% |
| this one | 17.1, 17.1, 17.2 | 3.3, 4.5, 3.4 | 12.4, 11.6, 12.3 | 26.0%, 26.3%, 24.7% |

- **`apply` is about 1.7 ms faster**, in line with Node's gain of about 2 ms
  with smooth edges (see `bench/README.md`). The GPU `sum` read 0.97 to 0.98 ms in
  all six runs.
- **The ticks missed did not clearly move.** Retargets were 16 or 17 of each
  run's 360 frames, so most of the missed ticks are frames between
  retargets, which spend about 4 ms in `advance`, 12 in `setEdges` and 2 in
  `setNodes` at the median.

So the next cost to cut for the 60 Hz number is the per-frame `setEdges`, not
the retarget frame.

### With `setEdges` copying less per frame (2026-10-22)

A CPU profile of `setEdges` on the 13,169 smooth routes in Node put its time
in the flattening (about 30%) and the walk (about 23%), both tightened by the
sections above, and found two copies that nothing needed. `setEdges` mapped
every edge to a new `{ id, points }` object, though a `SceneEdge` is already
a route, and `tessellateRibbons` trimmed its five builder arrays with `slice`,
which copies about 9 MB per frame at this size. The edges now go in as they
are, and each array comes back as a `subarray` view of exactly its counts
when the builder buffer behind it is at most a quarter longer, and as a
trimmed copy otherwise. Both backends upload a view by its own range. A call
starting from the last frame's counts, as every frame of an animation does,
sizes its buffers an eighth above them and gets views, unless the scene shrank
by more than about a tenth or outgrew the hint. A group's first build starts
from nothing, doubles its way up and can end nearly twice as long, and keeping
that alive for as long as the geometry is drawn is the retained heap the
section above rejected, so it is copied. Output is byte-identical: the same
sha256 over every array and the ranges as the previous build, on the
10,000-node routes, polyline and smooth, at two offsets.

In Node, one `setEdges` on those routes, alternating the old and new build
four times at load 3 to 4: 10.01 to 10.28 ms before and 9.08 to 9.30 after
with every route swaying by a different amount each frame, all 40 frames
returning views. With static bends, an earlier version that always returned
views read 10.32 to 10.52 before and 9.90 to 10.10 after over five pairs.
What is left is the tessellation itself.

On `--memory` (same machine and browser), the 10,000-node smooth edges'
first build retains 14.4 MB against 14.2 before, since a first build copies.
The rebuild that follows (`moveEdges`) retains 1.1 MB against 0.2, the
eighth of headroom over about 9 MB of arrays, held until the next
`setEdges`. GPU buffers are sized from the view and did not change.

On WebGPU, same machine, browser (Chrome 155.0.8059.85, headed,
`--enable-webgpu-developer-features`) and adapter (`apple` `metal-3`, not a
fallback), `renderer.backend` `webgpu` on every run, springs only, 10,000
smooth nodes only, old and new build alternated three times by swapping
`packages/render/dist/ribbon.js` and `scene-edges.js`, load average 2.9 to
4.2:

| Build | `setEdges` | `advance` | `apply` | Past one tick |
| --- | --- | --- | --- | --- |
| previous | 11.9, 11.5, 11.7 | 3.4, 4.7, 5.4 | 17.9, 17.4, 17.5 | 21.3%, 27.0%, 32.7% |
| this one | 11.3, 11.4, 11.2 | 3.5, 5.6, 4.6 | 17.7, 17.2, 17.8 | 19.3%, 32.3%, 26.0% |

- **`setEdges` is about 0.4 ms faster**, less than Node's 0.9. The earlier
  always-a-view version read 11.0 to 11.6 against 11.8 to 12.0 in its own
  three pairs. The GPU `sum` read 0.97 to 0.98 ms in all twelve runs.
- **The ticks missed did not clearly move.** Both builds spread by more than
  ten points between their own runs, following `advance`, which this change
  does not touch.

10,000 smooth nodes still miss about a quarter of the ticks, and `setEdges`,
about 11 ms, is still the largest per-frame cost. What is left of it is the
flattening and the walk's arithmetic on every edge, every frame.

### With the flattening as a loop (2026-10-22)

A CPU profile of `tessellateRibbons` on the 13,169 smooth routes in Node put
about 9% of its samples on the two recursive calls in `flattenInto`, each
passing eleven arguments, beside the arithmetic they carry. The subdivision is
a loop over one fixed `Float64Array` stack of pending cubics, sized from
`MAX_FLATTEN_DEPTH`, with the right half pushed before the left so the points
come out in the same order. Output is byte-identical: the same sha256 as the
previous build over every array and the ranges, on the 10,000-node routes,
polyline and smooth, at two offsets, and over 3,000 random routes with
tolerances down to 1e-8, deep enough to reach the depth cap.

In Node, one `tessellateRibbons` on those routes with every route swaying by
a different amount each frame, old and new build alternated three times at
load about 3: 8.98 to 9.08 ms before and 8.31 to 8.49 after.

On WebGPU, same machine, browser (Chrome 155.0.8059.85, headed,
`--enable-webgpu-developer-features`) and adapter (`apple` `metal-3`, not a
fallback), `renderer.backend` `webgpu` on every run, springs only, 10,000
smooth nodes only, old and new build alternated three times by swapping
`packages/render/dist/ribbon.js` and `edge-path.js`, load average 3.1 to 3.8:

| Build | `setEdges` | `advance` | `apply` | Past one tick |
| --- | --- | --- | --- | --- |
| previous | 11.1, 11.3, 11.1 | 4.6, 3.7, 3.5 | 17.6, 18.0, 15.8 | 24.0%, 21.3%, 18.3% |
| this one | 10.5, 10.6, 10.8 | 4.0, 4.9, 4.9 | 17.3, 16.8, 17.7 | 14.0%, 21.3%, 22.7% |

- **`setEdges` is about 0.5 ms faster**, against Node's 0.6. Three earlier
  pairs, taken while a stray test process held about two cores (load 6 to
  7), read 12.2 to 12.8 before and 10.9 to 11.5 after. The GPU `sum` read
  0.98 ms in all six runs above.
- **The ticks missed did not clearly move.** Both builds spread by several
  points between their own runs, following `advance`, which this change does
  not touch.

What is left of `setEdges` is still the walk and the flattening's own
arithmetic, two `Math.hypot` calls per point in the walk the largest single
part, and those are what byte-identical output pins.

### With knot widths measured once per segment (2026-10-23)

Each smooth span's control points need the knot widths of three segments: its
own and its two neighbours'. They were computed per span, so every interior
segment's `Math.hypot` and power ran three times, and the default tolerance's
mean segment length took a fourth `Math.hypot` pass. `smoothInto` now measures
each segment once, into one reused `Float64Array`, and reads the mean from the
same lengths. A CPU profile of the previous build in Node put about 8% of a
smooth tessellation's samples in `catmullRomControls` and `meanSegmentLength`.

Output is byte-identical: the same sha256 as the previous build over every
array and the ranges on the 10,000-node routes, polyline and smooth, at two
offsets; over the 3,000 random short routes of the last section; and over 60
batches of eight random routes of up to 401 points, longer than the width
buffer's first size, with and without an explicit tolerance.

In Node, one `tessellateRibbons` on the 13,169 swaying smooth routes, old and
new build alternated three times at load about 4: 8.24 to 8.29 ms before and
7.31 to 7.50 after.

On WebGPU, same machine (Apple M4), Chrome 156.0.8078.4 headed with
`--enable-webgpu-developer-features`, adapter `apple` `metal-3` (not a
fallback), `renderer.backend` `webgpu` on every run, springs only, 10,000
smooth nodes only, old and new build alternated three times by swapping
`packages/render/dist/ribbon.js`, load average 3.2 to 4.5:

| Build | `setEdges` | `advance` | `apply` | Past one tick |
| --- | --- | --- | --- | --- |
| previous | 10.6, 10.8, 10.7 | 3.4, 4.6, 4.8 | 17.2, 17.6, 17.3 | 13.7%, 21.3%, 22.7% |
| this one | 9.1, 9.2, 9.1 | 3.3, 5.7, 3.3 | 18.0, 17.6, 17.1 | 6.7%, 17.7%, 6.7% |

- **`setEdges` is about 1.5 ms faster**, against Node's 0.85. The GPU `sum`
  read 0.97 to 0.98 ms in all six runs.
- **The ticks missed are lower in all three pairs**, but the two builds'
  ranges overlap, and they follow `advance`, which this change does not touch.

The previous section ran Chrome 155; its "this one" row and this section's
"previous" row are the same build and read alike. What is left of `setEdges`
is the walk's two `Math.hypot` per point and the flattening's arithmetic,
which byte-identical output pins.

### With edge velocities in one flat array (2026-10-23)

`createEdgeMotion`'s `advance` built a new spring record per point every frame,
a position, a velocity and the pair holding them, and a new list of them per
edge. A CPU profile of the previous build in Node, stepping the 10,000-node
smooth scene, put more of its samples in the garbage collector than in any
function. Each edge now keeps its points' velocities in one flat array, a
new one per frame; the points it hands out are still fresh every frame, so a
caller holding an earlier frame sees it unchanged.

Frames are byte-identical: the same sha256 as the previous build over every
point of every frame of 300 random scenes of up to eight edges, 36,000 frames
with reroutes in flight, departures, resyncs, overflowing routes and elapsed
times from zero to half a second, including the same 318 refusals with the same
messages.

On WebGPU, same machine (Apple M4), Google Chrome 155.0.8059.85 headed with
`--enable-webgpu-developer-features`, adapter `apple` `metal-3` (not a
fallback), `renderer.backend` `webgpu` on every run, springs only, 10,000
nodes, old and new build alternated three times by swapping
`packages/render/dist/edge-motion.js` and `spring.js`, load average 3.5 to
7.7:

| Build | Edges | `advance` | `apply` | `setEdges` | Past one tick |
| --- | --- | --- | --- | --- | --- |
| previous | straight | 2.7, 2.6, 2.7 | 12.5, 12.8, 12.2 | 2.3, 2.3, 2.3 | 0%, 0%, 0% |
| this one | straight | 2.1, 2.2, 2.2 | 12.6, 12.6, 13.5 | 1.9, 2.0, 1.9 | 0%, 0%, 0% |
| previous | smooth | 6.0, 6.2, 5.9 | 18.4, 18.6, 21.6 | 10.0, 10.2, 10.1 | 25.0%, 31.7%, 25.7% |
| this one | smooth | 2.9, 3.6, 3.9 | 17.4, 17.8, 16.6 | 9.9, 10.0, 9.0 | 6.0%, 13.7%, 5.0% |

- **`advance` is lower in every pair**, by 0.4 to 0.6 ms straight and 2.0 to
  3.1 ms smooth, and the smooth ticks missed fell from 25.0% to 31.7% to 5.0%
  to 13.7%, with no overlap.
- **Straight `apply` overlaps.** Node puts a straight retarget 0.4 to 1.1 ms
  slower, which this run's spread cannot resolve. Smooth `apply` read lower
  in every pair here, which Node does not reproduce (14.6 to 15.4 against 14.6
  to 15.7).

The previous section ran Chrome 156.0.8078.4; this machine's Chrome reported
155.0.8059.85 on 2026-10-23 (the cause was not traced), so this section's
previous build (`setEdges` 10.0 to 10.2) is the comparison rather than that
section's figures. That previous build also read high on smooth `advance`
(5.9 to 6.2) and ticks missed (25.0% to 31.7%) against the section above
(3.3 to 5.7, 13.7% to 22.7%), at loads up to 7.7, so the gain is the
difference within each pair rather than against earlier sections. The new
build does not touch `setEdges`; its straight `setEdges` read lower in all
three pairs (1.9 to 2.0 against 2.3), perhaps from less garbage to collect,
which this run cannot separate from noise.

### With node motion error labels built only on failure (2026-10-23)

`createNodeMotion`'s retarget built about eleven strings per moved node before
checking anything: the field name, two for the target's coordinates and four
per axis for the spring coefficients. The edge half stopped doing this on
2026-10-21. Each check now runs on the numbers first and builds its message
only when it fails, with the same message.

Frames are byte-identical: the same sha256 as the previous build over every
node of every frame of 300 random scenes of up to eight nodes, 35,638 frames
with retargets in flight, departures, revivals, resyncs, overflowing targets
and elapsed times from zero to a billion seconds, including the same 7,179
refusals with the same messages.

On WebGPU, same machine (Apple M4), Google Chrome 155.0.8059.85 headed with
`--enable-webgpu-developer-features`, adapter `apple` `metal-3` (not a
fallback), `renderer.backend` `webgpu` on every run, springs only, 10,000
nodes, old and new build alternated three times by swapping
`packages/render/dist/motion.js`, load average 3.6 to 4.2:

| Build | Edges | `apply` | `advance` | `setEdges` | Past one tick |
| --- | --- | --- | --- | --- | --- |
| previous | straight | 13.1, 13.0, 13.4 | 2.0, 2.1, 2.2 | 1.9, 1.9, 1.9 | 0%, 0%, 0% |
| this one | straight | 12.2, 11.3, 12.4 | 2.0, 2.1, 2.0 | 1.9, 1.9, 1.9 | 0%, 0%, 0% |
| previous | smooth | 18.0, 17.0, 18.2 | 3.4, 3.4, 3.6 | 10.1, 10.2, 10.0 | 9.7%, 9.0%, 8.7% |
| this one | smooth | 17.2, 17.4, 17.7 | 3.6, 3.8, 3.4 | 10.0, 9.1, 10.2 | 9.0%, 5.7%, 11.3% |

- **Straight `apply` is lower in every pair**, by 0.9 to 1.7 ms, about what
  Node puts on the node half alone (1.1 to 1.2 ms in each pair).
- **Smooth `apply` overlaps** (17.2 to 17.7 against 17.0 to 18.2), and so do
  the ticks missed. A retarget is about one frame in 22, so a millisecond
  saved on it moves the missed ticks less than this run's spread.

### With edge velocities resampled flat (2026-10-23)

Since the edge velocities moved into one flat array (above), a retarget built a
velocity record per point from it, resampled those, and flattened them again.
The velocities are now read from the flat array at the same places as the
points, by the same arithmetic. In Node the scene's `apply` at 10,000 nodes
goes from 11.8 to 12.0 ms to 9.9 to 10.2 straight and from 13.2 to 14.1 to
11.5 to 11.9 smooth (see `bench/README.md`). With the edges stepped 30 frames
between retargets, as this page does, the edge half's `apply` alone, in three
pairs: smooth read lower in every pair (17.0 to 19.3 ms against 12.2 to 15.3),
and straight in two (13.6 to 13.9 against 8.5 to 8.6; the third, 8.2 against
8.5, overlaps).

Frames are byte-identical: the same sha256 as the previous build over every
point of every frame of 300 random scenes of up to eight edges, 36,000 frames
with reroutes in flight, departures, resyncs, overflowing routes and elapsed
times from zero to half a second, including the same 748 refusals with the same
messages (a harness written for this run, so its refusal count is not the one
above). Breaking the velocity half of `keptIndices`' rest-tolerance drop, or
the interpolated y velocity, changes the hash.

On WebGPU, same machine (Apple M4), Google Chrome 155.0.8059.85 headed with
`--enable-webgpu-developer-features`, adapter `apple` `metal-3` (not a
fallback), `renderer.backend` `webgpu` on every run, springs only, 10,000
nodes, `--frames=1200` (42 to 49 retargets a run), old and new build
alternated three times by swapping `packages/render/dist/edge-motion.js`, load
average 3.6 to 5.2:

| Build | Edges | `apply` | `advance` | `setEdges` | Past one tick |
| --- | --- | --- | --- | --- | --- |
| previous | straight | 9.7, 8.4, 12.7 | 1.8, 1.6, 2.4 | 1.3, 1.3, 2.2 | 0%, 0%, 0.1% |
| this one | straight | 11.8, 12.0, 7.5 | 2.2, 2.2, 2.3 | 1.9, 1.9, 1.9 | 0.1%, 0%, 0% |
| previous | smooth | 14.4, 13.9, 17.4 | 4.3, 4.2, 5.1 | 9.1, 9.0, 9.8 | 8.1%, 6.4%, 17.3% |
| this one | smooth | 17.4, 17.7, 14.5 | 3.5, 4.4, 5.1 | 9.1, 9.7, 9.8 | 6.3%, 11.7%, 16.8% |

**The browser does not resolve the change.** `apply` falls in two bands from
run to run in both builds, about 7.5 to 9.7 ms or 11.8 to 12.7 straight and
13.9 to 14.5 or 17.4 to 17.7 smooth, and three pairs landed in the bands
unevenly. An earlier three pairs on a draft of the same change, byte-identical
to it, showed the same bands the other way round (straight `apply` 7.4, 11.9,
11.5 against 11.9, 8.3, 11.9). The cause of the bands was not traced; it is
not the build, since both builds show both bands.

### With unchanged routes copied from the previous build (2026-10-24)

`setEdges` tessellated every edge of a group on every call, so a frame in
which a few edges moved paid for all of them. A route's vertices depend only
on its own points and the group's options, so a group now keeps its last
build with a copy of the points each route was given, and a route given
exactly the same points under the same id (the sign of a zero included) is
copied from it, its indices moved to where it now starts. The copy is held
as plain arrays: as two fresh `Float64Array`s per build it raised Node's full
collections over 400 smooth builds from 8 to 51, which cost more than the
copies saved.

Output is byte-identical: the same sha256 as a fresh build over every array
and the ranges, for 7,200 builds of `createSceneMotion` frames, polyline and
smooth, over 80 random scenes of 60 to 260 nodes with 8% of nodes retargeted
every 20 frames.

In Node, one `tessellateRibbons` on the 10,000-node grid's 13,169 routes, ids
kept from frame to frame as `createSceneMotion` hands them out, the median of
40 builds, old and new build alternated six times at load 3.4 to 3.8:

| Routes moving | Smooth, previous | Smooth, this one | Polyline, previous | Polyline, this one |
| --- | --- | --- | --- | --- |
| all | 7.29 to 7.42 ms | 7.65 to 8.18 | 0.77 to 0.85 | 0.97 to 1.22 |
| 10% | 7.27 to 7.52 | 2.66 to 2.95 | 0.76 to 0.84 | 0.68 to 0.76 |
| 1% | 7.27 to 7.52 | 2.06 to 2.58 | 0.76 to 0.84 | 0.65 to 0.84 |
| none | 7.27 to 7.52 | 1.97 to 2.25 | 0.76 to 0.84 | 0.64 to 0.79 |

The previous build does the same work whichever routes move, so its rows
below "all" are its 1% runs. **With every route moving, recording and comparing
the points costs 0.2 to 0.9 ms a build smooth and 0.2 to 0.4 ms polyline in
Node, pair by pair**, a quarter to a half of a polyline build; with a tenth or
less moving, smooth routes take about a third of the time. The copy of the
points a group keeps is about 0.7 MB at 10,000 smooth nodes.

On WebGPU, same machine (Apple M4), Google Chrome 155.0.8059.85 headed with
`--enable-webgpu-developer-features`, adapter `apple` `metal-3` (not a
fallback), `renderer.backend` `webgpu` on every run, springs only, 10,000
smooth nodes, `--frames=1200` (44 to 48 retargets a run), old and new build
alternated three times by swapping `packages/render/dist/ribbon.js` and
`scene-edges.js`, load average 2.9 to 4.2:

| Build | `setEdges` | `apply` | `advance` | Past one tick |
| --- | --- | --- | --- | --- |
| previous | 9.0, 9.0, 9.3 | 15.6, 16.2, 17.4 | 3.7, 3.8, 5.1 | 4.9%, 5.3%, 13.3% |
| this one | 9.2, 9.0, 9.0 | 16.6, 16.2, 16.6 | 3.8, 3.9, 3.8 | 6.5%, 5.5%, 4.8% |

**This page moves every edge on every frame, so it can only show the cost,
and it does not resolve one**: `setEdges` overlaps in all three pairs. The
page then had no mode in which only some edges move; the next section adds
one.

### Partial motion shows the copy of unchanged routes (2026-10-24)

`--moving` (see "Springs in flight" above) lets the page measure what the
previous section could only measure in Node. With `--moving=0.1` the first
1,000 of 10,000 smooth nodes are retargeted, which reroutes 1,334 of the
13,169 edges; the other 11,835 are handed back on the same points every frame.

Apple M4 Mac mini, Google Chrome 155.0.8059.85 headed with
`--enable-webgpu-developer-features`, adapter `apple` `metal-3` (not a
fallback), `renderer.backend` `webgpu` on every run, tick 16.7 ms, DPR 1,
`fit`, `--motion=springs --edges=smooth --frames=1200`, the build before route
copying and this one alternated three times at a tenth moving (42 retargets a
run) by swapping `packages/render/dist/ribbon.js` and `scene-edges.js`, then
one run of this build with all moving (45 retargets), load average 2.4 to 4.1.
Animated-mode medians in milliseconds:

| Build | Moving | `setEdges` | `setEdges` p95 | `apply` | `advance` | Past one tick |
| --- | --- | --- | --- | --- | --- | --- |
| before route copying | a tenth | 9.6, 9.5, 9.5 | 10.4, 10.2, 10.2 | 1.9, 1.6, 1.5 | 0.6, 0.5, 0.6 | 0.2%, 0.1%, 0% |
| this one | a tenth | 4.5, 4.0, 4.0 | 5.2, 4.5, 4.4 | 2.0, 1.6, 1.6 | 0.6, 0.5, 0.5 | 0%, 0%, 0% |
| this one, one run | all | 9.3 | 11.7 | 16.6 | 3.5 | 6.0% |

- **With a tenth of the nodes moving, `setEdges` takes 4.0 to 4.5 ms against
  9.5 to 9.6**, in all three pairs, with no overlap: the 11,835 routes at rest
  are copied rather than tessellated. Node measured a third of the time at a
  tenth of the routes moving; the browser shows a little under half. The
  saving, about 5 ms, is close to Node's, and the rest of `setEdges` (colours,
  intensity and a new geometry over every edge) was not split out.
- **A local edit is not the frame M4.10 misses.** With a tenth moving both
  builds hold the tick (at most two of 1,200 frames past it), so the gain is
  headroom, not a frame saved. With every node moving, the frame the earlier
  sections measured, this build still misses ticks: 6.0% in this run, 4.8% to
  6.5% in the previous section's three, on `apply` as much as `setEdges`.

### With unchanged routes copied a run at a time (2026-10-24)

The copy in "With unchanged routes copied from the previous build" went route by route, with an element loop per route, because a
typed-array view per array per route cost more than the copy. With a tenth of
the routes moving, that loop over the other 90% was still a quarter of a
`tessellateRibbons` call in a Node CPU profile. Consecutive unchanged routes
that were also consecutive in the previous build are now held as one run and
copied when a route breaks it, with one `set` over a view per array; the
indices are copied the same way and shifted only when the run moved.

Output is byte-identical: the same sha256 as a fresh build over every array
and the ranges, for 4,800 builds, polyline and smooth, over 120 random scenes
of 40 to 240 routes with duplicate ids, about 8% of routes moving per build,
and swaps and removals breaking the runs.

In Node, one `tessellateRibbons` on the 10,000-node grid's 13,169 routes, the
median of 140 builds after 10 of warm-up, previous and this build alternated
three times at load 3.7 to 3.8. "First" moves the first share of the nodes in
row order, as `--moving` does; "every tenth" moves every tenth node, which
breaks the runs about as often as anything here does:

| Routes moving | Smooth, previous | Smooth, this one | Polyline, previous | Polyline, this one |
| --- | --- | --- | --- | --- |
| all | 7.78 to 7.97 ms | 7.77 to 8.02 | 1.82 to 1.90 | 1.87 to 2.02 |
| first 10% | 3.07 to 3.27 | 1.77 to 2.03 | 1.19 to 1.32 | 0.88 to 0.93 |
| every tenth | 3.66 to 3.73 | 3.09 to 3.20 | 1.32 to 1.38 | 1.38 to 1.43 |
| first 1% | 2.56 to 2.57 | 1.07 to 1.13 | 1.09 to 1.18 | 0.78 to 0.81 |
| none | 2.04 to 2.53 | 0.97 to 0.99 | 1.08 to 1.17 | 0.73 |

On WebGPU, same machine (Apple M4), Google Chrome 155.0.8059.85 headed with
`--enable-webgpu-developer-features`, adapter `apple` `metal-3` (not a
fallback), `renderer.backend` `webgpu` on every run, tick 16.7 ms, DPR 1,
`fit`, `--motion=springs --edges=smooth --moving=0.1 --frames=1200` (42
retargets a run), previous and this build alternated three times by swapping
`packages/render/dist/ribbon.js`, load average 3.7 to 4.1. Animated-mode
medians in milliseconds:

| Build | `setEdges` | `setEdges` p95 | `apply` | `advance` | Past one tick |
| --- | --- | --- | --- | --- | --- |
| previous | 4.1, 4.0, 4.1 | 4.7, 4.8, 4.7 | 1.9, 1.9, 1.9 | 0.6, 0.7, 0.5 | 0%, 0.1%, 0% |
| this one | 3.6, 3.5, 3.5 | 4.0, 4.2, 4.0 | 1.8, 1.6, 2.0 | 0.5, 0.6, 0.6 | 0%, 0%, 0% |

- **With a tenth of the nodes moving, `setEdges` takes 3.5 to 3.6 ms against
  4.0 to 4.1**, in all three pairs, with no overlap. Both builds hold the tick,
  so this is headroom on a local edit, as the previous section's gain was.
- **With every route moving there is nothing to copy**, and Node shows no
  change; that frame was not rerun in the browser. What is left of `setEdges`
  at a tenth moving is about 1 ms outside the tessellation in Node (colours,
  intensity and a new geometry over every edge) and, inside it, recording and
  comparing every route's points.
- **Polyline routes gain less, and lose a little when runs break often.**
  With every tenth node moving, polyline builds are 1.38 to 1.43 ms against
  1.32 to 1.38, and with all moving 1.87 to 2.02 against 1.82 to 1.90: a run of
  one route now pays for five views, which the element loop did not, and a
  polyline route is cheap enough to tessellate that this shows. The polyline
  times in this table are higher than the earlier section's throughout, for
  both builds, because the harness differs (scene script, run length and
  warm-up); compare within one table, not across them.

## What the overlay harness measures, and what it does not

It reports `syncMedian` (the overlay's own JavaScript, from `performance.now()`
either side of `overlay.sync()`) and `frameMedian` (the interval between
`requestAnimationFrame` callbacks, which is the whole frame: the sync, the style
recalculation, the layout, the paint and the composite).

The labels overlap heavily at the low zooms that put a thousand of them on
screen, which no readable scene would do. That is deliberate: the question is
what a browser costs per element, and the separate question of how many labels
a viewport can hold at readable size is arithmetic, not a measurement (a label
about 100 by 18 CSS pixels tiles a 1200 by 800 viewport 530 times with no gaps
at all, so a real scene shows one or two hundred).

## The overlay numbers this was written for

Taken on 2026-08-14, on the dispatch box (AMD EPYC VM), headless Chromium
through swiftshader with NO GPU, a 1200 by 800 CSS pixel layer at device pixel
ratio 1. Software rasterisation makes the constants pessimistic; the shape of
the curve is what carries.

| Elements attached | `sync` median | Frame, panning | Frame, still | Frame, panning, promoted |
| --- | --- | --- | --- | --- |
| 120 | 0.2 ms | 33.3 ms | | |
| 357 | 0.2 ms | 83.3 ms | | 16.7 ms |
| 432 | 0.3 ms | | 16.7 ms | |
| 616 | 0.3 ms | 133.3 ms | | |
| 744 | 0.6 ms | | 16.7 ms | |
| 1073 | 0.5 ms | 216.7 ms | | 83.3 ms |

Every frame figure is a multiple of 16.7 ms because the browser paints on a
vsync tick, so a row is a frame count rather than a time: 83.3 ms is five ticks.
Run to run, a row moves by one tick.

Three things follow, and they are in `docs/docs/render.md` in full.

- **The overlay's own work is not the cost.** `sync()` is 0.2 to 0.6 ms at up to
  a thousand elements, under 4% of a 16.7 ms budget.
- **Holding elements is not the cost either.** 744 elements with a still camera
  hold 60 frames a second.
- **The cost is repainting text under a moving transform**, about 0.2 ms per
  element per frame here, and promoting the layer removes most of it: 357
  elements go from 83.3 ms to 16.7. The overlay still does not set
  `will-change`, because a promoted layer is rasterised once and scaled, so the
  text softens under a zoom. A consumer who pans far more than they zoom can set
  it themselves on the layer, and now knows what it buys.

## The explorer check and the SVG ceiling

`explorer-check.mjs` is the browser validation of `@prnt/dagr-explorer`
(M5.6f-2), and like `backend-probe.mjs` it CHECKS rather than measures, with
one measuring mode beside it. `explorer-ceiling-page.mjs` is the page that
mode bundles; it runs in the browser, not in node.

```
pnpm build                                   # the docs site and every dist
npm --prefix bench/browser install --no-save playwright-core esbuild
node bench/browser/explorer-check.mjs        # [--out=DIR] [--browsers=chromium,webkit] [--only=NAME]
node bench/browser/explorer-check.mjs ceiling  # [--out=DIR] [--sizes=500,1000] [--headless]
```

Neither package is a workspace dependency. Installed anywhere else, point
`DAGR_BROWSER_DEPS` at the directory whose `node_modules` holds them. The
browsers are Playwright's own, from its cache (`npx playwright-core install
chromium webkit`), not a path at the top of the file, so this one runs on a
Mac as it is. `DAGR_CHROMIUM` overrides the Chromium executable. The runner
serves `docs/build` itself on a free port and stops the server when it ends.

**The check** drives `/docs/explorer` in Chromium and WebKit, at 1440 by 900
and at 390 by 844 with touch and `isMobile`, a fresh page per check. Every
check is an assertion, and every one that could pass vacuously carries a
control that has to fail first: the focusing click is checked to focus, the
tap that only focuses is followed by one that opens, reduced motion is read
against the same zoom without it, the composited-at-rest check first sees
`will-change` while moving, the resize checks the width really changed. A
check a profile cannot run (Playwright refuses a mouse wheel in mobile WebKit,
and the desktop profiles have no touch) reports `n/a` with the reason, never
`pass`. It exits non-zero on any failure and writes `report.json` and 48
screenshots (browser, width, demo, theme, and `rest`, `zoomed` or `drawer`)
to the output directory, a temporary one by default.

The pinch is synthesized two ways: as touch pointer events dispatched in the
page, in both browsers, and in Chromium also as real touch input through the
DevTools protocol. WebKit has no protocol for it.

The overlay bound is the cap plus four, the most pins the explorer holds (the
selected node, the tab stop, the focused node and an arrow's target on its way
to focus). The last is not in the DOM, so the bound is the documented most,
and the report also lists every sample over the cap plus the pins the DOM
does show. On 2026-10-04 there was one, 202 elements with one visible pin,
during a drag that began on a node: the browser focused the node on the press,
and for one commit the set still held the tab stop it had been computed with
while the render had moved the tab stop to the focused node. The next commit
dropped it.

**What it found on 2026-10-04**, on an Apple M4 (macOS 26, Darwin 25.6),
Chromium 153 and WebKit 26.6 from Playwright 1.63: 48 results, 44 passes and
4 `n/a`, after two fixes in the package. Before them, the keyboard check failed
in both browsers at both widths, because `Escape` on a node with the drawer
open also blurred the graph and left focus on the page body; and the wheel
check failed in WebKit, because WebKit does not scroll a page whose root sets
`overscroll-behavior: none` (the docs site does) when the pointer is over a
non-passive wheel listener, even one that returns at once. Both are in the
explorer's changelog, each with its test.

**The ceiling** mode bundles the page with esbuild against the built explorer
and React 19, and for each size lays out a generated graph shaped like the
large demo's but with its layer count growing as the square root of the node
count, so every size fits the 1280 by 600 stage at about the same aspect. It
zooms in to 1.5625 times the fit (two toolbar steps; at the fit itself the
camera cannot pan at all, and at this zoom the overscan still keeps every
node in the base), presses the mouse for real, and then dispatches one
`pointermove` per animation frame from the page, for three runs of four
seconds after a warm-up. A move per frame from the runner instead made each
one a protocol round trip, and the intervals measured those.

It runs HEADED by default. Headless Chromium on this machine paced
`requestAnimationFrame` at 67 to 100 ms on a page with nothing on it but one
moving div, at every graph size alike, so a headless interval measured the
pacing and not the page. The control row is that div, measured first on every
run, and is how a reader tells which of the two a run measured. Smooth means
a 95th percentile of one frame, counted in 60 Hz ticks: the timestamps jitter
by a millisecond or two around each tick, so the control's own 95th
percentile in milliseconds is 18.2, above 16.7, on a page doing nothing.

Taken on 2026-10-04, Apple M4, 10 cores, 16 GB, macOS (Darwin 25.6),
Chromium 153 headed through ANGLE on Metal, device pixel ratio 1, at a load
average of about 4.5 from other work on the machine. Two runs agreed on every
row's tick count; the table is the second.

| Nodes | Edges | Median | 95th percentile | Frames past one tick |
| --- | --- | --- | --- | --- |
| control | | 16.7 ms | 18.2 ms (1 frame) | 0% |
| 500 | 643 | 16.7 ms | 18.3 ms (1 frame) | 0% |
| 1,000 | 1,314 | 16.7 ms | 18.3 ms (1 frame) | 0% |
| 2,000 | 2,661 | 16.7 ms | 18.1 ms (1 frame) | 0% |
| 4,000 | 5,407 | 16.7 ms | 18.4 ms (1 frame) | 1% |
| 8,000 | 10,826 | 16.7 ms | 33.4 ms (2 frames) | 11% |

**The ceiling is 4,000 nodes** with their 5,400 edges: the largest size whose
95th percentile stays within one frame. At 8,000 one frame in nine runs long.

### With reroutes kept out of the edge plan's map (2026-10-24)

A retarget's edge plan put every reroute into a `Map` keyed by id, to catch an
id named twice and to answer later lookups, and a Node CPU profile of the
10,000-node retarget put that map's lookups and inserts at about a sixth of the
plan's own time. A reroute of a live edge now goes into a list, and the edge
records which plan claimed it and where, so an id named twice still takes the
later route in the first one's place. The map keeps removals, additions and
replacements.

Frames are byte-identical: the same sha256 as the previous build over every
point of every frame for 200 frames of 2,000 edges with retargets and resyncs,
500 `alignRoutes` calls, and 400 random deltas over 300 edges with removals,
additions, same-id replacements, ids rerouted twice and reroutes of edges the
same delta added, 57 of them refused.

In Node, the edge half's plan alone at 10,000 smooth nodes, 300 retargets with
a frame stepped between each, previous and this build alternated eight times
at load about 2.1: median 4.1 to 5.4 ms against 5.8 to 6.8, minimum 3.5 to
3.7 against 3.9 to 4.2. The previous build's median sat 2 to 3 ms above its
minimum, so allocation and collection rather than arithmetic is what is left
of the plan. The scene's `apply`, one frame between retargets,
three pairs: 10.3 to 10.7 ms against 11.7 to 12.0 smooth and 8.5 to 8.8
against 9.1 to 9.9 straight; thirty frames between, as this page steps, 18.5
to 19.4 against 21.5 to 21.9 smooth and 16.4 to 16.9 against 18.2 to 18.6
straight. The committed entries are in `bench/README.md`. A first attempt
that took a route's arc-length parameters from the walk that validates it,
rather than measuring the segments twice, had the same minimum and a worse
median (6.7 to 7.4 ms against 5.8 to 6.8), because each reroute then held its
parameters until the plan ended; it was not kept.

On WebGPU, same machine (Apple M4), Google Chrome 155.0.8059.85 headed with
`--enable-webgpu-developer-features`, adapter `apple` `metal-3` (not a
fallback), `renderer.backend` `webgpu` on every run, tick 16.7 ms, DPR 1,
`fit`, `--motion=springs --sizes=10000 --frames=1200` (42 to 53 retargets a
run), builds swapped through `packages/render/dist/edge-motion.js`, load
average 2.7 to 4.3. Three pairs of both styles with the previous build first,
then three of straight with this build first. Animated-mode medians in
milliseconds:

| Build | Edges | `apply` | `advance` | Past one tick |
| --- | --- | --- | --- | --- |
| previous | straight | 8.5, 12.0, 7.6, 11.0, 12.2, 12.3 | 2.3, 2.4, 1.9, 2.3, 2.5, 2.5 | 0% in all |
| this one | straight | 10.8, 10.5, 10.7, 10.9, 10.4, 10.3 | 2.4, 2.6, 1.9, 2.0, 2.5, 2.5 | 0% in all |
| previous | smooth | 14.4, 17.7, 14.2 | 6.0, 4.7, 4.3 | 25.8%, 13.0%, 8.7% |
| this one | smooth | 16.4, 16.6, 16.6 | 4.7, 4.9, 4.0 | 13.4%, 13.2%, 7.9% |

**The browser does not resolve the change.** The previous build's `apply`
falls in the two bands earlier sections found, 7.6 to 8.5 ms or 11.0 to 12.3
straight and 14.2 to 14.4 or 17.7 smooth, while this build landed between them
in every run, 10.3 to 10.9 straight and 16.4 to 16.6 smooth: each of its six
straight runs is below all four of the previous build's upper-band runs and
above both of its lower-band ones. Node, where the bands do not appear, shows the gain in every pair.

### With an edge colour converted only when it changes (2026-10-25)

With a tenth of the nodes moving, about a third of `setEdges` was not the
tessellation: in Node at 10,000 smooth nodes it took 2.6 ms, of which
`tessellateRibbons` was 1.7, and the per-vertex colour buffer was 0.78 ms of
the 0.9 left. 0.33 ms of that was converting each edge's colour, three `Math.pow`
and a label string per edge, though the profile's edges share one colour. A colour
is now converted only when it differs from the previous edge's, and the
vertices are walked by index.

Colour buffers are byte-identical: the same sha256 over the profile's 13,169 edges
and a self loop, with one colour, runs of six colours, and a different colour per edge. In Node, `setEdges` on 13,169 smooth routes with a tenth moving,
400 frames after 50 of warm-up, six pairs at load about 3.5: median 2.20 to
2.27 ms against 2.62 to 2.68, minimum 1.94 to 1.97 against 2.39 to 2.40. With a
different colour on every edge, the case the cache cannot help, four pairs:
2.51 to 2.54 against 2.69 to 2.73.

On WebGPU, same machine (Apple M4), Google Chrome 155.0.8059.85 headed with
`--enable-webgpu-developer-features`, adapter `apple` `metal-3` (not a
fallback), `renderer.backend` `webgpu` on every run, tick 16.7 ms, DPR 1,
`fit`, `--motion=springs --sizes=10000 --edges=smooth --moving=0.1
--frames=1200` (42 retargets a run), builds swapped through
`packages/render/dist/scene-edges.js`, previous build first in each of three
pairs, load average 2.3 to 3.5. The previous build's 3.3 to 3.4 is below
the 3.5 to 3.6 the run-at-a-time section measured for the same build at
loads of 3.7 to 4.1; compare within the table. Animated-mode medians in milliseconds:

| Build | `setEdges` | `setNodes` | `apply` | Past one tick |
| --- | --- | --- | --- | --- |
| previous | 3.3, 3.3, 3.4 | 1.9, 1.8, 1.9 | 1.7, 1.5, 1.8 | 0.1%, 0%, 0% |
| this one | 2.9, 3.0, 3.0 | 1.8, 1.9, 1.9 | 1.7, 1.5, 1.6 | 0.1%, 0%, 0% |

Both hold the tick. What is left of `setEdges` beyond the tessellation is
the colour and intensity buffers built new on every call and the new
`BufferGeometry` around them; `setNodes`, at 1.8 to 1.9, is the next largest
step.

### With edge colours copied from the previous build (2026-10-25)

Of what was left of `setEdges` past the tessellation, about 0.35 ms in Node
at 10,000 smooth nodes, the colour buffer was 0.31: 263,382 vertices, three
floats each, written one by one. The intensity buffer (0.03 to 0.07) and the
`BufferGeometry` (under 0.01) were not worth a change. An edge's colour slice
depends only on its colour and its vertex count, so where both match the
previous build at the same index the slice is now copied from the previous
colour buffer, and a stretch of such edges is one typed-array copy. A copy
per edge measured slower than the loop (0.46 ms against 0.31), so the run is
what pays.

Every attribute is byte-identical: the same sha256 for the previous build,
this one, and a group built fresh from the same edges, after 460 calls with
one colour, runs of six colours, a different colour per edge, and every
colour changed on every call. In Node, `setEdges` on 13,169 smooth routes with
a tenth moving, 400 calls after 60 of warm-up, three pairs per pattern at load
about 2.5, medians in milliseconds:

| Colours | previous | this one |
| --- | --- | --- |
| one | 1.93 to 1.94 | 1.75 to 1.76 |
| runs of six | 2.03 to 2.06 | 1.75 |
| one per edge | 2.30 to 2.32 | 1.75 to 1.82 |
| all changed every call | 1.91 to 1.95 | 1.97 to 2.00 |

The last row is the case nothing can be copied from: it pays a comparison
per edge and a `Float64Array` of colours, about 0.05 ms. These Node numbers
come from a different script and load than the section above; compare within
the table.

On WebGPU, same machine (Apple M4), Google Chrome 155.0.8059.85 headed with
`--enable-webgpu-developer-features`, adapter `apple` `metal-3` (not a
fallback), `renderer.backend` `webgpu` on every run, tick 16.7 ms, DPR 1,
`fit`, `--motion=springs --sizes=10000 --edges=smooth --moving=0.1
--frames=1200` (42 retargets a run, one edge colour), builds swapped through
`packages/render/dist/scene-edges.js`, previous build first in each of three
pairs, load average 2.2 to 2.9. Animated-mode medians in milliseconds:

| Build | `setEdges` | `setNodes` | `apply` | Past one tick |
| --- | --- | --- | --- | --- |
| previous | 3.0, 3.0, 3.0 | 1.9, 1.9, 1.9 | 1.6, 1.7, 1.7 | 0%, 0%, 0% |
| this one | 2.9, 2.8, 3.0 | 1.9, 1.9, 1.9 | 1.7, 1.5, 1.8 | 0%, 0%, 0.1% |

The browser reports a median to 0.1 ms, and the 0.2 ms Node saves at one
colour sits at that resolution, so the browser does not clearly resolve it.
Both hold the tick. `setNodes`, at 1.9, is now the largest step after
`setEdges`.

### With `setNodes` stamping its nodes rather than mapping them (2026-10-25)

`SceneNodes.setNodes` diffed the nodes it was given against the ones it holds
by first putting every incoming node in a fresh `Map`, with a record per node,
on every call. At 10,000 nodes a frame that was about a seventh of the call in
Node. A node the scene already holds is now stamped with the call's number
and its place in the list, and only ids new to the scene go in a set to catch a
duplicate. The order of removals and additions, and so every slot and handle,
is unchanged.

Byte-identical: the previous build and this one, given the same 12,000 random
calls over 300 scenes (reorders, shape changes, arrivals, departures, repeated
ids and bad numbers), hold the same instance buffers and placements after
every call, and reject the same 1,848 calls with the same messages. In Node,
`setNodes` on the profile's 10,000 nodes (half rounded rects, half circles,
a tenth moving), 400 calls after one of warm-up, four pairs at load about
2.8: median 1.90 to 2.06 ms against 2.31 to 2.37, minimum 1.77 to 1.89
against 2.12 to 2.17.

On WebGPU, same machine (Apple M4), Google Chrome 155.0.8059.85 headed with
`--enable-webgpu-developer-features`, adapter `apple` `metal-3` (not a
fallback), `renderer.backend` `webgpu` on every run, tick 16.7 ms, DPR 1,
`fit`, `--motion=springs --sizes=10000 --edges=smooth --moving=0.1
--frames=1200`, builds swapped through `packages/render/dist/scene-nodes.js`,
previous build first in each of three pairs, load average 2.5 to 4.2.
Animated-mode medians in milliseconds:

| Build | `setNodes` | `setEdges` | `apply` | Past one tick |
| --- | --- | --- | --- | --- |
| previous | 1.9, 1.9, 1.9 | 3.1, 3.0, 3.0 | 1.6, 1.5, 1.6 | 0%, 0%, 0% |
| this one | 1.7, 1.7, 1.7 | 3.0, 2.9, 3.0 | 1.8, 1.7, 1.8 | 0%, 0%, 0% |

`apply` does not run this code, and earlier sections record it moving by
this much between runs of one build. Both hold the tick. What is left of
`setNodes` is mostly per node: the label strings its validation builds for
every node, twice, whether or not a check fails (about 0.15 ms in Node when
built only on failure), and three `Math.pow` per colour, two colours per node.

### With shape instances checked before their field names are built (2026-10-25)

`requireShapeInstance` built every field name it might report (`n0.center.x`,
`n0.size.width` and the rest, six to nine strings) before checking anything,
and `setNodes` calls it at least twice per node per call. It now checks the
numbers first and builds the names only when a check fails, through the same
checks as before, so the message a bad node gets is unchanged.

Byte-identical: the previous build and this one, given the same 50,000 random
instances (bad numbers, wrong types, missing `center` or `size`, the wrong
family), return the same instance or throw the same error with the same
message, and reject the same 30,802. In Node, on a different workload from the
section above so compare within this one, `setNodes` on 10,000 nodes (a
fifth circles, every node moved each call), 600 calls after 200 of warm-up,
three pairs at load about 3.9: median 1.80 to 1.87 ms against 2.09 to 2.11,
minimum 1.70 to 1.74 against 1.94 to 1.97.

On WebGPU, same machine (Apple M4), Google Chrome 155.0.8059.85 headed with
`--enable-webgpu-developer-features`, adapter `apple` `metal-3` (not a
fallback), `renderer.backend` `webgpu` on every run, tick 16.7 ms, DPR 1,
`fit`, `--motion=springs --sizes=10000 --edges=smooth --moving=0.1
--frames=1200`, builds swapped through
`packages/render/dist/instance-attributes.js`, previous build first in each of
three pairs, load average 3.5 to 4.5. Animated-mode medians in milliseconds:

| Build | `setNodes` | `setEdges` | `apply` | Past one tick |
| --- | --- | --- | --- | --- |
| previous | 1.7, 1.7, 1.7 | 3.0, 2.9, 3.0 | 1.8, 1.7, 1.7 | 0%, 0%, 0% |
| this one | 1.5, 1.5, 1.5 | 3.1, 3.0, 3.0 | 1.9, 1.6, 1.6 | 0%, 0%, 0% |

`setEdges` and `apply` do not run this code. Both hold the tick. What is left
of `setNodes` that is per node is the colour conversion: three `Math.pow` per
colour, two colours per node, every call.

### With a node colour converted only when it changes (2026-10-26)

`InstanceAttributeData.write` converted both of a node's colours from sRGB to
linear on every write, three `Math.pow` per colour, though a mesh's nodes
usually share a few colours. Each mesh now keeps its last fill and glow
conversion and reuses them when the next write repeats the colour, as edge
colours have done since 2026-10-25.

Byte-identical: the previous build and this one, given the same 8,000 random
`setNodes` calls over 200 scenes (a palette of six colours and random ones,
shape changes, arrivals, departures, repeated ids and bad colours), hold the
same instance buffers after every call, and reject the same 630 calls with the
same messages. In Node, on a different workload from the section above so
compare within this one, `setNodes` on 10,000 nodes (alternating rounded rects
and circles, one colour pair per shape, every node moved each call), 600 calls
after 200 of warm-up, three pairs at load about 4 to 6: median 1.24 to 1.31 ms
against 1.66 to 1.73, minimum 1.21 to 1.23 against 1.63 to 1.66.

On WebGPU, same machine (Apple M4), Google Chrome 155.0.8059.85 headed with
`--enable-webgpu-developer-features`, adapter `apple` `metal-3` (not a
fallback), `renderer.backend` `webgpu` on every run, tick 16.7 ms, DPR 1,
`fit`, `--motion=springs --sizes=10000 --edges=smooth --moving=0.1
--frames=1200`, builds swapped through
`packages/render/dist/instance-attributes.js`, previous build first in each of
three pairs, load average 2.9 to 3.9. Animated-mode medians in milliseconds:

| Build | `setNodes` | `setEdges` | `apply` | Past one tick |
| --- | --- | --- | --- | --- |
| previous | 1.5, 1.5, 1.5 | 3.1, 3.0, 3.2 | 1.8, 1.6, 1.9 | 0%, 0%, 0% |
| this one | 1.2, 1.2, 1.2 | 3.0, 3.0, 3.0 | 1.6, 1.6, 1.6 | 0%, 0%, 0% |

`setEdges` and `apply` do not run this code. Both hold the tick. A scene whose
consecutive nodes alternate colours within one shape gains nothing and pays a
comparison per colour.

### With each edge build written into the one before last (2026-10-26)

Historical evidence for the unmerged PR #159 experiment follows. The builds,
backend and figures below are from 2026-10-26, not the current integration.
The memory trade and all-moving frame results remained unresolved.

At 10,000 smooth nodes a `setEdges` build is about 15 MB of typed arrays: the
tessellation's position, offset, across, arc and index, and the colour and
intensity buffers. Allocated new on every frame of motion, they set off a
mark-compact of about 4 ms every fifth call or so in Node, which a median
hides and a p90 does not. A group now keeps the build before the last, whose
geometry the last call disposed, and the next build writes into its buffers
when they hold between the hinted size plus half the hint's headroom and 1.25
times the hint. A spare outside that window is let go.

This is the trade the 2026-10-21 section declined: keeping one builder per
group doubled the smooth edges' retained heap, and so does this. The
difference is what is held. A kept builder held each group's largest arrays
for its whole life; the spare is about the current size, because a group that
shrinks or grows out of the window drops it on the next call. The retained
heap the 2026-10-19 memory table gives for 10,000 smooth edges does not
hold while they move in this experimental build (below).

Byte-identical: the previous build and this one, given the same 6,000 random
`setEdges` calls over 150 scenes (two groups, one smooth and dashed, edges
moving, recoloured, added and removed, groups shrunk and grown, highlights
written between builds, bad colours and points), hold the same attributes,
index and draw range after every call, and reject the same 594 calls with the
same messages. In Node, `setEdges` on 13,169 smooth routes, 600 calls after 200
of warm-up, three pairs with a tenth moving and two with all moving, at load
about 4.5, in milliseconds:

| Moving | Build | Median | p90 | Mark-compacts in 800 calls |
| --- | --- | --- | --- | --- |
| a tenth | previous | 1.74 to 1.77 | 6.35 to 7.18 | 147 |
| a tenth | this one | 1.53 to 1.54 | 1.67 to 1.70 | 6 |
| all | previous | 8.24 to 8.33 | 39.2 to 39.3 | 135 |
| all | this one | 8.14 to 8.17 | 8.66 to 8.74 | 3 |

With a tenth moving and a collection forced after the loop, retained array
buffers were 30.2 MB against 14.7, and heap plus array buffers 70.1 MB against
51.9. In the browser, `--memory --sizes=10000 --edges=smooth`, two runs of
each: the edges hold 15.3 MB after their first build in both, and after the
moving-edges step 16.4 MB in the previous build against 33.6 in this one. The
GPU buffers created a frame while edges move are 12.5 MB in both, since each
build still gets new GPU buffers. The `heapMb` the frame profile reports in
its other modes is read without a forced collection, so it is not compared
here.

On WebGPU, same machine (Apple M4), Google Chrome 155.0.8059.85 headed with
`--enable-webgpu-developer-features`, adapter `apple` `metal-3` (not a
fallback), `renderer.backend` `webgpu` on every run, tick 16.7 ms, DPR 1,
`fit`, `--motion=springs --sizes=10000 --edges=smooth --frames=1200` with
`--moving=0.1` and with `--moving=1` (42 to 45 retargets a run), builds
swapped through `packages/render/dist/ribbon.js` and `scene-edges.js`,
previous build first in each of three pairs, load average 2.8 to 4.8.
Animated-mode medians in milliseconds:

| Moving | Build | `setEdges` | `setEdges` p95 | `apply` | `advance` | Past one tick |
| --- | --- | --- | --- | --- | --- | --- |
| a tenth | previous | 3.0, 3.0, 3.1 | 3.7, 3.6, 3.7 | 1.6, 1.8, 1.6 | 0.6, 0.6, 0.6 | 0%, 0%, 0% |
| a tenth | this one | 1.9, 1.8, 2.0 | 2.3, 2.0, 2.8 | 1.4, 1.5, 1.6 | 0.5, 0.4, 0.6 | 0%, 0%, 0% |
| all | previous | 9.2, 9.1, 9.2 | 11.6, 11.8, 11.8 | 15.3, 15.6, 15.2 | 3.7, 3.2, 3.8 | 3.8%, 2.7%, 3.5% |
| all | this one | 8.3, 8.3, 8.4 | 10.4, 10.0, 10.1 | 16.5, 16.9, 15.5 | 4.6, 5.6, 5.1 | 2.8%, 6.4%, 4.1% |

These runs were on a build whose window's top was 1.25 times its floor rather
than the hint, which differs from this one only for a spare between 1.25 and
1.33 times the hint. An earlier round, on a first version that took a spare
at the hint's exact size, went the other way with all moving: the previous
build missed 2.5% to 7.1% of ticks and that version 0.7% to 2.2%, with
`advance` 3.7 to 4.9 against 2.7 to 3.3, and `setEdges` the same as here.
`apply` and `advance` do not run this code, and where a collection lands
moves with it, so ticks missed with every node moving are unresolved by these
two rounds rather than better or worse. With a tenth moving, `setEdges` at
about 1.9 is now within a step of `apply` and `setNodes` (1.2).

### All moving and a tenth moving on an AMD GPU (2026-10-26)

The M4.10 sections above measured on the Apple M4. This one profiles the same frame
on the WSL2 machine's GPU, attached [from WSL2](#from-wsl2-through-the-windows-sides-chrome):
an AMD Ryzen 9 9900X whose integrated Radeon graphics (RDNA 2, driver
32.0.21042.62) drives a 3840 by 2160 display that Windows reports at 59 Hz.
Google Chrome 156.0.8078.48 on the Windows side, headed, no flags beyond
`windows-chrome.mjs`'s, adapter `amd` `rdna-2`, not a fallback,
`renderer.backend` `webgpu` on every row, control tick 17.8 to 17.9 ms (about
56 Hz, longer than the reported rate's 16.9 ms and the 16.7 that M4.10's
60 fps names; the cause was not traced, and ticks missed are counted against
the measured tick), DPR 1,
viewport 1280 by 720, `fit` (zoom 0.0715), load average 0.0 to 1.8 (read with
`uptime` before and after each batch).

```
node bench/browser/windows-chrome.mjs              # headed, left running
DAGR_CDP=http://127.0.0.1:9445 node bench/browser/frame-profile.mjs \
  --motion=springs --sizes=10000 --edges=straight,smooth --moving=1,0.1 --frames=1200
```

Three runs of main (`2a06a4b`). Animated-mode medians in milliseconds, one
value per run; `apply` is the median over the retarget frames (44 or 45
retargets a run, warm-up included, 62 to 65 with smooth edges all moving,
whose frames run late):

| Edges | Moving | `apply` | `advance` | `setNodes` | `setEdges` | `render` | Interval p95 | Past one tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| straight | all | 13.9, 13.3, 14.6 | 3.8, 3.7, 2.9 | 1.1, 1.1, 1.1 | 1.8, 1.7, 1.7 | 0.4, 0.4, 0.4 | 18.1 | 0%, 0%, 0% |
| straight | a tenth | 1.4, 1.3, 1.3 | 0.6, 0.6, 0.6 | 1.1, 1.0, 1.0 | 1.0, 1.0, 0.9 | 0.4, 0.4, 0.4 | 18.1 | 0%, 0%, 0% |
| smooth | all | 18.1, 18.7, 18.3 | 8.1, 7.9, 7.2 | 1.4, 1.3, 1.4 | 13.1, 12.3, 13.4 | 1.1, 1.0, 1.1 | 36.1 | 42.8%, 36.4%, 39.3% |
| smooth | a tenth | 2.2, 2.3, 2.2 | 1.0, 1.0, 0.8 | 1.2, 1.2, 1.2 | 3.2, 3.1, 3.2 | 1.1, 1.1, 1.1 | 18.1 | 0%, 0%, 0% |

`input` was 0.4 to 0.7 ms on every row. The interval p99 was 18.1 to 18.2 on
every row but smooth all moving, where it was 54.0 and the maximum 54.1 to
71.9.

- **Straight edges hold the tick with every node moving.** No interval in
  three runs reached one and a half ticks, retarget frames included, though a
  retarget frame's `apply` plus the rest of the frame comes to about 21 ms.
  The interval is read from the frame callback's timestamp, so a single late
  frame that the next one catches up does not count; a frame that is late
  every time does.
- **Smooth edges with every node moving miss 36% to 43% of ticks.** A frame
  between retargets spends 23 to 24 ms of medians on the CPU (`advance` 7 to
  8, `setEdges` 12 to 13, the rest 3), past the tick on most frames, though
  under half the intervals reach one and a half ticks, since a frame the next
  catches up does not count; retarget frames add 18 to 19 ms of `apply`.
  `setEdges` is the largest step that runs every frame and `advance` the
  second. With the same 10,000 nodes, `advance` is two to two and a half
  times the straight rows', since each smooth route carries a
  bend point whose springs `advance` steps too.
- **With a tenth moving both edge styles hold the tick**, as on the Apple M4.

The open pull request #159 (head `5173fc8`), which writes each edge build into the buffers of
the one before last rather than allocating about 15 MB of typed arrays a
frame, was measured against main in the same Chrome by swapping
`packages/render/dist/ribbon.js` and `scene-edges.js`, main first in each of
three pairs, `--edges=smooth --moving=1,0.1` only:

| Build | Moving | `setEdges` | `setEdges` p95 | `advance` | `advance` p95 | `apply` | Past one tick |
| --- | --- | --- | --- | --- | --- | --- | --- |
| main | all | 10.4, 11.0, 10.7 | 13.6, 13.4, 13.1 | 6.6, 6.7, 6.8 | 13.2, 13.8, 13.8 | 20.3, 19.7, 19.5 | 23.8%, 26.0%, 24.9% |
| #159 | all | 10.0, 10.0, 10.4 | 11.8, 12.2, 12.6 | 6.4, 6.3, 6.5 | 9.7, 10.3, 10.4 | 20.1, 19.5, 19.1 | 16.8%, 15.4%, 20.4% |
| main | a tenth | 3.1, 3.2, 3.1 | 4.5, 5.5, 4.3 | 0.9, 0.9, 0.9 | 1.4, 1.2, 1.4 | 2.7, 1.8, 2.6 | 0%, 0%, 0% |
| #159 | a tenth | 2.3, 2.4, 2.4 | 3.5, 3.7, 2.7 | 0.8, 0.8, 0.9 | 1.1, 1.1, 1.2 | 1.9, 1.8, 1.7 | 0%, 0%, 0% |

- **On this GPU #159 misses fewer ticks with every node moving**, 15.4% to
  20.4% against 23.8% to 26.0%, with no overlap in three pairs, where the
  Apple M4 left the direction unresolved (see #159). The tails move most: `setEdges`
  p95 falls by 0.5 to 1.8 ms and `advance` p95 by about 3.5, though `advance`
  runs none of #159's code, which fits fewer collection pauses landing in
  later steps (#159 cut Node's mark-compacts in 800 calls
  with every route moving from 135 to 3); not
  traced. The medians move less (`setEdges` 0.3 to 1.0 ms).
- **With a tenth moving, `setEdges` falls from 3.1 to 3.2 ms to 2.3 to 2.4** in
  every pair, as on the Apple M4 (#159's 1.8 to 2.0 against 3.0 to 3.1), and
  both builds hold the tick.
- **Main missed fewer ticks here than in the three runs above** (24% to 26%
  against 36% to 43%), and its `setEdges` was about 2 ms lower. Those runs
  drew the straight rows first in the same page, these drew smooth rows
  alone, so compare within one table, not across them.

So on 2026-10-26, on this machine, 10,000 nodes with straight edges and every
node moving hold its 17.9 ms tick, though a retarget frame's CPU work (about
21 ms) would not fit a true 60 Hz one, and smooth edges do not hold it, where the CPU
frame between retargets is about 1.3 ticks of medians. The next step is the
smooth frame's per-frame cost: #159's buffer reuse first, then `advance`, the
second largest step, which no change since 2026-10-23 has targeted, ahead
of `setEdges`'s remaining flattening and walk, which byte-identical output
pins, and ahead of `apply`, which runs on about one frame in 20 to 24.

### Edge velocities written into the frame before's array, not kept (2026-10-26)

The step `tsk_a498d1621d79` named after the AMD reprofile above: smooth
`advance` with every node moving. In Node, with each half of the scene timed
on its own (`createNodeMotion` and `createEdgeMotion` driven as
`createSceneMotion` drives them, the graph of
`packages/render/bench/scene-motion.bench.ts`, 1,000 calls after 200 of
warm-up, `dt` 1/10,000 s so every spring stays in flight), the edge half is
most of it: at 10,000 nodes with smooth edges (39,507 route points in flight)
the node half took 0.5 to 0.8 ms median and the edge half 3.3 to 3.8 (p90
5.9 to 6.7), and with straight edges (26,338 points, one run) 0.6 and 3.1.
Each moving edge built a new velocity array every frame, two numbers per
point.

The change tried: each moving edge keeps the array its last frame replaced and
writes the next frame's velocities into it, swapping it in after the loop as
before, and drops it on arrival. Byte-identical: the previous build and this
one, given the same 12,000 random `resync`, `apply` and `advance` calls over
200 scenes (arrivals, departures, reroutes, point counts changing in flight,
zero, tiny and huge `dt`), return the same frames, coordinate by coordinate,
and throw the same 2,865 errors with the same messages, for both variants
below. In Node the edge half fell to 2.5 to 2.7 ms median with the first
variant and 2.9 with the second (p90 4.0 to 4.6 across both) against 3.3 to
3.8 (5.9 to 6.7) back to back.

On WebGPU it did not carry over. Same machine as the section above (AMD Ryzen 9
9900X, integrated RDNA 2), Google Chrome 156.0.8078.48 on the Windows side,
headed, attached through `windows-chrome.mjs` with no other flags, adapter
`amd` `rdna-2`, not a fallback, `renderer.backend` `webgpu` on every row,
control tick 16.7 ms on every run (17.8 to 17.9 on 2026-10-26; the cause of
either was not traced), DPR 1, viewport 1280 by 720, `fit` (zoom 0.0715),
`--motion=springs --sizes=10000 --edges=smooth --moving=1,0.1 --frames=1200`,
builds swapped through `packages/render/dist/edge-motion.js`, main (`191db5c`)
first in each pair. #159 is still open, so main here is without it. Two rounds of three pairs. The first wrote into an array made with
`new Array(n).fill(0)`, which V8 keeps holey where `push` made it packed;
the second started from `[]` and wrote each index in order, which keeps it
packed. Animated-mode medians in milliseconds, one value per run:

| Build | Moving | `advance` | `advance` p95 | `setEdges` | `apply` | Past one tick |
| --- | --- | --- | --- | --- | --- | --- |
| main | all | 7.2, 7.1, 6.8 | 14.8, 14.8, 14.5 | 11.2, 11.6, 11.9 | 21.5, 25.2, 21.9 | 44.8%, 50.3%, 43.2% |
| holey | all | 9.0, 8.6, 8.5 | 16.5, 13.7, 14.9 | 11.3, 10.8, 11.2 | 23.5, 22.8, 23.3 | 57.1%, 49.3%, 50.8% |
| main | a tenth | 1.0, 1.0, 1.0 | 1.5, 1.5, 1.6 | 3.3, 3.5, 3.6 | 2.9, 2.8, 4.1 | 0%, 0%, 0% |
| holey | a tenth | 1.1, 1.2, 1.2 | 1.5, 1.6, 1.6 | 3.2, 3.5, 3.6 | 2.6, 3.1, 3.1 | 0%, 0%, 0% |
| main | all | 6.8, 7.0, 6.8 | 14.4, 14.5, 14.1 | 11.2, 11.3, 11.0 | 20.6, 20.6, 19.6 | 40.5%, 41.7%, 37.5% |
| packed | all | 8.9, 8.0, 6.5 | 14.0, 12.9, 10.8 | 10.8, 10.6, 11.6 | 22.9, 23.6, 21.7 | 49.1%, 42.3%, 39.6% |
| main | a tenth | 0.9, 1.1, 1.0 | 1.3, 1.5, 1.4 | 3.8, 3.7, 3.6 | 2.0, 2.7, 2.0 | 0%, 0%, 0% |
| packed | a tenth | 1.2, 1.3, 1.0 | 1.6, 1.6, 1.4 | 3.6, 3.6, 3.6 | 3.3, 3.1, 3.0 | 0%, 0%, 0% |

Load average 0.4 to 6.8 in the first round (6.8 before its first run of the
change) and 0.0 to 0.7 in the second, read before each run. The third pair of
the second round was rerun whole after main's page timed out loading.

- **`advance` was slower in Chrome in five of six pairs with every node
  moving**, by 1.5 to 1.8 ms in the first round and by 2.1 and 1.0 in the
  second, whose third pair went the other way by 0.3. Its p95 fell in every
  pair of the second round and in one of three in the first.
- **Ticks missed rose in five of six pairs**: 49% to 57% against 43% to
  50%, then 40% to 49% against 38% to 42%.
- **`apply` was slower in every pair of the second round**, by 2.1 to 3.0 ms
  with every node moving and 0.4 to 1.3 with a tenth, though the change does
  not touch its code; the first round overlapped. One reading is that
  velocity arrays now live across frames and get promoted out of the young
  generation, so collection costs move into whatever step runs next, but no
  trace was taken.
- **Node is not a reliable proxy for this step.** The same build that saved
  about 1 ms of median and 2 of p90 in Node cost about as much in Chrome.

So the change was not kept, and `edge-motion.ts` is unchanged. In Node, the
edge half is still where smooth `advance` spends its time. A next attempt
should be measured in Chrome before Node is trusted, with a trace taken if
`apply` moves again.

### Edge springs stepped without the checked helpers (2026-10-26)

`tsk_a498d1621d79` again, measured in Chrome first this time. #159 is still
waiting on its memory decision, so `advance` went first. A CPU profile of
the all-moving smooth row on main (same machine, browser and flags as the
table below, 600 frames, samples about every 0.5 ms) put about 2.1 s of the 3.4 s
sampled under scene motion's `advance` in the spring helpers: `combineTwo`,
`nextAxisPosition`, `nextAxisVelocity`, `weightedInterpolation` and
`requireFinite`. The edge loop called those four times per route point, and
each call checked every product and partial sum it formed.

The change: edge motion's `advance` does the same sums inline, once per point,
and checks only the four results. A product or partial sum that is not finite
leaves every sum after it not finite, so four finite results are bit for bit
what the helpers return on their direct path. Anything else is stepped again
through the helpers, which keeps their scaled sums and their errors. Over the
random calls below, no point stepped by a finite, non-zero `dt` fell back to
them, because a retarget already refuses a route whose step could overflow;
only frames with a `dt` of 0 or one that settles every spring use them.

Byte-identical: main and this build, given the same 90,000 random `resync`,
`apply` and `advance` calls over 600 scenes (reroutes that keep some points
where they are, departures, unknown ids, routes near `1e308`, signed zeros and
subnormals, `dt` from -1 to `1e300`), return the same frames, coordinate by
coordinate with `Object.is`, and refuse the same 13,219 calls with the same
messages.
The check catches a build that drops the `position === target` case, which
the test suite did not, so a test now pins it.

AMD Ryzen 9 9900X, integrated RDNA 2, Google Chrome 156.0.8078.48 on the
Windows side, headed, attached through `windows-chrome.mjs` with no other
flags, adapter `amd` `rdna-2`, not a fallback, `renderer.backend` `webgpu` on
every row, control tick 16.7 ms on every run, DPR 1, viewport 1280 by 720,
`fit` (zoom 0.0715), `--motion=springs --sizes=10000 --edges=smooth
--moving=1,0.1 --frames=1200`, builds swapped through
`packages/render/dist/edge-motion.js`, main (`0ed3593`) first in each pair.
#159 is still open, so main here is without it. Load average 0.0 to 0.3 before
each run. Animated-mode medians in milliseconds, one value per pair:

| Build | Moving | `advance` | `advance` p95 | `setEdges` | `apply` | Past one tick |
| --- | --- | --- | --- | --- | --- | --- |
| main | all | 6.8, 4.8, 6.6 | 13.3, 8.1, 13.2 | 10.9, 10.8, 11.0 | 19.9, 19.7, 19.6 | 35.0%, 24.9%, 33.7% |
| this | all | 3.5, 3.4, 3.4 | 7.0, 7.1, 6.9 | 10.7, 11.1, 11.6 | 19.9, 19.6, 19.4 | 16.0%, 20.3%, 22.9% |
| main | a tenth | 1.0, 0.9, 1.0 | 1.3, 1.2, 1.3 | 3.1, 3.4, 3.1 | 2.6, 2.6, 2.5 | 0%, 0%, 0% |
| this | a tenth | 0.5, 0.5, 0.7 | 0.7, 0.7, 1.1 | 3.2, 3.1, 3.1 | 1.8, 1.8, 2.5 | 0%, 0.2%, 0% |

A first pair, run while the equivalence check was running in WSL, went the
same way (6.6 against 3.2 ms, 29.8% against 15.3% missed) and was rerun; the
third column is the rerun.

- **`advance` with every node moving fell by 1.4 to 3.3 ms in every pair**, its
  p95 by 1.0 to 6.3, and ticks missed fell in every pair (16% to 23% against
  25% to 35%).
- **With a tenth moving it fell by 0.3 to 0.5 ms**, both builds holding the
  tick.
- `setEdges` and `apply`, which the change does not run, stayed within their
  run-to-run spread, unlike the edge velocities attempt above.

What was left of the all-moving frame between retargets on main without #159
was `setEdges` at 11 ms (paired in the AMD section above: 10.4 to 11.0
without #159, 10.0 to 10.4 with it), and the per-point allocation of the
frame's points, which a caller holding an earlier
frame relies on.

### Edge builds written into the GPU buffers already created, not kept (2026-10-27)

`tsk_9883b17df78b`: with every node moving at 10,000 smooth nodes, each
`setEdges` build got new GPU buffers, about 12.5 MB a frame by the
`--memory` run. Measured first, in Chrome: a CPU profile of the all-moving
smooth row on main (`c70e9f2`, same machine, browser and flags as the table
below, 600 frames, samples about every 0.5 ms) put about 510 ms of the
run in three's `createAttribute`, which creates each buffer mapped and copies
the build into it, during `render`. That is about 0.8 ms over each of about
660 builds (60 warm-up frames and 600 measured). Disposing the old buffers took about 0.02 ms a build. `setEdges`
itself was 7.0 s, of which `tessellateRibbons` was 6.5 s.

The change tried: an edge group kept its geometry once its first draw had
created the buffers, and handed a build that fit them (no larger, and at
least half their vertices) to the same attribute objects, so three wrote it over
the front of the existing buffers with `writeBuffer` rather than creating new
ones. The CPU arrays were the build's own, so it held no more CPU memory and
did not depend on #159. Byte-identical: main and this build, given the same
18,000 random `setEdges`, `setEdgeIntensity` and draw calls over 300 scenes
(two groups, one dashed, one smooth; groups growing, shrinking and emptied,
routes kept, bad colours and points), held the same index, attributes, counts
and draw range after every call and rejected the same 3,141 calls with the
same messages. A stand-in for three that sizes each buffer at its first
upload found no build written past a buffer's end in 42,392 reuses.

It did what it was for: by `--memory`, GPU bytes created per frame of moving
edges fell from 12,502,144 to 83,075 (two sets of buffers created in 301 frames). It
made the frame slower. AMD Ryzen 9 9900X, integrated RDNA 2, Google Chrome
156.0.8078.48 on the Windows side, headed, attached through
`windows-chrome.mjs` with no other flags, adapter `amd` `rdna-2`, not a
fallback, `renderer.backend` `webgpu` on every row, control tick 17.7 ms in
the first run and 16.7 in the rest, DPR 1, viewport 1280 by 720, `fit` (zoom
0.0715), `--motion=springs --sizes=10000 --edges=smooth --moving=1,0.1
--frames=1200`, builds swapped through `packages/render/dist`, main first in
each pair. #159 is still open, so main here is without it. Load average 0.05
to 0.33, read before and after each run. Animated-mode medians in milliseconds,
one value per pair:

| Build | Moving | `setEdges` | `setEdges` p95 | `render` | `render` p95 | Past one tick |
| --- | --- | --- | --- | --- | --- | --- |
| main | all | 10.9, 10.1, 10.3 | 15.5, 14.4, 15.0 | 1.1, 1.0, 1.0 | 1.4, 1.2, 1.2 | 8.0%, 6.3%, 7.2% |
| this | all | 9.8, 10.0, 9.6 | 16.6, 16.8, 16.6 | 2.3, 2.3, 2.3 | 3.0, 3.0, 2.9 | 22.8%, 15.1%, 21.2% |
| main | a tenth | 3.1, 3.0, 3.1 | 5.2, 4.2, 4.9 | 1.3, 1.0, 1.0 | 1.5, 1.2, 1.1 | 0%, 0%, 0.2% |
| this | a tenth | 3.2, 3.0, 3.0 | 4.4, 5.2, 4.9 | 2.6, 2.6, 2.6 | 2.9, 3.0, 2.9 | 0%, 0%, 0% |

- **`render` rose by 1.2 to 1.6 ms in every pair**, with every node moving
  and with a tenth, and ticks missed with every node moving rose in every
  pair (15% to 23% against 6% to 8%).
- `setEdges` medians fell by 0.1 to 1.1 ms with every node moving, but its
  p95 rose, and with a tenth moving it did not move.
- A CPU profile of this build (600 frames, as above) shows why: three's
  `updateAttribute`, which is the `writeBuffer` of each build, took about
  1,415 ms, about 1,330 of it the edge builds once the 81 ms main also spends
  writing other attributes is taken out, where main's `createAttribute` took
  510. Writing a build into a buffer that already exists costs Chrome about
  2.6 times what a new buffer mapped at creation does, for the same bytes,
  and the difference, about 1.25 ms over each of 660 frames, is the rise in
  `render`.

Main's ticks missed here (6% to 8%) are lower than the 16% to 23% the
2026-10-26 section above recorded for the same build on the same machine and
browser. The cause was not traced, so compare only within one table.

So the change was not kept, and `scene-edges.ts` is unchanged.

What is left of the all-moving frame between retargets is still `setEdges`,
and most of it is `tessellateRibbons` (6.5 s of 7.0 in the profile of main),
which every moving route runs on every frame (`tsk_6f01f8911bde`). The garbage its new arrays
leave is #159's, whose memory trade is the maintainer's call.

### With the walk's lengths taken without the `Math.hypot` builtin (2026-10-27)

`tsk_6f01f8911bde`: the tessellation itself, with every node moving. A CPU
profile of the all-moving smooth row on main (`00e6f6c`, same machine,
browser and flags as the table below, 600 frames, 8 s sampled every 0.5 ms
starting 12 s after the page opened) put 3,739 ms under `tessellateRibbons`, and the walk,
`tessellateCentreline`, was its largest part: 1,620 ms, 1,243 of it its own.
The walk takes two `Math.hypot` per point of every moving route's flattened
centreline (the segment's length and the bisector's), every frame. V8 does not
inline `Math.hypot`: each call is a builtin that allocates per call, and the
profile counts its time as the walk's own.

The change: the walk calls a `hypot` written out in `ribbon.ts`, which is V8's
own algorithm at two arguments (scale by the larger magnitude, sum the
squares, take the root, scale back). Over 20,000,324 pairs (random bit
patterns, random scales, and every pair of zeros, subnormals, `MAX_VALUE`,
infinities and `NaN`) it returned the same double as `Math.hypot`, by
`Object.is`, both in Node 22.22.1 and in the Chrome 156 below. Another engine's
`Math.hypot` may round differently in the last bit, as engines already differ
from one another. A test pins it against `Math.hypot` in Node, and fails on a
`Math.sqrt(x * x + y * y)` in its place.

Byte-identical: main's build and this one, given the same 76,000 random
`tessellateRibbons` calls over 1,400 scenes (smooth and polyline, miter limits
from 1 to 100, absolute tolerances, routes kept, added, dropped and reversed
between calls with the previous build and size hint passed on, duplicate,
near-duplicate and hairpin points, coordinates from subnormal to `MAX_VALUE`,
non-finite and non-number coordinates), returned the same bytes in every
array, the same ranges and the same given points, and refused the same 10,368
calls with the same messages. The same check finds 80 differing calls in 4,000
against a build using `Math.sqrt(x * x + y * y)`. In Node, `tessellateRibbons`
on 13,169 smooth routes, every route moving, took 7.1 to 7.7 ms median against
9.8 to 10.1 back to back.

AMD Ryzen 9 9900X, integrated RDNA 2, Google Chrome 156.0.8078.48 on the
Windows side, headed, attached through `windows-chrome.mjs` with no other
flags, adapter `amd` `rdna-2`, not a fallback, `renderer.backend` `webgpu` on
every row, control tick 17.6 to 17.7 ms, DPR 1, viewport 1280 by 720, `fit`
(zoom 0.0715), `--motion=springs --sizes=10000 --edges=smooth --moving=1,0.1
--frames=1200`, builds swapped through `packages/render/dist/ribbon.js`, main
(`00e6f6c`) first in each pair. #159 is still open, so main here is without
it. Load average 0.0 to 0.4, read before and after each run. Animated-mode
medians in milliseconds, one value per pair:

| Build | Moving | `setEdges` | `setEdges` p95 | `render` | `advance` | `apply` | Past one tick |
| --- | --- | --- | --- | --- | --- | --- | --- |
| main | all | 9.7, 10.0, 10.1 | 13.8, 13.0, 13.8 | 1.0, 1.0, 1.0 | 2.5, 2.5, 3.1 | 18.4, 18.4, 18.5 | 4.0%, 3.9%, 4.7% |
| this | all | 8.1, 8.1, 7.8 | 10.1, 10.4, 10.2 | 1.0, 1.0, 1.0 | 2.7, 2.6, 2.6 | 18.0, 18.2, 18.4 | 1.9%, 2.1%, 1.4% |
| main | a tenth | 3.1, 3.1, 3.0 | 4.9, 5.0, 4.8 | 1.0, 1.0, 1.0 | 0.5, 0.5, 0.5 | 2.5, 2.6, 1.8 | 0%, 0%, 0% |
| this | a tenth | 2.8, 2.9, 2.8 | 4.6, 4.7, 4.6 | 1.0, 1.0, 1.0 | 0.5, 0.5, 0.6 | 2.6, 1.8, 2.5 | 0%, 0%, 0% |

`render` p95 was 1.1 on every row.

- **With every node moving, `setEdges` fell by 1.6 to 2.3 ms in every pair**,
  its p95 by 2.6 to 3.7, and ticks missed fell in every pair (1.4% to 2.1%
  against 3.9% to 4.7%).
- **With a tenth moving it fell by 0.2 to 0.3 ms**, both builds holding the
  tick, since only the moving tenth of the routes is walked.
- `render`, `advance` and `apply`, which the change does not run, stayed
  within their run-to-run spread.
- A profile of this build, taken as above, put 1,157 ms under the walk (354 of
  it in `hypot`) and 3,172 under `tessellateRibbons`.

Main's ticks missed here (3.9% to 4.7%) are lower again than in "Edge builds
written into the GPU buffers already created, not kept" above (6% to 8%) on
the same machine and browser. The
cause of the spread between sessions was not traced, so compare only within
one table.

What is left of the all-moving frame between retargets is still `setEdges`
(8 ms), most of it `tessellateRibbons` (3,172 ms in the profile of this
build), then `advance`. Inside the
tessellation the next largest own times are `givenCentreline` (327 ms in the
profile of this build), `rib` (302) and `measureSegments` (284, one more
`Math.hypot` and a power per segment of the cleaned route).

### With the segment lengths taken without the `Math.hypot` builtin (2026-10-27)

`tsk_1cae6f72082e`: the next cost inside the tessellation, with every node
moving. A CPU profile of the all-moving smooth row on main (`e384c68`, same
machine, browser and flags as the table below, 600 frames, 8 s sampled every
0.5 ms starting 12 s after the page opened) put 3,043 ms under
`tessellateRibbons`. Its largest own times after the walk's `hypot` (388 ms)
were `measureSegments` (293), `rib` (292) and `givenCentreline` (278).
`measureSegments` still called the `Math.hypot` builtin once per segment of
every moving route's cleaned centreline, to measure the knot widths and the
mean segment the default tolerance is taken from. `rib` is already a capacity
check and ten typed-array stores.

The change: `measureSegments` calls the `hypot` the walk already uses, V8's own
two-argument algorithm written out in `ribbon.ts` (see the section above). In
the Chrome 156 below it returned the same double as `Math.hypot`, by
`Object.is`, over another 10,000,100 pairs (random bit patterns, differences
of random coordinates at scales from 1e-20 to 1e19, and every pair of zeros,
subnormals, `MAX_VALUE`, infinities and `NaN`). The power that turns a length
into a knot width is unchanged.

Byte-identical: main's build and this one, given the same 140,000 random
`tessellateRibbons` calls over 2,800 scenes in Node 22.22.1 (smooth and
polyline, miter limits from 1 to 100, absolute and default tolerances, routes
kept, moved, added, dropped and reversed between calls with the previous build
and size hint passed on, duplicate, near-duplicate and doubled-back points,
scales from 1e-200 to 1e200, subnormal, `MAX_VALUE`, non-finite and non-number
coordinates), returned the same bytes in every array, the same ranges and the
same given points, and refused the same 38,516 calls with the same messages.
The same check finds 671 differing calls in 4,000 against a build using
`Math.sqrt(dx ** 2 + dy ** 2)` there. In Node, `tessellateRibbons` on the frame
profile's 13,169 three-point smooth routes, every route moving, took 7.51 to
7.87 ms median against 7.74 to 8.10 back to back (600 calls after 200 of
warm-up, three alternating pairs).

AMD Ryzen 9 9900X, integrated RDNA 2, Google Chrome 156.0.8078.48 on the
Windows side, headed, attached through `windows-chrome.mjs` with no other
flags, adapter `amd` `rdna-2`, not a fallback, `renderer.backend` `webgpu` on
every row, control tick 17.6 to 17.7 ms, DPR 1, viewport 1280 by 720, `fit`
(zoom 0.0715), `--motion=springs --sizes=10000 --edges=smooth --moving=1,0.1
--frames=1200`, builds swapped through `packages/render/dist/ribbon.js`, main
(`e384c68`) first in each pair. #159 is still open, so main here is without
it. Load average 0.0 to 1.1, read before and after each run. Six pairs in two
rounds of three; the third run of this build in the first round was cut off
and run again straight after. Animated-mode medians in milliseconds, one value
per pair:

| Build | Moving | `setEdges` | `setEdges` p95 | `render` | `advance` | `apply` | Past one tick |
| --- | --- | --- | --- | --- | --- | --- | --- |
| main | all | 7.9, 8.0, 8.0, 7.7, 8.1, 8.0 | 10.5, 10.0, 10.0, 9.9, 10.2, 9.9 | 1.0 in every pair | 2.6, 2.6, 2.5, 2.4, 2.7, 2.7 | 18.6, 18.1, 18.5, 18.1, 18.5, 18.7 | 3.0%, 1.6%, 2.0%, 1.3%, 1.8%, 1.9% |
| this | all | 7.4, 8.0, 7.8, 7.4, 7.4, 7.4 | 9.7, 10.5, 10.2, 9.4, 9.5, 9.8 | 1.0 in every pair | 2.5, 2.7, 2.6, 2.7, 2.8, 3.0 | 18.3, 19.0, 18.4, 18.0, 18.5, 16.0 | 1.3%, 3.0%, 2.8%, 1.8%, 1.7%, 1.4% |
| main | a tenth | 2.9, 2.8, 2.9, 2.9, 3.0, 2.9 | 4.6, 4.6, 4.8, 4.7, 4.7, 4.7 | 1.0 in every pair | 0.5 in every pair | 2.5, 2.6, 1.8, 1.8, 1.8, 2.5 | 0% in every pair |
| this | a tenth | 2.9, 3.0, 2.9, 3.0, 2.9, 2.8 | 4.6, 4.9, 4.6, 4.9, 4.6, 4.6 | 1.0 in every pair | 0.5 in every pair | 1.8, 1.8, 2.3, 1.8, 1.8, 2.0 | 0%, 0%, 0.1%, 0%, 0%, 0% |

`render` p95 was 1.1 or 1.2 on every row.

- **With every node moving, `setEdges` was lower in five pairs of six** (by
  0.2 to 0.7 ms) and equal in one, and its p95 lower in four and higher in
  two. Ticks missed did not separate (1.3% to 3.0% against 1.3% to 3.0%).
- With a tenth moving the change is not resolved, as expected: only the moving
  tenth of the routes is tessellated, and both builds hold the tick.
- Two pairs of CPU profiles, taken as above, resolve what the frame medians
  barely do: `measureSegments`' own time 85 and 107 ms against main's 294 and
  303, the shared `hypot` 446 and 441 against 352 and 363, and
  `tessellateRibbons` 2,924 and 3,004 ms against 3,125 and 3,169, about 0.4 ms
  over each of the roughly 450 frames in the 8 s sampled.
- `advance` and `apply`, which the change does not run, read 2.5 to 3.0 and
  16.0 to 19.0 ms against main's 2.4 to 2.7 and 18.1 to 18.7. Not traced.

What is left of the all-moving frame between retargets is still `setEdges`
(7.4 ms), most of it `tessellateRibbons`, then `advance`. Inside the
tessellation the largest own times are now the walk and `hypot`, `rib`
(a typed-array store per vertex attribute) and `givenCentreline`, which
iterates `points.entries()` and records every coordinate in a growing
`number[]`. The next change is `tsk_a8956f877616`, chosen from a fresh
profile.

### With a route's given points cleaned in one pass (2026-10-27)

`tsk_a8956f877616`: the next cost inside the tessellation, with every node
moving. A CPU profile of the all-moving smooth row on main (`6e76b4b`, same
machine, browser and flags as the table below, 600 frames, 8 s sampled every
0.5 ms starting 12 s after the page opened) put 2,898 ms under
`tessellateRibbons`. Before the flattening, each moving route's points went
through two passes: `givenCentreline` (281 ms own) iterated
`points.entries()`, checked each coordinate and copied it into a scratch
polyline and into the build's record of given points, then `cleanCentreline`
(155 ms own, counting its second call on the flattened points) copied that
polyline again without the points closer than `MIN_SEGMENT_WORLD` to the one
before.

The change: `cleanGivenCentreline` does both in one index loop, from the
given points straight into the cleaned polyline, with the same checks and
messages at the same indices. No arithmetic changes, so nothing here rests
on an engine's rounding.

Byte-identical for routes whose points are an array, as `RibbonRoute` types
them: main's build and this one, given the same 140,000 random
`tessellateRibbons` calls over 2,800 scenes in Node 22.22.1 (smooth and
polyline, miter limits from 1 to 100, absolute and default tolerances, routes
kept, moved, added, dropped and reversed between calls with the previous build
and size hint passed on, duplicate, near-duplicate and doubled-back points,
scales from 1e-19 to 1e19, subnormal, `MAX_VALUE`, non-finite and non-number
coordinates, `null` and missing points), returned the same bytes in every
array, the same ranges and the same given points, and refused the same 42,732
calls with the same messages. The same check finds 2,812 differing calls in
5,000 against a build that records only the points it keeps.

AMD Ryzen 9 9900X, integrated RDNA 2, Google Chrome 156.0.8078.48 on the
Windows side, headed, attached through `windows-chrome.mjs` with no other
flags, adapter `amd` `rdna-2`, not a fallback, `renderer.backend` `webgpu` on
every row, DPR 1, viewport 1280 by 720, `fit` (zoom 0.0715),
`--motion=springs --sizes=10000 --edges=smooth --moving=1,0.1 --frames=1200`,
builds swapped through `packages/render/dist/ribbon.js`, main (`6e76b4b`)
first in each pair. #159 is still open, so main here is without it. Load
average 0.0 to 0.6, read before and after each run. Six pairs in two rounds of
three; main's run of the sixth pair first timed out waiting for the page to
load and was run again straight after. The control tick read 17.6 to 17.7 ms
in the first five runs and 16.7 from this build's run of the third pair on,
in both builds, so the third pair straddles the change. Animated-mode medians in milliseconds, one value per pair:

| Build | Moving | `setEdges` | `setEdges` p95 | `render` | `advance` | `apply` | Past one tick |
| --- | --- | --- | --- | --- | --- | --- | --- |
| main | all | 7.4, 7.3, 7.6, 7.6, 7.4, 7.2 | 9.5, 9.9, 9.5, 9.6, 9.5, 9.5 | 1.0 in every pair | 2.5, 2.8, 2.5, 2.8, 2.8, 2.8 | 18.4, 15.7, 18.3, 18.8, 19.2, 16.9 | 1.2%, 0.8%, 1.8%, 3.7%, 3.7%, 3.6% |
| this | all | 6.8, 6.9, 7.0, 6.8, 6.7, 6.9 | 9.4, 9.2, 9.5, 9.2, 9.0, 9.4 | 1.0 in every pair | 3.2, 2.7, 2.8, 3.0, 2.7, 3.2 | 18.8, 18.1, 16.6, 16.2, 15.0, 19.8 | 2.4%, 1.4%, 1.6%, 2.6%, 2.2%, 3.4% |
| main | a tenth | 2.8, 2.9, 2.9, 2.9, 3.0, 3.0 | 4.7, 4.6, 4.6, 4.7, 4.8, 5.0 | 1.0 in every pair | 0.5 in every pair | 1.8, 1.9, 2.5, 1.9, 1.7, 1.7 | 0% in every pair |
| this | a tenth | 2.7, 2.9, 3.1, 2.9, 2.8, 2.9 | 4.5, 4.8, 4.7, 5.1, 5.0, 5.0 | 1.0 in every pair | 0.6, 0.5, 0.5, 0.5, 0.5, 0.5 | 1.8, 1.7, 1.8, 1.7, 1.8, 1.6 | 0.1%, 0%, 0%, 0%, 0%, 0% |

`render` p95 was 1.1 or 1.2 on every row.

- **With every node moving, `setEdges` was lower in every pair**, by 0.3 to
  0.8 ms, and its p95 lower in five pairs and equal in one. Ticks missed did
  not separate (lower in four pairs, higher in two).
- With a tenth moving the change is not resolved: only the moving tenth of
  the routes is cleaned, and both builds hold the tick.
- `advance` and `apply`, which the change does not run, read 2.7 to 3.2 and
  15.0 to 19.8 ms against main's 2.5 to 2.8 and 15.7 to 19.2. Not traced.
- One pair of CPU profiles, taken as above: `tessellateRibbons` 2,940 ms
  against main's 3,146, about 0.45 ms over each of the roughly 450 frames
  sampled. The one-pass cleaner's own time was 294 ms against main's
  `givenCentreline` 356 in this pair plus about 65 of `cleanCentreline` on the given
  points. In this build's profile V8 inlined `hypot` and `rib` into the walk
  and `flatToChord` into the flattening, which it had not in main's, so the
  other functions' own times do not compare between the two.

What is left of the all-moving frame between retargets is still `setEdges`
(about 7 ms), most of it `tessellateRibbons`, then `advance`. In this build's
profile the largest own times were the walk with its inlined `hypot` and `rib`
(998 ms), the edge half of `advance` (713), the flattening (529) and
`smoothInto` (509). The next change is `tsk_396330099dfb`, chosen from a
fresh profile.

### Flattened points cleaned as they are made, not kept (2026-10-27)

`tsk_396330099dfb`: the next cost inside the tessellation, with every node
moving. A CPU profile of the all-moving smooth row on main (`419b58c`, same
machine, browser and flags as the table below, 600 frames, 8 s sampled every
0.5 ms starting 12 s after the page opened) put 2,975 ms under
`tessellateRibbons`, with own times of 1,083 ms for the walk (`hypot` and
part of `rib` inlined into it), 550 for the flattening, 450 for `smoothInto`, 235 for
`cleanGivenCentreline` and 132 for `cleanCentreline`, which copied every
flattened point into a second polyline without the ones closer than
`MIN_SEGMENT_WORLD` to the last kept. Outside the tessellation: garbage
collection 817, the edge half of `advance` 750.

The change tried: a `Polyline` subclass whose `push` checks and drops as the
flattening writes, so the flattened points are cleaned without a second pass,
a second buffer or the `route "id" flattened` label built per route. No
arithmetic changed. A first version using private fields and `super.push`
was 1.5 ms slower in Node; the one measured below used plain fields and
wrote the store inline.

Byte-identical: main's build and this one, given the same 140,000 random
`tessellateRibbons` calls over 2,800 scenes in Node 22.22.1 (a generator like
the section above's, plus scales up to `1.79e308` and, in a fifth of the
scenes, points near `MAX_VALUE` among small steps so that flattening
overflows after a dropped point), returned the same bytes, ranges and given
points, and refused the same 48,920 calls with the same messages, 7,028 of
them on a flattened point. The same check finds 6 differing calls against a
build that numbers a flattened point by the points kept rather than pushed,
and 401 against one that drops only exact repeats. In Node, `tessellateRibbons`
on 13,169 three-point smooth routes, every route moving, took 7.88 to 8.12 ms
median against 8.07 to 8.14 back to back, two pairs, which did not decide
it, since Node has not been a reliable proxy for the browser here.

AMD Ryzen 9 9900X, integrated RDNA 2, Google Chrome 156.0.8078.48 on the
Windows side, headed, attached through `windows-chrome.mjs` with no other
flags, adapter `amd` `rdna-2`, not a fallback, `renderer.backend` `webgpu` on
every row, control tick 17.6 to 17.7 ms, DPR 1, viewport 1280 by 720, `fit`
(zoom 0.0715), `--motion=springs --sizes=10000 --edges=smooth --moving=1,0.1
--frames=1200`, builds swapped through `packages/render/dist/ribbon.js`, main
(`419b58c`) first in each pair. #159 is still open, so main here is without
it. Load average 0.0 to 0.6, read before and after each run. Six pairs in two
rounds of three. Animated-mode medians in milliseconds, one value per pair:

| Build | Moving | `setEdges` | `setEdges` p95 | `render` | `advance` | `apply` | Past one tick |
| --- | --- | --- | --- | --- | --- | --- | --- |
| main | all | 7.3, 6.9, 6.8, 7.0, 6.9, 7.0 | 9.8, 9.3, 9.3, 9.4, 9.6, 9.4 | 1.0 in every pair | 2.5, 2.6, 2.6, 2.6, 2.5, 2.7 | 18.2, 18.0, 18.4, 18.3, 18.1, 17.7 | 0.8%, 0.9%, 1.0%, 0.8%, 0.4%, 0.8% |
| this | all | 7.2, 7.0, 7.1, 7.1, 6.9, 7.2 | 9.7, 9.2, 9.3, 9.2, 9.2, 9.6 | 1.0 in every pair | 2.6, 2.7, 2.6, 2.5, 2.5, 2.7 | 17.6, 18.0, 18.2, 18.0, 18.4, 18.1 | 1.0%, 1.8%, 1.8%, 1.6%, 1.4%, 1.2% |
| main | a tenth | 2.9, 2.8, 2.8, 2.9, 2.8, 2.8 | 4.6, 4.7, 4.6, 4.6, 4.6, 4.6 | 1.0 in every pair | 0.6, 0.6, 0.6, 0.5, 0.6, 0.5 | 2.6, 2.5, 2.6, 1.8, 2.5, 1.8 | 0%, 0%, 0%, 0.1%, 0%, 0% |
| this | a tenth | 2.9, 2.8, 2.8, 2.8, 2.8, 2.9 | 4.6, 4.6, 4.6, 4.6, 4.5, 4.6 | 1.0 in every pair | 0.5, 0.6, 0.6, 0.5, 0.5, 0.5 | 1.7, 2.5, 2.6, 2.6, 2.0, 1.8 | 0.1%, 0.1%, 0%, 0.1%, 0%, 0% |

`render` p95 was 1.1 on every row.

- **With every node moving, `setEdges` was not lower**: higher in four pairs,
  lower in one and equal in one. Ticks missed were higher in every pair.
- With a tenth moving the change is not resolved; both builds hold the tick.
- One pair of CPU profiles, taken as above: `tessellateRibbons` 2,935 ms
  against main's 2,894, and garbage collection 861 against 864. In this
  pair V8 inlined neither `hypot` nor `flatToChord` in either build, so the
  own times below are lower than in the profile above and compare only
  within the pair. The second pass was gone (main's `cleanCentreline` 123
  and `push` 96), but the flattening's own time rose to 252 from 157 and the
  cleaning `push` read 148, so the check cost about as much inside the
  subdivision loop as the copy did after it.

Not kept. What is left of the all-moving frame between retargets is still
`setEdges` (about 7 ms), most of it the walk, the flattening and the knot
widths, whose arithmetic byte-identical output pins, then garbage collection
(817 to 864 ms of the 8 s sampled, in the three profiles above) and `advance`. The next
change is `tsk_903f42a19c0b`: attribute that collection to its allocation sites
in Chrome and reduce one that #159's buffer reuse does not already address.

### Allocation by site, and the given record sized from the last build, not kept (2026-10-27)

`tsk_903f42a19c0b`: what the all-moving frame's garbage collection collects,
and where it was allocated. A heap sampling profile
(`HeapProfiler.startSampling`, one sample per 16 KB, counting objects that
minor and major collections reclaimed) and a CPU profile were taken over the
same 8 s window, from a second DevTools client attached to the page through
the relay, starting 12 s after the page opened, on the all-moving smooth row
on main (`2a653da`; machine, browser and flags as in the table below,
`--moving=1 --frames=600`). The window covered about 450 frames. Sampled bytes
per frame, in MiB, by the function that allocated them:

| Site | Per frame | What it is |
| --- | --- | --- |
| edge motion `advance` | 7.5 | a new point object per route point per frame, and each edge's velocity array |
| `smoothInto`, with what V8 inlined into it | 3.2 | not resolved below the function |
| `cleanGivenCentreline` | 2.6 | the build's record of given points, a plain array grown one `push` at a time |
| node motion `advance` and `stepSpring2DBy` | 2.6 | a new spring state, position and velocity per moving node |
| `tessellateRibbons`, own | 1.2 | the ranges, `starts` and each route's label string |
| `tessellateCentreline` | 1.0 | not resolved below the function |
| `setNodes` | 0.8 | |
| the harness's own frame loop | 0.8 | |
| everything else | 2.2 | about 0.8 of it retarget work under `prepareRetarget` |

About 22 MiB a frame in all. The edge group's typed arrays (the
tessellation's, the colours and the intensities), which #159's buffer reuse
addresses, do not appear here: a typed array's contents live in an
`ArrayBuffer` outside V8's heap, which the sampling profile does not count.
Everything in the table is what #159 does not cover. The point objects edge
motion hands out are its public frame, so they are not a change this
renderer can make on its own.

The change tried: the record of given points written into an array as long
as the previous build's (`new Array(n)` and indexed writes, trimmed at the
end), with `starts` the same, so it is allocated once at its length rather
than copied about three times over as it grows. Still a plain array, since a
typed array here was measured raising Node's full collections before (see
`RibbonGiven`). No arithmetic changed.

Byte-identical: main's build and this one, given the same 140,000 random
`tessellateRibbons` calls over 2,800 scenes in Node 22.22.1 (smooth and
polyline, miter limits from 1 to 100, absolute and default tolerances, routes
kept, moved, added, dropped, reversed and duplicated between calls with the
previous build and size hint passed on, repeated, near-repeated and
doubled-back points, scales from 1e-19 to 1e19, `-0`, subnormal, `MAX_VALUE`,
non-finite and non-number coordinates, `null` and missing points), returned the
same bytes in every array, the same ranges and the same given points, holes
included, and refused the same 39,521 calls with the same messages. The same
check finds 2,226 differing calls in 5,000 against a build that does not trim
the record, 1,979 against one that does not trim `starts`, and 3,662 against
one that writes each route's start one place late. In Chrome the site fell
from 2.6 MiB a frame to about 1.3: 0.7 where the array is created and 0.6
where its first double is written, since V8 there converts an array created
for small integers into one for doubles. In Node it fell from 2.8 MiB a build
to 0.8.

AMD Ryzen 9 9900X, integrated RDNA 2, Google Chrome 156.0.8078.48 on the
Windows side, headed, attached through `windows-chrome.mjs` with no other
flags, adapter `amd` `rdna-2`, not a fallback, `renderer.backend` `webgpu` on
every row, DPR 1, viewport 1280 by 720, `fit` (zoom 0.0715),
`--motion=springs --sizes=10000 --edges=smooth --moving=1,0.1 --frames=1200`,
builds swapped through `packages/render/dist/ribbon.js` with the browser
cache cleared before each run, main (`2a653da`) first in each pair. #159 is
still open, so main here is without it. Load average 0.0 to 0.6, read before
and after each run. Six pairs in two rounds of three. Chrome closed its
DevTools connection twice in the second round, each time just after a run
had finished: first between the two runs of the fourth pair, which was then
run again whole on a new Chrome, and then after that fourth pair, so the
fifth and sixth pairs ran on a third. Main's run of the fourth pair first
lost its page and main's run of the sixth first timed out waiting for the
page to load; each was run again straight after. The control tick read 17.8
to 17.9 ms in the first round and 16.7 in the second, in both builds, so the
rounds compare within themselves, not with each other. Animated-mode medians
in milliseconds, one value per pair:

| Build | Moving | `setEdges` | `setEdges` p95 | `render` | `advance` | `apply` | Past one tick |
| --- | --- | --- | --- | --- | --- | --- | --- |
| main | all | 7.1, 7.0, 7.2, 7.7, 7.6, 7.4 | 9.4, 9.3, 9.3, 11.3, 10.8, 10.2 | 1.0, 1.0, 1.0, 1.1, 1.0, 1.0 | 2.5, 2.5, 2.5, 5.7, 3.5, 4.0 | 17.5, 17.1, 17.6, 21.6, 17.9, 17.3 | 0.5%, 0.3%, 1.2%, 15.3%, 4.2%, 4.8% |
| this | all | 7.0, 7.2, 7.3, 8.5, 7.8, 7.8 | 9.2, 9.5, 9.5, 13.5, 10.6, 12.3 | 1.0, 1.0, 1.0, 1.1, 1.0, 1.0 | 3.2, 2.5, 2.7, 5.6, 3.6, 3.6 | 15.8, 16.2, 16.2, 23.6, 20.0, 21.1 | 1.1%, 0.4%, 0.6%, 21.3%, 5.3%, 7.4% |
| main | a tenth | 2.8, 2.8, 2.9, 3.2, 3.0, 3.1 | 4.1, 4.1, 3.9, 5.7, 5.2, 5.4 | 1.0, 1.0, 1.0, 1.1, 1.0, 1.1 | 0.5, 0.5, 0.4, 0.5, 0.7, 0.6 | 2.2, 2.1, 1.7, 1.7, 2.0, 1.9 | 0% in every pair |
| this | a tenth | 2.9, 2.9, 3.0, 3.2, 3.1, 3.0 | 4.2, 4.2, 4.3, 5.9, 5.5, 5.5 | 1.0 in every pair | 0.5, 0.5, 0.5, 0.6, 0.6, 0.6 | 1.8, 1.8, 1.8, 2.8, 1.9, 2.8 | 0.1%, 0%, 0%, 0%, 0%, 0% |

`render` p95 was 1.1 to 1.5 on every row.

- **With every node moving, `setEdges` was not lower**: higher in five pairs
  of six, including all three of the second round, and lower in one. Ticks
  missed were higher in five pairs.
- With a tenth moving both builds hold the tick, and `setEdges` was higher in
  four pairs, equal in one and lower in one, by 0.1 ms, the browser's
  resolution, with its p95 higher in all six.
- One pair of CPU profiles, the two taken with the heap profiles above, about
  ten minutes apart in the first round's conditions: garbage collection
  963 ms of the 8 s sampled against main's 939, and `tessellateRibbons` 3,336
  against 3,249. The change took about 1.3 MiB of the frame's 22 (6%), so
  even a collection whose time followed the bytes would have saved about
  55 ms, which one pair cannot tell from noise; it did not fall.

Not kept. A young generation's collection costs what survives a scavenge
rather than what dies in it, so the bytes allocated may not be the measure
to reduce: the largest site, edge motion's points, is kept for one frame, as
each build is kept for the next to copy from. That is a hypothesis, not a
measurement. The next change is
`tsk_5ca35c49f0fc`: split the all-moving frame's collection into scavenges
and full collections with their times, and price what survives a frame,
before choosing another site to reduce.

### Scavenges, mark-compacts and survivor traffic (2026-10-27)

`tsk_5ca35c49f0fc`, main `7d2001a`, measurement only. A second allocation
reduction was not tried. Chrome's GC trace exposes survivor traffic but does
not attach allocation sites to those bytes, so the earlier suspects remain
hypotheses.

AMD Ryzen 9 9900X, integrated AMD RDNA 2, Windows Google Chrome
156.0.8078.48 reached from WSL2 through `windows-chrome.mjs --headless`.
The adapter probe reported `amd` / `rdna-2`, `isFallbackAdapter: false`,
and the measured row reported `renderer.backend: webgpu`. No WebGL2 row or
software adapter contributes to these numbers. The relay used its standard
background-throttling and sRGB switches, plus `--headless=new`, with no
`DAGR_CHROMIUM_ARGS`. Viewport 1280 by 720, DPR 1, `fit`, zoom 0.0715.
#159 and #162 remained open and were not included. No other Dagr measurement
process was running. Linux load samples surrounding the capture were 4.08
and 3.77; this was not an idle host (other projects were active).

The existing frame runner was copied temporarily and instrumented with two
Playwright exposed functions immediately before and after its animated
`sample`. The first enabled and started `Profiler`, then started `Tracing`
with categories `v8,disabled-by-default-v8.gc`, `ReportEvents`; the second
stopped the CPU profiler, ended tracing and waited for `tracingComplete`.
The frame workload was
`--motion=springs --sizes=10000 --edges=smooth --moving=1 --frames=600`.
Both captures cover the same animated call, including its 60 warmup frames:
660 frames, 10,000 moving nodes, 13,169 moving edges, 24 retargets and zero
settled frames. The CPU profile spans 11.736 s; protocol start/stop ordering
adds a small boundary difference, so these are aligned workload windows,
not identical timestamp boundaries. The still row and control are outside
both captures. The control tick was 16.7 ms. This browser was not restarted
within the capture. No comparison with the earlier headed runs is claimed.

| Collection | Count | Pause time, ms | Pause per animated frame, ms |
| --- | --- | --- | --- |
| Scavenge (`gc: s`) | 361 | 757.167 | 1.147 |
| Mark-compact (`gc: mc`) | 43 | 259.839 | 0.394 |

Counts and pause sums come from the 404 `V8.GCTraceGCNVP` records on the
renderer main thread. As a cross-check, the outer `MinorGC` events have the
same 361 count and sum to 783.196 ms; `MajorGC` has the same 43 count and
sums to 263.894 ms. These scopes differ slightly from the collector's own
pause measurement. Do not add the outer events to their nested scavenger
or finalization events. Main-thread `V8.GCIncrementalMarking` events add
159.566 ms across 17,005 slices, and incremental marking start events total
47.850 ms across 43 starts. Those are additional major-collection work,
not 17,005 full collections. Background marking and sweeping also appear
and are not included in the pause table. The CPU profile attributes
1,426.351 ms of sampled time to `(garbage collector)`. Its sampling and GC
scopes differ from the trace, so the pause sum does not exhaust that number.

For the **scavenges alone**, `promoted` sums to 2,123,421,180 bytes and
`new_space_survived` to 2,218,815,684 bytes. Dividing each by all 660 frames:
**3.068 MiB promoted and 3.206 MiB copied within young space per frame**,
6.274 MiB of survivor traffic in total. This is collection traffic, not
unique bytes retained per frame: an object copied by one scavenge can be
copied again or promoted by another. The mark-compacts separately report
694,765,832 promoted bytes; those are not included in the scavenge price.
No forced collection was inserted into the animated window.

**Attribution remains unmeasured.** The NVP records contain aggregate bytes,
not object identities, ages, retaining paths or allocation stacks. The
previous section's heap sampling counted allocations, including reclaimed
objects, and cannot supply those missing links. Source reading establishes
that edge motion publishes fresh points and velocities each moving frame,
and the renderer holds a previous ribbon build for route copying. It does
not establish what fraction of either survives a particular scavenge, nor
exclude `smoothInto`, node springs or retarget allocations. A useful next
measurement must join young-generation survivors to allocation sites and
retaining paths, with instrumentation overhead disclosed, before changing
either lifetime. No reduction or benefit is claimed from this capture.

Raw trace, CPU profile, frame output, adapter probe, screenshot and the
instrumented runner are attached to the task and PR as the M4.10 GC evidence
bundle. The runner is diagnostic evidence, not a new maintained benchmark
or a change to the performance gate. Survivor site attribution follows in
the next section.

### Survivors by allocation site (2026-10-28)

`tsk_5ca35c49f0fc`, main `f3bd116`, measurement only. The trace above prices
what survives a scavenge but not where it was allocated. Chrome's sampling
heap profiler can drop what a scavenge reclaims: `HeapProfiler.startSampling`
with `includeObjectsCollectedByMinorGC: false` and
`includeObjectsCollectedByMajorGC: true` drops every sampled object that a
scavenge reclaimed and keeps the rest (promoted, reclaimed by a mark-compact,
or still alive when the profile is read), attributed to the function that
allocated it. V8 decides by which collector reclaimed a sample, not by its
age, so an object that survives one scavenge and dies in the next is dropped.
A profile with both set counts all allocation, as in "Allocation by site"
above, and the two side by side say what share of each site a scavenge does
not reclaim.

AMD Ryzen 9 9900X, Google Chrome 156.0.8078.48 on the Windows side, headed,
attached through `windows-chrome.mjs` with no other flags. Windows now lists
an NVIDIA GeForce RTX 4090 beside the integrated AMD Radeon
(`Win32_VideoController`), and Chrome picks the NVIDIA GPU: adapter `nvidia`
`lovelace`, not a fallback, `renderer.backend` `webgpu` on every row. Earlier
rows here name the AMD RDNA 2 adapter, so nothing below is compared with
their frame times. Viewport 1280 by 720, DPR 1, `fit` (zoom 0.0715), control
tick 16.7 ms, `--motion=springs --sizes=10000 --edges=smooth --moving=1
--frames=1200` with `frame-profile.mjs` unchanged. A second DevTools client
attached to the page through the relay sampled at a mean interval of 16 KB
over 13.5 to 16 s of the animated row, from 28 s after the page opened, and
counted the frames in that window with its own `requestAnimationFrame`
counter. Eight runs, the two profiles alternating; the last four also
recorded a `v8` and `disabled-by-default-v8.gc` trace over the same window.
The 1-minute load average was 0.1 to 1.4 at the start of every run; two
other runs, during which other projects' checks pushed it to about 15, are
left out. Sampling slows the frame: 10.7% to 20.3% of ticks missed with the
profiler attached against 4.8% in a run without it, so these are shares and
bytes, not frame times.

Sampled MiB per frame by site, one value per run in run order:

| Site | All allocation | Not reclaimed by a scavenge | Share not reclaimed |
| --- | --- | --- | --- |
| edge motion `advance` | 8.0, 7.9, 8.5, 8.6 | 6.1, 6.1, 6.3, 4.5 | 52% to 80% |
| node motion `advance` with `stepSpring2DBy` | 2.6, 2.9, 3.5, 3.5 | 1.4, 1.4, 1.5, 1.5 | 39% to 58% |
| `cleanGivenCentreline` | 2.8, 2.8, 2.9, 2.9 | 0.8, 0.9, 0.9, 0.8 | 28% to 31% |
| retarget work and other motion | 1.4, 1.4, 1.6, 1.6 | 0.6, 0.6, 0.6, 0.4 | 28% to 45% |
| `tessellateRibbons`, own | 1.2 to 1.3 | 0.5 in every run | 37% to 43% |
| the harness's own frame loop | 0.9 in every run | 0.4, 0.4, 0.4, 0.2 | 20% to 49% |
| `smoothInto` | 3.5, 3.5, 3.6, 3.6 | 0.3, 0.4, 0.3, 0.3 | 7% to 12% |
| `tessellateCentreline` | 1.0 to 1.1 | 0.1 in every run | 7% to 13% |
| `setNodes` | 0.8 in every run | 0.1 in every run | 9% to 15% |
| everything else | 0.6 in every run | 0.1 in every run | |
| in all | 22.8, 23.2, 24.9, 24.9 | 10.3, 10.8, 10.8, 8.5 | |

A share pairs a run of one profile with a run of the other, so it is the
range over every pairing. V8 inlines the node springs into `advance` in some
runs and not in others, so the two are one row; that row's allocation moves
with the inlining (2.6 to 3.5) while what is not reclaimed stays at 1.4 to
1.5, so its share range is wider than its noise.

- **Edge motion's `advance` is most of what a scavenge does not reclaim**:
  53% to 59% of it in every run, and 52% to 80% of what that site allocates.
  It makes a new `{ x, y }` per route point, a new velocity array per moving
  edge and the frame's edge list every frame; the profile attributes by the
  allocating function, so it does not separate them. Node motion is next at
  13% to 17%, then the build's record of given points at 8% to 10%.
- `smoothInto`, `tessellateCentreline` and `setNodes` make arrays that die
  within the frame, and still show 7% to 15%. That is consistent with a
  floor rather than survival: a mark-compact also collects the young
  generation, and the profiler counts what it reclaims there as collected
  by a major collection. Mark-compacts were 15% and 13% of the collections
  in the two traced runs below. Taking 10%, the middle of those sites, as
  every site's floor gives about 2.4 MiB a frame of the 23 to 25 allocated.
- **The profiler's total does not reconcile with the trace.** Over the same
  windows (runs 7 and 9) the scavenges promoted 3.2 and 1.7 MiB a frame and
  copied 3.3 and 2.6 within young space (314 and 334 scavenges, 881 and
  804 ms of pauses), and the mark-compacts (57 and 50, 264 and 244 ms)
  promoted 0.5 and 0.4. With the floor above that accounts for about 6.1
  and 4.5 MiB a frame of the 10.8 and 8.5 the profiler kept, leaving 4 to
  5 MiB a frame unexplained. So take bytes from the trace, and the shares
  from the profiler only as far as that unexplained part is spread across
  sites as the rest is. Run 9, whose scavenges promoted the least, is also
  the one whose edge motion figure fell, from about 6.2 to 4.5, which is
  consistent with the attribution, though its harness and retarget figures
  fell too and it ran at a better frame rate (10.7% of ticks missed), so the
  drop may be run-wide.

What keeps those objects that long is not measured. V8 promotes an object
the second time a scavenge finds it alive. A frame's points and velocities
are read once by the next frame's `advance` and then replaced, and with a
scavenge every 1.5 to 1.9 frames (runs 7 to 10) an object that lives one
frame should mostly die in the young generation; most of these are not
reclaimed there. Finding what retains them, the renderer, the bench harness
or something else, needs their retaining paths from heap snapshots, not
allocation stacks. That is the next change, `tsk_88bfcb651a56`. No reduction
was tried here, and none is claimed.

### Frame-point retainers (2026-10-29)

`tsk_88bfcb651a56`, successor to #172, measurement only. The question above
confuses two lifetimes: how long application references keep a point reachable,
and how long V8 leaves its storage unreclaimed. A heap snapshot forces a full
collection, so it can identify the first but cannot measure the second.

`edge-lifetime.mjs` serves an instrumented copy of the built edge-motion module
through Playwright routes, leaving the build and renderer source untouched.
It weakly samples the points array, its first `{ x, y }`, and the velocity
array of four moving edges (`e0-123`, `e0-124`, `e5000-5123`, `e9800-9923`).
Each cohort is checked once, after 1, 2, 4, 8 or 16 advances, and its result
is frozen before snapshotting. The runner then takes two snapshots with at
least four animation callbacks between them, while the all-moving row keeps
running. Labels belong to the WeakRefs, never to the targets. The snapshot
reader follows strong edges from the root, excluding weak edges and DevTools
shortcuts; its output includes object IDs and complete paths.

Reproduce from the root after the server, Chrome relay and build described
above are ready:

```sh
DAGR_CDP=http://127.0.0.1:9445 node bench/browser/edge-lifetime.mjs /tmp/edge-life
node bench/browser/edge-lifetime-snapshot.mjs /tmp/edge-life/snapshot-1.heapsnapshot
node bench/browser/edge-lifetime-snapshot.mjs /tmp/edge-life/snapshot-2.heapsnapshot
```

The runner refuses a 1-minute load of 1.5 or higher and a fallback adapter,
and verifies `renderer.backend === 'webgpu'`. It records machine/adapter,
pre-snapshot cohorts, a GC trace with advance-boundary marks, and snapshots
in the output directory. These are diagnostic runs, never timing comparisons.
WeakRef construction keeps each sampled target alive until that JavaScript
job ends, and dereferencing does the same in the checking job. Checking once
avoids repeatedly extending its lifetime, but the probe still changes GC
behaviour. Interpret its survival counts as instrumented observations, not
as the uninstrumented allocation site's survival percentage.

AMD Ryzen 9 9900X, WSL2 driving Windows Google Chrome 156.0.8078.48,
headless, NVIDIA RTX 4090 (`nvidia`, `lovelace`, not a fallback), WebGPU,
1280 by 720, DPR 1, fit zoom 0.071464. Flags were the relay's standard
background-throttling and sRGB switches plus `--headless=new`, with no extra
V8 flags in the main run. 10,000 smooth nodes, all 13,169 edges moving,
springs, 60 warmup plus 600 measured frames per row. Load was 1.35 at the
start of the default-flag run (the initial exploratory run started at 1.44).
This is the NVIDIA adapter, not the AMD adapter of older measurements.

**The strong retainer is scene motion's current edge entry, for one frame.**
In the default run's first snapshot, 1,764 labelled WeakRefs existed; exactly
12 still had targets: three targets for each of the four sampled edges,
all allocated by advance 326. The second snapshot, 21 advances later, had
1,848 labelled WeakRefs and exactly 12 targets, all from advance 347. None
of the first snapshot's targets remained. For `e0-123`, the first points
array was object ID 294837, held by entry 294829 in map 1413483. Its path
was:

```text
animation callback tick
  -> work -> source.next -> motion
  -> scene motion closure's edges
  -> edge motion closure's entries (Map)
  -> entry.points -> Array -> element 0 -> { x, y }
```

The velocity array follows the same path through `entry.velocities`. The
second snapshot keeps the same entries map, with newly allocated targets.
The full output includes the native animation callback and closure context
edges before this abbreviated path. These snapshots examine the boundaries
between callbacks, not temporary stack roots during an advance. Neither
snapshot finds an older sampled point or array through the renderer, edge
group, scene motion, or harness.
The renderer's reuse record holds numeric coordinates, not these objects.

The default run's one-shot weak observations, before either snapshot:

| Age in advances | Points arrays present | First points present | Velocity arrays present |
| --- | --- | --- | --- |
| 1 | 112/112 | 112/112 | 112/112 |
| 2 | 106/112 | 106/112 | 104/112 |
| 4 | 102/108 | 102/108 | 101/108 |
| 8 | 76/104 | 76/104 | 75/104 |
| 16 | 28/96 | 28/96 | 28/96 |

The age-16 targets still present had passed 8 to 10 completed scavenges
since the end of the advance that replaced them, counted from the trace's
advance marks and the observations' timestamps. This is storage still
present, not proof of an application retaining path. The snapshots' full
collections remove every older sampled cohort. The initial exploratory run
also removed all older cohorts at its snapshot, but its weak survival counts
were different (38/96 points arrays and 10/96 velocity arrays present at age
16), another reason not to turn these probes into a site-wide percentage.

**The long tail belongs to V8's allocation/collection behaviour, not a found
multi-frame application reference.** The default trace contains 386
`MinorGC` and 59 `MajorGC` events over both rows and the snapshot interval,
and 259 `V8.GCPretenuringFeedback` events. These include transitions to
`tenure`, so the previous section's assumption that every object must first
survive two scavenges before reaching old space is insufficient. Pretenuring
can allocate directly into old space; see V8's
[pretenuring implementation](https://chromium.googlesource.com/v8/v8/+/refs/heads/13.3.250/src/heap/pretenuring-handler.cc).
The trace does not identify the edge allocation site in those feedback
events. It therefore does not prove which edge objects are pretenured,
promoted, or left for a later major collection, nor does a weak probe prove
the uninstrumented objects' ages.

A diagnostic launch requested
`--js-flags=--no-allocation-site-pretenuring`, at load 1.48. Its trace still
contained 312 pretenuring feedback events, so this did not establish a
pretenuring-disabled control and is not used as a causal comparison. Its
two snapshots likewise retained only their current sampled cohorts, advances
327 and 348. No performance result is inferred from that launch. Why the flag
did not apply is in "Where the frame points are allocated".

To check the snapshot result without WeakRef handling, repeat the runner with
`--tags`. It puts a string `__dagrLifetime` label directly on the sampled
targets and creates no WeakRefs. A string on a target does not root that
target. This run started at load 1.45 on the same default-flag adapter and
plan. Its snapshots contained exactly 12 labels each, all from advances 323
and 350 respectively, with the same entries-map paths and no older tagged
targets. Tagging changes the sampled objects' shapes, so this remains a
small diagnostic sample, not an uninstrumented performance measurement.

No bounded byte-identical renderer change follows: the live points are the
next spring step's input, the current velocity arrays never leave edge
motion, and there is no older application reference here to clear. Reusing
point objects would change the immutable frame contract, while changing V8
flags is not a library fix. No implementation or paired frame-time result
is claimed. The next useful experiment is allocation policy and GC timing
at this site, with a verified collector control or allocation-space evidence,
rather than another search for a renderer retaining chain
(`tsk_807e8c3ab020`). The complete paths, traces and snapshots are not
committed; PR #186 lists where they were posted.

### Where the frame points are allocated (2026-10-30)

`tsk_807e8c3ab020`, main `8f7334e`, measurement only. The section above left
open whether edge motion's per-frame objects reach old space by pretenuring or
by promotion. V8 answers that directly: `%InYoungGeneration` under
`--allow-natives-syntax` says which generation an object is in.
`edge-space.mjs` serves an instrumented copy of the built edge-motion module,
as `edge-lifetime.mjs` does. Once each moving edge is stepped, it asks that of
the edge's new points array, first `{ x, y }` and velocity array, and of the
ones they replace (the previous advance's, or a retarget's). At the end of the
advance it asks it of the frame's edge list and first edge record. V8 promotes
an object the second time a scavenge finds it alive, and no advance in these
runs had two scavenges, so a new object found in old space was allocated
there. The one exception is a mark-compact during the advance, which promotes
every live young object: every advance with an old edge list had one, and it
shows as the edge list and one edge's objects old together, 0 to 2 times per
100 advances in every run.

Reproduce from the root after the server and build described above are ready,
closing the relay between the two launches:

```sh
DAGR_JS_FLAGS='--allow-natives-syntax' node bench/browser/windows-chrome.mjs --headless
DAGR_CDP=http://127.0.0.1:9445 node bench/browser/edge-space.mjs /tmp/edge-space
# the control
DAGR_JS_FLAGS='--allow-natives-syntax --no-allocation-site-pretenuring' node bench/browser/windows-chrome.mjs --headless
DAGR_CDP=http://127.0.0.1:9445 node bench/browser/edge-space.mjs /tmp/edge-space-control
```

The runner refuses a 1-minute load of 1.5 or higher, a renderer without
natives syntax, and a fallback adapter, and verifies `renderer.backend ===
'webgpu'`. It writes the per-advance counts, a GC trace with advance marks,
the adapter and the trace's count of pretenuring events to the output
directory; a control must count none. The check is a runtime call per object,
about 79,000 an advance, so these runs price GC work, not frame times.

**Why the earlier control failed.** A headless Chrome started on 2026-10-29 at
17:58 was still running on the relay's profile, so every later launch was
handed to it and its flags were dropped; its `chrome://version` command line
had no `--js-flags`. The relay checks only the mode. Once it was closed, the
flags reached the renderer. The relay also splits `DAGR_CHROMIUM_ARGS` on
spaces, so it now takes `DAGR_JS_FLAGS` as one value.

AMD Ryzen 9 9900X, WSL2 driving Windows Google Chrome 156.0.8078.48 (V8
15.6.75.19), headless, NVIDIA RTX 4090 (`nvidia`, `lovelace`, not a fallback),
`renderer.backend` `webgpu`, 1280 by 720, DPR 1, fit zoom 0.071464. Flags were
the relay's standard switches, `--headless=new` and
`--js-flags=--allow-natives-syntax`, plus `--no-allocation-site-pretenuring`
in the control. `--motion=springs --sizes=10000 --edges=smooth --moving=1`, 60
warmup and 1,200 measured frames, 13,169 moving edges, 44 retargets. Four
default runs (the first an exploratory one without the previous-advance
counts), then three controls, serially, each starting at a 1-minute load of
0.06 to 0.65.

**The sites are pretenured for a phase of variable length, then not.** In
every default run, from advance 5, each advance's points arrays, first points
and velocity arrays (13,168 or 13,169 of 13,169) and its first edge record
were allocated in old space, apart from single advances in default 3 (55, with
2 old and no reset event, and the one after the reset below). That phase ended
at advance 63, 277, 637 and 1,068 in the four runs. Each end is a mark-compact
after which V8's `V8.GCEvaluateOldSpaceLocalPretenuring` reports an
old-generation survival rate of 9.4% to 9.95%, under its 10% threshold, and
`reset_allocation_sites: true`: the old generation had filled with dead
pretenured frame objects (about 250 MB before the collection, 25 MB after). In
the 1,068 run an earlier reset at advance 915 did not hold: the sites tenured
again within two advances. After the last reset, no run allocated an edge
frame object in old space outside the mark-compact cases above, over 192 to
1,197 advances.

| Run | Pretenured until advance | Replaced objects old when stepped, after the reset: points arrays, first points, velocity arrays |
| --- | --- | --- |
| default 1 (exploratory) | 63 | not counted |
| default 2 | 277 | 1.7%, 4.9%, 1.7% |
| default 3 | 1,068 | 2.2%, 5.2%, 4.2% |
| default 4 | 637 | 1.9%, 5.1%, 1.9% |
| control 1 to 3 | never | 1.8% to 2.0%, 5.3% to 5.4%, 1.8% to 2.0% |

**The control is verified, not assumed.** All three control traces contain no
`V8.GCPretenuringFeedback`, `V8.GCPretenuringSummary` or
`V8.GCEvaluateOldSpaceLocalPretenuring` event at all (the default traces have
335 to 583), and no control advance allocated an edge frame object in old
space outside the mark-compact cases.

Outside pretenuring, then, edge motion's frame objects die young: 98% of a
frame's points arrays are still young when the next advance replaces them, in
default runs after the reset and in the controls alike. The 52% to 80% of the
site that "Survivors by allocation site" found not reclaimed by a scavenge is
consistent with a pretenured phase, since an object allocated in old space is
never reclaimed by one; that run did not record its phase, and one spanning
both would give a range too. The 2026-10-27 trace (AMD adapter,
uninstrumented), at 0.55 scavenges per frame and 6.5 mark-compacts per 100
frames, is closer to this section's pretenured phase than to its later one.

GC work per advance by phase, from the `MinorGC` and `MajorGC` trace events
(the collectors' outer scopes, slightly longer than their NVP pauses), over
measured advances only, for defaults 2 to 4. Default 1's pretenured phase had
only three measured advances; after its reset it ran 0.77 scavenges (1.24 ms)
and 2.0 mark-compacts per 100 (0.17 ms) per advance.

| Phase | Scavenges per advance | Scavenge ms per advance | Mark-compacts per 100 advances | Mark-compact ms per advance |
| --- | --- | --- | --- | --- |
| default, pretenured | 0.52 to 0.53 | 0.99 to 1.01 | 8.2 to 8.9 | 0.45 to 0.50 |
| default, after the reset | 0.81 to 0.83 | 1.28 to 1.33 | 1.6 to 1.8 | 0.14 to 0.15 |
| control | 0.92 to 0.93 | 1.59 to 1.61 | 1.8 to 2.0 | 0.15 to 0.17 |

Pretenuring trades scavenges for mark-compacts at about the same pause per
advance (1.44 to 1.50 ms against 1.43 to 1.47), and turning it off costs more
(1.75 to 1.78), consistent with the flag also stopping other sites being
pretenured (the default traces' last summaries keep three or four tenured
sites after the reset). These are instrumented runs, and wall time per advance
sat at the 16.7 ms tick, 16.8 to 17.4 ms, in every phase.

No bounded byte-identical renderer change follows. When the sites are
pretenured is V8's policy, decided by run-to-run collection timing, and
neither phase is cheaper to collect. Fewer collections need fewer frame
objects, which is the immutable frame contract's question, not a lifetime fix.
For measurement, a frame profile's all-moving row can sit in either phase, or
cross between them, by chance; the M4.10 results matrix across edge styles,
motion and DPR (`tsk_ad4b7ce0d93b`) should account for that. The traces,
counts and adapter records are not committed; this run's PR lists where they
were posted.

## Results matrix at 10,000 nodes (M4.10, 2026-10-30)

`tsk_ad4b7ce0d93b`. The M4.10 sections above each changed one thing and
measured the rows it touched. This section measures every 10,000-node row
the M4.10 claim covers in one place, on one build and one GPU, so one table
says which rows hold the tick. Main `0796238`, nothing changed.

```
node bench/browser/windows-chrome.mjs              # headed, left running
DAGR_CDP=http://127.0.0.1:9445 node bench/browser/frame-profile.mjs \
  --motion=springs --sizes=10000 --edges=straight,smooth --moving=1,0.1 --frames=1200 --dpr=1   # then --dpr=2
```

The WSL2 machine [above](#from-wsl2-through-the-windows-sides-chrome) (AMD
Ryzen 9 9900X), driving Google Chrome 156.0.8078.48 on the Windows side,
headed, no flags beyond the helper's. Since 2026-10-28 Chrome there picks the
machine's discrete GPU rather than the integrated Radeon that section
describes. The adapter, probed at run time, was `nvidia` `lovelace`, not a
fallback (the `--gpu` runs below, with developer features on, also report
`NVIDIA GeForce RTX 4090`, device `0x2684`), and `renderer.backend` was
`webgpu` on every row of every run.
Viewport 1280 by 720 at DPR 1 and 2, `fit` (zoom 0.0715), 13,169 edges, 60
warm-up and 1,200 measured frames per mode. The control's tick was 16.7 ms
in every run, a 60 Hz frame. Three runs at each DPR, DPR 1 and 2 alternating,
one at a time, load average 0.0 to 1.2 at the start of each (read with
`uptime`).

Each row's `still` mode draws the same scene without motion, and each run
measured it twice (before the all-moving and the tenth-moving modes); both
are folded into the still rows. Times are animated-mode medians in
milliseconds, a range over the three runs; `apply` is the median over
retarget frames, every 500 ms.

| DPR | Edges | Motion | Interval p95 | Past one tick | `apply` | `advance` | `setNodes` | `setEdges` | `render` | Holds the tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | straight | still | 16.9 to 18.1 | 0% to 0.1% | | | | | 0.2 | yes |
| 1 | straight | all moving | 16.9 to 18.1 | 0%, 0.2%, 0% | 12.8 to 13.3 | 2.2 to 2.4 | 1.1 | 1.2 to 1.3 | 0.4 | yes |
| 1 | straight | a tenth | 16.9 to 18.1 | 0%, 0%, 0% | 1.2 to 1.3 | 0.5 | 1.0 to 1.1 | 0.8 to 0.9 | 0.4 | yes |
| 1 | smooth | still | 16.9 to 18.1 | 0% | | | | | 0.2 | yes |
| 1 | smooth | all moving | 17.0 to 33.2 | 4.3%, 5.1%, 3.9% | 17.6 to 18.6 | 3.8 to 4.2 | 1.3 | 7.5 to 9.0 | 1.0 | **no** |
| 1 | smooth | a tenth | 16.9 to 18.1 | 0.1%, 0%, 0% | 1.7 to 2.0 | 0.5 to 0.7 | 1.2 | 2.8 to 3.0 | 1.0 to 1.1 | yes |
| 2 | straight | still | 16.9 | 0% to 0.2% | | | | | 0.2 | yes |
| 2 | straight | all moving | 16.9 | 0%, 0%, 0% | 12.5 to 13.1 | 2.4 to 2.6 | 1.1 to 1.2 | 1.2 to 1.3 | 0.4 to 0.5 | yes |
| 2 | straight | a tenth | 16.9 | 0%, 0%, 0% | 1.1 to 1.3 | 0.5 | 1.0 to 1.1 | 0.8 to 0.9 | 0.4 | yes |
| 2 | smooth | still | 16.9 | 0% to 0.2% | | | | | 0.2 | yes |
| 2 | smooth | all moving | 33.4 to 33.5 | 9.3%, 7.4%, 7.8% | 18.7 to 22.5 | 4.1 to 4.8 | 1.3 | 8.6 to 8.8 | 1.0 | **no** |
| 2 | smooth | a tenth | 16.9 | 0%, 0%, 0% | 1.8 to 1.9 | 0.5 to 0.6 | 1.1 to 1.2 | 2.9 to 3.0 | 1.0 | yes |

`input` was 0.4 to 0.6 ms on every animated row. The interval median was
16.7 ms on every row of runs 2 and 3. Run 1 at DPR 1, the first after Chrome
started, paced every row, still ones included, at a median of 17.7 to 18.0
ms against its own 16.7 ms control; no later run did, and the cause was not
traced. The still and calm rows' occasional 0.1% to 0.2% is one or two
intervals in 1,200, the longest 67 to 283 ms, at least as often in still
modes as in moving ones.

**GPU time per frame**, from `--gpu` with the relay started with
`DAGR_CHROMIUM_ARGS=--enable-webgpu-developer-features`, one run at each DPR
straight after the three above. The runner exits non-zero on these runs,
because the raw timestamps were still rounded to 1,024 ns, and adding
`--disable-dawn-features=timestamp_quantization` did not change that (a
1,000-node check, same result). Each relaunch followed a check that no
Chrome was left on the relay's profile, and the first flag was read back from
the running browser's command line, so neither was the stale-profile failure
described above. A microsecond grain is far below the readings here, so they
are published with that caveat; the next attempt to clear it should start
from those two flag sets on this adapter ([made on
2026-12-01](#timestamp-steps-and-the-webgl2-timer-query-on-the-nvidia-rtx-4090-2026-12-01)). Medians /
95th percentiles of the frame's passes summed, in milliseconds:

| DPR | Edges | Still | All moving | A tenth moving |
| --- | --- | --- | --- | --- |
| 1 | straight | 0.18 to 0.19 / 0.21 to 0.99 | 0.16 / 0.18 | 0.15 / 0.16 |
| 1 | smooth | 0.58 to 1.35 / 1.42 to 1.46 | 0.53 / 0.59 | 0.60 / 0.64 |
| 2 | straight | 1.36 to 2.42 / 2.21 to 2.46 | 1.45 / 1.48 | 1.42 / 1.44 |
| 2 | smooth | 1.65 to 2.79 / 2.82 to 2.84 | 0.51 / 1.52 | 0.54 / 1.53 |

Still modes read higher than moving ones on the same scene, and in the moving
modes smooth reads lower than straight at DPR 2, which fits the GPU clocking
down when the frame leaves it idle rather than the work changing; not traced.
Either way the GPU frame is under 3 ms of the 16.7 ms tick at the median and
95th percentile on every row, and at most 5.7 ms. With timestamp queries on, the
smooth all-moving rows missed 12% (DPR 1) and 9% (DPR 2) of ticks.

- **Every row holds the tick but one: smooth edges with every node moving.**
  It misses 3.9% to 5.1% of ticks at DPR 1 and 7.4% to 9.3% at DPR 2, with
  an interval p95 of two ticks at DPR 2. The frame between retargets spends
  14.5 to 16.5 ms of medians on the CPU, summed per run (`setEdges` 7.5 to
  9.0, `advance` 3.8 to 4.8, the rest about 3), inside the tick at the median and past it in
  the tail, and a retarget frame adds 17.6 to 22.5 ms of `apply`. So the
  M4.10 goal is not met for smooth edges, all moving, and stays as stated.
- **Where ticks are missed, the frame is CPU-bound.** DPR 2 quadruples the
  pixels and adds about 1.3 ms of GPU time with straight edges, and the
  smooth all-moving row misses about twice as many ticks at DPR 2, where its
  CPU steps between retargets sum to 15.7 to 16.5 ms against 14.5 to 15.8 at
  DPR 1, mostly `advance` and `setEdges`; `apply` rose too. The other rows
  hold the tick at both ratios.
- **Straight edges with every node moving hold the tick**, though a retarget
  frame's CPU work, 12.5 to 13.3 ms of `apply` plus 5.3 to 6.1 for the rest
  of the frame, exceeds one 16.7 ms tick. Intervals past one tick stayed at
  the still rows' rate (0.2% at most), so retarget frames did not show as
  missed ticks; how the late frame is absorbed was not traced.
- **The moving rows can sit in either of V8's phases** for edge motion's
  allocation sites (see ["Where the frame points are
  allocated"](#where-the-frame-points-are-allocated-2026-10-30) above). A
  frame profile cannot tell which, so the ranges above are three runs'
  spread with the phase unknown, not a measurement of either phase.

**Hit testing is not in these rows.** The node GPU pick was priced in
`2983c87` (#179) on the AMD RDNA 2 adapter this machine used then: 0.1 to
0.2 ms of CPU per pick, with ticks missed not separated from runs without
picks (see ["What a pick costs a frame"](#what-a-pick-costs-a-frame-m48b));
it was not re-measured on this adapter. Rebuilding the CPU node index every
animated frame cost 1.5 to 1.6 ms there. Edge hit testing was priced
separately (see ["What an edge hit costs a
frame"](#what-an-edge-hit-costs-a-frame-m48b)), not in these rows. Not
covered by this matrix: sizes below 10,000, a zoom other than `fit`, rich
nodes, the WebGL2 fallback, and unrounded GPU timestamps on this adapter. A
second machine is [below](#the-same-matrix-on-an-apple-m4-2026-10-31).

### The same matrix on an Apple M4 (2026-10-31)

`tsk_ad4b7ce0d93b`, the matrix's second machine. The same 10,000-node rows as
[above](#results-matrix-at-10000-nodes-m410-2026-10-30), on main `85ee77a`,
nothing changed.

```
python3 -m http.server 8733 --bind 127.0.0.1    # from the repo root
DAGR_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
DAGR_CHROMIUM_ARGS=--enable-webgpu-developer-features \
node bench/browser/frame-profile.mjs \
  --motion=springs --sizes=10000 --edges=straight,smooth --moving=1,0.1 --frames=1200 --dpr=1   # then --dpr=2
```

An Apple M4 Mac mini (10 cores, 16 GB, macOS 26.6.2), Google Chrome
156.0.8078.76, headed and launched by the script with
`--enable-webgpu-developer-features` on every run, where the NVIDIA timing
runs had it only for `--gpu` (in earlier runs on this machine, headless
Chrome paced the control at 33.3 ms, which fails the runner's tick check;
not repeated here). The adapter, probed at run time, was `apple` `metal-3`
(`Apple M4`), not a fallback, and `renderer.backend` was `webgpu` on every
row of every run. Viewport 1280 by
720, `fit` (zoom 0.0715), 13,169 edges, 60 warm-up and 1,200 measured frames
per mode, control tick 16.7 ms in every run. Three runs at each DPR, DPR 1
and 2 alternating, one at a time, load average 3.2 to 3.8 at the start of
the five runs where it was read (with `uptime`), against the NVIDIA runs'
0.0 to 1.2; that background load was not controlled or traced. Columns as
above.

| DPR | Edges | Motion | Interval p95 | Past one tick | `apply` | `advance` | `setNodes` | `setEdges` | `render` | Holds the tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | straight | still | 18.6 to 18.7 | 0% to 0.2% | | | | | 0.3 to 0.4 | yes |
| 1 | straight | all moving | 18.5 to 18.6 | 0%, 0%, 0% | 7.1 to 11.1 | 1.1 to 1.7 | 1.1 to 1.2 | 0.9 | 0.3 | yes |
| 1 | straight | a tenth | 18.6 | 0%, 0%, 0.1% | 0.8 to 1.0 | 0.3 to 0.4 | 1.2 | 0.8 | 0.3 | yes |
| 1 | smooth | still | 18.6 to 18.7 | 0% to 0.3% | | | | | 0.3 to 0.4 | yes |
| 1 | smooth | all moving | 18.5 to 18.6 | 0.3%, 0.1%, 0.8% | 13.4 to 14.4 | 1.6 to 2.3 | 1.2 to 1.3 | 6.1 to 7.2 | 0.7 | **no**, barely |
| 1 | smooth | a tenth | 18.5 to 18.6 | 0%, 0%, 0% | 1.4 to 1.5 | 0.5 to 0.6 | 1.2 | 2.6 to 2.7 | 0.7 | yes |
| 2 | straight | still | 18.6 to 18.7 | 0% to 0.1% | | | | | 0.4 | yes |
| 2 | straight | all moving | 18.5 to 18.6 | 0%, 0%, 0% | 10.2 to 10.7 | 1.4 to 1.6 | 1.2 | 0.9 to 1.5 | 0.3 | yes |
| 2 | straight | a tenth | 18.6 | 0%, 0%, 0% | 0.9 to 1.0 | 0.3 | 1.2 | 0.8 | 0.3 | yes |
| 2 | smooth | still | 18.6 to 18.7 | 0% to 0.4% | | | | | 0.3 to 0.4 | yes |
| 2 | smooth | all moving | 18.5 to 18.6 | 0.3%, 0.5%, 0.3% | 13.5 to 13.7 | 1.6 to 1.9 | 1.2 to 1.3 | 6.3 to 7.3 | 0.7 | **no**, barely |
| 2 | smooth | a tenth | 18.4 to 18.5 | 0%, 0%, 0% | 1.3 to 1.5 | 0.4 to 0.5 | 1.2 | 2.9 to 3.2 | 0.7 to 0.8 | yes |

`input` was 0.4 to 0.8 ms on every animated row and the interval median was
16.7 ms on every row of every run. This Chrome's interval p95 sits at 18.6
to 18.7 ms in the control too, so where the NVIDIA machine reads 16.9 (apart
from its first DPR 1 run) the p95 here reads about 1.7 ms higher, the still
rows included; it is not a missed-tick signal.

**GPU time per frame**, from `--gpu` with the same launch, one run at each
DPR straight after the three above. The runner accepted both: the
timestamps' grain was 1 ns, so on this adapter the developer flag alone
clears the rounding that it did not clear on the NVIDIA one. Medians / 95th
percentiles of the frame's passes summed, in milliseconds:

| DPR | Edges | Still | All moving | A tenth moving |
| --- | --- | --- | --- | --- |
| 1 | straight | 0.50 / 0.51 | 0.52 / 0.53 | 0.51 / 0.52 |
| 1 | smooth | 0.86 / 0.87 | 0.97 / 0.99 | 0.87 / 1.31 |
| 2 | straight | 1.20 / 1.22 | 1.23 / 1.59 | 1.21 / 1.24 |
| 2 | smooth | 1.51 to 1.52 / 1.53 to 1.54 | 1.57 / 1.61 | 1.52 / 1.95 |

The GPU frame is under 2 ms of the tick at the median and 95th percentile on
every row, and at most 2.1 ms. Unlike the NVIDIA adapter's, still modes do not
read higher than moving ones here.

- **Every row holds the tick but smooth edges with every node moving, which
  barely misses it.** That row misses 0.1% to 0.8% of ticks, where the still
  modes on the same scene miss 0% to 0.4%; in four of six runs the moving
  mode missed more than the still mode measured just before it. Every run
  of that row had an interval of two ticks (33.2 to 35.3 ms); still modes
  reached that in some runs but not all. Against the NVIDIA machine's 3.9%
  to 9.3%, it is the same row failing by much less.
- **The CPU frame between retargets is shorter here.** For smooth edges with
  every node moving, `setEdges` is 6.1 to 7.3 ms and `advance` 1.6 to 2.3,
  against 7.5 to 9.0 and 3.8 to 4.8 on the NVIDIA machine. A retarget frame
  still adds 13.4 to 14.4 ms of `apply`, so that frame's CPU work exceeds one
  tick on this machine too; how many of the 42 (once 43) retarget frames
  per mode became the missed ticks was not traced.
- **DPR 2 changes little.** It adds about 0.7 ms of GPU time, and each CPU
  step's range overlaps DPR 1's or sits within 0.6 ms of it; the smooth
  all-moving row missed 0.3% to 0.5% at DPR 2 against 0.1% to 0.8% at DPR 1.
- **V8's allocation phases** (see ["Where the frame points are
  allocated"](#where-the-frame-points-are-allocated-2026-10-30) above) apply
  here as there: the ranges are three runs' spread with the phase unknown.

Hit testing is not in these rows either. Still not covered by the matrix:
sizes below 10,000, a zoom other than `fit`, rich nodes, the WebGL2 fallback,
and unrounded GPU timestamps on the NVIDIA adapter.

### The same matrix in WebKit on the Apple M4 (2026-12-22)

The 10,000-node rows [above](#the-same-matrix-on-an-apple-m4-2026-10-31) in
WebKit, with Chrome runs taken between them, on main `5698563` plus the
runner's `--browser=webkit`.

```
python3 -m http.server 8733 --bind 127.0.0.1    # from the repo root
node bench/browser/frame-profile.mjs --browser=webkit \
  --motion=springs --sizes=10000 --edges=straight,smooth --moving=1,0.1 --frames=300 --dpr=1   # then --dpr=2
DAGR_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
node bench/browser/frame-profile.mjs \
  --motion=springs --sizes=10000 --edges=straight,smooth --moving=1,0.1 --frames=300 --dpr=1
```

The same Mac mini, now on macOS 27.2.1. Playwright 1.66.1's WebKit 27.2, headed
(a desktop WebKit, not Safari on a phone), adapter `apple`, and Google Chrome
159.0.8154.113, headed with no flags, adapter `apple` `metal-3`; neither a
fallback, `renderer.backend` `webgpu` on every row of every run. Viewport 1280
by 720, `fit` (zoom 0.0715), 13,169 edges, 60 warm-up and 300 measured frames
per mode. Three rounds of WebKit at DPR 1, WebKit at DPR 2 and Chrome at DPR 1,
one run at a time, load average 1.9 to 3.4 at the start of each. The control's
tick was 17 ms in WebKit and 16.7 in Chrome, both a 60 Hz frame.

WebKit's clock steps in whole milliseconds here, so its step times are good to
about 1 ms and the small ones say little. With 300 frames, one missed tick is
0.3%, where the runs above had 1,200. Times are each mode's medians in
milliseconds, a range over the three runs.

| Browser | DPR | Edges | Motion | Interval p95 | Past one tick | `apply` | `advance` | `setNodes` | `setEdges` | `render` | Holds the tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| WebKit | 1 | straight | still | 18 | 0% to 0.7% | | | | | 0 to 1 | yes |
| WebKit | 1 | straight | all moving | 18 to 19 | 0%, 0%, 0% | 10 to 11 | 2 | 1 | 2 | 0 | yes |
| WebKit | 1 | straight | a tenth | 18 to 19 | 0%, 0%, 0% | 1 to 2 | 1 | 2 | 2 | 1 | yes |
| WebKit | 1 | smooth | still | 18 | 0% | | | | | 1 | yes |
| WebKit | 1 | smooth | all moving | 18 to 19 | 3.3%, 3.3%, 3.3% | 17 to 18 | 3 | 1 | 5 | 2 | **no** |
| WebKit | 1 | smooth | a tenth | 17 to 18 | 0%, 0%, 0% | 2 | 1 | 1 | 2 | 2 | yes |
| WebKit | 2 | straight | still | 18 | 0% to 0.3% | | | | | 1 | yes |
| WebKit | 2 | straight | all moving | 18 to 19 | 0%, 0.3%, 0% | 10 to 11 | 2 | 1 | 2 | 0 to 1 | yes |
| WebKit | 2 | straight | a tenth | 18 | 0%, 0%, 0% | 2 | 1 | 2 | 2 | 1 | yes |
| WebKit | 2 | smooth | still | 18 | 0% | | | | | 1 | yes |
| WebKit | 2 | smooth | all moving | 18 | 3.3%, 3.3%, 3.3% | 17 to 18 | 3 to 4 | 1 | 5 to 6 | 2 | **no** |
| WebKit | 2 | smooth | a tenth | 17 to 18 | 0%, 0%, 0% | 2 | 1 | 1 | 2 | 2 | yes |
| Chrome | 1 | straight | still | 18.0 to 18.2 | 0% to 1.3% | | | | | 0.6 to 0.7 | yes |
| Chrome | 1 | straight | all moving | 16.8 | 0%, 0%, 0% | 7.8 to 9.5 | 1.8 to 1.9 | 1.5 to 1.7 | 1.0 to 1.1 | 0.3 to 0.4 | yes |
| Chrome | 1 | straight | a tenth | 16.8 to 16.9 | 0%, 0%, 0% | 1.3 to 1.4 | 0.5 to 0.8 | 1.9 to 2.0 | 0.9 to 1.1 | 0.5 | yes |
| Chrome | 1 | smooth | still | 18.0 to 18.2 | 0% | | | | | 0.5 to 0.7 | yes |
| Chrome | 1 | smooth | all moving | 16.8 to 16.9 | 0%, 0%, 0% | 11.6 to 12.9 | 1.8 to 3.1 | 1.2 to 1.3 | 6.7 to 7.5 | 0.6 | yes, in 300 frames |
| Chrome | 1 | smooth | a tenth | 16.8 | 0%, 0%, 0% | 1.4 | 0.4 to 0.6 | 1.3 to 1.4 | 2.3 to 2.4 | 1.0 | yes |

- **The same row fails in WebKit as elsewhere, and every other row holds the
  tick.** Smooth edges with every node moving missed 10 of 300 ticks in each
  of six runs, by one tick (the longest interval was 32 to 35 ms).
- **The misses match the retargets.** A 300-frame mode retargets every 500 ms,
  about ten times, and `apply` alone takes 17 to 18 ms on that row in WebKit,
  a whole tick, against 11.6 to 12.9 in Chrome. The match is by count: which
  frames missed was not traced. The steps between retargets sum to about 12
  to 14 ms, inside the tick.
- **Chrome's clean smooth row is not a pass of the M4.10 goal.** 900 frames
  cannot rule out the 0.1% to 0.8% the 1,200-frame runs above measured there.
- **DPR 2 changes nothing visible in WebKit**: the same rows hold and the same
  row misses by the same share.

Not covered: WebKit's GPU time and memory (see `--gpu` and `--memory`
[above](#frame-profile-on-webgpu-m410a)), sizes below 10,000, zoom 1, rich
nodes, and Safari itself.

### With an edge retarget's intermediates reused (2026-12-22)

The WebKit row [above](#the-same-matrix-in-webkit-on-the-apple-m4-2026-12-22)
that misses the tick spends it in a retarget's `apply`. Timed in a page
stepping one frame per `requestAnimationFrame`, about 17 of 24 ms was the edge
half in WebKit. Each rerouted edge allocated its two parameter lists, their
merge and the sampled positions, velocities and targets, then copied the last
three when a point was dropped, and measured every segment twice through the
`Math.hypot` builtin.

The change: those lists are written into arrays kept between edges, so an edge
allocates only the three it keeps, and the lengths come from the `hypot` that
`ribbon.ts` already writes out.

Frames are byte-identical in Node: the same sha256 as main over 1,236,772
points from 60 scenes of random removals, additions, reroutes and resyncs,
19,418 `alignRoutes` results, and the messages of 801 refused calls, with
repeated points, zero-length routes and overflowing ones among them.

The same Apple M4 Mac mini, macOS 27.2.1, `--motion=springs --sizes=10000
--edges=smooth --moving=1 --dpr=1`, `fit`, headed, `renderer.backend` `webgpu`,
adapter `apple` (`metal-3` in Chrome), not a fallback. WebKit 27.2 with
`--frames=300` (12 or 13 retargets a run, warm-up included), Chrome
159.0.8154.113 with `--frames=1200` (42 retargets). Builds swapped through
`packages/render/dist/edge-motion.js` in the order main, this, this, main,
main, this, one run at a time, load average 1.6 to 2.7. The three runs of each
build:

| Browser | Build | `apply` median, ms | Past one tick | Longest interval, ms |
| --- | --- | --- | --- | --- |
| WebKit | main `4154fd9` | 17, 17, 17 | 3.3%, 3.3%, 3.3% | 35, 36, 35 |
| WebKit | this one | 10, 10, 10 | 1%, 1%, 0% | 26, 26, 24 |
| Chrome | main `4154fd9` | 12.0, 11.7, 11.6 | 0%, 0%, 0% | 18.8, 19.3, 18.7 |
| Chrome | this one | 7.5, 7.7, 7.7 | 0%, 0%, 0% | 18.7, 18.6, 18.6 |

- **WebKit misses fewer ticks, not none.** Six of 900 frames ran long against
  30, and none reached two ticks.
- **Chrome held every tick with either build**, 3,600 frames each at DPR 1, so
  there the change shows only as a shorter `apply`.

Not measured: DPR 2, straight edges, a tenth moving, rich nodes, the WebGL2
fallback, and the NVIDIA and AMD machines, whose smooth all-moving rows miss
more ticks than this one's.

### With a node retarget's entries carried to the commit (2026-12-22)

The node half of a retarget's `apply` wrote each moved node into its plan's map
and a second map of transitions, and looked its id up in the scene's entries
three times. The plan now carries the entry and whether it moves, as the edge
half's has since [2026-10-22](#with-an-edge-retargets-sampled-points-shared-2026-10-22),
so there is one map and one lookup in the entries.

Frames are byte-identical in Node: the same sha256 as main over 815,988 node
positions from 400 scenes of random removals, additions, moves and resyncs,
and the messages of 22,218 refused calls, with ids named twice, revivals and
overflowing targets among them.

The machine, browsers, flags and row of the section above, against main
`87a0d66`, builds swapped through `packages/render/dist/motion.js` in the order
main, this, this, main, main, this, one run at a time, load average 1.7 to 2.4:

| Browser | Build | `apply` median, ms | Past one tick | Longest interval, ms |
| --- | --- | --- | --- | --- |
| WebKit | main `87a0d66` | 9, 9, 9 | 0.3%, 0.3%, 0% | 27, 27, 25 |
| WebKit | this one | 9, 9, 9 | 0%, 0%, 0% | 25, 24, 24 |
| Chrome | main `87a0d66` | 7.7, 7.6, 7.7 | 0%, 0%, 0% | 20.1, 18.6, 18.7 |
| Chrome | this one | 6.9, 7.0, 6.9 | 0%, 0.1%, 0% | 18.6, 33.2, 18.6 |

- **Chrome's `apply` is about 0.7 ms shorter in every run.** One of its 3,600
  frames took two ticks (33.2 ms) with this build and none did with main, too
  few to separate.
- **WebKit's does not separate here**, where its clock steps in whole
  milliseconds. In a page that steps both halves once per
  `requestAnimationFrame` and draws nothing, the node half's mean over ten
  retargets was 5.3 to 5.9 ms against 7.5 to 7.9, four runs per build.
- **Neither build's missed ticks say anything new**: two of WebKit's 900 frames
  against none.

Tried and dropped: keeping each intent on its entry, so that no map is filled at
all. It took the same page's node half to 4.3 to 4.8 ms against 4.7 to 5.4 for
a build like this one, not enough for a second way to track a plan.

Not measured: what the section above lists.

### Both retarget changes at DPR 2 (2026-12-22)

The two sections above measured DPR 1. The same machine, browsers and row
(`--motion=springs --sizes=10000 --edges=smooth --moving=1`, `fit`, headed,
`renderer.backend` `webgpu`, not a fallback) at `--dpr=2`, on main `6d5190a`,
which has both. WebKit with `--frames=300`, Chrome with `--frames=1200`, three
runs each, one at a time, load average 2.0 to 2.3 (WebKit's are the main runs
of the second table below). "Before" is this row in the
[WebKit](#the-same-matrix-in-webkit-on-the-apple-m4-2026-12-22) and
[Chrome](#the-same-matrix-on-an-apple-m4-2026-10-31) matrices:

| Browser | `apply` before, ms | `apply` now, ms | Past one tick before | Past one tick now | Longest interval now, ms |
| --- | --- | --- | --- | --- | --- |
| WebKit 27.2 | 17 to 18 | 9, 9, 9 | 3.3%, 3.3%, 3.3% | 0%, 0%, 0.3% | 23, 24, 27 |
| Chrome 159 | 13.5 to 13.7 | 7.6, 7.5, 7.1 | 0.3%, 0.5%, 0.3% | 0%, 0%, 0% | 18.7, 19.0, 18.7 |

- **Chrome held every tick at DPR 2**, 3,600 frames and 126 retargets. The
  earlier Chrome runs were on Chrome 156, macOS 26.6.2 and main `85ee77a`, at a
  higher load, so these two changes may not account for all of the difference.
- **WebKit still ran one frame of 900 long**, by less than a tick.

Tried and dropped: checking and copying a rerouted edge's points in one pass
instead of three. Frames and error messages were identical, and a page that
only steps the motion once per `requestAnimationFrame` gave the edge half 12.1
to 13.3 ms against 13.2 to 13.9 in WebKit. The profile did not show it. Three
alternating runs per build, medians of `apply` in milliseconds:

| Browser | DPR | Frames | main `6d5190a` | One pass |
| --- | --- | --- | --- | --- |
| WebKit | 1 | 300 | 9, 9, 9 | 9, 8, 9 |
| WebKit | 2 | 300 | 9, 9, 9 | 9, 9, 9 |
| Chrome | 2 | 600 | 6.6, 8.0, 6.7 | 8.3, 8.4, 6.4 |

Not measured: the NVIDIA and AMD machines.

### Rich nodes with their placement labels built on failure (2026-12-23)

The [rich-node rows](#rich-nodes-at-10000-on-the-apple-m4-2026-11-14) with
smooth edges and every node moving, not run since the two retarget changes
above and never in WebKit.

The change: an animated frame places every moving node once per tier, 20,000
placements here, and each built five field labels for errors that almost never
happen, and spread two objects to leave out a gate. The labels are
now built only when a number is refused, and a placement carries both gates,
the missing one at its documented default. In Node, 656,100 placements, valid
and not, were accepted or refused as on main, with the same messages.

The same Apple M4 Mac mini, macOS 27.2.1, `--motion=springs --sizes=10000
--edges=smooth --moving=1 --nodes=rich`, headed, `renderer.backend` `webgpu`,
adapter `apple` (`metal-3` in Chrome), not a fallback. Chrome 159.0.8154.113
with `--frames=1200`, WebKit 27.2 with `--frames=600`, one run at a time, load
average 1.8 to 5.5, not controlled. At `--zoom=1 --dpr=1`, builds swapped
through `packages/render/dist` in the order main, this, this, main, main, this,
main being `adee5f7`:

| Browser | Build | `richNodes` median, ms | Past one tick | Longest interval, ms |
| --- | --- | --- | --- | --- |
| Chrome | main | 1.1, 1.1, 1.1 | 3.7%, 0.2%, 0.3% | 50.0, 33.4, 33.4 |
| Chrome | this one | 0.8, 0.8, 0.8 | 0.2%, 0.1%, 0.5% | 33.3, 32.7, 34.6 |
| WebKit | main | 2, 3, 2 | 2.2%, 6.3%, 1.8% | 32, 44, 30 |
| WebKit | this one | 2, 1, 1 | 3%, 1%, 0.8% | 30, 29, 29 |

The other cells, three runs each of this build only:

| Browser | Zoom | DPR | `apply` median, ms | Past one tick | Longest interval, ms |
| --- | --- | --- | --- | --- | --- |
| Chrome | fit | 1 | 8.6, 6.2, 6.1 | 3.6%, 0.2%, 0.1% | 50.4, 33.3, 33.4 |
| Chrome | 1 | 2 | 6.9, 8.4, 9.7 | 2%, 3.2%, 1.3% | 65.1, 35.6, 34.7 |
| WebKit | fit | 1 | 9, 11, 9 | 0.8%, 4.5%, 0.5% | 27, 36, 26 |
| WebKit | 1 | 2 | 10, 10, 11 | 2.8%, 3.5%, 4.8% | 32, 36, 36 |

- **The tier step is about 0.3 ms a frame shorter in Chrome**, in every run.
  WebKit's clock steps in whole milliseconds, so its difference is not a
  measure of size.
- **The missed ticks do not separate the builds.** Their ranges overlap in both
  browsers.
- **This row still misses the tick, in both browsers and every cell.** The still
  modes missed 0% to 0.2%.
- **Most Chrome runs at zoom 1 and DPR 1 miss less than in November, and DPR 2
  does not.** Five of six DPR 1 runs over both builds missed 0.1% to 0.5%,
  against 1.6% to 3.3% then, on Chrome 157. DPR 2 missed 1.3% to 3.2%, against
  1.3% to 3.6%.
- **Runs of one build in one cell differ by more than the builds do.** Chrome's
  3.7% run at zoom 1 and 3.6% run at `fit` had longest `setEdges` calls of 30.8
  and 20.1 ms, against 12.6 to 15.3 in the other runs at DPR 1. Not traced.

Not measured: `fit` at DPR 2, main in the second table's cells, straight edges,
the WebGL2 fallback, and the NVIDIA and AMD machines.

### What moves the rich-node row between runs (2026-12-23)

The section above left untraced why runs of one build differ. In Chrome, other
work on the machine is enough to do it. The runner now reports `busyCores` for each row,
except under `--memory`: the cores in use on average while the row ran, the browser's own included, from the
operating system's CPU times. It describes the machine the runner is on, so
through `DAGR_CDP` from WSL2 it does not see the Windows side.

The same Apple M4 (4 performance and 6 efficiency cores), browsers and row, at
`--zoom=1 --dpr=1 --frames=600`, headed, `renderer.backend` `webgpu`, not a
fallback adapter, on main `7f48ccc`. Beside it ran 0, 2 or 4 Node processes,
each spinning in a loop, counted before and after every run. Three rounds, each
going through the three loads in both browsers:

| Browser | Busy processes | `busyCores` | Past one tick | `apply` median, ms |
| --- | --- | --- | --- | --- |
| Chrome | 0 | 1.4, 1.3, 2.1 | 0.3%, 0.3%, 0.3% | 7.1, 6.6, 6.9 |
| Chrome | 2 | 3.3, 3.2, 3.3 | 1.3%, 0.8%, 0.8% | 6.9, 6.8, 6.8 |
| Chrome | 4 | 5.4, 5.4, 5.4 | 4.2%, 3.5%, 4.2% | 7.6, 7.8, 9.3 |
| WebKit | 0 | 1.2, 1.2, 1.3 | 2%, 2.2%, 2% | 9, 9, 9 |
| WebKit | 2 | 3.4, 3, 2.9 | 3.2%, 3.2%, 3.2% | 10, 10, 10 |
| WebKit | 4 | 5.1, 4.9, 5 | 3.2%, 3.2%, 3.2% | 10, 10, 10 |

- **Chrome's spread is reproduced by load.** Beside four busy processes it
  misses as much as the two outlying runs above, 3.7% and 3.6% (the second at
  `fit`), and its longest `setEdges` calls grow as theirs did: 19.7 to 27.5 ms,
  against 11.2 to 12.2 with nothing beside it. Whether those two runs were
  contended is not known, since nothing recorded it.
- **On a quiet machine Chrome nearly holds this row.** Eight more runs of 1,200
  frames with nothing beside them missed 0% to 0.2%, in a scratch copy of the
  page that also kept every frame's timings and shortened the still mode.
- **Load does not explain WebKit's worst runs.** It stops at 3.2%, 19 of 600
  frames and about one per retarget by count, below the 4.5% to 6.3% seen
  above, and misses 2% with nothing beside it.
- **A retarget frame is over budget even on a quiet machine.** In those eight
  Chrome runs its work took 19.3 to 20.0 ms at the median, against 10.4 to 11.1
  over all frames. Chrome usually still presents on time.
- **Load average does not show any of this.** The quiet runs ended at 2.4 to
  3.7 and the runs beside two processes at 2.9 to 3.4, since it lags.

Compare runs of this row only at similar `busyCores`. Not measured: other rows
and zooms, DPR 2, and which part of a contended frame grows.

### An edge's step allocated at its own size (2026-12-23)

Each frame, `advance` built two arrays per moving edge by pushing onto `[]`.
V8 reserves at least 17 slots on the first push, and a route here has a few points. It
now copies the edge's current arrays for their length and overwrites them. In
Node, 400 frames with 14 retargets gave the same ribbon geometry as main in
each of the ten frames compared.

The same Apple M4, row, zoom and DPR as above, headed, `renderer.backend`
`webgpu`, not a fallback adapter, Chrome 159 and WebKit 27.2, main `7d1207b`.
Taken in a scratch copy of the page that kept every frame's timings and cut the
still mode to 10 frames, 700 animated frames and 23 retargets a run, one run at
a time in the order this, main, main, this, this, main. `busyCores` was 1.4 to
2.0. Means rather than medians, since WebKit's clock steps in whole
milliseconds:

| Browser | Build | `advance`, no retarget, ms | All work, no retarget, ms | All work, retarget, ms | Past one tick |
| --- | --- | --- | --- | --- | --- |
| Chrome | main | 1.90, 2.11, 1.90 | 11.2, 11.5, 11.4 | 20.6, 22.1, 20.8 | 0, 1, 1 of 700 |
| Chrome | this one | 1.67, 1.77, 1.71 | 11.0, 11.3, 11.1 | 20.1, 20.4, 21.8 | 0, 0, 2 of 700 |
| WebKit | main | 2.84, 2.89, 2.79 | 13.8, 14.0, 13.8 | 24.1, 24.3, 24.3 | 9, 10, 11 of 700 |
| WebKit | this one | 2.34, 2.30, 2.43 | 13.3, 13.3, 13.4 | 23.4, 23.4, 23.8 | 1, 4, 8 of 700 |

- **`advance` is about 0.5 ms shorter in WebKit and 0.2 ms in Chrome**, in every
  run.
- **WebKit missed fewer ticks in each of the three runs.** Its own runs still
  differ by up to 7 of 700. Chrome's do not separate the builds.
- **A retarget frame is still over budget in both browsers**, so this row stays
  open.

Tried and dropped: sizing the arrays a retarget builds the same way. In Node
it took `apply` from 11.0 to 13.1 ms down to 9.0 to 9.7. In the browsers it did
not hold: two Chrome runs read 0.1 to 0.3 ms slower at the median, and one
WebKit run 0.3 to 0.5 ms faster on average. The
[next section](#where-a-retarget-frames-extra-time-goes-2026-12-24) does it by
slicing the scratch arrays instead, and keeps it.

Not measured: other rows and zooms, DPR 2, and the NVIDIA and AMD machines.

### Where a retarget frame's extra time goes (2026-12-24)

On a retarget frame Chrome's `advance` takes about twice what it takes on
others, for the same springs. The section above left that untraced. **It is one
V8 scavenge.** What `apply` allocates brings the collection forward, so it lands
inside `advance` instead of after it.

The same Apple M4, row, zoom, DPR and scratch page as above, headed,
`renderer.backend` `webgpu`, not a fallback adapter, Chrome 159 and WebKit 27.2,
main `f03e168`, 700 animated frames and 23 retargets a run. Collections are
Chrome's `MinorGC` and `MajorGC` trace events on the page's main thread, so
every Chrome run here but the one timed by phase had tracing on. Three runs of main, `busyCores` 1.7 to 1.8, means in milliseconds:

| Frame | `advance` | Collection inside it | `advance` without it | Collection, whole frame | All work |
| --- | --- | --- | --- | --- | --- |
| Retarget | 3.08, 3.94, 3.93 | 1.71, 2.25, 2.22 | 1.37, 1.69, 1.71 | 3.07, 2.25, 2.22 | 20.6, 20.7, 20.7 |
| The one after | 3.00, 4.00, 3.93 | 1.43, 2.20, 2.12 | 1.57, 1.80, 1.81 | 2.03, 2.51, 2.42 | 11.9, 13.0, 13.0 |
| Any other | 1.74, 1.65, 1.69 | 0.26, 0.02, 0.03 | 1.48, 1.63, 1.66 | 1.14, 1.46, 1.41 | 11.0, 11.0, 11.1 |

- **Making scavenges rarer nearly removes it on the retarget frame.** One run
  with `--js-flags="--min-semi-space-size=64 --max-semi-space-size=64"` read
  1.65 ms there and 1.48 on others. The frame after still read 2.83, with 0.75
  of it collection; the rest of that is not traced.
- **The collection is not what puts the frame over budget.** In that run a
  retarget frame still took 18.7 ms of work.
- WebKit has no such jump: 2.2 to 2.4 ms on retarget frames, 2.3 on others.

One run per browser with `apply` timed by phase, means in milliseconds:

| Browser | `apply` | Nodes | Edges, checked and copied | Edges, matched to the new route | Edges, installed |
| --- | --- | --- | --- | --- | --- |
| Chrome | 6.8 | 1.3 | 1.4 | 3.0 | 1.0 |
| WebKit | 9.0 | 1.1 | 2.0 | 5.2 | 0.7 |

Matching an edge's points to its new route is the largest phase in both. It
pushed the three arrays it returns onto `[]`. It now compacts them in the shared
scratch arrays and slices them to size. In Node, 3,000 frames of random reroutes
gave the same points as main. Runs alternated between the builds, means in
milliseconds:

| Browser | Build | `apply` | All work, retarget frame | Past one tick |
| --- | --- | --- | --- | --- |
| WebKit | main | 9.17, 8.96 | 23.8, 23.7 | 7, 5 of 700 |
| WebKit | this one | 8.35, 8.39 | 22.7, 23.0 | 0, 5 of 700 |
| Chrome | main | 7.12, 6.63, 6.65 | 20.6, 20.7, 20.7 | 0, 1, 1 of 700 |
| Chrome | this one | 6.39, 6.50 | 20.0, 20.2 | 0, 1 of 700 |

- **`apply` is 0.6 to 0.8 ms shorter in WebKit.**
- **Chrome is about level.** Its mean is lower, but its median is 6.2 ms in both
  runs of this build against 6.9, 6.0 and 6.1 on main, and its collections take
  as long.
- Missed ticks do not separate the builds in either browser.
- A retarget frame is still over budget in both, so this row stays open.

Tried and dropped: stepping velocities into a second array kept per edge rather
than a new one. One Chrome run read 2.23 ms for `advance` on ordinary frames
against 1.59 on main.

Not measured: other rows and zooms, DPR 2, and the NVIDIA and AMD machines.

### An edge matched to its new route in one walk (2026-12-24)

A retarget merges the arc-length parameters of an edge's current points and its
new route, then reads both at each one. The merge knows which route's vertex
each parameter is, but sampling searched for that again once per route, and
choosing which points to keep searched a third time. One walk now does the merge
and both reads. In Node, 200,000 aligned pairs of routes, 36,000 frames of
random reroutes and 232,500 reroutes at coordinates near overflow gave the same
points and the same errors as main.

The same Apple M4, row, zoom, DPR and scratch page as above, headed,
`renderer.backend` `webgpu`, not a fallback adapter, Chrome 159 and WebKit 27.2,
main `5e91cb6`, 700 animated frames and 23 retargets a run, no tracing,
one run at a time with the order reversed in the last pair. `busyCores` was 1.4
to 1.8; a fourth WebKit pair is left out because its main run read 2.5. Means in
milliseconds, in pairs:

| Browser | Build | `apply` | All work, retarget frame |
| --- | --- | --- | --- |
| WebKit | main | 8.22, 8.22, 8.17 | 22.5, 22.4, 22.7 |
| WebKit | this one | 7.39, 7.39, 7.39 | 21.5, 21.4, 21.6 |
| Chrome | main | 6.50, 7.29 | 19.8, 21.3 |
| Chrome | this one | 6.39, 6.33 | 19.8, 20.1 |

- **`apply` is 0.8 ms shorter in WebKit**, in every pair.
- **Chrome is level.** Its first pair is within 0.1 ms, and the second's gap is
  main's own spread.
- Missed ticks do not separate the builds.
- A retarget frame is still over budget in both, so this row stays open.

Not measured: other rows and zooms, DPR 2, and the NVIDIA and AMD machines.

### A new route checked and copied in one walk (2026-12-24)

`apply` timed by phase again, after the one walk above. The same Apple M4, row,
zoom, DPR and scratch page, headed, `renderer.backend` `webgpu`, not a fallback
adapter, Chrome 159 and WebKit 27.2, main `d5c1969`, 700 animated frames and 23
retargets a run, one run at a time. Main, five runs in WebKit and three in
Chrome, the range of their means in milliseconds:

| Browser | `apply` | Nodes | Edges, checked and copied | Edges, matched to the new route | Edges, installed |
| --- | --- | --- | --- | --- | --- |
| WebKit | 7.4 to 7.7 | 1.1 to 1.4 | 2.0 to 2.2 | 3.7 to 3.9 | 0.4 to 0.6 |
| Chrome | 6.5 to 7.3 | 1.2 to 1.3 | 1.4 to 1.7 | 3.0 to 3.2 | 0.8 to 1.2 |

Matching is still the largest. The next, checking and copying, walked each new
route three times: once for its coordinates, once for its length, once to copy
it. It now walks it once, and walks it again only to name what is wrong with it.
In Node, 36,000 frames of random reroutes and 232,500 reroutes at coordinates
near overflow gave the same points and the same errors as main. That phase went
to 1.57 and 1.65 ms in WebKit, and 1.17 in Chrome's one run. Untimed by phase,
in pairs, the order reversed in the second, `busyCores` 1.5 to 1.9:

| Browser | Build | `apply` | All work, retarget frame |
| --- | --- | --- | --- |
| WebKit | main | 7.61, 7.35, 7.22 | 22.5, 22.9, 23.1 |
| WebKit | this one | 7.17, 7.00, 7.04 | 21.7, 22.0, 22.0 |
| Chrome | main | 6.43, 6.48, 6.51 | 20.2, 20.3, 20.4 |
| Chrome | this one | 7.07, 6.67, 6.40 | 20.8, 20.4, 20.5 |

- **`apply` is 0.2 to 0.4 ms shorter in WebKit**, in every pair.
- **Chrome is level.** Three more runs of this build read 6.50, 6.27 and 6.57.
- Missed ticks do not separate the builds.
- A retarget frame is still over budget in both, so this row stays open.

**The walk does not call `hypot`, because the versions that did slowed every
frame in some Chrome runs.** `setEdges` shares that function, and no version
changed `setEdges`.
Its mean on frames with no retarget, one number per Chrome run:

| Walk | `setEdges`, ms |
| --- | --- |
| main | 5.70, 5.75, 5.79, 5.67, 5.68, 5.82, 5.76, 5.81, 5.86 |
| `hypot`, the first point measured against itself | 6.26, 6.40, 6.40, 6.34 |
| `hypot`, from the second point | 5.62, 5.61, 6.18, 5.79, 5.86 |
| this one, no `hypot` | 5.78, 5.80, 5.97, 5.90, 5.89, 5.86, 5.90 |

Why is not traced. The `hypot` builds, all but the 5.62, also held the change
below, which does not call it.

Tried and dropped: skipping the arithmetic that decides whether a point can be
dropped, for points that never can. Matching read 3.30 ms against 3.65 in one
WebKit pair and 3.74 against 3.65 in another.

Not measured: other rows and zooms, DPR 2, and the NVIDIA and AMD machines.

### A moved node planned without a `Map` (2026-12-24)

A retarget's node plan put every move into a `Map` keyed by id, to catch an id
the same delta names twice. The node now records which plan claimed it, as an
edge has since 2026-10-24. In Node, 300,000 frames of random deltas, duplicates,
refusals and overflowing coordinates among them, gave the same frames and the
same errors as main.

The same Apple M4, row, zoom, DPR and scratch page as above, headed,
`renderer.backend` `webgpu`, not a fallback adapter, Chrome 159 and WebKit 27.2,
main `7043008`, 700 animated frames and 23 retargets a run, one run at a time
with the order reversed in the second pair, `busyCores` 1.5 to 2.0. Means in
milliseconds, in pairs:

| Browser | Build | `apply` | All work, retarget frame | Ticks missed, of 700 |
| --- | --- | --- | --- | --- |
| Chrome | main | 6.15, 6.67, 6.44 | 19.6, 20.4, 20.6 | 0, 0, 1 |
| Chrome | this one | 5.79, 6.53, 5.86 | 19.3, 20.4, 19.6 | 0, 1, 0 |
| WebKit | main | 6.83, 6.78, 6.87 | 21.2, 21.5, 21.8 | 1, 1, 1 |
| WebKit | this one | 6.78, 6.65, 6.91 | 20.7, 21.2, 21.5 | 0, 0, 2 |

One run per build and browser with `apply` timed by phase:

| Browser | Build | Nodes, planned | Nodes, installed | Edges, matched to the new route |
| --- | --- | --- | --- | --- |
| Chrome | main | 1.00 | 0.15 | 3.00 |
| Chrome | this one | 0.82 | 0.08 | 2.94 |
| WebKit | main | 1.04 | 0.30 | 3.35 |
| WebKit | this one | 0.91 | 0.00 | 3.74 |

- **`apply` is 0.1 to 0.6 ms shorter in Chrome**, in every pair.
- **WebKit is level.** Its clock steps by 1 ms, so its phases are rough.
- Missed ticks do not separate the builds.
- A retarget frame is still over budget in both, so this row stays open.

Not measured: other rows and zooms, DPR 2, and the NVIDIA and AMD machines.

### An edge matched in numbers (2026-12-25)

Matching wrote every place on the two routes as a point object into arrays that
outlive the call, then dropped some of them. On this row 94% of retargeted edges
match 4 drawn points to a 3-point route at 5 places and keep 4. Matching now
works in typed arrays and makes objects only for the places it keeps. In Node,
240,000 aligned pairs of routes and 46,800 frames of random reroutes, with
routes of up to about 200 points among them, and 236,766 reroutes at coordinates
near overflow gave the same points and the same errors as main.

The same Apple M4, row, zoom, DPR and scratch page as above, headed,
`renderer.backend` `webgpu`, not a fallback adapter, Chrome 159 and WebKit 27.2,
main `e3f10c3`, 700 animated frames and 23 retargets a run, one run at a time
with the order reversed in the second pair. `busyCores` was 2.0 to 2.5 in the
first pair and 1.5 to 1.9 in the others. Means in milliseconds, in pairs:

| Browser | Build | `apply` | `advance`, retarget frame | All work, retarget frame | Ticks missed, of 700 |
| --- | --- | --- | --- | --- | --- |
| Chrome | main | 5.86, 6.36, 5.85 | 3.93, 2.99, 3.85 | 19.6, 20.3, 19.6 | 1, 0, 1 |
| Chrome | this one | 5.26, 5.77, 5.27 | 2.69, 2.93, 2.43 | 18.8, 20.4, 19.0 | 0, 2, 0 |
| WebKit | main | 6.61, 6.87, 6.61 | 2.35, 2.35, 2.35 | 21.5, 21.5, 21.6 | 3, 0, 0 |
| WebKit | this one | 6.30, 6.35, 6.39 | 2.39, 2.22, 2.26 | 20.9, 20.9, 21.4 | 1, 0, 0 |

One run per build and browser with `apply` timed by phase:

| Browser | Build | Edges, checked and copied | Edges, matched to the new route | Edges, installed |
| --- | --- | --- | --- | --- |
| Chrome | main | 1.17 | 2.99 | 0.95 |
| Chrome | this one | 1.18 | 2.83 | 0.47 |
| WebKit | main | 1.65 | 3.83 | 0.30 |
| WebKit | this one | 1.61 | 3.52 | 0.35 |

- **`apply` is 0.6 ms shorter in Chrome and 0.2 to 0.5 in WebKit**, in every
  pair.
- **Chrome's `advance` on a retarget frame is lower in every pair**, by 0.1 to
  1.4 ms. Most of what it takes over an ordinary frame is
  [a collection](#where-a-retarget-frames-extra-time-goes-2026-12-24), and this
  build allocates less before it. That link was not traced here.
- Frames with no retarget are level in both: `setEdges` within 0.1 ms and
  `advance` within 0.2.
- Missed ticks do not separate the builds.
- A retarget frame is still over budget in both, so this row stays open.

Tried and dropped: the same numbers in plain arrays. Chrome gained as much, but
WebKit's `apply` read 7.00 and 7.22 ms against 6.78 and 6.57 on main.

Not measured: other rows and zooms, DPR 2, and the NVIDIA and AMD machines.

### A one-colour group filled whole (2026-12-25)

A CPU profile of this row in Chrome put 0.9 ms of `setEdges` in writing edge
colours. A build copies the colours of a stretch of edges whose vertex counts
held, and while every edge moves the counts change all over the group, so a frame
made about 1,480 copies of about nine edges each. A group whose edges all share one colour, as they
do here, now has its buffer filled whole. In Node, 96,000 random `setEdges`
calls, 45,357 of them in one colour and 7,545 of them rejected, gave the same
buffers and the same errors as main.

The same Apple M4, row, zoom, DPR and scratch page as above, headed,
`renderer.backend` `webgpu`, not a fallback adapter, Chrome 159 and WebKit 27.2,
main `10791ad`, 700 animated frames and 23 retargets a run, one run at a time
with the order reversed in the second pair. `busyCores` was 1.4 to 1.9. Means in
milliseconds, in pairs:

| Browser | Build | `setEdges`, ordinary frame | All work, ordinary frame | All work, retarget frame | Ticks missed, of 700 |
| --- | --- | --- | --- | --- | --- |
| Chrome | main | 5.58, 5.70, 5.73 | 10.85, 10.94, 11.10 | 18.8, 18.9, 18.9 | 0, 0, 0 |
| Chrome | this one | 5.16, 5.20, 5.26 | 10.49, 10.37, 10.62 | 18.1, 18.6, 18.2 | 0, 1, 0 |
| WebKit | main | 5.41, 5.47, 5.52 | 13.25, 13.33, 13.39 | 20.3, 21.0, 20.8 | 0, 0, 0 |
| WebKit | this one | 5.28, 5.38, 5.42 | 13.09, 13.11, 13.22 | 20.3, 20.3, 21.0 | 0, 0, 0 |

- **`setEdges` is 0.4 to 0.5 ms shorter in Chrome and about 0.1 in WebKit** on
  ordinary frames, in every pair. On the 23 retarget frames it is 0.6 to 0.7 ms
  shorter in Chrome and does not separate in WebKit.
- Missed ticks do not separate the builds.
- A retarget frame is still over budget in both, so this row stays open.
- A group of several colours takes the same path as before. In Node, 13,169
  smooth edges in four colours did not separate from main, with every edge
  moving or a tenth of them.

The rest of `setEdges` is spread over the tessellation. The largest single entry
left in Chrome's profile is garbage collection, about 2 ms a frame across the
whole page.

Not measured: other rows and zooms, DPR 2, and the NVIDIA and AMD machines.

### A smooth span flattened without boxing it (2026-12-25)

A sampled heap profile of this row in Chrome, objects already collected
included, put allocation at about 25 MB a frame, 9.5 MB of it in the
tessellation. The largest part of that, 3.8 MB, was numbers: V8 does not inline
the call that flattens one span of a smooth edge, and it boxes every double
passed to a call it does not inline. A span now goes in through the typed array
the flattening already works in, and that 3.8 MB is 0.2 MB. In Node, 240,000
random smooth builds, 31,519 of them rejected, gave the same buffers and errors
as main.

The same Apple M4, row, zoom, DPR and scratch page as above, headed,
`renderer.backend` `webgpu`, not a fallback adapter, Chrome 159 and WebKit 27.2,
main `a7a892d`, 700 animated frames and 23 or 24 retargets a run, one run at a
time with the order reversed in the second pair. `busyCores` was 1.5 to 2.1.
Means in milliseconds, in pairs:

| Browser | Build | `setEdges`, ordinary frame | All work, ordinary frame | All work, retarget frame | Ticks missed, of 700 |
| --- | --- | --- | --- | --- | --- |
| Chrome | main | 5.28, 5.27, 5.55 | 10.76, 10.42, 10.69 | 18.6, 18.8, 18.4 | 0, 1, 0 |
| Chrome | this one | 5.19, 4.95, 4.94 | 10.03, 10.64, 10.65 | 17.9, 18.1, 19.0 | 0, 0, 0 |
| WebKit | main | 5.43, 5.43, 5.54 | 13.25, 13.24, 13.35 | 20.9, 20.9, 21.1 | 0, 1, 0 |
| WebKit | this one | 5.21, 5.29, 5.33 | 13.10, 13.19, 13.14 | 20.7, 20.6, 21.0 | 0, 0, 0 |

- **`setEdges` is 0.1 to 0.6 ms shorter in Chrome and 0.1 to 0.2 in WebKit** on
  ordinary frames, in every pair.
- All work on an ordinary frame does not separate in Chrome, and is 0.1 to 0.2
  ms shorter in WebKit in every pair. Missed ticks do not separate.
- In one traced Chrome run of each build, collection on an ordinary frame was
  1.3 ms on main and 0.8 on this one.
- A retarget frame is still over budget in both, so this row stays open.

Tried and dropped: starting the record of each edge's given points at the
previous build's length, so it does not grow from empty. It took `setEdges` from
5.19 to 5.11 ms in one Chrome run and from 5.19 to 5.12 in another, too little
to keep.

What still allocates most, a frame: edge motion's `advance` 6.6 to 6.9 MB, that
record 3.1 MB, and node motion's `advance` 1.6 to 3.0 MB.

Not measured: other rows and zooms, DPR 2, and the NVIDIA and AMD machines.

### An edge's velocities stepped without a new array (2026-12-25)

Every frame, `advance` made each moving edge a new array of velocities, though
nothing outside the module sees one. It now steps them in the scratch array that
matching uses, and copies them back into the edge's own array once all of its
points have stepped. In Node, over edges of about 5 points, `advance` allocates
585 bytes an edge against 713, and 1,249,176 frames of random scenes, with
routes of up to about 500 points and coordinates near overflow among them, gave
the same points and the same errors as main.

The same Apple M4, row, zoom, DPR and scratch page as above, headed,
`renderer.backend` `webgpu`, not a fallback adapter, Chrome 159 and WebKit 27.2,
main `898a1d4`, 700 animated frames and 23 or 24 retargets a run, one run at a
time with the order reversed in the second pair. `busyCores` was 1.4 to 1.9,
but 2.4 in Chrome's first run of this build. Means in milliseconds, in pairs:

| Browser | Build | Edges' `advance`, ordinary frame | All work, ordinary frame | All work, retarget frame | Ticks missed, of 700 |
| --- | --- | --- | --- | --- | --- |
| Chrome | main | 1.27, 1.45, 1.36 | 10.51, 10.96, 10.63 | 18.2, 19.0, 18.8 | 0, 0, 0 |
| Chrome | this one | 0.92, 0.86, 0.96 | 10.33, 10.53, 10.37 | 18.8, 18.1, 18.3 | 0, 0, 0 |
| WebKit | main | 1.86, 1.97, 1.84 | 12.84, 13.48, 13.18 | 20.6, 21.0, 21.0 | 0, 1, 0 |
| WebKit | this one | 1.17, 1.11, 1.18 | 12.06, 12.25, 12.22 | 19.7, 19.9, 19.9 | 0, 0, 0 |

- **The edges' `advance` is 0.7 to 0.9 ms shorter in WebKit and 0.4 to 0.6 in
  Chrome** on ordinary frames, in every pair.
- **All work on a frame is about 1 ms shorter in WebKit**, retarget or not, in
  every pair. On ordinary frames in Chrome it is 0.2 to 0.4 ms shorter in every
  pair; on retarget frames it does not separate.
- Chrome's `setEdges` on ordinary frames read about 0.2 ms longer in every pair:
  5.22, 5.32 and 5.19 against 4.99, 5.12 and 5.03. This change does not touch
  it, and why is not traced.
- Missed ticks do not separate the builds.
- A retarget frame is still over budget in both, so this row stays open.

In one sampled heap profile of each build in Chrome, edge motion's `advance`
went from 6.6 to 5.7 MB a frame. Most of what is left is the points it hands
out, which have to be new every frame. Node motion's `advance` allocates about
2.4 MB, some of it a state and a velocity per node that nothing outside the
module sees.

Not measured: other rows and zooms, DPR 2, and the NVIDIA and AMD machines.

### A node's step that makes only its point (2026-12-26)

Every frame, `advance` made each moving node a new state holding a new point and
a new velocity, though only the point leaves the module. V8 also did not inline
the functions that step one axis, so each number they returned was allocated
too. A node now keeps its velocity as two numbers, and those functions hold only
the plain sum, with the overflow handling moved out to a second function, which
is small enough for V8 to inline. In Node, over 10,000 moving nodes, `advance`
allocates 273 bytes a node against 512 and takes 0.20 ms against 0.42.
2,983,488 frames of random scenes, as many steps of single springs and 1,243,120
of drawing bounds, with coordinates near overflow and subnormal ones among them,
gave the same results and the same errors as main.

The two halves of the change need each other: two numbers per node without the
smaller functions allocated 384 bytes a node and took 0.57 ms.

The same Apple M4, row, zoom, DPR and scratch page as above, headed,
`renderer.backend` `webgpu`, not a fallback adapter, Chrome 159 and WebKit 27.2,
main `4ea0491`, 700 animated frames and 23 or 24 retargets a run, one run at a
time with the order reversed in the second pair. `busyCores` was 1.4 to 1.7.
Means in milliseconds, in pairs:

| Browser | Build | Nodes' `advance`, ordinary frame | All work, ordinary frame | All work, retarget frame | Ticks missed, of 700 |
| --- | --- | --- | --- | --- | --- |
| Chrome | main | 0.61, 0.85, 0.71 | 10.35, 10.76, 10.62 | 18.5, 18.9, 18.3 | 0, 1, 0 |
| Chrome | this one | 0.19, 0.21, 0.19 | 8.91, 8.86, 8.90 | 16.1, 16.1, 16.3 | 0, 0, 0 |
| WebKit | main | 0.39, 0.35, 0.36 | 12.27, 12.21, 12.24 | 19.8, 19.7, 19.9 | 1, 0, 0 |
| WebKit | this one | 0.33, 0.32, 0.35 | 12.04, 11.91, 12.11 | 19.6, 19.4, 19.9 | 0, 0, 0 |

- **All work on a frame is 1.4 to 1.9 ms shorter in Chrome**, and 2.0 to 2.8 ms
  shorter on a retarget frame, in every pair. The nodes' `advance` is 0.4 to 0.6
  ms of that on ordinary frames. The rest is spread over phases this change does
  not touch: the edges' `advance`, the page building the renderer's input from
  the frame, and `setNodes`. Why is not traced.
- **In WebKit an ordinary frame is 0.1 to 0.3 ms shorter** in every pair, and a
  retarget frame does not separate.
- Missed ticks do not separate the builds.
- A retarget frame's work now averages just under a 60 Hz tick in Chrome, before
  any GPU time, and is still over it in WebKit, so this row stays open.

In one sampled heap profile of each build in Chrome, all allocation went from
19.6 to 15.7 MB a frame. Stepping the nodes was 3.7 MB of it and is now 1.2 MB.
What still allocates most is the edges' `advance` at 3.9 MB and the record of
each edge's given points at 3.0 MB.

Not measured: other rows and zooms, DPR 2, and the NVIDIA and AMD machines.

### A one-colour group's colours and intensities kept between builds (2026-12-26)

With every node moving, each `setEdges` made two arrays whose contents never
change: the group's one colour and an intensity of 1, repeated for every vertex,
16 of a vertex's 40 bytes. A one-colour group now keeps its colours, and every
group its intensities, while the next build fits: no longer than the buffer, and
the buffer at most 1.25 times as long. A buffer replaced for size gets an eighth
of spare room, which full motion did not keep before, and a group built once
still holds no more than it draws. An intensity array that was dimmed is refilled
in place. 324,000 random `setEdges` calls, with intensities written between them
and bad colours among them, gave the same attributes, indices and errors as main.

The same Apple M4, row, zoom, DPR and scratch page as above, headed,
`renderer.backend` `webgpu`, not a fallback adapter, Chrome 159 and WebKit 27.2,
main `f826b80`, 700 animated frames and 23 or 24 retargets a run, one run at a
time with the order reversed in the second pair. `busyCores` was 1.3 to 1.7.
Means in milliseconds, in pairs:

| Browser | Build | `setEdges`, ordinary frame | `render`, ordinary frame | All work, ordinary frame | All work, retarget frame | Ticks missed, of 700 |
| --- | --- | --- | --- | --- | --- | --- |
| Chrome | main | 4.86, 4.80, 4.83 | 0.58, 0.63, 0.58 | 8.81, 8.86, 8.85 | 16.0, 16.1, 15.7 | 0, 0, 0 |
| Chrome | this one | 4.64, 4.64, 4.62 | 0.59, 0.57, 0.59 | 8.61, 8.66, 8.61 | 15.8, 15.8, 16.0 | 0, 0, 0 |
| WebKit | main | 5.13, 5.15, 5.16 | 2.20, 2.21, 2.16 | 11.99, 12.05, 12.11 | 19.2, 19.1, 19.8 | 0, 0, 0 |
| WebKit | this one | 4.92, 4.93, 4.92 | 2.07, 2.03, 2.03 | 11.57, 11.44, 11.65 | 19.0, 18.9, 19.2 | 1, 0, 0 |

- **In WebKit an ordinary frame is 0.4 to 0.6 ms shorter** in every pair, and a
  retarget frame 0.2 to 0.6. About 0.2 of that is `setEdges` and 0.1 to 0.2 is
  `render`; the rest is spread thin and not traced.
- **In Chrome an ordinary frame is 0.2 ms shorter** in every pair, and a
  retarget frame does not separate.
- Missed ticks do not separate the builds.

Both arrays are still uploaded on every build. Handing the attribute itself to
the next geometry would not save that: three 0.185.1 caches a drawn geometry's
attributes and frees all of their GPU buffers when it is disposed, the shared
ones too, even once they are deleted from it.

Tried and dropped: deciding whether a rerouted edge is moving while its points
are matched, rather than in a second walk, with one error label for all edges in
place of one each. WebKit's `apply` read 5.8 and 6.2 ms against 6.1 and 6.4.

Not measured: other rows and zooms, DPR 2, and the NVIDIA and AMD machines.

### Edge buffers kept on the GPU, tried and dropped (2026-12-26)

Nothing changed in the package. Every `setEdges` makes a new geometry and
disposes the old one, so three.js destroys and creates six GPU buffers a frame
for a solid group, two of which (colours and intensities, 16 of the 36 bytes a
vertex uploads) hold the same values as before when a one-colour group moves. WebKit's `render` is
about 2.1 ms against Chrome's 0.6. Two scratch builds priced the alternatives:

- **Kept**: the geometry stays while the next build fits its buffers. Changed
  arrays go through three's `needsUpdate`, which is `queue.writeBuffer`, and
  unchanged colours and intensities are not sent.
- **No constants**: a new geometry each time, without those two attributes, the
  shader reading both from uniforms. A price only: it cannot draw a highlight
  or a second colour.

The same Apple M4, row, zoom, DPR and scratch page as above, headed,
`renderer.backend` `webgpu`, not a fallback adapter, Chrome 159 and WebKit 27.2,
main `6253c06`, 350 animated frames a run, one run at a time with the order of
the builds changed every round. `busyCores` was 1.2 to 1.6. Means in
milliseconds, one per round:

| Browser | Build | `render`, ordinary frame | All work, ordinary frame | All work, retarget frame |
| --- | --- | --- | --- | --- |
| Chrome | main | 0.60, 0.60, 0.59 | 8.69, 8.72, 8.75 | 16.4, 16.6, 16.6 |
| Chrome | kept | 1.76, 1.76, 1.79 | 10.21, 10.38, 10.27 | 20.0, 20.4, 19.6 |
| Chrome | no constants | 0.52, 0.47, 0.51 | 8.80, 8.68, 8.82 | 16.3, 16.6, 16.4 |
| WebKit | main | 2.12, 2.09, 2.05 | 11.84, 11.76, 11.84 | 19.9, 19.4, 19.7 |
| WebKit | kept | 1.08, 1.11, 1.01 | 10.66, 10.73, 10.43 | 18.6, 18.7, 18.5 |
| WebKit | no constants | 1.54, 1.49, 1.43 | 11.22, 11.16, 11.10 | 19.2, 19.2, 19.0 |

No run missed a tick.

- **Keeping the buffers takes 1.0 to 1.4 ms off an ordinary frame in WebKit and
  adds 1.5 to 1.7 in Chrome**, and 3.0 to 3.9 to Chrome's retarget frame, so it
  was dropped.
- **Leaving out the constants takes 0.6 to 0.7 ms off in WebKit**, and all work
  does not separate in Chrome.
- Neither brings WebKit's retarget frame under a 60 Hz tick.

A page that only uploads, with seven arrays of 180,000 vertices' worth of floats
(9.4 MB), agrees. One run a browser, milliseconds a frame:

| Browser | Seven buffers created | The same bytes in one buffer | Seven tiny buffers created | Seven buffers written in place |
| --- | --- | --- | --- | --- |
| Chrome | 1.13 | 1.54 | 0.12 | 4.77 |
| WebKit | 5.11 | 4.24 | 0.14 | 3.94 |

The cost follows the bytes rather than the number of buffers, so merging
attributes into fewer buffers would not avoid most of it.

Also tried and dropped: other ways to build a retargeted edge's arrays. In the
macOS JavaScriptCore shell, planning a retarget of these 13,169 routes takes
about 2.9 ms. Growing or presizing the new velocities in place of slicing the
old ones takes about 0.1 off, and doing the same for the points and targets, or
sharing one record between a reroute and its result, does not separate.

Not measured: the WebGL2 fallback, a run where only some edges move, other rows
and zooms, DPR 2, and the NVIDIA and AMD machines.

### A one-colour group drawn without per-edge attributes (2026-12-26)

The "no constants" build above, made able to draw a highlight. A group has two
materials over the same uniforms. While its edges share a colour and none is
dimmed, it draws with one that reads the colour from a uniform and has no
intensity, and 16 of a solid vertex's 36 bytes are not uploaded. A second colour,
or the first intensity below 1, moves it to the other, which reads both per
vertex as before. The next one-colour `setEdges` moves it back.

The same Apple M4, row, zoom, DPR and scratch page as above, headed,
`renderer.backend` `webgpu`, not a fallback adapter, Chrome 159 and WebKit 27.2,
main `850cd6a`, 700 animated frames a run, one run at a time with the order
reversed in the second pair. `busyCores` was 1.2 to 1.7. Means in milliseconds,
in pairs:

| Browser | Build | `render`, ordinary frame | All work, ordinary frame | All work, retarget frame |
| --- | --- | --- | --- | --- |
| Chrome | main | 0.60, 0.57, 0.57 | 8.64, 8.59, 8.67 | 16.0, 15.9, 16.0 |
| Chrome | this one | 0.47, 0.47, 0.46 | 8.68, 8.65, 8.61 | 16.1, 16.0, 15.8 |
| WebKit | main | 2.04, 1.97, 2.03 | 11.63, 11.48, 11.62 | 18.7, 18.7, 18.9 |
| WebKit | this one | 1.44, 1.41, 1.42 | 10.99, 10.81, 11.03 | 18.2, 18.3, 18.3 |

No run missed a tick. **In WebKit an ordinary frame is 0.6 to 0.7 ms shorter**
and a retarget frame 0.4 to 0.6. In Chrome `render` is 0.1 shorter and all work
does not separate.

**What a highlight costs.** The same graph at rest without rich nodes, two runs a
build, milliseconds of `render` on the frame that draws it:

| Browser | Backend | Build | First highlight | Next highlight | First after a rebuild |
| --- | --- | --- | --- | --- | --- |
| Chrome | WebGPU | main | 2.1, 3.4 | 1.4, 1.4 | 1.0, 1.4 |
| Chrome | WebGPU | this one | 7.9, 8.6 | 2.0, 1.8 | 3.5, 3.1 |
| Chrome | WebGL2 | main | 1.5, 1.3 | 0.8, 0.3 | 0.7, 0.7 |
| Chrome | WebGL2 | this one | 14.1, 13.2 | 1.0, 1.0 | 3.5, 3.8 |
| WebKit | WebGPU | main | 2, 2 | 1, 1 | 2, 2 |
| WebKit | WebGPU | this one | 15, 16 | 2, 2 | 10, 10 |
| WebKit | WebGL2 | main | 2, 2 | 2, 2 | 1, 2 |
| WebKit | WebGL2 | this one | 17, 15 | 2, 2 | 6, 6 |

The first one builds the second pipeline and uploads the group again. In WebKit
that frame came 26 to 33 ms after the one before, so it drops a tick; in Chrome
none did. After a rebuild only the upload repeats, with a gap of 22 to 24 ms in
WebKit. A later highlight costs what it did.

On both backends in both browsers, the canvas read back byte for byte the same as
main's in each of nine states, for smooth edges and for dashed ones: at rest,
three highlights, restored, rebuilt, two colourings with a second colour and one
in a new single colour. Over 24 rebuilds with a highlight after each, the number
of live GPU buffers and, on WebGPU, their bytes did not grow. At rest without a
highlight the smooth scene holds 8.6 MB of them on WebGPU, from 12.8.

Not measured: a highlight held while the graph moves, other rows and zooms, DPR
2, and the NVIDIA and AMD machines.

### A retarget spread over two frames (2026-12-27)

`SceneMotion.prepare(delta)` checks and copies a delta and plans the nodes, and
the `commit()` it returns matches the edges and moves everything. The scratch
page prepares after a frame has drawn and commits before the next frame's
`advance`, so the change starts one frame later and no drawing mixes two layouts.

The same Apple M4, row, zoom, DPR and scratch page as above, headed,
`renderer.backend` `webgpu`, not a fallback adapter, Chrome 159 and WebKit 27.2,
main `caf425e`, 700 animated frames and 23 retargets a run, one run at a time
with the order of the builds changed every round. `busyCores` was 1.2 to 1.5.
Mean work in milliseconds, one per round:

| Browser | Build | Frame that prepares | Frame that retargets | Ordinary frame | Frames over 16.67 ms of work |
| --- | --- | --- | --- | --- | --- |
| Chrome | main, `apply` | | 16.2, 15.9, 15.9 | 8.66, 8.63, 8.72 | 7, 8, 5 |
| Chrome | this one, `apply` | | 16.1, 16.0, 16.0 | 8.69, 8.67, 8.65 | 6, 8, 7 |
| Chrome | this one, split | 12.2, 12.2, 11.9 | 12.6, 12.8, 12.6 | 8.69, 8.71, 8.64 | 0, 0, 0 |
| WebKit | main, `apply` | | 18.1, 18.7, 18.8 | 10.94, 10.90, 11.10 | 23, 23, 23 |
| WebKit | this one, `apply` | | 18.0, 18.7, 18.4 | 10.70, 10.79, 10.89 | 23, 23, 23 |
| WebKit | this one, split | 14.9, 15.0, 15.0 | 14.5, 15.0, 14.9 | 10.95, 10.91, 11.05 | 1, 0, 0 |

**Split, both frames fit a 60 Hz tick in both browsers**, where WebKit's
retarget frame never did. `prepare` takes about 2.4 ms in Chrome and 2.6 in
WebKit, and `commit` about 3.8 in both. `apply` itself does not change. No run of
any build missed a tick, so on this machine this is headroom rather than a
visible difference. WebKit's clock here counts whole milliseconds.

Matching a quarter or a half of the edges in `prepare` was tried. In WebKit it
lengthened the first frame to 15.4 to 16.3 ms, so all of it stays in `commit`.

Not measured: the WebGL2 fallback, other rows and zooms, DPR 2, and the NVIDIA
and AMD machines.

### The split retarget on `DagrCanvas` (2026-12-27)

`<DagrCanvas animate>` applied an edit's delta in the task that laid it out. It
now holds the delta until the next frame has drawn, prepares it there, and
commits it at the start of the frame after.

Apple M4, headed, `renderer.backend` `webgpu`, not a fallback adapter, Chrome 159
and WebKit 27.2, main `bb00076`, DPR 1, 1280 by 720, at the fit zoom of 0.048. A
scratch page drew `gpu-hover-page.mjs`'s graph of 10,000 nodes with smooth edges
and no node content, and made one node in the first layer taller or shorter every
250 to 300 ms, which moves every layer below it while the last edit is still
settling. 21 edits a run after 3 to warm up, one run at a time in the order main,
split, split, main, main, split, at 1-minute loads near 3. Means per edit, one per
run:

| Browser | Build | Missed ticks | First frame, ms | Second frame, ms |
| --- | --- | --- | --- | --- |
| WebKit | main | 1.05, 1.00, 1.00 | 13.5, 13.5, 13.4 | 13.6, 13.3, 13.8 |
| WebKit | this one | 0.24, 0.19, 0.24 | 15.3, 15.2, 15.3 | 15.2, 15.0, 15.3 |
| Chrome | main | 0.24, 0.14, 0.05 | 13.1, 13.9, 12.8 | 15.0, 14.4, 13.8 |
| Chrome | this one | 0.10, 0.10, 0.05 | 14.9, 14.8, 14.7 | 14.8, 14.7, 15.0 |

**WebKit misses about 0.2 ticks an edit, from 1.** Chrome does not separate. The
relayout is about 7 ms in both, because every edge of this graph joins
neighbouring layers. A graph with longer edges lays out in several ticks (see
[the relayout table](../../docs/docs/incremental-layout.md)), and this change
does not help those.

Preparing in the edit's own task, and only committing in the next frame, still
missed about 0.8 in WebKit, in one run.

Not measured: the WebGL2 fallback, other graphs and zooms, DPR 2, node content,
and the NVIDIA and AMD machines.

### Path shaping on `DagrCanvas` (2026-12-27)

With `edgePath`, `DagrCanvas` runs `shapeEdgePath` on every edge of every animated
frame. The frame profile draws its edges without it, so none of its rows include
that cost. For smooth edges each call allocated two or four `Float64Array`s of 64;
every call now shares the same four. Output is bit-identical to main's over 200,000 random
routes in all three styles.

The page, machine and browsers of
[the section above](#the-split-retarget-on-dagrcanvas-2026-12-27), on main
`36c087b`, with a timer around each step of the edit and of the frame. 17 edits a
run after 3 to warm up, one run at a time in the order main, new, new, main, main,
new, at 1-minute loads near 2. `renderer.backend` was `webgpu`, not a fallback
adapter, in every run. Mean ms, one per run; ordinary frames are the fourth to the
fourteenth after an edit:

| Browser | Build | Path shaping | Whole ordinary frame |
| --- | --- | --- | --- |
| Chrome 159 | main | 4.16, 4.51, 4.49 | 10.62, 11.16, 11.19 |
| Chrome 159 | this one | 2.39, 2.45, 2.47 | 9.03, 9.30, 9.21 |
| WebKit 27.2 | main | 3.51, 3.52, 3.52 | 12.91, 13.04, 13.07 |
| WebKit 27.2 | this one | 3.15, 3.14, 3.14 | 12.62, 12.47, 12.62 |

Missed ticks were 0.3 an edit or fewer in every run, main included, and do not
separate in WebKit. Chrome's read 0.12, 0.06 and 0.06 on main and 0 in all three
runs of this build, which is one or two ticks a run.

**An edit's own task has little left to cut.** Besides its layout of 6.4 to 7.2 ms,
converting the scene, filling the dressing maps and converting the delta took about
1.7 to 1.9 ms in WebKit and 1 ms in Chrome, over two runs of main in each.

Not measured: the WebGL2 fallback, other graphs and zooms, DPR 2, node content,
and the NVIDIA and AMD machines. Polyline and orthogonal paths never made these
arrays and are unchanged.

### Smoothing to the zoom (2026-12-27)

`shapeEdgePath` smooths to within 0.5 world units by default. Fitted, the page above
sits at zoom 0.048, where that is 0.024 of a CSS pixel. On frames that are still
moving, `DagrCanvas` now uses a tenth of a CSS pixel where that is more, which is
below zoom 0.2. The settled frame keeps the default, since a later zoom does not
reshape it, and so does every frame when the caller sets `tolerance`.

The page, machine, browsers and run order of
[the section above](#path-shaping-on-dagrcanvas-2026-12-27), on main `5df1502`, at
1-minute loads of 2.7 and 2.9. `renderer.backend` was `webgpu`, not a fallback
adapter, in every run. Mean ms on ordinary frames, one per run:

| Browser | Build | Path shaping | `setEdges` | Whole ordinary frame |
| --- | --- | --- | --- | --- |
| Chrome 159 | main | 2.41, 2.48, 2.33 | 3.32, 3.08, 3.27 | 9.10, 8.98, 8.93 |
| Chrome 159 | this one | 1.66, 1.66, 1.67 | 2.11, 2.11, 2.11 | 7.02, 7.03, 7.16 |
| WebKit 27.2 | main | 3.18, 3.11, 3.16 | 4.57, 4.49, 4.44 | 12.71, 12.56, 12.49 |
| WebKit 27.2 | this one | 2.26, 2.28, 2.23 | 2.98, 2.95, 2.95 | 9.45, 9.61, 9.55 |

Missed ticks were under 0.2 an edit in every run and do not separate.

**Copying less in `shapeEdgePath` was tried and dropped.** Smoothing straight from
the given points, without a cleaned copy, and checking the options without
building arrays took about 0.1 ms off 1.65 for 9,900 routes in JavaScriptCore and
0.2 to 0.6 off about 3 in Node. Most of the cost is the points handed out.

Not measured: the WebGL2 fallback, other graphs and zooms, DPR 2, node content,
and the NVIDIA and AMD machines.

### Smoothing the renderer's own edges to the zoom (2026-12-28)

A group with `curve: 'smooth'` flattens each curve to 1% of its route's mean
segment. On the smooth row that is about 0.5 world units, and fitted, at zoom
0.071, about 0.04 of a CSS pixel. `setEdges` now takes `minFlattenToleranceWorld`,
the finest that call may flatten to. The default is unchanged, and a later call
without it flattens again any edge the minimum left coarser, moved or not.

10,000 nodes, smooth edges, every node moving, shapes only, `fit`, DPR 1, on the
Apple M4, headed, 700 frames a run, on main `2db856c` at 1-minute loads of 1.6 and
2.0. This build's page passed `0.1 / camera.zoom` on every frame. `renderer.backend`
was `webgpu`, not a fallback adapter, in every run. Mean ms on frames away from a
retarget, one per run, with the order of the builds alternating:

| Browser | Build | `setEdges` | All work |
| --- | --- | --- | --- |
| Chrome 159 | main | 4.99, 5.32, 5.01 | 7.89, 8.20, 7.92 |
| Chrome 159 | this one | 4.08, 4.07, 4.08 | 7.18, 7.15, 7.16 |
| WebKit 27.2 | main | 4.93, 4.85, 4.91 | 9.43, 9.28, 9.35 |
| WebKit 27.2 | this one | 3.98, 3.96, 3.97 | 7.78, 8.00, 7.90 |

The frame that retargets went from 16.4 to 16.7 ms down to 15.5 to 15.9 in WebKit
and does not separate in Chrome. No run of either build missed a tick, so this is
headroom rather than a row that newly holds. `frame-profile.html` itself does not
pass the option, which keeps its rows comparable with the earlier ones.

**The picture changes slightly.** 9,877 bent edges at rest, white, 2 pixels wide, at
zoom 0.071 and DPR 1, were screenshotted in Chrome 159 on `webgpu` with and without
the minimum. 5,295 of about 215,000 lit pixels differ by more than 16 of 255 levels
and 236 by more than 64, though no curve is off by more than a tenth of a pixel: a
ribbon wider than its segments folds at its joins, and does so elsewhere when they
are longer. Neither is the truer one. Against the same curves stroked on a 2D
canvas, the mean error is 6.05 levels by default and 5.92 with the minimum.

Not measured: the WebGL2 fallback, DPR 2, other zooms and graphs, and the NVIDIA
and AMD machines. At zoom 1 the default here is already coarser than a tenth of a
pixel, so nothing changes.

### Rich nodes with smooth edges, rerun (2026-12-28)

The [rich-node rows](#rich-nodes-with-their-placement-labels-built-on-failure-2026-12-23)
with smooth edges and every node moving missed ticks in both browsers and every
cell on 2026-12-23. This is the same row on main `18b1fc9`, after the changes
in the sections since, with nothing changed. `fit` at DPR 2 is new.

The same Apple M4 Mac mini and flags, headed, Chrome 159.0.8154.113 with
`--frames=1200` and WebKit 27.2 with `--frames=600`, `renderer.backend`
`webgpu`, adapter `apple`, not a fallback, in every run. One run at a time with
the order of the browsers alternating, in two sessions six hours apart. The
first was cut short, which is why Chrome has three runs at `fit` and DPR 2 and
every other cell four. 1-minute loads were 1.3 to 2.3 and `busyCores` 0.9 to
1.5. The 2026-12-23 column is that build's three runs, or six over both builds
at zoom 1 and DPR 1:

| Browser | Zoom | DPR | Past one tick, 2026-12-23 | Past one tick | Longest interval, ms | `apply` median, ms |
| --- | --- | --- | --- | --- | --- | --- |
| Chrome | 1 | 1 | 0.1% to 3.7% | 0% in 4 runs | 18.5 to 18.7 | 5.5 to 5.8 |
| Chrome | 1 | 2 | 1.3% to 3.2% | 0% in 4 runs | 18.7 | 5.4 to 5.5 |
| Chrome | fit | 1 | 0.1% to 3.6% | 0% in 4 runs | 18.7 | 5.5 to 5.7 |
| Chrome | fit | 2 | not measured | 0% in 3 runs | 18.6 to 18.8 | 5.4 to 6.7 |
| WebKit | 1 | 1 | 0.8% to 6.3% | 0% in 4 runs | 21 to 22 | 6 |
| WebKit | 1 | 2 | 2.8% to 4.8% | 0% in 4 runs | 21 to 24 | 6 |
| WebKit | fit | 1 | 0.5% to 4.5% | 0% in 4 runs | 20 to 25 | 6 to 7 |
| WebKit | fit | 2 | not measured | 0% in 4 runs | 21 to 25 | 6 |

- **The row now holds the tick in every cell**, 18,000 animated frames in Chrome
  and 9,600 in WebKit without a miss.
- **This page still retargets in one `apply`.** It uses neither
  [the split retarget](#a-retarget-spread-over-two-frames-2026-12-27) nor
  [the smoothing minimum](#smoothing-the-renderers-own-edges-to-the-zoom-2026-12-28),
  so the row holds without them.
- **Not all of the difference need be the code.** `busyCores` was not recorded
  for the 2026-12-23 rows, and
  [load alone moves this row](#what-moves-the-rich-node-row-between-runs-2026-12-23).
  Runs later that day with nothing beside them, at 1.2 to 2.1, still missed 0.3%
  in Chrome and 2% to 2.2% in WebKit at zoom 1 and DPR 1.

Not measured: this row under load, and the NVIDIA and AMD machines. The WebGL2
fallback is in the next section.

### Rich nodes with smooth edges on the WebGL2 fallback, rerun (2026-12-28)

`tsk_0cb4423ecbc0`. The [rerun above](#rich-nodes-with-smooth-edges-rerun-2026-12-28)
drawn through the WebGL2 fallback, on main `ad52c0e` with nothing changed. The
[2026-11-15 runs](#the-webgl2-fallback-with-rich-nodes-at-10000-on-the-apple-m4-2026-11-15)
of this row missed ticks in every cell.

```
python3 -m http.server 8733 --bind 127.0.0.1    # from the repo root
DAGR_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
node bench/browser/frame-profile.mjs --backend=webgl2 --motion=springs --sizes=10000 \
  --edges=smooth --nodes=rich --moving=1 --frames=1200 --zoom=1 --dpr=1
  # then --dpr=2, and both again with --zoom=fit
```

The same Apple M4 Mac mini, Chrome 159.0.8154.113, headed. `renderer.backend`
was `webgl2` in every run, and every WebGL2 context named `ANGLE (Apple, ANGLE
Metal Renderer: Apple M4, Unspecified Version)`, not SwiftShader. One run at a
time, three rounds of the four cells, with one WebGPU run (`webgpu`, adapter
`apple` `metal-3`, not a fallback) beside each cell in the second round.
1-minute loads were 1.3 to 3.2 at the start of each run and `busyCores` 0.9 to
2.1. Steps are medians in milliseconds, fallback then the paired WebGPU run:

| Zoom | DPR | Past one tick, 2026-11-15 | Past one tick | Longest interval, ms | `apply` | `advance` | `input` | `setEdges` | `render` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | 2.3% to 3.9% | 0% in 3 runs | 18.5 to 18.7 | 7.0 to 7.8, 5.5 | 1.0 to 1.1, 0.9 | 0.5, 0.5 | 4.3 to 4.4, 4.7 | 0.3, 0.5 |
| 1 | 2 | 11.8% to 12.6% | 0% in 3 runs | 18.6 to 18.7 | 6.1 to 7.2, 5.5 | 1.1 to 1.2, 0.9 | 0.5, 0.5 | 4.2 to 4.4, 4.7 | 0.3, 0.5 |
| fit | 1 | 2.8% to 3.2% | 0% in 3 runs | 18.6 to 18.8 | 7.3 to 7.5, 5.6 | 1.1, 0.8 | 0.6, 0.5 | 4.4, 4.8 | 0.3, 0.4 |
| fit | 2 | 7.7% to 9.7% | 0% in 3 runs | 18.6 to 18.7 | 6.4 to 7.1, 5.5 | 1.3 to 1.6, 0.8 | 1.2, 0.5 | 4.3 to 4.4, 4.7 | 0.3, 0.4 |

- **The row holds the tick on the fallback in every cell**, 14,400 animated
  frames without a miss. The four WebGPU runs missed none either.
- **DPR 2 no longer stands apart in missed ticks.** On 2026-11-15 the row missed
  several times more there than at DPR 1. `advance` and `input` still read
  higher than on WebGPU at `fit` and DPR 2, as they did then, and that is still
  not traced.
- **A retarget's `apply` is 0.6 to 2.3 ms longer than in the paired WebGPU run.**
  It does not call the backend, and why it differs was not traced.
- **Not all of the change need be the code.** Chrome went from 157 to 159, the
  2026-11-15 runs started at loads of 2.8 to 5.0 and recorded no `busyCores`, and
  they passed `--enable-webgpu-developer-features`, which these do not.

Not measured: this row under load, and the NVIDIA and AMD machines. The fallback
without rich nodes is in the next section, and with them in WebKit
[further down](#rich-nodes-on-the-fallback-in-webkit-2026-12-30).

### Plain shapes with smooth edges on the WebGL2 fallback, rerun (2026-12-29)

`tsk_8740618c9993`. The [rich-node rerun](#rich-nodes-with-smooth-edges-on-the-webgl2-fallback-rerun-2026-12-28)
above without the rich nodes, on main `30ff559` with nothing changed, and the
fallback's first timing in WebKit. On 2026-11-14 the fallback in Chrome missed
ticks on this row in every cell, [at `fit`](#the-webgl2-fallback-at-10000-on-the-apple-m4-2026-11-14)
and [at zoom 1](#the-webgl2-fallback-at-zoom-1-on-the-apple-m4-2026-11-14), and at
`fit` again [the day after](#the-webgl2-fallbacks-gpu-time-at-10000-on-the-apple-m4-2026-11-15).

```
python3 -m http.server 8733 --bind 127.0.0.1    # from the repo root
DAGR_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
node bench/browser/frame-profile.mjs --backend=webgl2 --motion=springs --sizes=10000 \
  --edges=smooth --nodes=shapes --moving=1 --frames=1200 --zoom=1 --dpr=1
  # then --dpr=2, and both again with --zoom=fit
  # WebKit: --browser=webkit --frames=600, without DAGR_CHROMIUM
```

The same Apple M4 Mac mini, Chrome 159.0.8154.113 and Playwright's WebKit 27.2,
both headed. `renderer.backend` was `webgl2` in every fallback run. Every WebGL2
context named `ANGLE (Apple, ANGLE Metal Renderer: Apple M4, Unspecified
Version)` in Chrome, not SwiftShader, and `Apple GPU` in WebKit, which names no
more than that. One run at a time, three rounds of the four cells, plus one
WebGPU run per cell and browser (`webgpu`, adapter `apple`, not a fallback),
within the second round in Chrome and after the third in WebKit. The runs fell
in two sessions six hours apart, since the first was cut short early in its
second round. 1-minute loads were 1.2 to 4.3 at the start of each run and
`busyCores` 0.8 to 1.9, but for one Chrome run at 3.8.

Chrome, steps as medians in milliseconds, fallback then the paired WebGPU run:

| Zoom | DPR | Past one tick, 2026-11-14 | Past one tick | Longest interval, ms | `apply` | `advance` | `input` | `setEdges` | `render` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | 1.1% to 2.0% | 0% in 3 runs | 18.6 to 18.7 | 7.7 to 8.0, 6.5 | 1.0 to 1.1, 1.3 | 0.8, 0.5 | 4.6, 4.8 | 0.3, 0.4 |
| 1 | 2 | 1.1% to 3.9% | 0% in 3 runs | 18.6 | 7.4 to 8.0, 6.1 | 1.2 to 1.4, 1.0 | 1.3, 0.5 | 4.5 to 4.7, 4.9 | 0.3, 0.4 |
| fit | 1 | 1.0% to 2.2% | 0% in 3 runs | 18.6 to 18.7 | 7.8 to 8.5, 6.5 | 1.0, 1.3 | 0.6, 0.5 | 4.6, 4.8 | 0.3, 0.4 |
| fit | 2 | 3.1% to 6.8% | 0% in 3 runs | 18.6 to 18.7 | 7.6 to 8.2, 6.3 | 1.3 to 1.5, 1.2 | 1.3 to 1.4, 0.5 | 4.5 to 4.7, 4.8 | 0.3, 0.4 |

WebKit, whose clock steps in whole milliseconds, with frames missed out of 600:

| Zoom | DPR | Fallback, missed | Longest interval, ms | `apply` | WebGPU, missed | Longest interval, ms | `apply` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | 1, 1, 1 | 44 to 45 | 6 | 0 | 21 | 6 |
| 1 | 2 | 1, 6, 1 | 26 to 30 | 7 | 0 | 19 | 6 |
| fit | 1 | 1, 1, 1 | 44 to 45 | 6 | 0 | 19 | 6 |
| fit | 2 | 0, 0, 2 | 25 to 28 | 7 to 8 | 0 | 23 | 6 |

- **In Chrome the row holds the tick on the fallback in every cell**, 14,400
  animated frames without a miss, the run at 3.8 `busyCores` included. The four
  WebGPU runs missed none either.
- **In WebKit the fallback nearly holds it**, missing 16 of 7,200 frames where
  WebGPU missed none of 2,400. At DPR 1 each of the six runs has exactly one
  interval of 44 or 45 ms, which no WebGPU run has. It came from a leak, fixed in
  [the next section](#vertex-arrays-leaked-on-the-webgl2-fallback-2026-12-29).
- **A retarget's `apply` is 1.2 to 2.0 ms longer than on WebGPU in Chrome**, as
  with rich nodes, and still not traced.
- **Not all of Chrome's change need be the code**, for the reasons given for the
  rich nodes above: a newer Chrome, a lower load and one flag fewer.

Not measured: this row under load, the fallback with rich nodes in WebKit, and
the NVIDIA and AMD machines.

### Vertex arrays leaked on the WebGL2 fallback (2026-12-29)

`tsk_a011931db7e5`, tracing the 44 ms interval above, on main `61fc7eb`. A
scratch copy of `frame-profile.mjs` kept each frame's interval, callback times
and WebGL calls. Same machine, browsers and row, at zoom 1 and DPR 1 unless said.

- **Where it is.** After a 5 to 13 ms callback has returned, so in no timed
  step, with the page's main thread blocked for about 32 ms. It comes at a
  given amount uploaded, not at a frame number: frame 71 or 72 at 10,000 nodes,
  153 at 5,000 and 340 with straight edges, each at 459 to 464 MB. At DPR 2 it
  came at 222 MB. It does not appear with nodes alone, or when the edges'
  uploads are cut to 64 bytes.
- **Why.** Each `setEdges` builds a new geometry, and the frame's calls show a
  `createVertexArray` with no `deleteVertexArray`. three 0.180 to 0.186 keep
  every vertex array until the renderer goes, and a deleted WebGL buffer keeps
  its memory while a vertex array names it. three 0.187 deletes them.
- **What it cost.** Not only that interval, and not only WebKit. The GPU
  process's `footprint`, read about once a second over 310 animated frames:

| Browser | Backend | Before the frames | Highest, main | Highest, fixed |
| --- | --- | --- | --- | --- |
| WebKit 27.2 | WebGL2 | 151 MB | 2,157 MB | 157 MB |
| Chrome 159 | WebGL2 | 190 MB | 1,822 MB | 194 MB |
| Chrome 159 | WebGPU | 188 MB | 235 MB | not rerun |

- **The fix** is `release-vertex-arrays.ts`: when an attribute is destroyed, the
  vertex arrays that read it are deleted. It does nothing on WebGPU or on three
  0.187 and later.
- **The interval is gone.** In three pairs of 150-frame runs, main had one of
  46 ms each time and the fix had none, its longest being one of 26 ms after a
  retarget. In 660 frames with the fix, nothing at DPR 1 passed 24 ms after the
  first frame, at zoom 1 or `fit`.
- **At DPR 2 WebKit still misses some ticks**: 9 intervals of 25 or 26 ms in 660
  frames at zoom 1 and 3 at `fit`, all after a retarget frame whose callback
  took 18 or 19 ms. With the retarget split over two frames it misses none in 354, in
  [the next section](#webkits-retarget-frames-on-the-fallback-at-dpr-2-2026-12-29).

What WebKit does while the main thread is blocked was not traced. Fallback
timings recorded before this date were taken with the leak.

### WebKit's retarget frames on the fallback at DPR 2 (2026-12-29)

`tsk_e1c690c59573`, on the ticks still missed above, on main `7db98c7`. The
profile retargeted with one `apply`, where `DagrCanvas` has
[split it over two frames](#the-split-retarget-on-dagrcanvas-2026-12-27) since
2026-12-27, so the profile now takes `--retarget=split`.

```
node bench/browser/frame-profile.mjs --browser=webkit --backend=webgl2 --motion=springs \
  --sizes=10000 --edges=smooth --nodes=shapes --moving=1 --warmup=30 --frames=330 \
  --zoom=1 --dpr=2 --retarget=split
```

The same Apple M4 and Playwright's WebKit 27.2, headed, `renderer.backend` as
named, the WebGPU adapter not a fallback. A scratch copy kept each frame's times
and shortened the still and control phases. Three runs a cell, one at a time in a
changing order, 354 frames with warm-up and 11 or 12 retargets each, `busyCores`
1.0 to 1.3. Missed ticks are intervals over 24 ms. Times are in milliseconds, a
run's mean but for the longest:

| Backend | Zoom | DPR | Retarget | Missed ticks | Frame that retargets | Longest | `apply` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| WebGL2 | 1 | 2 | `apply` | 3, 4, 2 | 17.4 to 17.8 | 19 | 6.9 to 7.4 |
| WebGL2 | fit | 2 | `apply` | 6, 3, 3 | 17.5 to 18.1 | 21 | 6.7 to 7.5 |
| WebGL2 | 1 | 1 | `apply` | 0, 0, 0 | 16.8 to 17.3 | 19 | 6.5 to 6.8 |
| WebGPU | 1 | 2 | `apply` | 0, 0, 0 | 16.8 to 17.6 | 20 | 6.6 to 6.7 |
| WebGL2 | 1 | 2 | split | 0, 0, 0 | 13.3 to 13.6 | 15 | |
| WebGL2 | fit | 2 | split | 0, 0, 0 | 13.3 to 13.7 | 15 | |
| WebGPU | 1 | 2 | split | 0, 0, 0 | 13.3 to 14.0 | 15 | |

- **Split, the row holds the tick for these 354 frames.** Past about 700 it does
  not, for a reason of its own, in
  [the next section](#rich-nodes-on-the-fallback-in-webkit-2026-12-30). Every
  miss with `apply` followed a retarget frame. The frame that prepares takes 13.3
  to 14.2 ms, and that includes 1.0 to 2.1 ms of `target`, which `DagrCanvas`
  does outside its frames. `DagrCanvas` already splits, so nothing in the
  packages changed.
- **The callback is barely longer at DPR 2.** It is about 0.7 ms longer than at
  DPR 1, most of it in `apply`, and about 0.3 ms longer than on WebGPU. The
  other steps do not separate on a clock of whole milliseconds.
- **Its length alone does not explain the misses.** Callbacks of 17 to 20 ms
  miss only on the fallback at DPR 2. What WebKit does after one there was not
  traced.

Not measured: split at DPR 1, and other GPUs. Rich nodes on the fallback in
WebKit are in the next section, and `DagrCanvas` itself in
[the one after](#dagrcanvas-on-the-fallback-in-webkit-2026-12-30).

### Rich nodes on the fallback in WebKit (2026-12-30)

`tsk_612f7baa27fd`, the row above with rich nodes, on main `5c32157` with nothing
changed.

```
node bench/browser/frame-profile.mjs --browser=webkit --backend=webgl2 --motion=springs \
  --sizes=10000 --edges=smooth --nodes=rich --moving=1 --frames=1200 \
  --zoom=1 --dpr=2 --retarget=split
```

The same Apple M4 (16 GB) and Playwright's WebKit 27.2, headed, `renderer.backend`
as named, the WebGPU adapter not a fallback. As above, a scratch copy kept each
frame's times and shortened the still and control phases, and a missed tick is an
interval over 24 ms. Runs went one at a time, at 1-minute loads of 1.5 to 3.6 and
`busyCores` 1.1 to 1.7. Each run has 625 or 1,255 frames with warm-up, less the
first five. Times are in milliseconds, a run's mean but for the longest interval:

| Zoom | DPR | Missed, 625 frames | Missed, 1,255 frames | Longest interval, 1,255 frames | Ordinary frame, 1,255 frames | Frame that prepares, 1,255 frames |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | 0, 0, 0 | 0, 0, 0 | 21 to 23 | 10.6 to 10.7 | 14.4 to 14.7 |
| 1 | 2 | 0, 0, 0 | 5, 6, 3, 7 | 70 to 80 | 12.2 to 12.7 | 16.9 to 17.3 |
| fit | 1 | 0, 0, 0 | 0, 0, 0 | 21 | 10.2 to 10.4 | 14.1 to 14.2 |
| fit | 2 | 0, 0, 0 | 6, 6, 5 | 70 to 75 | 11.8 to 11.9 | 16.3 to 16.7 |

On WebGPU one 625-frame run a cell, and two of 1,255 at zoom 1 and DPR 2, missed
none. The command above, unmodified, missed 0.8%
by its own count, with a longest interval of 104 ms.

- **At DPR 1 the row holds the tick. At DPR 2 it does for about 11 s**, then has
  one interval of 70 to 80 ms at 16 to 18 s and a few of 25 to 40 ms around it.
- **No one step is responsible.** The long interval is 49 to 63 ms spent inside
  whichever step was running: `advance`, `input`, `setNodes`, `setEdges` or
  `render`.
- **It comes as the machine runs out of free memory.** The page process's
  `footprint` grew from 472 MB to 2,394 MB in 20 s, and the interval came as free
  pages ran out and macOS began compressing. On WebGPU it stayed at 395 to 464 MB,
  and on the fallback at DPR 1 at 452 to 711 MB. The GPU process stayed flat in
  all three.
- **The memory is garbage, not a leak.** WebKit's own log (`__XPC_JSC_logGC=1`)
  shows its partial collections each leaving about 90 MB more behind, by its own
  count, which only a full collection frees. In a 1,200-frame run it ran 1 full
  collection on the fallback at DPR 2, 32 at DPR 1 and 42 on WebGPU. One forced
  through Playwright's `requestGC` after 100 or 400 frames left about 330 MB
  either way. No pause for collection passed 7 ms, so the long interval is not one.
- **Collecting it removes the interval.** With a full collection forced every 4 s,
  two runs stayed under 710 MB, and at 364 to 413 MB after the first one. They
  missed one tick each, of 25 ms, and an ordinary frame took 11.0 to 11.3 ms.
- **Rich nodes are not the cause.** Plain shapes at zoom 1 and DPR 2 missed 4 in
  1,255 frames, with one interval of 82 ms. Drawing the edges alone grows the heap
  as the whole row does, and the nodes alone do not.

Why WebKit runs so few full collections there, and `DagrCanvas` itself, are in
[the next section](#dagrcanvas-on-the-fallback-in-webkit-2026-12-30). A page
cannot ask for a collection. Not measured: Safari, runs past 1,200 frames, a
machine with more memory, and other GPUs.

### DagrCanvas on the fallback in WebKit (2026-12-30)

`tsk_c46e6ae1c523`, whether `DagrCanvas` grows the way the row above does, on main
`0fd520a` with nothing changed. **It does not.** Moving edges leave garbage in
both, but WebKit collects it on `DagrCanvas` and not on the profile page, because
of how that page starts.

The same Apple M4 and WebKit 27.2, headed, one run at a time at 1-minute loads of
1.6 to 2.7. The scratch page of
[the split retarget](#the-split-retarget-on-dagrcanvas-2026-12-27), 9,887 smooth
edges and no node content, with an edit every 30 frames, so every node below the
first layer is always moving. The fallback was reached by hiding `navigator.gpu`,
and `renderer.backend` was as named. 1,196 frames a run, the page process's
`footprint` read every 1 to 2 s, a missed tick an interval over 24 ms:

| Backend | DPR | Zoom | Runs | Highest footprint | Last footprint | Full collections | Missed | Longest interval, ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| WebGL2 | 2 | 1 | 3 | 853 to 895 MB | 401 to 443 MB | 25, 25, 26 | 21, 27, 30 | 29 to 32 |
| WebGL2 | 2 | fit | 1 | 675 MB | 581 MB | 23 | 2 | 25 |
| WebGL2 | 1 | 1 | 1 | 623 MB | 560 MB | 31 | 5 | 29 |
| WebGPU | 2 | 1 | 1 | 657 MB | 539 MB | 37 | 7 | 27 |

- **Its misses are the edits.** All but two of these 92 are the interval an edit
  falls in. At zoom 1 and DPR 2 on the fallback an edit's own task takes 8.4 ms
  and a frame 13.6 to 13.8, which do not fit one tick together. With 13,170 edges
  a frame takes 18.7 ms and 91 were missed in one run, the longest 42 ms, but its
  footprint still stayed under 840 MB.
- **Why the profile page grows.** WebKit starts a full collection from a timer
  whose delay is divided by the share of the heap the last full one freed, and
  counts that share as zero when the heap came out larger
  (`GCActivityCallback::deathRate`, read in WebKit's main branch, not 27.2's). The
  profile page's first, about 1 s in and before anything moves, goes from 99 to
  311 MB at DPR 2, so by that code the timer never starts. `DagrCanvas`'s goes
  from 360 to 332, and on WebGPU the profile page's goes from 362 to 325.
- **One collection before the animation is enough.** The profile page's rich row at
  zoom 1 and DPR 2, 1,255 frames, with and without a single `requestGC` just after
  its first full collection:

| Collection forced | Runs | Highest footprint | Last footprint | Missed | Longest interval, ms |
| --- | --- | --- | --- | --- | --- |
| none | 2 | 2,105 and 2,252 MB | 2,091 and 2,244 MB | 7, 7 | 92 and 96 |
| once | 3 | 1,071 to 1,462 MB | 590 to 757 MB | 0, 0, 0 | 23 to 24 |

- **Spare time in the frame is not the reason.** WebKit also collects in the time a
  frame leaves over, but `DagrCanvas` with 13,170 edges leaves none and still had
  33 full collections.

So nothing in the packages changed. A page whose first full collection leaves a
larger heap could still grow this way with `DagrCanvas` in it. In all eleven
`DagrCanvas` pages opened here it left a smaller one. Not measured: Safari, node
content on `DagrCanvas`, other graphs, and other GPUs.

### Edges out of view left unshaped (2026-12-30)

`tsk_2d696ceda2f4`, the edit frames that missed in
[the section above](#dagrcanvas-on-the-fallback-in-webkit-2026-12-30). At zoom 1
nearly all of the 9,887 edges are out of view, and `DagrCanvas` smoothed and
uploaded every one on every frame. On a frame that is still moving, an edge more
than half a view outside what the camera shows now keeps its route's points. The
settled frame shapes every edge, as before.

The same Apple M4, WebKit 27.2 and scratch page, headed, DPR 2, on main `703f605`,
with a timer around each step. An edit every 30 frames, one run at a time in the
order main, new, new, main, main, new on the fallback at zoom 1, main then new on
WebGPU, and main, new, new, main at `fit`, at 1-minute loads of 1.5 to 1.9. Mean
ms, one per run; ordinary frames are the sixth to the nineteenth after an edit:

| Backend, zoom | Build | Path shaping | `setEdges` | `render` | Ordinary frame | Edit's own task | Missed ticks |
| --- | --- | --- | --- | --- | --- | --- | --- |
| WebGL2, 1 | main | 3.2, 3.2, 3.2 | 4.6, 4.6, 4.7 | 0.9 to 1.0 | 13.5, 13.6, 13.5 | 8.3, 8.9, 8.4 | 11, 14, 8 of 596 |
| WebGL2, 1 | this one | 0.4, 0.4, 0.3 | 1.5, 1.5, 1.5 | 0.3 to 0.4 | 6.4, 6.6, 6.5 | 10.2, 10.2, 10.2 | 0, 0, 0 of 596 |
| WebGPU, 1 | main | 3.2 | 4.6 | 1.4 | 12.8 | 6.8 | 1 of 396 |
| WebGPU, 1 | this one | 0.4 | 1.5 | 0.3 | 6.4 | 8.6 | 0 of 396 |
| WebGL2, `fit` | main | 2.3, 2.4 | 3.1, 3.1 | 0.6 | 9.7, 9.8 | 9.0, 9.3 | 1, 0 of 296 |
| WebGL2, `fit` | this one | 2.4, 2.4 | 3.1, 3.1 | 0.6 | 9.9, 9.8 | 9.4, 9.3 | 1, 0 of 296 |

- **The edit and the frame it lands in now fit one tick.** Of main's 33 misses on
  the fallback at zoom 1, 32 were on an edit. That frame went from 12.9 to 13.2 ms
  down to 6.6 to 6.7.
- **The edit's own task reads about 1.3 to 2 ms longer at zoom 1.** Nothing in it
  changed. The frame profile's steps do the same, and
  [there](#why-the-steps-beside-a-shorter-setedges-read-longer-2026-12-31) it is the
  lighter frame that slows them. Probably so here too, but this page was not rerun.
- **Fitted, nothing is out of view and nothing is gained.** The check does not
  separate from the runs without it.
- **What is left of the frame** at zoom 1 is `setEdges` 1.5 ms, `advance` 1.2 to
  1.5, `setNodes` 1.3, and the camera limits, `dressNodes` and `dressEdges` 0.4 to
  0.7 each. The frame that prepares an edit adds 1.8 to 2.1 ms, and the one that
  commits it 2.3 to 2.4.

A smoothed path can leave its route's box, by at most half its longest segment. The
check allows for that, and 300,000 random routes left theirs by at most 0.06 of the
box's width plus height, against the 0.5 allowed. A camera that `onFrame` moves by more
than half a view shows unsmoothed edges for one frame.

Not measured: Chrome, Safari, DPR 1, zooms between, node content, other graphs,
and the NVIDIA and AMD machines. The frame profile draws a renderer group with
`curve: 'smooth'`, which this does not touch; see
[the next section](#the-renderers-own-edges-out-of-view-left-unsmoothed-2026-12-30).

### The renderer's own edges out of view left unsmoothed (2026-12-30)

`tsk_5e3609cb96ff`, [the section above](#edges-out-of-view-left-unshaped-2026-12-30)
for a group with `curve: 'smooth'`, which is what `frame-profile.html` draws.
`setEdges` now takes `smoothNear`, world bounds: an edge whose curve cannot enter
them is drawn along its route's points. A later call without it, or with bounds
nearer the edge, smooths the edge again, moved or not. `--smooth=view` passes the
camera's visible bounds on every moving frame, and the default, `all`, passes
nothing, so rows stay comparable with the earlier ones.

```
node bench/browser/frame-profile.mjs --motion=springs --retarget=split \
  --sizes=10000 --edges=smooth --frames=300 --warmup=30 --zoom=1 --dpr=2 --smooth=view
```

The Apple M4, headed, 13,169 edges, every node moving, shapes only, both modes from
one build on main `dd106a4`, one run at a time with the order of the modes
alternating, at 1-minute loads of 1.5 to 3.4. `renderer.backend` was the one asked
for, on no fallback adapter, in every run. `setEdges` in ms as median / p95, one per
run. WebKit's clock reads whole milliseconds:

| Browser | Backend, zoom | `--smooth=all` | `--smooth=view` |
| --- | --- | --- | --- |
| Chrome 159 | WebGPU, 1 | 5.0 / 5.8, 5.0 / 5.8, 5.0 / 5.8 | 2.3 / 3.4, 2.3 / 3.4, 2.3 / 3.4 |
| Chrome 159 | WebGL2, 1 | 4.6 / 5.8, 4.6 / 5.6 | 2.2 / 3.3, 2.2 / 3.3 |
| Chrome 159 | WebGPU, `fit` | 5.0 / 5.8, 5.0 / 5.8 | 5.1 / 6.0, 5.1 / 6.0 |
| WebKit 27.2 | WebGPU, 1 | 5 / 6, 5 / 6, 5 / 6 | 3 / 4, 3 / 4, 3 / 4 |
| WebKit 27.2 | WebGL2, 1 | 5 / 6, 5 / 6 | 3 / 3, 3 / 3 |
| WebKit 27.2 | WebGPU, `fit` | 5 / 6, 5 / 6 | 5 / 6, 5 / 6 |

- **At zoom 1 `setEdges` takes about half as long in Chrome.** No run in either mode
  missed a tick, so this is headroom rather than a row that newly holds.
- **Fitted, nothing is out of view,** and the check costs about 0.1 ms in Chrome.
- **Steps the option does not touch read longer beside it.** At zoom 1 in Chrome on
  WebGPU, `advance` went from 0.8 ms to 0.9 to 1.0 and `commit` from 3.5 to 3.8 up to
  4.2 to 4.4. The edit's own task on `DagrCanvas` did the same in the section above.
  See [why](#why-the-steps-beside-a-shorter-setedges-read-longer-2026-12-31).

Not measured: DPR 1, zooms between, rich nodes, other graphs, Safari, and the
NVIDIA and AMD machines.

### Why the steps beside a shorter setEdges read longer (2026-12-31)

`tsk_1eefdcecb8c7`. The steps `smoothNear` does not touch read longer because the
frame has less work in it, not because the option gives them any. `--spin=2.8` shows
it: every animated frame ends with a 2.8 ms busy-wait, about what `--smooth=view`
saves, outside every timed step and touching no dagr data.

```
node bench/browser/frame-profile.mjs --motion=springs --retarget=split --sizes=10000 \
  --edges=smooth --frames=600 --warmup=30 --zoom=1 --dpr=2 --smooth=view --spin=2.8
```

The Apple M4, headed, on main `2632a49` plus the option, WebGPU and no fallback
adapter in every run, one run at a time with the order of the modes reversed in the
second round, at 1-minute loads of 1.5 to 3.0. Mean ms, one per run. `target`,
`prepare` and `commit` are averaged over a run's 21 or 22 retargets:

| Browser | Step | `all` | `all`, spin | `view` | `view`, spin |
| --- | --- | --- | --- | --- | --- |
| Chrome 159 | `input` | 0.50, 0.51, 0.49 | 0.48, 0.47, 0.47 | 0.66, 0.68, 0.62 | 0.52, 0.55, 0.54 |
| Chrome 159 | `setNodes` | 1.12, 1.13, 1.11 | 1.06, 1.04, 1.06 | 1.36, 1.34, 1.26 | 1.20, 1.24, 1.24 |
| Chrome 159 | `setEdges` | 5.05, 5.07, 5.03 | 4.73, 4.81, 4.92 | 2.51, 2.49, 2.41 | 2.19, 2.22, 2.21 |
| Chrome 159 | `target` | 1.09, 1.02, 1.05 | 1.07, 1.05, 0.96 | 1.40, 1.37, 1.46 | 1.20, 1.16, 1.16 |
| Chrome 159 | `advance` | 0.79, 0.82, 0.83 | 0.78, 1.22, 1.32 | 1.01, 1.00, 1.68 | 1.29, 0.87, 0.86 |
| Chrome 159 | `prepare` | 2.46, 2.49, 2.37 | 2.35, 2.89, 3.13 | 3.06, 2.94, 3.71 | 2.90, 2.46, 2.52 |
| Chrome 159 | `commit` | 3.60, 3.56, 3.67 | 3.35, 3.81, 3.78 | 4.29, 4.33, 5.03 | 4.55, 4.01, 3.78 |
| WebKit 27.2 | `input` | 0.58, 0.54, 0.50 | 0.50, 0.53, 0.49 | 0.63, 0.63, 0.64 | 0.54, 0.54, 0.54 |
| WebKit 27.2 | `setNodes` | 1.06, 1.03, 1.04 | 1.02, 1.04, 1.02 | 1.17, 1.23, 1.18 | 1.06, 1.04, 1.05 |
| WebKit 27.2 | `setEdges` | 5.03, 5.04, 5.03 | 4.96, 4.98, 4.95 | 3.01, 3.01, 3.05 | 2.71, 2.73, 2.77 |
| WebKit 27.2 | `target` | 1.45, 1.45, 1.35 | 1.55, 1.50, 1.42 | 1.65, 1.75, 1.84 | 1.30, 1.30, 1.65 |
| WebKit 27.2 | `advance` | 1.36, 1.33, 1.33 | 1.29, 1.37, 1.38 | 1.66, 1.55, 1.71 | 1.43, 1.62, 1.41 |
| WebKit 27.2 | `prepare` | 2.60, 2.55, 2.70 | 2.60, 2.55, 2.63 | 3.00, 3.05, 3.00 | 2.70, 2.70, 2.45 |
| WebKit 27.2 | `commit` | 3.40, 4.05, 3.75 | 3.90, 3.70, 3.75 | 4.30, 4.35, 4.70 | 4.15, 4.05, 3.85 |

- **Spinning gives most of the time back.** `input`, `setNodes` and `target` read
  longer with `view` in every run of both browsers. With the spin they are back
  level with `all` in WebKit, bar one `target`, and most of the way in Chrome.
- **So `smoothNear` has nothing to fix.** When two rows differ in how much work a
  frame does, compare a step between them with `--spin` on the lighter one.
- **Which part of the machine slows was not separated.** A processor that lowers its
  clock when it is less busy would do this, and so would caches that empty while it
  idles.
- **`advance` in Chrome runs at one of two speeds** for a whole run, near 0.8 or
  1.25 ms (1.0 or 1.7 with `view` alone). Four of these twelve runs were slow, and
  `prepare` and `commit` read longer in them. That is a separate effect, traced in
  [the next section](#edge-entries-kept-side-by-side-2026-12-31). WebKit does not
  show it.

One run missed a tick, one frame of 600 in Chrome with `all` and the spin. Not
measured: the WebGL2 fallback, DPR 1, `fit`, rich nodes, `DagrCanvas`, Safari, and
the NVIDIA and AMD machines.

### Edge entries kept side by side (2026-12-31)

`tsk_dc56cef39557`. In some Chrome runs `advance` took about 1.3 ms rather than 0.8
for the whole run, all of it in the edge half. **It was where the edges' entries sat
in memory, not how V8 compiled the step.** `resync` makes each new edge's entry and
then its first lists, so the entries start out 424 or 580 bytes apart. Usually a
collection copies them side by side, 44 bytes apart. When one keeps them where they
are, the lists die at the first retarget but the entries stay spread out, and every
frame pays a cache miss per edge.

`resync` now copies each entry as it fills its map, so they start side by side. In
Node, 70,779 random operations over 1,500 scenes gave the same frames as main.

The Apple M4, headed, Chrome 159, `renderer.backend` `webgpu`, not a fallback
adapter, zoom 1, DPR 2, 10,000 nodes and 13,169 smooth edges, all moving, main
`c187515`, one run at a time. These come from a scratch copy of the profile with 200
animated frames after its 600 still ones, and a build that prints 4,000 entries'
addresses through `--js-flags=--allow-natives-syntax`. A collection forced right
after `resync` brings the slow layout on every time:

| Build | Collection after `resync` | Edges' `advance`, mean ms | Bytes between entries, median |
| --- | --- | --- | --- |
| main | forced | 1.14, 1.17, 1.15 | 580, 580, 580 |
| this one | forced | 0.64, 0.66, 0.65 | 44, 44, 44 |
| this one | not forced | 0.62, 0.63 | 44, 44 |

Without the addresses or any flag, 12 pairs with the order alternating, 1-minute
loads of 2.2 to 4.0:

| Build | Whole `advance`, mean ms per run | Slow runs |
| --- | --- | --- |
| main | 0.81 to 0.89, and 1.29 and 1.38 | 2 of 12 |
| this one | 0.79 to 0.91 | 0 of 12 |

- **The slow runs are too rare for that second table to settle it alone.** An earlier
  12 on main had one. The forced collection is the evidence.
- **Copying the entries in the middle of a slow run made it fast**, in all four slow
  runs tried: 1.15 to 1.26 ms before, 0.59 to 0.66 after. In one of them `advance`
  was made to recompile first, which left it at 1.09.
- **Ruled out:** the frame's points were allocated young in slow and fast runs alike,
  the lists and points had the same element kinds and hidden classes, and the
  optimised step inlined the same function.
- WebKit 27.2 reads the same with either build: 1.48 and 1.42 ms on main, 1.45 and
  1.48 on this one.

Edges added later, through `apply`, are in
[the next section](#edges-added-to-an-empty-scene-2027-01-01). Not measured: the WebGL2
fallback, DPR 1, `fit`, and the NVIDIA and AMD machines.

### Edges added to an empty scene (2027-01-01)

`tsk_1a89d18171b1`. **Edges added through `apply` could spread out in memory the same
way, and `DagrCanvas` with `animate` adds them like that** when it mounts with an empty
graph that is filled afterwards: it calls `resync` with no edges, then `apply` with all of them.
`apply` now copies the entries it adds as `resync` does, so each call's start side by
side.

The Apple M4, headed, Chrome 159, `renderer.backend` `webgpu`, not a fallback adapter,
zoom 1, DPR 2, 10,000 nodes, smooth edges, main `bdd7e9f`, one run at a time, 1-minute
loads of 1.1 to 2.3. The profile's rows come from a scratch copy that starts empty and
adds its 13,169 edges through `apply`, all moving. The `DagrCanvas` rows fill an empty
graph with 9,887 edges after mounting, then make one node taller or shorter every 30
frames. Each time is the edge half of `advance` over 170 moving frames, and a collection is
forced right after the add except where noted:

| Drawn through | Build | Edges' `advance`, mean ms per run | Bytes between entries, median |
| --- | --- | --- | --- |
| profile | main | 0.97, 0.95, 0.93 | 424, 424, 424 |
| profile | this one | 0.60, 0.63, 0.62 | 44, 44, 44 |
| profile, not forced | main | 0.60 | 44 |
| profile, not forced | this one | 0.62 | 44 |
| `DagrCanvas` | main | 0.86, 0.87, 0.84 | 416, 416, 416 |
| `DagrCanvas` | this one | 0.55, 0.59, 0.56 | 44, 44, 44 |

- **Without the forced collection the one run on main was fast.** How often a page
  hits the slow layout on its own was not measured.
- The add costs no more: a median of 3.8 ms for 13,169 edges in Node, against 3.9 on
  main.
- In Node, 70,779 random operations over 1,500 scenes gave the same frames as main.

Edges added a few at a time are in
[the next section](#edges-added-a-few-at-a-time-2027-01-02). Not measured: WebKit, the
WebGL2 fallback, DPR 1, `fit`, and the NVIDIA and AMD machines.

### Edges added a few at a time (2027-01-02)

`tsk_5dfd36e07689`. `apply` lays the entries it adds side by side only within one call,
so a graph grown by many small edits could still spread them out. **It hardly does, and
nothing changed in the package**: a `DagrCanvas` grown by 50 edits spends about 0.05 ms a
frame more in the edge half of `advance` than one filled at once.

The Apple M4, headed, Chrome 159, `renderer.backend` `webgpu`, not a fallback adapter,
zoom 1, DPR 2, 10,000 nodes, smooth edges, one run at a time. The method is the section
above's: 13,169 edges in the profile copy, all moving, 9,887 in `DagrCanvas`, and the
edge half of `advance` over 170 moving frames. The profile copy steps once after each
call and `DagrCanvas` draws four frames after each edit, except where noted. The last
column is the share of neighbouring entries at most 64 bytes apart, taken over each
quarter of the scene. The median gap was 44 bytes in every quarter.

| Drawn through | Edges added | Edges' `advance`, mean ms per run | Entries close together |
| --- | --- | --- | --- |
| profile | one call | 0.61, 0.58, 0.59, 0.62 | 99% to 100% |
| profile | 10 a call | 0.90, 0.86, 0.89 | 99% to 100% |
| profile | 10 a call, one collection forced at the end | 0.90, 0.92, 0.91 | 96% to 99% |
| profile | 10 a call, a collection forced after each | 0.96, 1.03, 1.04 | 85% to 89% |
| profile | 1 a call | 0.97, 0.99, 0.95 | 79% to 95% |
| profile | 10 a call, no steps between | 0.58, 0.60, 0.64 | 100% |
| profile | one call, then 1,317 steps with nothing moving | 0.82, 0.85, 0.81 | 98% to 100% |
| `DagrCanvas` | one edit | 0.41, 0.42, 0.40 | 97% to 100% |
| `DagrCanvas` | 200 an edit | 0.46, 0.46, 0.45 | 94% to 99% |
| `DagrCanvas` | 200 an edit, a collection forced after each | 0.56, 0.55, 0.53 | 81% to 99% |

- **Most of the profile's 0.3 ms is how V8 compiled `advance`, not memory.** It goes when
  nothing steps between the calls, and comes back for edges added in one call once
  `advance` has run 1,317 times with nothing moving. Making V8 recompile `advance` partway
  through took 10 a call from 0.85 to 0.93 ms down to 0.65 to 0.76, in three runs. Why the
  first code stays slower was not traced.
- **Entries can be spread out by force.** With a collection after every call, recompiling
  did not help (0.84 and 0.88 ms before, 1.17 and 1.20 after), and copying the entries
  again then took it to 0.59 and 0.72. A page does not collect that often.
- **Where `DagrCanvas`'s 0.05 ms comes from was not separated.** It is too small a share
  of a 16.7 ms frame to add repacking for. One run filled at once on 2027-01-01, before
  `DagrCanvas` last changed, read 0.45 and showed no gap.
- Tried and dropped: moving the moving edge's step into a function of its own. The
  profile copy got faster (0.66 to 0.74 ms) and `DagrCanvas` slower (0.52 and 0.54,
  against 0.45 and 0.46 in the same session), in one or two runs each.

The profile's first one or two values in each row, except the collection after each
call, are from 2027-01-01 on main `7df57ad`, whose render build is byte for byte the
same as `be1526a`'s, where the rest ran at 1-minute loads of 1.5 to 3.9. Not measured:
WebKit, the WebGL2 fallback, DPR 1, `fit`, and the NVIDIA and AMD machines.

### Sizes below 10,000 on the Apple M4 (2026-11-13)

`tsk_ad4b7ce0d93b`, the matrix's smaller sizes. The rows
[above](#the-same-matrix-on-an-apple-m4-2026-10-31) at 1,000, 2,500 and
5,000 nodes, on main `918042d`, nothing changed.

```
python3 -m http.server 8733 --bind 127.0.0.1    # from the repo root
DAGR_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
DAGR_CHROMIUM_ARGS=--enable-webgpu-developer-features \
node bench/browser/frame-profile.mjs \
  --motion=springs --sizes=1000,2500,5000 --edges=straight,smooth --moving=1,0.1 --frames=1200 --dpr=1   # then --dpr=2
```

The same Apple M4 Mac mini, now on Google Chrome 157.0.8103.51, headed and
launched by the script with `--enable-webgpu-developer-features`. The adapter,
probed at run time, was `apple` `metal-3` (`Apple M4`), not a fallback, and
`renderer.backend` was `webgpu` on every row of every run. Viewport 1280 by
720, `fit` (zoom 0.2215, 0.1407 and 0.1007 at the three sizes), 1,281, 3,238
and 6,551 edges, 60 warm-up and 1,200 measured frames per mode, 42 retargets
per animated mode, control tick 16.7 ms in every run. Three runs at each DPR,
DPR 1 and 2 alternating, one at a time, load average 2.4 to 4.3 at the start
of each (read with `uptime`), which was not controlled. Columns as above.

| DPR | Nodes | Edges | Motion | Interval p95 | Past one tick | `apply` | `advance` | `setNodes` | `setEdges` | `render` | Holds the tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1,000 | straight | still | 18.7 | 0% to 0.1% | | | | | 0.4 | yes |
| 1 | 1,000 | straight | all moving | 18.6 to 18.7 | 0%, 0%, 0.1% | 3.0 to 3.4 | 0.7 to 0.9 | 0.6 | 0.5 to 0.6 | 0.4 | yes |
| 1 | 1,000 | straight | a tenth | 18.6 to 18.7 | 0%, 0%, 0% | 0.5 | 0.2 | 0.6 | 0.5 | 0.5 | yes |
| 1 | 1,000 | smooth | still | 18.6 to 18.7 | 0% to 0.1% | | | | | 0.3 to 0.4 | yes |
| 1 | 1,000 | smooth | all moving | 18.7 | 0.1%, 0%, 0% | 3.6 to 4.1 | 0.6 to 0.8 | 0.4 | 2.4 to 2.5 | 0.4 | yes |
| 1 | 1,000 | smooth | a tenth | 18.7 | 0%, 0%, 0% | 0.8 to 1.0 | 0.2 | 0.6 | 1.1 | 0.5 | yes |
| 1 | 2,500 | straight | still | 18.6 to 18.7 | 0% to 0.1% | | | | | 0.3 to 0.4 | yes |
| 1 | 2,500 | straight | all moving | 18.7 | 0%, 0%, 0% | 5.0 to 5.6 | 1.2 to 1.3 | 0.9 to 1.0 | 0.8 to 0.9 | 0.4 | yes |
| 1 | 2,500 | straight | a tenth | 18.6 to 18.7 | 0%, 0%, 0% | 0.9 to 1.0 | 0.3 to 0.4 | 1.2 to 1.3 | 0.7 to 0.8 | 0.4 | yes |
| 1 | 2,500 | smooth | still | 18.7 | 0% | | | | | 0.3 | yes |
| 1 | 2,500 | smooth | all moving | 18.6 | 0%, 0%, 0% | 3.8 to 4.2 | 0.9 to 1.3 | 0.4 to 0.6 | 1.6 to 1.9 | 0.2 | yes |
| 1 | 2,500 | smooth | a tenth | 18.7 | 0%, 0%, 0.3% | 1.1 to 1.2 | 0.2 to 0.3 | 0.7 to 0.8 | 1.4 to 1.6 | 0.5 | yes |
| 1 | 5,000 | straight | still | 18.7 | 0% to 0.1% | | | | | 0.3 | yes |
| 1 | 5,000 | straight | all moving | 18.7 | 0%, 0%, 0% | 4.2 to 4.7 | 1.8 to 2.0 | 0.7 to 0.9 | 0.5 to 0.6 | 0.2 | yes |
| 1 | 5,000 | straight | a tenth | 18.7 | 0%, 0%, 0% | 1.2 to 1.4 | 0.5 to 0.7 | 1.7 | 1.2 to 1.3 | 0.4 | yes |
| 1 | 5,000 | smooth | still | 18.6 to 18.7 | 0% to 0.1% | | | | | 0.3 | yes |
| 1 | 5,000 | smooth | all moving | 17.8 to 18.6 | 0%, 0%, 0% | 4.9 to 5.4 | 0.8 to 1.0 | 0.6 | 2.8 to 3.3 | 0.3 | yes |
| 1 | 5,000 | smooth | a tenth | 18.6 to 18.7 | 0%, 0%, 0% | 0.8 | 0.2 | 0.6 | 1.3 | 0.3 to 0.4 | yes |
| 2 | 1,000 | straight | still | 18.6 to 18.7 | 0% | | | | | 0.4 | yes |
| 2 | 1,000 | straight | all moving | 18.7 | 0%, 0%, 0% | 3.1 to 3.2 | 0.7 to 0.9 | 0.6 | 0.5 to 0.6 | 0.4 | yes |
| 2 | 1,000 | straight | a tenth | 18.7 | 0%, 0%, 0% | 0.5 | 0.2 | 0.6 to 0.7 | 0.5 | 0.5 | yes |
| 2 | 1,000 | smooth | still | 18.6 to 18.7 | 0% to 0.2% | | | | | 0.3 to 0.4 | yes |
| 2 | 1,000 | smooth | all moving | 18.7 | 0%, 0%, 0% | 3.4 to 4.0 | 0.5 to 0.6 | 0.3 to 0.4 | 2.0 to 2.4 | 0.3 to 0.4 | yes |
| 2 | 1,000 | smooth | a tenth | 18.6 to 18.7 | 0%, 0.1%, 0% | 0.8 to 0.9 | 0.2 | 0.5 to 0.6 | 1.0 to 1.1 | 0.4 to 0.5 | yes |
| 2 | 2,500 | straight | still | 18.6 to 18.7 | 0% to 0.2% | | | | | 0.3 | yes |
| 2 | 2,500 | straight | all moving | 18.7 | 0%, 0%, 0% | 4.5 to 5.5 | 1.0 to 1.3 | 0.9 to 1.0 | 0.7 to 0.8 | 0.3 to 0.4 | yes |
| 2 | 2,500 | straight | a tenth | 18.6 to 18.7 | 0.2%, 0%, 0% | 0.9 | 0.3 to 0.4 | 1.1 to 1.2 | 0.7 | 0.4 | yes |
| 2 | 2,500 | smooth | still | 18.7 | 0% to 0.2% | | | | | 0.3 | yes |
| 2 | 2,500 | smooth | all moving | 18.7 | 0%, 0%, 0% | 3.6 to 4.1 | 0.6 to 1.0 | 0.4 to 0.7 | 1.6 to 1.9 | 0.2 | yes |
| 2 | 2,500 | smooth | a tenth | 18.6 to 18.7 | 0%, 0%, 0% | 1.0 | 0.2 to 0.3 | 0.7 to 0.8 | 1.4 to 1.5 | 0.4 to 0.5 | yes |
| 2 | 5,000 | straight | still | 18.7 | 0% | | | | | 0.3 | yes |
| 2 | 5,000 | straight | all moving | 18.6 to 18.7 | 0%, 0%, 0% | 4.3 to 4.7 | 1.4 to 1.7 | 0.7 to 1.0 | 0.5 to 0.6 | 0.2 | yes |
| 2 | 5,000 | straight | a tenth | 18.6 to 18.7 | 0%, 0%, 0% | 1.2 to 1.3 | 0.4 to 0.5 | 1.4 to 1.6 | 0.9 to 1.1 | 0.4 | yes |
| 2 | 5,000 | smooth | still | 18.7 | 0% to 0.5% | | | | | 0.3 | yes |
| 2 | 5,000 | smooth | all moving | 18.6 | 0%, 0%, 0% | 5.5 to 5.9 | 0.7 to 0.8 | 0.6 | 2.8 to 3.3 | 0.3 | yes |
| 2 | 5,000 | smooth | a tenth | 18.6 to 18.7 | 0%, 0%, 0% | 0.8 to 1.1 | 0.2 | 0.6 | 1.3 to 1.4 | 0.3 to 0.4 | yes |

`input` was 0.2 to 1.0 ms on every animated row and the interval median was
16.7 ms on every row of every run. The interval p95 was at or below 18.7 ms
on every row, which is this Chrome's control too, as at 10,000 nodes. Where
an animated row missed a tick it was one to four intervals in 1,200, the
longest 105 ms; the still rows missed up to six (0.5%), the longest 104 ms.

**GPU time per frame**, from `--gpu` with the same launch, one run at each DPR
straight after the six above. The runner accepted both, with timestamps at a
1 ns grain. Medians / 95th percentiles of the frame's passes summed, in
milliseconds:

| DPR | Nodes | Edges | Still | All moving | A tenth moving |
| --- | --- | --- | --- | --- | --- |
| 1 | 1,000 | straight | 0.27 / 0.28 | 0.29 / 0.29 | 0.28 / 0.29 |
| 1 | 1,000 | smooth | 0.31 / 0.32 | 0.31 / 0.32 | 0.31 / 0.32 |
| 1 | 2,500 | straight | 0.31 to 0.32 / 0.32 | 0.33 / 0.34 | 0.32 / 0.32 |
| 1 | 2,500 | smooth | 0.39 / 0.40 | 0.41 / 0.41 | 0.40 / 0.41 |
| 1 | 5,000 | straight | 0.37 / 0.38 | 0.38 / 0.39 | 0.38 / 0.38 |
| 1 | 5,000 | smooth | 0.52 / 0.53 | 0.57 / 0.84 | 0.53 / 0.54 |
| 2 | 1,000 | straight | 1.00 / 1.01 | 1.00 / 1.01 | 1.00 / 1.01 |
| 2 | 1,000 | smooth | 1.03 / 1.03 | 1.03 / 1.08 | 1.03 / 1.04 |
| 2 | 2,500 | straight | 1.02 to 1.03 / 1.03 | 1.05 / 1.07 | 1.03 / 1.04 |
| 2 | 2,500 | smooth | 1.11 / 1.12 | 1.10 / 1.12 | 1.12 / 1.13 |
| 2 | 5,000 | straight | 1.06 / 1.07 | 1.08 / 1.10 | 1.07 / 1.42 |
| 2 | 5,000 | smooth | 1.25 / 1.26 | 1.26 / 1.64 | 1.25 / 1.28 |

With timestamp queries on, every row missed 0% to 0.4% of ticks. The longest
single GPU frame was 5.2 ms at DPR 1 and 6.5 ms at DPR 2.

- **Every row holds the tick at all three sizes**, smooth edges with every
  node moving included, at both ratios. The animated rows' 0% to 0.3% of
  ticks past one is within the still rows' 0% to 0.5% on the same scenes.
  The row that barely misses at 10,000 on this machine (Chrome 156 there,
  157 here) holds at 5,000 and below.
- **The heaviest row is smooth edges, all moving, at 5,000 nodes.** Between
  retargets `setEdges` is 2.8 to 3.3 ms and `advance` 0.7 to 1.0, against
  6.1 to 7.3 and 1.6 to 2.3 at 10,000; a retarget frame's `apply` is 4.9 to
  5.9 ms, against 13.4 to 14.4. Those step medians sum to under 12 ms on a
  retarget frame, inside one tick, where at 10,000 they do not.
- **The GPU frame is set by the pixels more than the scene.** DPR 2 adds about
  0.7 ms on every row, as it does at 10,000, while going from 1,000 to 5,000
  nodes adds less than 0.3 ms at the median at either DPR.
- **Two step readings are not explained.** `setNodes` reads higher with a
  tenth moving than with all moving with straight edges at 2,500 and 5,000
  (1.1 to 1.7 ms against 0.7 to 1.0) and smooth at 1,000 and 2,500 (0.5 to
  0.8 against 0.3 to 0.7), and level on the other two, and with
  every node moving `advance` reads higher with straight edges than smooth at
  5,000 (1.4 to 2.0 against 0.7 to 1.0), the reverse of 10,000. Both orderings
  hold in every run at both ratios, so they are not run-to-run spread; neither
  was traced.

Hit testing is not in these rows. Still not covered by the matrix: on the
NVIDIA adapter, sizes below 10,000 and unrounded GPU timestamps; on either
machine, a zoom other than `fit`, rich nodes and the WebGL2 fallback.

### Zoom 1 at 10,000 nodes on the Apple M4 (2026-11-13)

`tsk_ad4b7ce0d93b`, the matrix's first zoom other than `fit` (zoom 1 was
measured outside the matrix in
[GPU time per pass](#gpu-time-per-pass-on-webgpu-m410) above). The
10,000-node rows [above](#the-same-matrix-on-an-apple-m4-2026-10-31) at zoom
1, on main `766fd04`, nothing changed.

```
python3 -m http.server 8733 --bind 127.0.0.1    # from the repo root
DAGR_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
DAGR_CHROMIUM_ARGS=--enable-webgpu-developer-features \
node bench/browser/frame-profile.mjs \
  --motion=springs --sizes=10000 --edges=straight,smooth --moving=1,0.1 --frames=1200 --zoom=1 --dpr=1   # then --dpr=2
```

The same Apple M4 Mac mini, on Google Chrome 157.0.8103.51, headed and
launched by the script with `--enable-webgpu-developer-features`. The adapter,
probed at run time, was `apple` `metal-3` (`Apple M4`), not a fallback, and
`renderer.backend` was `webgpu` on every row of every run. Viewport 1280 by
720, zoom 1 about the fitted view's centre, where `fit` is 0.0715: the view
spans about a fourteenth of the fitted view's width and height (about 1/196
of its area), rectangles are 90 by 50 CSS pixels and circles 50 across. 13,169 edges, 60 warm-up and 1,200 measured frames per
mode, 42 retargets per animated mode, control tick 16.7 ms in every run. Three
runs at each DPR, DPR 1 and 2 alternating, one at a time, load average 2.8 to
4.7 at the start of each (read with `uptime`), which was not controlled.
Columns as above.

| DPR | Edges | Motion | Interval p95 | Past one tick | `apply` | `advance` | `setNodes` | `setEdges` | `render` | Holds the tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | straight | still | 18.6 to 18.7 | 0% | | | | | 0.4 | yes |
| 1 | straight | all moving | 18.5 to 18.6 | 0%, 0%, 0% | 10.4 to 11.3 | 1.7 to 2.1 | 1.1 | 0.9 | 0.3 | yes |
| 1 | straight | a tenth | 18.6 to 18.7 | 0%, 0%, 0% | 1.0 | 0.7 | 1.4 to 1.5 | 0.7 | 0.3 | yes |
| 1 | smooth | still | 18.6 to 18.7 | 0% to 0.2% | | | | | 0.3 to 0.4 | yes |
| 1 | smooth | all moving | 18.2 to 18.4 | 0.3%, 0.3%, 0.3% | 13.2 to 13.7 | 2.2 to 2.4 | 1.2 to 1.3 | 6.9 to 7.0 | 0.6 | **no**, barely |
| 1 | smooth | a tenth | 18.5 to 18.6 | 0%, 0%, 0% | 1.4 to 1.5 | 0.4 to 0.5 | 1.1 to 1.2 | 2.5 to 2.8 | 0.7 | yes |
| 2 | straight | still | 18.6 to 18.7 | 0% | | | | | 0.4 | yes |
| 2 | straight | all moving | 18.4 to 18.6 | 0%, 0%, 0% | 10.1 to 10.7 | 1.8 | 1.1 to 1.2 | 0.9 to 1.3 | 0.3 | yes |
| 2 | straight | a tenth | 18.6 to 18.7 | 0%, 0.1%, 0% | 1.0 | 0.4 to 0.5 | 1.2 to 1.3 | 0.7 to 0.8 | 0.3 | yes |
| 2 | smooth | still | 18.6 to 18.7 | 0% to 0.2% | | | | | 0.3 to 0.4 | yes |
| 2 | smooth | all moving | 18.5 to 18.6 | 0.3%, 0.3%, 0.2% | 13.2 to 14.3 | 1.6 to 2.1 | 1.2 | 7.0 to 7.2 | 0.6 | **no**, barely |
| 2 | smooth | a tenth | 17.4 to 18.6 | 0%, 0%, 0% | 1.3 to 1.5 | 0.3 to 0.4 | 1.2 | 2.8 to 2.9 | 0.7 | yes |

`input` was 0.4 to 0.9 ms on every animated row and the interval median was
16.7 ms on every row of every run. The interval p95 was at or below 18.7 ms on
every row, this Chrome's control too.

**GPU time per frame**, from `--gpu` with the same launch, one run at each DPR
straight after the six above. The runner accepted both, with timestamps at a
1 ns grain. Medians / 95th percentiles of the frame's passes summed, in
milliseconds:

| DPR | Edges | Still | All moving | A tenth moving |
| --- | --- | --- | --- | --- |
| 1 | straight | 0.36 / 0.36 to 0.37 | 0.36 / 0.36 | 0.36 / 0.36 |
| 1 | smooth | 0.49 / 0.50 | 0.46 / 0.48 | 0.49 / 0.89 |
| 2 | straight | 1.07 / 1.07 to 1.08 | 1.06 / 1.37 | 1.07 / 1.08 |
| 2 | smooth | 1.20 / 1.21 | 1.17 / 1.21 | 1.19 / 1.62 |

With timestamp queries on, the smooth all-moving rows missed 0.6% (DPR 1) and
0.8% (DPR 2) of ticks and every other row 0% to 0.1%. The longest single GPU
frame was 0.95 ms at DPR 1 and 1.64 ms at DPR 2.

- **Zoom 1 holds the same rows as `fit`.** Every row holds the tick except
  smooth edges with every node moving, which barely misses it: 0.2% to 0.3%
  of ticks, against the still modes' 0% to 0.2% on the same scene. In five of
  six runs the moving mode missed more than the still mode measured just
  before it, and every run of that row had an interval of two ticks (33.3 to
  35.4 ms), though still modes had longer single intervals in some runs
  (up to 89 ms), so the two-tick interval is not unique to the moving mode.
  At `fit` the same row missed 0.1% to 0.8%.
- **The row that misses spends the same CPU time as at `fit`.** Every node
  and edge is updated and submitted whatever the camera shows. For smooth
  edges with every node moving, `setEdges` is 6.9 to 7.2 ms against 6.1 to
  7.3, `advance` 1.6 to 2.4 against 1.6 to 2.3, and a retarget's `apply` 13.2
  to 14.3 against 13.4 to 14.4. Some straight-edge steps read higher than at
  `fit`, such as `advance` with a tenth moving at DPR 1 (0.7 ms against 0.3
  to 0.4) and with every node moving (1.7 to 2.1 against 1.1 to 1.7), with
  no missed ticks; not traced. The `fit` rows ran on Chrome 156, these on 157.
- **The GPU frame is shorter at zoom 1 than at `fit`** on every row: 0.36
  against 0.50 to 0.52 ms at the median with straight edges at DPR 1, 0.46 to
  0.49 against 0.86 to 0.97 with smooth edges, and 1.17 to 1.20 against 1.51
  to 1.57 with smooth edges at DPR 2. This matches
  [GPU time per pass](#gpu-time-per-pass-on-webgpu-m410) above: at zoom 1 most of the graph is outside the viewport, so the node and
  edge draws shrink while the per-pixel passes stay. At DPR 2 that section
  measured 1.06 ms straight and 1.20 smooth at zoom 1, against 1.06 to 1.07
  and 1.17 to 1.20 here.

Hit testing is not in these rows. Still not covered by the matrix: on the
NVIDIA adapter, sizes below 10,000, a zoom other than `fit` and unrounded GPU
timestamps; on either machine, rich nodes and the WebGL2 fallback.

### Rich nodes at 10,000 on the Apple M4 (2026-11-14)

`tsk_ad4b7ce0d93b`, the matrix's first rows with rich nodes. The
10,000-node rows [above](#the-same-matrix-on-an-apple-m4-2026-10-31) with
`--nodes=rich`, at `fit` and at zoom 1, on main `31993d1`, nothing changed.
The harness refuses `--moving=0.1` with rich nodes (their feed hands every
node to the tiers each frame), so there are no tenth-moving rows.

```
python3 -m http.server 8733 --bind 127.0.0.1    # from the repo root
DAGR_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
DAGR_CHROMIUM_ARGS=--enable-webgpu-developer-features \
node bench/browser/frame-profile.mjs \
  --motion=springs --sizes=10000 --edges=straight,smooth --nodes=rich --moving=1 --frames=1200 --zoom=fit --dpr=1
  # then --dpr=2, and both again with --zoom=1
```

The same Apple M4 Mac mini, on Google Chrome 157.0.8103.51, headed and
launched by the script with `--enable-webgpu-developer-features`. The adapter,
probed at run time, was `apple` `metal-3` (`Apple M4`), not a fallback, and
`renderer.backend` was `webgpu` on every row of every run. Viewport 1280 by
720, 13,169 edges, 60 warm-up and 1,200 measured frames per mode, 42 to 44
retargets per animated mode, control tick 16.7 ms in every run. At `fit`
(zoom 0.0715) no tier is open and the overlay holds no elements; at zoom 1 it
had 86 to 88 labels attached at the end of each mode. Three runs at each zoom and DPR, DPR 1 and 2
alternating, one at a time, load average 2.9 to 4.7 at the start of each
(read with `uptime`), which was not controlled. Columns as above, with
`richNodes` (every node's `setNode`) and `sync` (the overlay's cull and
placement) from
[the rich-node tiers](#frame-profile-on-webgpu-m410a) of 2026-10-18.

| DPR | Zoom | Edges | Motion | Interval p95 | Past one tick | `apply` | `advance` | `setNodes` | `setEdges` | `richNodes` | `sync` | `render` | Holds the tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | fit | straight | still | 18.6 to 18.7 | 0% to 0.1% | | | | | | 0.8 | 0.4 | yes |
| 1 | fit | straight | all moving | 18.2 to 18.6 | 0%, 0%, 0% | 8.3 to 10.5 | 1.5 to 1.6 | 1.1 to 1.3 | 1.0 to 1.4 | 1.1 | 0.2 | 0.3 | yes |
| 1 | fit | smooth | still | 18.6 to 18.7 | 0% | | | | | | 1.0 to 1.2 | 0.3 to 0.4 | yes |
| 1 | fit | smooth | all moving | 18.5 to 18.6 | 0.7%, 0.8%, 1.4% | 14.0 to 16.5 | 1.6 to 2.2 | 1.2 to 1.4 | 5.9 to 7.3 | 1.1 to 1.3 | 0.2 | 0.6 to 0.7 | **no** |
| 2 | fit | straight | still | 18.7 | 0% | | | | | | 0.8 | 0.4 | yes |
| 2 | fit | straight | all moving | 18.1 to 18.6 | 0%, 0%, 0% | 10.2 to 11.3 | 1.6 to 1.8 | 1.1 | 1.4 | 1.0 to 1.1 | 0.2 | 0.3 | yes |
| 2 | fit | smooth | still | 18.7 | 0% | | | | | | 1.0 | 0.3 to 0.4 | yes |
| 2 | fit | smooth | all moving | 18.6 | 1.3%, 1.3%, 1.1% | 14.6 to 16.8 | 2.2 to 2.6 | 1.2 | 6.1 to 7.3 | 1.2 | 0.2 | 0.7 | **no** |
| 1 | 1 | straight | still | 18.6 to 18.7 | 0% to 0.1% | | | | | | 0.6 | 0.4 | yes |
| 1 | 1 | straight | all moving | 18.3 to 18.6 | 0%, 0%, 0% | 10.3 to 11.0 | 1.6 to 1.8 | 1.1 to 1.2 | 1.4 to 1.5 | 1.1 to 1.2 | 0.2 | 0.3 | yes |
| 1 | 1 | smooth | still | 18.7 | 0% | | | | | | 0.8 to 1.4 | 0.3 to 0.4 | yes |
| 1 | 1 | smooth | all moving | 18.6 | 1.6%, 2.7%, 3.3% | 16.3 to 17.0 | 1.6 to 2.5 | 1.2 to 1.3 | 6.2 to 7.0 | 1.2 to 1.4 | 0.2 to 0.3 | 0.7 | **no** |
| 2 | 1 | straight | still | 18.6 to 18.7 | 0% | | | | | | 0.6 | 0.4 | yes |
| 2 | 1 | straight | all moving | 18.2 to 18.4 | 0%, 0%, 0% | 10.5 to 11.0 | 1.6 to 1.8 | 1.1 to 1.2 | 1.2 to 1.5 | 1.1 | 0.2 | 0.3 | yes |
| 2 | 1 | smooth | still | 18.6 to 18.7 | 0% to 0.1% | | | | | | 0.7 to 2.4 | 0.3 to 0.4 | yes |
| 2 | 1 | smooth | all moving | 18.6 to 18.7 | 1.3%, 3.6%, 2.7% | 16.3 to 16.8 | 1.8 to 2.3 | 1.2 | 5.9 to 7.2 | 1.2 to 1.3 | 0.2 to 0.4 | 0.7 | **no** |

`input` was 0.4 to 0.9 ms on every animated row and the interval median was
16.7 ms on every row of every run. The still `sync` reads high (up to 2.4
ms), as it did on 2026-10-18 for the reasons given there. The longest interval in each run of the
smooth all-moving rows was 33.4 to 51.0 ms, though still modes had long
single intervals in some runs too (up to 81 ms).

**Paired with plain shapes**, to separate the tiers from the date and the
Chrome version: three more runs after the twelve timing and four GPU runs, at zoom 1 and DPR 1 only,
with `--edges=smooth --nodes=shapes,rich`, so each launch measured both node
modes on the same scene, shapes first in every launch. Load average 2.6 to
4.1 at the start of each. Two first attempts exited 1 when the page's local
HTTP server stopped (a 30 second page wait timed out) and were rerun once it
was restarted. With every node moving, `shapes` missed 0.4%, 0.3% and 0.2%
of ticks and `rich` 2.4%, 1.4% and 1.5%, with `setEdges` 5.8 to 6.1 ms and a
retarget's `apply` 14.0 to 17.1 across both modes. The still modes missed 0%
in every run.

**GPU time per frame**, from `--gpu` with the same launch, one run at each
zoom and DPR straight after that zoom's six. The runner accepted all four,
with timestamps at a 1 ns grain. Medians / 95th percentiles of the frame's
passes summed, in milliseconds:

| DPR | Zoom | Edges | Still | All moving |
| --- | --- | --- | --- | --- |
| 1 | fit | straight | 0.50 / 0.51 | 0.52 / 0.87 |
| 1 | fit | smooth | 0.86 / 0.87 | 0.97 / 0.99 |
| 2 | fit | straight | 1.20 / 1.22 | 1.23 / 1.62 |
| 2 | fit | smooth | 1.52 / 1.53 | 1.57 / 1.62 |
| 1 | 1 | straight | 0.36 / 0.37 | 0.36 / 0.37 |
| 1 | 1 | smooth | 0.50 / 0.50 | 0.47 / 0.51 |
| 2 | 1 | straight | 1.06 / 1.07 | 1.06 / 1.43 |
| 2 | 1 | smooth | 1.20 / 1.21 | 1.17 / 1.23 |

The longest single GPU frame was 2.04 ms. With timestamp queries on, the
smooth all-moving rows missed 1.0% and 2.8% of ticks at `fit` (DPR 1 and 2)
and 4.5% and 1.7% at zoom 1, and the straight rows none. These match the `shapes` rows'
GPU time at `fit` and at zoom 1 within 0.01 ms at the median (one 95th
percentile reads markedly higher: 0.87 against 0.53 ms for straight edges with every
node moving at `fit` and DPR 1). The overlay is DOM, which these timestamps
do not see.

- **Straight edges hold the tick with rich nodes at both zooms.** No
  straight row missed a tick with every node moving, and the still rows
  missed at most 0.1%.
- **At zoom 1, rich nodes make smooth edges with every node moving miss
  more.** That row missed 1.3% to 3.6% of ticks, against 0.2% to 0.3% without
  rich nodes on 2026-11-13, and the paired runs show the gap in one launch:
  1.4% to 2.4% against 0.2% to 0.4%. In those pairs the per-frame steps
  both modes share were within 0.4 ms of each other, none more than 0.1 ms
  higher in `rich`, and a retarget's `apply` was 1.0 ms lower to 0.5 ms
  higher, so the gap comes with the rich mode, which ran second in every
  launch: the timed tier steps plus whatever DOM work their labels cause.
- **At `fit` the gap is not established.** That row missed 0.7% to 1.4%,
  against 0.1% to 0.8% without rich nodes on 2026-10-31, on Chrome 156
  rather than 157; the ranges overlap and no paired run was made at `fit`.
  Today's retarget `apply` reads up to about 3 ms above the earlier dates in
  both node modes (14.0 to 17.1 in the pairs against 13.2 to 14.3 on
  2026-11-13 and 13.4 to 14.4 on 2026-10-31),
  so cross-date comparisons carry that shift.
- **The timed tier work is about 1.5 ms a frame, at either zoom.**
  `richNodes` is 1.0 to 1.4 ms, as on 2026-10-18 (1.1 to 1.3), and the
  animated `sync` 0.2 to 0.4, a little above that date's 0.1 to 0.2. Smooth edges with every node moving already spend about 10 to
  12 ms of timed CPU between retargets without them and more than a tick on a retarget's frame, so the
  tiers' 1.5 ms lands on a frame with little room left.
- **Zoom 1 misses more than `fit`, and the timed tier steps do not say
  why.** Each is within 0.3 ms of itself at the two zooms, and the GPU frame
  is shorter at zoom 1. A retarget's `apply` reads 16.3 to 17.0 ms at zoom 1
  against 14.0 to 16.8 at `fit`, overlapping, and the zoom 1 runs with the
  lowest `apply` missed the fewest ticks; not traced. What differs is that at zoom 1 the overlay
  moves about 86 to 88 labels (the count at the end of each mode) every frame, and the browser's style, layout and
  compositing of those elements runs after the frame's callback, where this
  harness does not time it. Not traced.

Hit testing is not in these rows. Still not covered by the matrix: on the
NVIDIA adapter, sizes below 10,000, a zoom other than `fit`, unrounded GPU
timestamps and rich nodes; on either machine, the WebGL2 fallback.

### The WebGL2 fallback at 10,000 on the Apple M4 (2026-11-14)

`tsk_ad4b7ce0d93b`, the matrix's first rows on the fallback. The 10,000-node
rows [above](#the-same-matrix-on-an-apple-m4-2026-10-31) drawn through
`--backend=webgl2`, on main `215363d` with only the harness's `--backend`
option added.

```
python3 -m http.server 8733 --bind 127.0.0.1    # from the repo root
DAGR_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
DAGR_CHROMIUM_ARGS=--enable-webgpu-developer-features \
node bench/browser/frame-profile.mjs --backend=webgl2 \
  --motion=springs --sizes=10000 --edges=straight,smooth --moving=1,0.1 --frames=1200 --dpr=1   # then --dpr=2
```

The same Apple M4 Mac mini, on Google Chrome 157.0.8103.51, headed and
launched by the script with `--enable-webgpu-developer-features`, kept so the
launch matches the WebGPU rows. `renderer.backend` was `webgl2` on every row
of every run, and every WebGL2 context the page created named `ANGLE (Apple,
ANGLE Metal Renderer: Apple M4, Unspecified Version)`, so these frames ran on
the GPU through ANGLE's Metal backend, not SwiftShader. Viewport 1280 by 720,
`fit` (zoom 0.0715), 13,169 edges, 60 warm-up and 1,200 measured frames per
mode, 42 to 45 retargets per animated mode (42 in the paired WebGPU runs), control tick 16.7 ms in every run.
Three runs at each DPR, DPR 1 and 2 alternating, one at a time, load average
2.8 to 4.2 at the start of each (read with `uptime`), which was not
controlled. Columns as in
[the 2026-10-31 rows](#the-same-matrix-on-an-apple-m4-2026-10-31), the still
rows folding both still passes of each run.

| DPR | Edges | Motion | Interval p95 | Past one tick | `apply` | `advance` | `setNodes` | `setEdges` | `render` | Holds the tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | straight | still | 18.6 to 18.7 | 0% to 0.1% | | | | | 0.3 | yes |
| 1 | straight | all moving | 18.3 | 0%, 0%, 0% | 10.5 to 10.7 | 2.4 | 1.1 | 0.8 to 0.9 | 0.2 | yes |
| 1 | straight | a tenth | 18.6 | 0%, 0%, 0% | 1.0 | 0.7 to 0.8 | 1.7 | 0.7 to 0.8 | 0.1 | yes |
| 1 | smooth | still | 18.6 to 18.7 | 0% to 0.3% | | | | | 0.3 | yes |
| 1 | smooth | all moving | 18.4 to 18.6 | 2.2%, 1.8%, 1.0% | 13.9 to 14.5 | 2.4 to 2.7 | 1.2 | 6.8 to 7.0 | 0.5 | **no** |
| 1 | smooth | a tenth | 17.9 to 18.2 | 0%, 0%, 0% | 1.6 to 1.7 | 0.5 | 1.2 | 2.7 | 0.5 | yes |
| 2 | straight | still | 18.6 to 18.7 | 0% to 0.2% | | | | | 0.3 | yes |
| 2 | straight | all moving | 17.9 to 18.2 | 0%, 0%, 0% | 9.0 to 10.8 | 1.6 to 2.5 | 1.4 to 1.7 | 0.8 to 0.9 | 0.2 | yes |
| 2 | straight | a tenth | 18.6 | 0%, 0%, 0% | 1.3 | 0.3 | 1.3 | 1.5 to 1.6 | 0.3 | yes |
| 2 | smooth | still | 18.6 to 18.7 | 0% | | | | | 0.3 | yes |
| 2 | smooth | all moving | 18.7 to 33.3 | 6.8%, 3.1%, 6.5% | 15.0 to 15.9 | 3.6 to 4.6 | 1.5 to 1.6 | 7.2 to 7.4 | 0.5 | **no** |
| 2 | smooth | a tenth | 18.1 to 18.3 | 0%, 0%, 0% | 1.9 to 2.1 | 0.5 | 1.3 | 3.9 to 4.5 | 0.5 to 0.6 | yes |

`input` was 0.4 to 1.0 ms on every animated row at DPR 1 and on the
tenth-moving rows at DPR 2, and 1.5 to 2.0 ms on the all-moving rows at DPR
2. The interval median was 16.7 ms on every row of every run. The longest
interval in each run of the smooth all-moving rows was 35.2 to 50.0 ms; still
modes had long single intervals in some runs too (up to 88.2 ms).

**Paired with WebGPU on the same day**, so that the comparison does not
cross dates or Chrome versions: one `--backend=webgpu` run at each DPR with
the same command, straight after the six above, load average 3.6 and 4.2 at
their starts. The adapter was `apple` `metal-3` (`Apple M4`), not a fallback,
and `renderer.backend` was `webgpu` on every row. Every row held the tick
except smooth edges with every node moving, which missed 0.8% (DPR 1) and
0.3% (DPR 2) of ticks, with `setEdges` 7.0 and 6.9 ms, `advance` 2.5 and a
retarget's `apply` 14.0 and 13.4. On the animated rows `render` read 0.3 ms
with straight edges and 0.6 to 0.8 with smooth, against WebGL2's 0.1 to 0.3
and 0.5 to 0.6.

No GPU time: WebGL2 has no timestamp queries that `--gpu` reads, so the
fallback's GPU frame is not in this table.

- **The fallback holds the same rows as WebGPU.** Every row holds the tick
  except smooth edges with every node moving, as on WebGPU. That row misses
  more on WebGL2: 1.0% to 2.2% of ticks at DPR 1 against the paired WebGPU
  run's 0.8%, and 3.1% to 6.8% at DPR 2 against 0.3%. At DPR 2 two of the
  three runs' interval p95 reached 33.2 and 33.3 ms, two ticks.
- **The DPR 2 gap is not traced.** At DPR 1 the fallback's steps on that
  row are within 0.5 ms of the paired WebGPU run's. At DPR 2, `advance` reads
  3.6 to 4.6 ms against 2.5, `apply` 15.0 to 15.9 against 13.4 and `input`
  1.5 to 1.6 against 0.6, and `setEdges` is within 0.5 ms. Those steps do not
  call the backend; where their rise comes from (garbage or main-thread
  contention from the backend's own calls among the candidates) was not
  traced. `render` times only the CPU side of issuing the frame, and is
  shorter on WebGL2 at both ratios. What the browser does after the frame's
  callback, and the GPU frame, are not timed here.
- **A tenth moving still holds at DPR 2**, with `setEdges` 3.9 to 4.5 ms
  against DPR 1's 2.7 and the paired WebGPU run's 2.6; not traced.

Hit testing is not in these rows. Still not covered by the matrix: on the
NVIDIA adapter, sizes below 10,000, a zoom other than `fit`, unrounded GPU
timestamps, rich nodes and the WebGL2 fallback; on the Apple M4, the
fallback below 10,000, at zoom 1 and with rich nodes, and its GPU time.

### The WebGL2 fallback at zoom 1 on the Apple M4 (2026-11-14)

`tsk_ad4b7ce0d93b`. The [fallback rows](#the-webgl2-fallback-at-10000-on-the-apple-m4-2026-11-14)
above at zoom 1, the zoom of the
[WebGPU zoom 1 rows](#zoom-1-at-10000-nodes-on-the-apple-m4-2026-11-13), on
main `e816415`, nothing changed.

```
python3 -m http.server 8733 --bind 127.0.0.1    # from the repo root
DAGR_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
DAGR_CHROMIUM_ARGS=--enable-webgpu-developer-features \
node bench/browser/frame-profile.mjs --backend=webgl2 \
  --motion=springs --sizes=10000 --edges=straight,smooth --moving=1,0.1 --frames=1200 --zoom=1 --dpr=1   # then --dpr=2
```

The same Apple M4 Mac mini, on Google Chrome 157.0.8103.51, headed and
launched by the script with `--enable-webgpu-developer-features`.
`renderer.backend` was `webgl2` on every row of every run, and every WebGL2
context the page created named `ANGLE (Apple, ANGLE Metal Renderer: Apple M4,
Unspecified Version)`, not SwiftShader. Viewport 1280 by 720, zoom 1 about the
fitted view's centre, 13,169 edges, 60 warm-up and 1,200 measured frames per
mode, 42 to 44 retargets per animated mode (42 in the paired WebGPU runs),
control tick 16.7 ms in every run. Three runs at each DPR, DPR 1 and 2
alternating, one at a time, load average 2.9 to 4.4 at the start of each (read
with `uptime`), which was not controlled. Columns as in
[the 2026-10-31 rows](#the-same-matrix-on-an-apple-m4-2026-10-31), the still
rows folding both still passes of each run.

| DPR | Edges | Motion | Interval p95 | Past one tick | `apply` | `advance` | `setNodes` | `setEdges` | `render` | Holds the tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | straight | still | 18.7 | 0% to 0.1% | | | | | 0.3 | yes |
| 1 | straight | all moving | 17.9 to 18.3 | 0%, 0%, 0% | 10.4 to 10.8 | 2.1 to 2.5 | 1.1 | 0.8 to 1.3 | 0.2 | yes |
| 1 | straight | a tenth | 18.6 to 18.7 | 0%, 0%, 0% | 1.0 to 1.3 | 0.7 to 0.8 | 1.4 to 1.6 | 0.7 to 0.8 | 0.1 | yes |
| 1 | smooth | still | 18.6 to 18.7 | 0% | | | | | 0.3 | yes |
| 1 | smooth | all moving | 18.6 to 18.7 | 1.1%, 1.2%, 2.0% | 14.0 to 16.4 | 2.0 to 2.9 | 1.2 to 1.3 | 7.0 to 7.3 | 0.5 | **no** |
| 1 | smooth | a tenth | 17.8 to 18.0 | 0%, 0%, 0% | 1.7 to 2.0 | 0.5 | 1.2 | 2.6 to 2.7 | 0.5 | yes |
| 2 | straight | still | 18.6 to 18.7 | 0% to 0.1% | | | | | 0.3 | yes |
| 2 | straight | all moving | 18.2 to 18.6 | 1.8%, 0%, 0% | 9.2 to 11.1 | 1.7 to 2.0 | 1.2 to 1.5 | 0.9 to 1.7 | 0.2 | in two runs of three |
| 2 | straight | a tenth | 18.3 to 18.6 | 0%, 0%, 0% | 1.2 to 1.6 | 0.3 | 1.3 | 1.6 to 1.7 | 0.3 | yes |
| 2 | smooth | still | 18.6 to 18.7 | 0% | | | | | 0.3 | yes |
| 2 | smooth | all moving | 18.6 to 18.8 | 3.9%, 1.1%, 3.3% | 14.5 to 17.5 | 2.5 to 3.3 | 1.3 to 1.5 | 6.9 to 7.4 | 0.5 | **no** |
| 2 | smooth | a tenth | 18.1 to 18.2 | 0%, 0.1%, 0% | 1.8 to 2.2 | 0.3 to 0.5 | 1.2 to 1.3 | 3.4 to 3.9 | 0.6 to 0.7 | yes |

`input` was 0.4 to 1.1 ms on every animated row at DPR 1 and on the
tenth-moving rows at DPR 2, and 1.2 to 2.0 ms on the all-moving rows at DPR
2. The interval median was 16.7 ms on every row of every run. The longest
interval in each run of the smooth all-moving rows was 33.4 to 52.0 ms; still
modes and the control had long single intervals in some runs too (up to
61.0 ms).

**Paired with WebGPU on the same day**: one `--backend=webgpu` run at each
DPR with the same command, straight after the six above, load average 4.4 and
2.6 at their starts. The adapter was `apple` `metal-3` (`Apple M4`), not a
fallback, and `renderer.backend` was `webgpu` on every row. Every row held the
tick except smooth edges with every node moving, which missed 0.6% (DPR 1) and
0.3% (DPR 2) of ticks, with `setEdges` 6.7 and 7.0 ms, `advance` 2.5 and 2.1,
`input` 0.6 at both, and a retarget's `apply` 13.6 and 15.6. On the animated
rows `render` read 0.3 ms with straight edges and 0.6 to 0.7 with smooth,
against WebGL2's 0.1 to 0.3 and 0.5 to 0.7.

No GPU time: WebGL2 has no timestamp queries that `--gpu` reads.

- **Zoom 1 holds the same rows on the fallback as `fit`, with one exception
  in one run.** Smooth edges with every node moving miss the tick, as at
  `fit` and on WebGPU. The exception is straight edges with every node moving
  at DPR 2, which missed 1.8% of ticks in the first run (about 22 intervals
  of two ticks or more, the longest 148.2 ms, with a retarget's `apply`
  reaching 125.7 ms) and none in the other two. The paired WebGPU run missed
  none. It is one run of three, not traced, so whether it recurs is not
  known.
- **The fallback still misses more than WebGPU on the row that misses.**
  Smooth edges with every node moving missed 1.1% to 2.0% of ticks at DPR 1
  against the paired WebGPU run's 0.6%, and 1.1% to 3.9% at DPR 2 against
  0.3%. At `fit` the fallback missed 1.0% to 2.2% and 3.1% to 6.8%, so the
  DPR 2 misses read lower at zoom 1, though the ranges overlap (3.3% and 3.9%
  fall in `fit`'s range), and no run's interval p95 reached two
  ticks here, against two of three at `fit`. These are separate launches with
  uncontrolled load, so the zoom difference is not established.
- **On that row some of the fallback's JavaScript steps read higher: at DPR
  2 by less than at `fit`, at DPR 1 by more.** At `fit` the DPR 1 steps were
  within 0.5 ms of WebGPU's. `setEdges` is within 0.6 ms of the paired WebGPU
  run's at both ratios. At DPR 1 a retarget's `apply` reads 14.0 to 16.4 ms against 13.6,
  and `advance` 2.0 to 2.9 against 2.5. At DPR 2, `advance` reads 2.5 to 3.3
  against 2.1, `apply` 14.5 to 17.5 against 15.6, and `input` 1.4 to 1.6
  against 0.6; at `fit` those were 3.6 to 4.6 against 2.5, 15.0 to 15.9
  against 13.4, and 1.5 to 1.6 against 0.6. As at `fit`, these steps do not
  call the backend, and where the rise comes from was not traced.

Hit testing is not in these rows. Still not covered by the matrix: on the
NVIDIA adapter, sizes below 10,000, a zoom other than `fit`, unrounded GPU
timestamps, rich nodes and the WebGL2 fallback; on the Apple M4, the
fallback below 10,000 and with rich nodes, and its GPU time.

### The WebGL2 fallback below 10,000 on the Apple M4 (2026-11-14)

`tsk_ad4b7ce0d93b`. The [smaller sizes](#sizes-below-10000-on-the-apple-m4-2026-11-13)
drawn through `--backend=webgl2`, at `fit`, on main `a24dd45`, nothing
changed.

```
python3 -m http.server 8733 --bind 127.0.0.1    # from the repo root
DAGR_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
DAGR_CHROMIUM_ARGS=--enable-webgpu-developer-features \
node bench/browser/frame-profile.mjs --backend=webgl2 \
  --motion=springs --sizes=1000,2500,5000 --edges=straight,smooth --moving=1,0.1 --frames=1200 --dpr=1   # then --dpr=2
```

The same Apple M4 Mac mini, on Google Chrome 157.0.8103.51, headed and
launched by the script with `--enable-webgpu-developer-features`.
`renderer.backend` was `webgl2` on every row of every run, and every WebGL2
context the page created named `ANGLE (Apple, ANGLE Metal Renderer: Apple M4,
Unspecified Version)`, not SwiftShader. Viewport 1280 by 720, `fit` (zoom
0.2215, 0.1407 and 0.1007 at the three sizes), 1,281, 3,238 and 6,551 edges,
60 warm-up and 1,200 measured frames per mode, 42 retargets per animated mode
in every run, control tick 16.7 ms in every run. Three runs at each DPR, DPR 1
and 2 alternating, one at a time, load average 2.7 to 4.2 at the start of each
(read with `uptime`), which was not controlled. Columns as in
[the 2026-10-31 rows](#the-same-matrix-on-an-apple-m4-2026-10-31), the still
rows folding both still passes of each run.

| DPR | Nodes | Edges | Motion | Interval p95 | Past one tick | `apply` | `advance` | `setNodes` | `setEdges` | `render` | Holds the tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1,000 | straight | still | 18.7 | 0% to 0.1% | | | | | 0.3 | yes |
| 1 | 1,000 | straight | all moving | 18.7 | 0%, 0%, 0% | 3.4 | 0.9 | 0.7 | 0.5 to 0.6 | 0.4 | yes |
| 1 | 1,000 | straight | a tenth | 18.7 | 0.1%, 0%, 0% | 0.6 | 0.2 | 0.6 | 0.4 to 0.5 | 0.4 | yes |
| 1 | 1,000 | smooth | still | 18.6 to 18.7 | 0% to 0.1% | | | | | 0.3 | yes |
| 1 | 1,000 | smooth | all moving | 18.7 | 0%, 0%, 0% | 4.2 to 4.5 | 0.8 | 0.4 to 0.6 | 2.0 to 2.1 | 0.3 | yes |
| 1 | 1,000 | smooth | a tenth | 18.7 | 0.1%, 0%, 0% | 0.9 to 1.1 | 0.2 | 0.6 | 1.3 | 0.5 | yes |
| 1 | 2,500 | straight | still | 18.7 | 0% to 0.2% | | | | | 0.3 | yes |
| 1 | 2,500 | straight | all moving | 18.7 | 0%, 0%, 0.1% | 5.7 to 5.9 | 1.7 to 1.8 | 1.0 | 0.9 | 0.3 | yes |
| 1 | 2,500 | straight | a tenth | 18.6 to 18.7 | 0%, 0%, 0% | 0.9 | 0.4 | 1.4 to 1.5 | 0.7 to 0.8 | 0.3 | yes |
| 1 | 2,500 | smooth | still | 18.7 | 0% to 0.2% | | | | | 0.3 | yes |
| 1 | 2,500 | smooth | all moving | 18.6 to 18.7 | 0%, 0%, 0.1% | 3.9 to 4.5 | 1.3 to 1.4 | 0.5 | 1.5 | 0.1 | yes |
| 1 | 2,500 | smooth | a tenth | 18.7 | 0%, 0%, 0% | 1.3 to 1.4 | 0.3 | 0.9 to 1.0 | 1.8 | 0.4 | yes |
| 1 | 5,000 | straight | still | 18.6 to 18.7 | 0% to 0.1% | | | | | 0.3 | yes |
| 1 | 5,000 | straight | all moving | 18.7 | 0%, 0.1%, 0% | 4.6 to 4.9 | 2.3 to 2.4 | 0.7 | 0.5 | 0.1 | yes |
| 1 | 5,000 | straight | a tenth | 18.7 | 0%, 0%, 0% | 1.4 to 1.5 | 0.5 to 0.6 | 1.9 | 1.1 | 0.3 | yes |
| 1 | 5,000 | smooth | still | 18.6 to 18.7 | 0% to 0.1% | | | | | 0.2 to 0.3 | yes |
| 1 | 5,000 | smooth | all moving | 18.0 to 18.2 | 0%, 0%, 0% | 6.8 to 7.0 | 1.2 to 1.3 | 0.7 | 2.7 | 0.2 | yes |
| 1 | 5,000 | smooth | a tenth | 18.6 | 0%, 0%, 0% | 0.8 to 1.2 | 0.2 to 0.4 | 0.6 to 1.3 | 1.3 to 1.8 | 0.2 to 0.3 | yes |
| 2 | 1,000 | straight | still | 18.6 to 18.7 | 0% to 0.2% | | | | | 0.3 | yes |
| 2 | 1,000 | straight | all moving | 18.7 | 0%, 0%, 0% | 3.7 to 3.9 | 0.7 to 0.9 | 0.7 | 0.7 to 0.8 | 0.6 | yes |
| 2 | 1,000 | straight | a tenth | 18.6 to 18.7 | 0.1%, 0.1%, 0.1% | 0.5 to 0.6 | 0.2 | 0.6 | 0.4 to 0.5 | 0.4 | yes |
| 2 | 1,000 | smooth | still | 18.6 to 18.7 | 0% | | | | | 0.3 | yes |
| 2 | 1,000 | smooth | all moving | 18.6 to 18.7 | 0%, 0%, 0% | 4.7 to 4.8 | 0.6 to 0.7 | 0.4 to 0.5 | 2.2 to 2.3 | 0.5 | yes |
| 2 | 1,000 | smooth | a tenth | 18.6 to 18.7 | 0.1%, 0.3%, 0% | 1.0 to 1.1 | 0.2 | 0.6 | 1.3 to 1.4 | 0.7 to 0.8 | yes |
| 2 | 2,500 | straight | still | 18.6 to 18.7 | 0% | | | | | 0.3 | yes |
| 2 | 2,500 | straight | all moving | 18.6 to 18.7 | 0.3%, 0%, 0% | 5.1 to 5.9 | 1.1 to 1.4 | 0.9 to 1.0 | 0.8 to 1.0 | 0.3 to 0.4 | yes |
| 2 | 2,500 | straight | a tenth | 18.7 | 0%, 0%, 0% | 1.2 to 1.4 | 0.3 to 0.4 | 1.4 | 1.1 to 1.2 | 0.5 | yes |
| 2 | 2,500 | smooth | still | 18.6 to 18.7 | 0% to 0.1% | | | | | 0.2 to 0.3 | yes |
| 2 | 2,500 | smooth | all moving | 18.6 | 0%, 0%, 0% | 4.3 to 4.8 | 0.6 | 0.4 | 1.9 | 0.3 | yes |
| 2 | 2,500 | smooth | a tenth | 18.6 to 18.7 | 0%, 0%, 0.2% | 0.9 to 1.4 | 0.2 | 0.7 | 1.3 to 2.1 | 0.3 to 0.6 | yes |
| 2 | 5,000 | straight | still | 18.6 to 18.7 | 0% to 0.1% | | | | | 0.2 to 0.3 | yes |
| 2 | 5,000 | straight | all moving | 18.5 to 18.6 | 0%, 0%, 0% | 5.1 to 5.4 | 1.1 to 1.2 | 0.8 to 0.9 | 0.7 | 0.2 | yes |
| 2 | 5,000 | straight | a tenth | 18.6 to 18.7 | 0%, 0.1%, 0% | 1.7 to 1.8 | 0.4 | 1.6 to 1.7 | 1.4 | 0.4 | yes |
| 2 | 5,000 | smooth | still | 18.6 to 18.7 | 0% to 0.1% | | | | | 0.3 | yes |
| 2 | 5,000 | smooth | all moving | 17.9 | 0%, 0%, 0% | 8.0 to 8.2 | 1.2 to 1.6 | 0.8 to 1.0 | 3.0 to 3.1 | 0.2 | yes |
| 2 | 5,000 | smooth | a tenth | 18.2 to 18.4 | 0%, 0%, 0% | 1.0 to 1.1 | 0.2 | 0.6 | 2.2 to 2.3 | 0.5 | yes |

`input` was 0.2 to 1.3 ms on every animated row and the interval median was
16.7 ms on every row of every run. The longest single interval was 106.2 ms
on an animated row, 111.1 ms on a still one and 91.1 ms in a control.

**Paired with WebGPU on the same day**: one `--backend=webgpu` run at each
DPR with the same command, straight after the six above, load average 3.1 and
5.6 at their starts. The adapter was `apple` `metal-3` (`Apple M4`), not a
fallback, and `renderer.backend` was `webgpu` on every row. Every row held the
tick, missing 0% to 0.2% of ticks. On smooth edges with every node moving at
5,000 nodes, a retarget's `apply` was 5.2 ms (DPR 1) and 5.4 (DPR 2),
`setEdges` 3.4 and 2.8, and `advance` 0.8 and 0.7.

No GPU time: WebGL2 has no timestamp queries that `--gpu` reads.

- **Every row holds the tick on the fallback at all three sizes**, smooth
  edges with every node moving included, at both ratios. The animated rows'
  0% to 0.3% of ticks past one is close to the still rows' and the control's
  0% to 0.2%. The row that misses on the fallback at 10,000 holds at 5,000
  and below, as it does on WebGPU.
- **Some JavaScript steps read higher on the fallback on the heaviest row.**
  Smooth edges with every node moving at 5,000: a retarget's `apply` is 6.8
  to 7.0 ms at DPR 1 and 8.0 to 8.2 at DPR 2, against the paired WebGPU run's
  5.2 and 5.4 and the 2026-11-13 WebGPU rows' 4.9 to 5.9, and `advance` is
  1.2 to 1.3 and 1.2 to 1.6, against 0.8 and 0.7. `setEdges` there is lower
  at DPR 1 (2.7 against 3.4) and within 0.3 ms at DPR 2 (3.0 to 3.1 against
  2.8). With straight edges and every node moving, `advance` also reads
  higher at DPR 1 (1.7 to 1.8 ms at 2,500 and 2.3 to 2.4 at 5,000, against
  1.3 and 1.8) and at DPR 2 only at 2,500 (1.1 to 1.4 against 0.9). As at
  10,000, these steps do not call the backend, and where the rise comes from
  was not traced. On the heaviest row at DPR 2 the step medians, `input`
  included, sum to 14.7 to 14.8 ms in each run, inside one tick, against 10.1
  in the paired WebGPU run.
- **`render` stays within 0.3 ms of WebGPU's.** On the animated rows it reads
  0.1 to 0.8 ms on the fallback against 0.2 to 0.5 in the paired WebGPU runs,
  higher on most DPR 2 rows at 1,000 nodes and on some other DPR 2 rows, and
  lower on several at DPR 1.

Hit testing is not in these rows. Still not covered by the matrix: on the
NVIDIA adapter, sizes below 10,000, a zoom other than `fit`, unrounded GPU
timestamps, rich nodes and the WebGL2 fallback; on the Apple M4, the
fallback with rich nodes, and its GPU time.

### The WebGL2 fallback with rich nodes at 10,000 on the Apple M4 (2026-11-15)

`tsk_ad4b7ce0d93b`. The [rich-node rows](#rich-nodes-at-10000-on-the-apple-m4-2026-11-14)
drawn through `--backend=webgl2`, at `fit` and at zoom 1, on main `fe07d06`,
nothing changed. As there, the harness refuses `--moving=0.1` with rich
nodes, so there are no tenth-moving rows.

```
python3 -m http.server 8733 --bind 127.0.0.1    # from the repo root
DAGR_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
DAGR_CHROMIUM_ARGS=--enable-webgpu-developer-features \
node bench/browser/frame-profile.mjs --backend=webgl2 \
  --motion=springs --sizes=10000 --edges=straight,smooth --nodes=rich --moving=1 --frames=1200 --zoom=fit --dpr=1
  # then --dpr=2, and both again with --zoom=1
```

The same Apple M4 Mac mini, on Google Chrome 157.0.8103.51, headed and
launched by the script with `--enable-webgpu-developer-features`.
`renderer.backend` was `webgl2` on every row of every run, and every WebGL2
context the page created named `ANGLE (Apple, ANGLE Metal Renderer: Apple M4,
Unspecified Version)`, not SwiftShader. Viewport 1280 by 720, 13,169 edges,
60 warm-up and 1,200 measured frames per mode, control tick 16.7 ms in every
run. At `fit` (zoom 0.0715) the overlay held no elements; at zoom 1 it had 86
to 88 labels attached at the end of each mode. 42 to 44 retargets per
animated mode, except 45 to 48 on smooth edges with every node moving at DPR
2: the harness retargets every 500 ms of page time, so a mode whose 1,200
frames take longer gets more. Three runs at each zoom and DPR, DPR 1 and 2
alternating, one at a time, load average 2.8 to 5.0 at the start of each
(read with `uptime`), which was not controlled. Columns as in
[the rich-node rows](#rich-nodes-at-10000-on-the-apple-m4-2026-11-14).

| DPR | Zoom | Edges | Motion | Interval p95 | Past one tick | `apply` | `advance` | `setNodes` | `setEdges` | `richNodes` | `sync` | `render` | Holds the tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | fit | straight | still | 18.6 to 18.7 | 0% to 0.1% | | | | | | 0.7 to 0.8 | 0.3 | yes |
| 1 | fit | straight | all moving | 18.2 to 18.4 | 0%, 0%, 0% | 10.5 to 11.1 | 2.2 to 2.3 | 1.1 | 1.3 to 1.4 | 1.1 | 0.2 | 0.2 | yes |
| 1 | fit | smooth | still | 18.6 to 18.7 | 0% | | | | | | 1.1 to 1.9 | 0.3 to 0.4 | yes |
| 1 | fit | smooth | all moving | 18.6 to 18.7 | 3.0%, 3.2%, 2.8% | 16.5 to 16.9 | 1.9 to 2.7 | 1.2 to 1.3 | 6.9 to 7.3 | 1.2 to 1.3 | 0.2 | 0.5 | **no** |
| 2 | fit | straight | still | 18.6 to 18.7 | 0% to 0.2% | | | | | | 0.7 to 0.8 | 0.3 | yes |
| 2 | fit | straight | all moving | 18.0 to 18.4 | 0%, 0%, 0% | 10.8 to 11.3 | 3.0 to 3.2 | 1.2 | 1.4 | 1.1 | 0.2 | 0.2 | yes |
| 2 | fit | smooth | still | 18.6 to 18.7 | 0% | | | | | | 1.1 to 4.1 | 0.3 to 0.5 | yes |
| 2 | fit | smooth | all moving | 33.3 | 7.7%, 8.8%, 9.7% | 16.4 to 18.1 | 4.2 to 4.3 | 1.2 to 1.3 | 7.0 to 7.1 | 1.2 to 1.4 | 0.2 to 0.4 | 0.5 | **no** |
| 1 | 1 | straight | still | 18.6 to 18.7 | 0% to 0.1% | | | | | | 0.6 | 0.3 | yes |
| 1 | 1 | straight | all moving | 18.3 to 18.5 | 0%, 0%, 0% | 10.5 | 1.7 to 2.1 | 1.1 to 1.2 | 1.2 to 1.4 | 1.1 | 0.2 | 0.2 | yes |
| 1 | 1 | smooth | still | 18.6 to 18.7 | 0% to 0.1% | | | | | | 0.7 to 2.4 | 0.2 to 0.3 | yes |
| 1 | 1 | smooth | all moving | 18.7 | 2.3%, 3.9%, 2.8% | 16.5 to 17.2 | 2.2 to 2.7 | 1.2 | 5.9 to 7.0 | 1.2 to 1.3 | 0.2 to 0.4 | 0.5 | **no** |
| 2 | 1 | straight | still | 18.6 to 18.7 | 0% to 0.1% | | | | | | 0.6 | 0.3 | yes |
| 2 | 1 | straight | all moving | 18.3 to 18.4 | 0%, 0%, 0% | 10.6 to 11.0 | 1.7 to 2.2 | 1.1 | 1.2 to 1.3 | 1.1 to 1.2 | 0.2 | 0.2 | yes |
| 2 | 1 | smooth | still | 18.7 | 0% | | | | | | 0.7 to 1.7 | 0.3 | yes |
| 2 | 1 | smooth | all moving | 33.4 | 11.8%, 12.6%, 11.8% | 16.9 to 17.1 | 4.1 to 4.7 | 1.2 to 1.4 | 6.9 to 7.4 | 1.3 to 1.4 | 0.2 to 0.4 | 0.5 | **no** |

`input` was 0.4 to 0.9 ms on every animated row at DPR 1 and on the straight
rows at zoom 1 and DPR 2, 1.0 to 1.1 on the straight rows at `fit` and DPR 2,
and 1.0 to 1.2 on the smooth all-moving rows at DPR 2. The interval median was
16.7 ms on every row of every run. The still `sync` reads high (up to 4.1 ms),
as it did on 2026-10-18 for the reasons given there. On the smooth all-moving
rows the interval p99 was 33.3 to 37.1 ms in every run and the longest
interval 35.3 to 52.5 ms; still modes and the control had long single
intervals in some runs too (up to 114.9 ms).

**Paired with WebGPU on the same day**: one `--backend=webgpu` run at each
zoom and DPR with the same command, straight after that zoom's six, load
average 3.4 to 4.7 at their starts. The adapter was `apple` `metal-3` (`Apple
M4`), not a fallback, and `renderer.backend` was `webgpu` on every row. Every
straight row held the tick, and the still rows missed at most 0.2%. Smooth
edges with every node moving missed 0.4% (DPR 1) and 0.5% (DPR 2) of ticks at
`fit`, and 3.0% and 1.3% at zoom 1, with `setEdges` 6.0, 6.0, 7.0 and 5.8 ms,
`advance` 1.9, 1.6, 2.2 and 2.1, `input` 0.6 to 0.9, and a retarget's `apply`
16.4, 16.5, 16.6 and 14.1. On the animated rows `render` read 0.3 ms with
straight edges and 0.6 to 0.7 with smooth, against WebGL2's 0.2 and 0.5. These
missed-tick shares fall within the 2026-11-14 WebGPU rich-node rows (0.7% to 1.4% at `fit` and
1.3% to 3.6% at zoom 1 on that row) or below them.

No GPU time: WebGL2 has no timestamp queries that `--gpu` reads.

- **The fallback holds the same rows with rich nodes as WebGPU.** Straight
  edges hold the tick at both zooms and ratios, with no missed tick with every
  node moving. Smooth edges with every node moving miss, as on WebGPU.
- **At DPR 2 that row misses far more on the fallback.** 7.7% to 9.7% of
  ticks at `fit` and 11.8% to 12.6% at zoom 1, against the paired WebGPU
  run's 0.5% and 1.3%, with the interval p95 at two ticks (33.3 and 33.4 ms)
  in every run. At DPR 1 the fallback missed 2.8% to 3.2% at `fit` against
  0.4%, and 2.3% to 3.9% at zoom 1 against 3.0%, which overlaps.
- **The DPR 2 gap comes with the same JavaScript steps as without rich
  nodes.** On that row `advance` reads 4.1 to 4.7 ms against the paired
  WebGPU run's 1.6 and 2.1, and `input` 1.0 to 1.2 against 0.6 and 0.9, as
  [without rich nodes at `fit`](#the-webgl2-fallback-at-10000-on-the-apple-m4-2026-11-14)
  (3.6 to 4.6 against 2.5, and 1.5 to 1.6 against 0.6) and, less so,
  [at zoom 1](#the-webgl2-fallback-at-zoom-1-on-the-apple-m4-2026-11-14)
  (`advance` 2.5 to 3.3 against 2.1). The tier steps (`richNodes` 1.2 to 1.4,
  `sync` 0.2 to 0.4) are within 0.3 ms of the paired run's. `setEdges` reads
  6.9 to 7.4 against 6.0 and 5.8, and a retarget's `apply` 16.4 to 18.1
  against 16.5 at `fit` and 16.9 to 17.1 against 14.1 at zoom 1, but the
  2026-11-14 WebGPU rich-node row at zoom 1 and DPR 2 read 5.9 to 7.2 and
  16.3 to 16.8, so the paired zoom 1 run reads low on both. These
  steps do not call the backend, and where the rise comes from was not
  traced. `render` is shorter on the fallback.
- **The fallback misses more with rich nodes than without, but the tiers are
  not established as the cause.** Without
  rich nodes on 2026-11-14, the same row on the fallback missed 3.1% to 6.8%
  at `fit` and 1.1% to 3.9% at zoom 1 at DPR 2, and 1.0% to 2.2% and 1.1% to
  2.0% at DPR 1. Every rich range here is above those, without overlap at
  either zoom or ratio. They are a day apart and no launch measured both
  node modes on the fallback, so the gap is not attributed to the tiers.

Hit testing is not in these rows. Still not covered by the matrix: on the
NVIDIA adapter, sizes below 10,000, a zoom other than `fit`, unrounded GPU
timestamps, rich nodes and the WebGL2 fallback; on the Apple M4, the
fallback's GPU time.

### The WebGL2 fallback's GPU time at 10,000 on the Apple M4 (2026-11-15)

`tsk_ad4b7ce0d93b`, the last Apple M4 cell of the matrix: the fallback rows
[at `fit`](#the-webgl2-fallback-at-10000-on-the-apple-m4-2026-11-14) again,
with `--gpu` reading
[a timer query per frame](#gpu-time-per-frame-on-the-webgl2-fallback), on main
`20f461d` with only that harness change added.

```
python3 -m http.server 8733 --bind 127.0.0.1    # from the repo root
DAGR_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
DAGR_CHROMIUM_ARGS=--enable-webgpu-developer-features \
node bench/browser/frame-profile.mjs --backend=webgl2 --gpu \
  --motion=springs --sizes=10000 --edges=straight,smooth --moving=1,0.1 --frames=1200 --dpr=1   # then --dpr=2
```

The same Apple M4 Mac mini, on Google Chrome 157.0.8103.51, headed and
launched by the script with `--enable-webgpu-developer-features`.
`renderer.backend` was `webgl2` on every row of every run, and every WebGL2
context named `ANGLE (Apple, ANGLE Metal Renderer: Apple M4, Unspecified
Version)`, not SwiftShader. Viewport 1280 by 720, `fit`, 13,169 edges, 60
warm-up and 1,200 measured frames per mode, every one with a reading:
`grainNs` 1, no `noReading`, no `untimed`, no frame with another pass count.
42 to 44 retargets per animated mode, control tick 16.7 ms in every run. Two
runs at each DPR, DPR 1 and 2 alternating, then one `--backend=webgpu --gpu`
run at each DPR with the same command (adapter `apple` `metal-3`, `Apple M4`,
not a fallback, `renderer.backend` `webgpu` on every row), one at a time, load
average 3.1 to 3.9 at the start of each (read with `uptime`), which was not
controlled.

GPU time per frame in milliseconds, median (95th percentile), the fallback's
two runs as a range and WebGPU's two passes summed. The still rows fold both
still passes of each run.

| DPR | Edges | Mode | WebGL2 frame | WebGPU passes |
| --- | --- | --- | --- | --- |
| 1 | straight | still | 1.14 to 1.15 (1.32 to 1.97) | 0.50 (0.51) |
| 1 | straight | all moving | 1.65 to 1.66 (1.94 to 1.97) | 0.52 (0.53) |
| 1 | straight | a tenth | 1.59 (1.75 to 1.81) | 0.51 (0.51) |
| 1 | smooth | still | 1.53 to 1.54 (2.07 to 2.25) | 0.86 (0.86 to 0.87) |
| 1 | smooth | all moving | 2.30 to 2.31 (2.52 to 2.55) | 0.97 (0.98) |
| 1 | smooth | a tenth | 2.20 (2.33 to 2.37) | 0.87 (1.31) |
| 2 | straight | still | 3.90 to 3.93 (6.51 to 6.78) | 1.20 (1.21 to 1.22) |
| 2 | straight | all moving | 5.92 to 6.17 (7.55 to 7.79) | 1.23 (1.48) |
| 2 | straight | a tenth | 6.60 to 6.68 (7.29 to 7.37) | 1.21 (1.23) |
| 2 | smooth | still | 4.15 to 4.16 (7.14 to 7.34) | 1.51 (1.52 to 1.53) |
| 2 | smooth | all moving | 6.41 to 6.43 (7.09 to 7.26) | 1.56 (1.60) |
| 2 | smooth | a tenth | 6.26 to 6.36 (6.94 to 6.99) | 1.52 (1.96) |

The longest single GL frame was 13.32 ms, on smooth edges with every node
moving at DPR 2. Every row held the tick except smooth edges with every node
moving: 1.6% and 0.8% of ticks missed at DPR 1 and 1.8% and 3.4% at DPR 2,
against WebGPU's 0.9% and 0.6%; the still rows missed at most 0.2%. The WebGPU
passes match
[the 2026-10-31 rows](#the-same-matrix-on-an-apple-m4-2026-10-31) within
0.01 ms at the median. The fallback's timed steps read close to its
2026-11-14 runs without `--gpu` (smooth all moving: `setEdges` 6.2 to 7.1
against 6.8 to 7.4, a retarget's `apply` 14.2 to 16.6 against 13.9 to 15.9),
but the query's own CPU cost falls outside every timed step and was not
measured. The control in these runs was sampled while the page still polled
queries left on the disposed context, which the committed harness no longer
does; its tick read 16.7 ms in every run.

- **The fallback's GPU frame is about two to five and a half times WebGPU's.** At DPR 1 the
  still frame is 1.1 to 1.5 ms against 0.5 to 0.9, and an animated one 1.6 to
  2.3 against 0.5 to 1.0. At DPR 2 the still frame is 3.9 to 4.2 ms against
  1.2 to 1.5, and an animated one 5.9 to 6.7 against 1.2 to 1.6. Its spread is
  wider too: still frames at DPR 2 have a 95th percentile 2.6 to 3.2 ms above
  the median, where WebGPU's is within 0.02 ms.
- **The fallback's GPU frame still fits in the tick.** Even the slowest
  median, 6.7 ms, and the longest frame, 13.3 ms, are under 16.7, and the
  straight rows at DPR 2 hold the tick at 6 to 7 ms. In these runs the
  fallback missed clearly more than WebGPU only at DPR 2 (1.8% and 3.4%
  against 0.6%); at DPR 1 its 0.8% and 1.6% straddle WebGPU's 0.9%. A
  retarget's frame already spends 14 to 17 ms of CPU, and whether the
  fallback's longer GPU frame overlaps that work less than WebGPU's does was
  not measured, so it is not ruled out as a cause.
- **The animated frame's extra GPU time grows with DPR.** From
  still to animated, the fallback's frame grows by about 0.4 to 0.8 ms at DPR
  1 and 2.0 to 2.8 ms at DPR 2, and a tenth moving grows about as much as all
  moving, though far fewer edges are rebuilt. WebGPU's grows by about 0.1 ms at
  most at the median. Why was not traced.
- **The reading is ANGLE's.** `TIME_ELAPSED_EXT` covers everything between
  the query's begin and end on ANGLE's Metal timeline, every GL command in
  the bracket included, where WebGPU's pass timestamps leave out the queue's
  buffer writes. Whether it also counts idle time
  between ANGLE's own Metal command buffers was not established, so treat it
  as an upper bound on the GPU's busy time. One short 1,000-node smoke run
  (`--sizes=1000 --frames=120 --warmup=30 --parts=all,nodes,edges`, DPR 1)
  read about 1.0 ms with the nodes alone, the edges alone or both.

Hit testing is not in these rows. That leaves the matrix's Apple M4 cells
done. Still not covered, all on the NVIDIA adapter: sizes below 10,000, a zoom
other than `fit`, unrounded GPU timestamps, rich nodes and the WebGL2
fallback.

### Sizes below 10,000 on the NVIDIA RTX 4090 (2026-11-17)

`tsk_ad4b7ce0d93b`, the matrix's smaller sizes on its first machine. The rows
[at 10,000](#results-matrix-at-10000-nodes-m410-2026-10-30) at 1,000, 2,500
and 5,000 nodes, the sizes measured [on the Apple
M4](#sizes-below-10000-on-the-apple-m4-2026-11-13), on main `38f1ed8`,
nothing changed.

```
export WSL_INTEROP=/run/WSL/1_interop          # only from an SSH session, see below
node bench/browser/windows-chrome.mjs          # headed, left running
DAGR_CDP=http://127.0.0.1:9445 node bench/browser/backend-probe.mjs --parity
DAGR_CDP=http://127.0.0.1:9445 node bench/browser/frame-profile.mjs \
  --motion=springs --sizes=1000,2500,5000 --edges=straight,smooth --moving=1,0.1 --frames=1200 --dpr=1   # then --dpr=2
```

The WSL2 machine (AMD Ryzen 9 9900X), driving Google Chrome 157.0.8103.78 on
the Windows side, headed, no flags beyond the helper's. The adapter, probed
at run time, was `nvidia` `lovelace`, not a fallback, and `renderer.backend`
was `webgpu` on every row of every run. Viewport 1280 by 720 at DPR 1 and 2,
`fit` (zoom 0.2215, 0.1407 and 0.1007 at the three sizes), 1,281, 3,238 and
6,551 edges, 60 warm-up and 1,200 measured frames per mode. Three runs at
each DPR, DPR 1 and 2 alternating, one at a time, load average 0.0 to 3.5 at
the start of each (read with `uptime`), which was not controlled: other
agents' processes started on the machine during run 2. Columns as at 10,000.

**This run was driven over SSH, and a Chrome launched from there draws
nothing on WebGPU.** The Windows OpenSSH server puts its sessions in Windows
session 0, which has no desktop, and a Windows program that WSL's interop
starts for that SSH session lands there too. The first probe from it, headed
and then `--headless`, found the same `nvidia` `lovelace` adapter and
`renderer.backend` `webgpu`, but no WebGPU pixel lit (0 against WebGL2's
10,780) and the parity check failed on every one of its 151,840 interior
pixels. A WebGPU render pass
read back through a buffer held its clear colour, and the same pass copied
out of a WebGPU canvas read as zeros, so the device worked and the canvas
presented nothing. `frame-profile.mjs` would have timed those empty frames
without complaint; since a later change the same day it refuses them (see
[the frame profile](#frame-profile-on-webgpu-m410a)). Pointing `WSL_INTEROP` at the interop socket of a WSL
process started from the signed-in session (here `/run/WSL/1_interop`, which
the Windows sign-in task's WSL owns; `(Get-Process -Id $PID).SessionId` in a
PowerShell started through a socket says which session it lands in) starts
Chrome in that session instead. From there the probe lit 10,780 pixels on
all three preferences and the parity check passed, before the runs below.

| DPR | Nodes | Edges | Motion | Interval p95 | Past one tick | `apply` | `advance` | `setNodes` | `setEdges` | `render` | Holds the tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1,000 | straight | still | 16.9 to 18.1 | 0% | | | | | 0.1 to 0.2 | yes |
| 1 | 1,000 | straight | all moving | 16.9 to 18.1 | 0%, 0%, 0% | 0.9 to 1.0 | 0.2 | 0.1 to 0.2 | 0.2 to 0.3 | 0.2 | yes |
| 1 | 1,000 | straight | a tenth | 16.9 to 18.1 | 0%, 0%, 0.4% | 0.1 to 0.2 | 0.0 to 0.1 | 0.1 to 0.2 | 0.2 | 0.2 | yes |
| 1 | 1,000 | smooth | still | 16.9 to 18.5 | 0% to 4.6% | | | | | 0.1 to 0.2 | yes |
| 1 | 1,000 | smooth | all moving | 16.9 to 18.1 | 0%, 0%, 0% | 1.4 to 1.6 | 0.2 to 0.3 | 0.1 to 0.2 | 1.0 to 1.1 | 0.2 | yes |
| 1 | 1,000 | smooth | a tenth | 16.8 to 18.1 | 0%, 0%, 0% | 0.3 | 0.1 | 0.2 | 0.5 to 0.6 | 0.2 to 0.3 | yes |
| 1 | 2,500 | straight | still | 16.8 to 18.1 | 0% | | | | | 0.1 to 0.2 | yes |
| 1 | 2,500 | straight | all moving | 16.8 to 18.1 | 0%, 0%, 0% | 1.9 | 0.5 | 0.3 to 0.4 | 0.4 to 0.5 | 0.2 | yes |
| 1 | 2,500 | straight | a tenth | 16.8 to 18.1 | 0%, 0%, 0% | 0.3 to 0.4 | 0.1 | 0.3 to 0.4 | 0.4 | 0.2 | yes |
| 1 | 2,500 | smooth | still | 16.8 to 18.1 | 0% | | | | | 0.1 to 0.2 | yes |
| 1 | 2,500 | smooth | all moving | 16.8 to 18.1 | 0%, 0.1%, 0% | 2.9 to 3.4 | 0.6 to 0.8 | 0.3 | 1.9 to 2.3 | 0.4 | yes |
| 1 | 2,500 | smooth | a tenth | 16.8 to 18.1 | 0%, 0%, 0% | 0.5 to 0.6 | 0.1 to 0.2 | 0.3 to 0.4 | 0.9 | 0.3 to 0.4 | yes |
| 1 | 5,000 | straight | still | 16.8 to 18.1 | 0% | | | | | 0.1 to 0.2 | yes |
| 1 | 5,000 | straight | all moving | 16.8 to 18.1 | 0%, 0%, 0% | 3.3 to 3.9 | 0.9 to 1.0 | 0.6 | 0.8 | 0.3 | yes |
| 1 | 5,000 | straight | a tenth | 16.8 to 18.1 | 0%, 0.3%, 0% | 0.6 | 0.2 | 0.6 to 0.7 | 0.5 to 0.6 | 0.3 | yes |
| 1 | 5,000 | smooth | still | 16.8 to 18.1 | 0% | | | | | 0.1 to 0.2 | yes |
| 1 | 5,000 | smooth | all moving | 16.8 to 18.1 | 0%, 0%, 0% | 7.9 to 8.7 | 1.2 to 1.7 | 0.6 | 3.6 to 4.2 | 0.6 | yes |
| 1 | 5,000 | smooth | a tenth | 16.8 to 18.1 | 0%, 0%, 0% | 0.8 to 0.9 | 0.2 to 0.3 | 0.6 to 0.7 | 1.5 to 1.6 | 0.6 | yes |
| 2 | 1,000 | straight | still | 16.8 to 18.1 | 0% | | | | | 0.2 | yes |
| 2 | 1,000 | straight | all moving | 16.8 to 18.1 | 0%, 0%, 0% | 1.0 | 0.2 | 0.1 to 0.2 | 0.2 | 0.2 | yes |
| 2 | 1,000 | straight | a tenth | 16.8 to 18.1 | 0%, 0%, 0% | 0.2 | 0.0 to 0.1 | 0.1 to 0.2 | 0.2 | 0.2 to 0.3 | yes |
| 2 | 1,000 | smooth | still | 16.8 to 18.1 | 0% | | | | | 0.1 to 0.2 | yes |
| 2 | 1,000 | smooth | all moving | 16.8 to 18.1 | 0%, 0%, 0% | 1.5 | 0.2 to 0.3 | 0.1 to 0.2 | 1.1 to 1.2 | 0.2 to 0.3 | yes |
| 2 | 1,000 | smooth | a tenth | 16.8 to 18.1 | 0%, 0%, 0% | 0.3 | 0.1 | 0.1 to 0.2 | 0.5 to 0.6 | 0.2 to 0.3 | yes |
| 2 | 2,500 | straight | still | 16.8 to 18.1 | 0% to 0.1% | | | | | 0.1 to 0.2 | yes |
| 2 | 2,500 | straight | all moving | 16.9 to 18.1 | 2.5%, 0%, 0% | 1.8 to 1.9 | 0.4 to 0.5 | 0.3 | 0.4 to 0.5 | 0.2 to 0.3 | yes |
| 2 | 2,500 | straight | a tenth | 16.9 to 18.1 | 0%, 0%, 0% | 0.4 | 0.1 | 0.4 | 0.4 | 0.2 to 0.3 | yes |
| 2 | 2,500 | smooth | still | 16.8 to 18.1 | 0% | | | | | 0.2 | yes |
| 2 | 2,500 | smooth | all moving | 16.9 to 18.1 | 0%, 0%, 0% | 3.0 to 3.4 | 0.6 to 0.8 | 0.3 | 2.0 to 2.4 | 0.3 to 0.4 | yes |
| 2 | 2,500 | smooth | a tenth | 16.8 to 18.1 | 0%, 0%, 0% | 0.5 to 0.6 | 0.1 to 0.2 | 0.4 | 0.9 to 1.1 | 0.3 to 0.4 | yes |
| 2 | 5,000 | straight | still | 16.9 to 18.1 | 0% to 0.1% | | | | | 0.2 to 0.3 | yes |
| 2 | 5,000 | straight | all moving | 16.9 to 18.1 | 0%, 0.1%, 0% | 3.4 to 3.7 | 0.8 to 1.0 | 0.6 to 0.7 | 0.8 | 0.3 to 0.4 | yes |
| 2 | 5,000 | straight | a tenth | 16.8 to 18.1 | 0%, 0%, 0% | 0.6 to 1.0 | 0.2 | 0.6 to 0.8 | 0.5 to 0.8 | 0.3 to 0.4 | yes |
| 2 | 5,000 | smooth | still | 16.9 to 18.1 | 0% | | | | | 0.2 to 0.3 | yes |
| 2 | 5,000 | smooth | all moving | 16.9 to 18.1 | 0.1%, 0%, 0% | 7.9 to 8.7 | 1.2 to 1.8 | 0.6 to 0.7 | 3.5 to 4.6 | 0.6 | yes |
| 2 | 5,000 | smooth | a tenth | 16.9 to 18.1 | 0%, 0%, 0% | 0.9 | 0.3 | 0.6 to 0.7 | 1.5 to 1.6 | 0.6 | yes |

`input` was 0.4 ms or less on every animated row. The interval p95 was 16.8
to 18.5 ms on every row. The pacing moved between two rates within runs:
some rows' interval median was 16.7 ms and others' 17.3 to 18.0, still rows
included, and the control, measured last, read 16.7 ms in three runs and 17.5
to 17.7 in the other three, in which ticks are counted at that rate. Either
way an interval of one rate's tick is one tick. Run 1 at DPR 1 of the
10,000-node matrix also paced at the slower rate; the cause was not traced
in either.
Where an animated row missed ticks it was one to five intervals in 1,200,
the longest 510 ms, except run 1 of straight edges with every node moving at
2,500 nodes and DPR 2: 30 intervals (2.5%), none longer than 50.1 ms, and 0% in
the other two runs. A still row went further: smooth edges at 1,000 nodes,
DPR 1, missed 4.6% in run 3, the longest 545 ms. A still mode draws the same
frame every time, so both are counted as disturbance from outside the scene,
not as the scene missing the tick.

**GPU time per frame**, from `--gpu` with the helper started with
`DAGR_CHROMIUM_ARGS=--enable-webgpu-developer-features`, one run at each DPR
straight after the six above. As at 10,000, the runner exits non-zero on
both, because the timestamps were still rounded to 1,024 ns with that flag
on. Medians / 95th percentiles of the frame's passes summed, in
milliseconds:

| DPR | Nodes | Edges | Still | All moving | A tenth moving |
| --- | --- | --- | --- | --- | --- |
| 1 | 1,000 | straight | 0.05 / 0.06 to 0.07 | 0.06 / 0.06 | 0.05 / 0.06 |
| 1 | 1,000 | smooth | 0.07 / 0.08 | 0.06 / 0.06 | 0.02 / 0.07 |
| 1 | 2,500 | straight | 0.02 / 0.03 to 0.05 | 0.02 / 0.03 | 0.02 / 0.02 |
| 1 | 2,500 | smooth | 0.03 / 0.03 | 0.02 / 0.03 | 0.03 / 0.03 |
| 1 | 5,000 | straight | 0.02 to 0.03 / 0.03 | 0.02 / 0.03 | 0.02 / 0.03 |
| 1 | 5,000 | smooth (re-run) | 1.34 to 1.37 / 1.44 to 1.48 | 0.21 / 0.23 | 0.25 / 0.27 |
| 2 | 1,000 | straight | 0.71 to 0.74 / 0.73 to 0.77 | 0.73 / 0.74 | 0.73 / 0.75 |
| 2 | 1,000 | smooth | 0.75 to 1.61 / 0.79 to 1.64 | 0.75 / 0.77 | 0.26 / 0.73 |
| 2 | 2,500 | straight | 0.30 to 0.88 / 1.56 to 3.20 | 0.31 / 0.92 | 0.87 / 1.70 |
| 2 | 2,500 | smooth | 0.34 to 0.35 / 1.00 to 1.89 | 0.91 / 0.94 | 0.32 / 0.93 |
| 2 | 5,000 | straight | 0.11 to 1.05 / 1.48 to 2.02 | 0.37 / 1.07 | 0.87 / 1.06 |
| 2 | 5,000 | smooth | 1.15 to 1.16 / 1.19 to 1.20 | 0.39 / 1.11 | 1.12 / 1.13 |

In the DPR 1 run, smooth edges at 5,000 nodes went wrong in both of the
modes measured first: the still mode missed 15.5% of ticks with a GPU frame
p95 of 26.6 ms, and the all-moving mode 46.4%, its GPU frame 3.6 ms at the
median and 55.7 at p95, with the timestamps there at a 32 ns grain rather
than 1,024. The GPU frame itself ran long, which fits another process using
the GPU at the time, but nothing was traced. A re-run of the 5,000-node
rows alone at DPR 1, about ten minutes later in a fresh launch, missed 0% of
ticks on every row, and the table gives its smooth row. Every other row of both
`--gpu` runs missed at most 1.4% of ticks. The longest single GPU frame on
those rows was 31.1 ms at DPR 1 and 30.2 ms at DPR 2, on modes that missed
no tick, which a 1,024 ns grain does not explain; not traced.

- **Every row holds the tick at all three sizes**, smooth edges with every
  node moving included, at both ratios. Away from the outside disturbances
  above, animated rows missed 0% to 0.4% of ticks. At 10,000 on
  this machine smooth edges with every node moving misses 3.9% to 9.3%; at
  5,000 it does not.
- **The heaviest row is smooth edges, all moving, at 5,000 nodes**, and it is
  heavier here than on the Apple M4. Between retargets `setEdges` is 3.5 to
  4.6 ms and `advance` 1.2 to 1.8, against 2.8 to 3.3 and 0.7 to 1.0 on the
  Apple M4, and a retarget's `apply` is 7.9 to 8.7 ms against 4.9 to 5.9. At
  10,000 here these are 7.5 to 9.0, 3.8 to 4.8 and 17.6 to 22.5. Summed per
  run, the step medians come to 14.1 to 16.6 ms on a retarget frame at 5,000,
  at the edge of one tick, and those rows missed at most one interval in
  1,200.
  The CPU steps run in the Windows side's Chrome on the Ryzen, so this is a
  comparison of machines, not of GPUs.
- **The GPU frame is not what limits these sizes.** At DPR 1 it is 0.08 ms
  or less at the median on every row of the table except smooth edges at
  5,000, and 1.4 ms or less there; the re-run's straight rows at 5,000 read
  0.11 to 1.16 ms. As at 10,000, still modes often read higher than moving
  ones on the same scene, which fits the GPU clocking down when the frame
  leaves it idle rather than the work changing; not traced.

Hit testing is not in these rows. Still not covered, all on the NVIDIA
adapter: a zoom other than `fit`, unrounded GPU timestamps (the disturbed
mode above reading at 32 ns is the only finer grain seen, not explained by
any flag), rich nodes and the WebGL2 fallback.

### Zoom 1 at 10,000 nodes on the NVIDIA RTX 4090 (2026-11-18)

`tsk_ad4b7ce0d93b`, the matrix's first zoom other than `fit` on its first
machine. The rows [at 10,000](#results-matrix-at-10000-nodes-m410-2026-10-30)
at zoom 1, as [on the Apple
M4](#zoom-1-at-10000-nodes-on-the-apple-m4-2026-11-13), on main `6167fd6`,
nothing changed.

```
export WSL_INTEROP=/run/WSL/1_interop          # only from an SSH session
node bench/browser/windows-chrome.mjs          # headed, left running
DAGR_CDP=http://127.0.0.1:9445 node bench/browser/backend-probe.mjs --parity
DAGR_CDP=http://127.0.0.1:9445 node bench/browser/frame-profile.mjs \
  --motion=springs --sizes=10000 --edges=straight,smooth --moving=1,0.1 --frames=1200 --zoom=1 --dpr=1   # then --dpr=2
```

The WSL2 machine (AMD Ryzen 9 9900X), driven over SSH from the Mac mini and
started in the signed-in session as [the smaller
sizes](#sizes-below-10000-on-the-nvidia-rtx-4090-2026-11-17) describe,
driving Google Chrome 157.0.8103.79 on the Windows side, headed, no flags
beyond the helper's. The adapter, probed at run time, was `nvidia`
`lovelace`, not a fallback (the `--gpu` runs, with developer features on,
also report `NVIDIA GeForce RTX 4090`, device `0x2684`), and
`renderer.backend` was `webgpu` on every row of every run. The parity check
passed before each launch, and every row's first frame lit pixels (about
350,000 at DPR 1 and 1.4 million at DPR 2), so none of these frames is the
empty canvas of session 0. Viewport 1280 by 720, zoom 1 about the fitted
view's centre, where `fit` is 0.0715. 13,169 edges, 60 warm-up and 1,200
measured frames per mode, control tick 16.7 ms in every run. Three runs at
each DPR, DPR 1 and 2 alternating, one at a time, load average 0.2 to 5.2 at
the start of each measured run (read with `uptime`), which was not
controlled. The first DPR 1 run timed out waiting for the page to load and
measured nothing; it was run again in a fresh launch after the `--gpu` runs
below and is run 1 in the table. Columns
as at 10,000.

| DPR | Edges | Motion | Interval p95 | Past one tick | `apply` | `advance` | `setNodes` | `setEdges` | `render` | Holds the tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | straight | still | 16.8 | 0% | | | | | 0.2 to 0.3 | yes |
| 1 | straight | all moving | 16.8 | 0.1%, 0.3%, 0% | 12.3 to 14.0 | 2.2 to 2.9 | 1.2 to 1.4 | 1.3 to 1.5 | 0.5 to 0.6 | yes |
| 1 | straight | a tenth | 16.8 | 0%, 0%, 0% | 1.3 to 1.6 | 0.4 to 0.5 | 1.2 to 1.5 | 0.9 to 1.1 | 0.4 to 0.6 | yes |
| 1 | smooth | still | 16.8 | 0% | | | | | 0.2 to 0.3 | yes |
| 1 | smooth | all moving | 33.4 | 16.8%, 15.3%, 17.3% | 19.9 to 20.4 | 4.2 to 4.3 | 1.4 | 10.2 | 1.1 | **no** |
| 1 | smooth | a tenth | 16.8 | 0%, 0%, 0% | 1.9 to 2.3 | 0.5 to 0.6 | 1.3 to 1.4 | 3.1 to 3.2 | 1.1 | yes |
| 2 | straight | still | 16.8 | 0% | | | | | 0.2 | yes |
| 2 | straight | all moving | 16.8 | 0%, 0%, 0% | 14.6 to 14.8 | 2.0 to 2.3 | 1.3 | 1.2 to 1.3 | 0.5 | yes |
| 2 | straight | a tenth | 16.8 | 0%, 0%, 0% | 1.4 to 1.5 | 0.5 to 0.6 | 1.2 to 1.3 | 1.0 | 0.4 to 0.5 | yes |
| 2 | smooth | still | 16.8 | 0% | | | | | 0.2 | yes |
| 2 | smooth | all moving | 33.4 to 33.5 | 11.5%, 16.8%, 18.0% | 19.8 to 20.7 | 4.2 to 4.3 | 1.3 to 1.4 | 8.4 to 10.0 | 1.1 | **no** |
| 2 | smooth | a tenth | 16.8 | 0%, 0%, 0% | 2.0 to 2.4 | 0.5 to 0.7 | 1.4 to 1.6 | 3.3 to 3.5 | 1.1 to 1.3 | yes |

`input` was 0.5 to 0.7 ms on every animated row. The interval median was
16.7 ms on every row of every run, so none of these runs paced at the slower
rate the smaller sizes saw. Where a row other than smooth edges with every
node moving missed ticks, it was one to four intervals in 1,200, none longer
than 33.4 ms.

**Zoom 1 against `fit` in one launch.** The table's smooth all-moving row
misses more than the same row at `fit` [on
2026-10-30](#results-matrix-at-10000-nodes-m410-2026-10-30) (3.9% to 5.1%
at DPR 1, 7.4% to 9.3% at DPR 2), but that was another date and Chrome 156.
So straight after the runs above, one more launch measured that row alone,
`--edges=smooth --moving=1`, at `fit` and then zoom 1, at DPR 1 and then 2,
twice over. Missed ticks, with `setEdges` between retargets in brackets:

| Pair | DPR | `fit` | Zoom 1 | Load at start (`fit`, zoom 1) |
| --- | --- | --- | --- | --- |
| 1 | 1 | 9.0% (7.6 ms) | 6.9% (8.1) | 2.6, 1.0 |
| 1 | 2 | 16.1% (8.0) | 56.9% (12.3) | 0.7, 2.5 |
| 2 | 1 | 56.3% (12.5) | 56.5% (12.1) | 14.8, 22.4 |
| 2 | 2 | 7.1% (7.8) | 10.2% (8.2) | 23.8, 13.6 |

The load rose during pair 1 at DPR 2 (14.8 by the next start). The three
readings near 56% came with `setEdges` and `advance` at about one and a half
times their other runs' readings (12.1 to 12.5 ms against 7.6 to 8.2, and
6.6 to 7.3 against 4.0 to 4.5) and every other step up too, which fits the
CPU being shared, so they are counted as disturbance. Load at a run's start
did not predict it: pair 2 at DPR 2 began at 23.8 and was not disturbed. In the
other five, `fit` missed 7.1% to 16.1% and zoom 1 6.9% to 10.2%.

**GPU time per frame**, from `--gpu` with the helper started with
`DAGR_CHROMIUM_ARGS=--enable-webgpu-developer-features`, one run at each DPR
straight after the first five table runs, before run 1 at DPR 1 was
repeated. As at `fit`, the runner exits non-zero on
both, because the timestamps were still rounded to 1,024 ns. Medians / 95th
percentiles of the frame's passes summed, in milliseconds:

| DPR | Edges | Still | All moving | A tenth moving |
| --- | --- | --- | --- | --- |
| 1 | straight | 0.15 to 0.16 / 0.29 to 0.31 | 0.10 / 0.27 | 0.11 / 0.16 |
| 1 | smooth | 0.58 to 0.59 / 1.59 to 1.62 | 0.40 / 0.58 | 0.44 / 0.57 |
| 2 | straight | 0.74 to 0.75 / 0.79 to 0.82 | 0.69 / 0.81 | 0.83 / 0.91 |
| 2 | smooth | 0.89 to 0.90 / 0.93 | 0.85 / 1.24 | 0.27 / 0.77 |

With timestamp queries on, the smooth all-moving rows missed 16.9% (DPR 1)
and 17.6% (DPR 2) of ticks and every other row none. The longest single GPU
frame was 5.6 ms.

- **Zoom 1 holds the same rows as `fit`.** Every row holds the tick except
  smooth edges with every node moving, which misses 15.3% to 17.3% of ticks
  at DPR 1 and 11.5% to 18.0% at DPR 2, with an interval p95 of two ticks.
- **Zoom 1 does not separate from `fit` on that row.** In the same launch,
  the five undisturbed readings put `fit` at 7.1% to 16.1% and zoom 1 at
  6.9% to 10.2%. All but one read above the 2026-10-30 matrix's `fit` at
  their DPR (pair 2's 7.1% at DPR 2 is below that date's 7.4% to 9.3%),
  unpaired with it and on another Chrome; why was not traced. As on the
  Apple M4, the CPU steps do not depend on the camera, since every node and
  edge is updated: in the same launch, undisturbed, `setEdges` read 7.6 to
  8.0 ms at `fit` against 8.1 to 8.2 at zoom 1. Across dates the table's
  `setEdges` is 8.4 to 10.2 ms and `advance` 4.2 to 4.3, against 7.5 to 9.0
  and 3.8 to 4.8 at `fit` on 2026-10-30, and a retarget's `apply` 19.8 to
  20.7 against 17.6 to 22.5. Summed per run, the step medians between
  retargets come to 17.5 to 17.7 ms at DPR 1 and 15.7 to 17.3 at DPR 2,
  past one tick in five of six runs; the run at 15.7 missed the fewest
  ticks (11.5%).
- **The GPU frame is not what misses the tick.** It is about 1.6 ms or less
  at the median and p95 on every row. Against `fit` on 2026-10-30 it is
  shorter at DPR 2 on every row but smooth edges with every node moving
  (0.85 against 0.51 at the median); the rest read 0.27 to 0.90 against 0.54
  to 2.79. That fits most of the graph being off screen at zoom 1, as on the
  Apple M4, though the 2026-10-30 section's readings fit the GPU clocking
  down when the frame leaves it idle, which these readings cannot separate.
  At DPR 1 zoom 1 reads the same as `fit` or lower at the median.

Hit testing is not in these rows. Still not covered, all on the NVIDIA
adapter: unrounded GPU timestamps, rich nodes and the WebGL2 fallback.

### Rich nodes at 10,000 on the NVIDIA RTX 4090 (2026-11-18)

`tsk_ad4b7ce0d93b`, the matrix's first rows with rich nodes on its first
machine. The rows [at 10,000](#results-matrix-at-10000-nodes-m410-2026-10-30)
with `--nodes=rich`, at `fit` and at zoom 1, as [on the Apple
M4](#rich-nodes-at-10000-on-the-apple-m4-2026-11-14), on main `3fe6d80`,
nothing changed. As there, the harness refuses `--moving=0.1` with rich
nodes, so there are no tenth-moving rows.

```
export WSL_INTEROP=/run/WSL/1_interop          # only from an SSH session
node bench/browser/windows-chrome.mjs          # headed, left running
DAGR_CDP=http://127.0.0.1:9445 node bench/browser/backend-probe.mjs --parity
DAGR_CDP=http://127.0.0.1:9445 node bench/browser/frame-profile.mjs \
  --motion=springs --sizes=10000 --edges=straight,smooth --nodes=rich --moving=1 --frames=1200 --zoom=fit --dpr=1
  # then --dpr=2, and both again with --zoom=1
```

The WSL2 machine (AMD Ryzen 9 9900X), driven over SSH from the Mac mini and
started in the signed-in session as [the smaller
sizes](#sizes-below-10000-on-the-nvidia-rtx-4090-2026-11-17) describe,
driving Google Chrome 157.0.8103.79 on the Windows side, headed, no flags
beyond the helper's. The adapter, probed at run time, was `nvidia`
`lovelace`, not a fallback (the `--gpu` runs, with developer features on,
also report `NVIDIA GeForce RTX 4090`, device `0x2684`), and
`renderer.backend` was `webgpu` on every row of every run. The parity check
passed before each of the two launches, and every row's first frame lit
pixels (about 350,000 at DPR 1 and 1.2 to 1.4 million at DPR 2). Viewport
1280 by 720, 13,169 edges, 60 warm-up and 1,200 measured frames per mode.
At `fit` (zoom 0.0715) no tier is open and the overlay holds no elements; at
zoom 1 it had 84 to 88 labels attached at the end of each mode. Three runs
at each zoom and DPR, in the order `fit` DPR 1, `fit` DPR 2, zoom 1 DPR 1,
zoom 1 DPR 2, three times over, one at a time, load average 0.1 to 6.6 at
the start of each (read from `/proc/loadavg`), which was not controlled.
Columns as [on the Apple M4](#rich-nodes-at-10000-on-the-apple-m4-2026-11-14).

**Both launches paced at the slower rate.** The control tick read 17.5 to
17.8 ms in every run, not 16.7, the `--gpu` runs below included, and the
interval median 17.5 to 18.0 on every row, so ticks are counted at that
rate, as in the runs that paced that way [below
10,000](#sizes-below-10000-on-the-nvidia-rtx-4090-2026-11-17).
The cause is still not traced.

| DPR | Zoom | Edges | Motion | Interval p95 | Past one tick | `apply` | `advance` | `setNodes` | `setEdges` | `richNodes` | `sync` | `render` | Holds the tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | fit | straight | still | 18.1 | 0% | | | | | | 0.2 | 0.2 | yes |
| 1 | fit | straight | all moving | 18.1 to 18.2 | 0.1%, 0.1%, 0% | 11.0 to 13.3 | 2.0 to 2.3 | 1.1 to 1.2 | 1.2 to 1.3 | 1.1 to 1.4 | 0.2 | 0.4 to 0.5 | yes |
| 1 | fit | smooth | still | 18.1 to 18.2 | 0% | | | | | | 0.2 | 0.1 to 0.2 | yes |
| 1 | fit | smooth | all moving | 35.6 to 36.0 | 18.1%, 12.1%, 14.9% | 18.9 to 20.8 | 3.8 to 4.7 | 1.3 | 7.7 to 10.0 | 1.2 to 1.5 | 0.2 to 0.4 | 1.1 to 1.2 | **no** |
| 2 | fit | straight | still | 18.1 | 0% | | | | | | 0.2 | 0.2 | yes |
| 2 | fit | straight | all moving | 18.1 | 0%, 0%, 0% | 13.3 to 13.5 | 1.7 to 2.0 | 1.1 | 1.2 to 1.3 | 1.1 | 0.2 | 0.4 | yes |
| 2 | fit | smooth | still | 18.1 | 0% | | | | | | 0.2 | 0.1 to 0.2 | yes |
| 2 | fit | smooth | all moving | 35.4 to 35.9 | 6.5%, 8.1%, 5.6% | 19.0 to 21.4 | 3.5 to 3.9 | 1.3 | 7.3 to 7.8 | 1.3 to 1.5 | 0.2 to 0.4 | 1.1 | **no** |
| 1 | 1 | straight | still | 18.1 | 0% | | | | | | 0.1 | 0.2 | yes |
| 1 | 1 | straight | all moving | 18.1 | 0%, 0%, 0.1% | 13.8 to 15.0 | 1.5 to 1.7 | 1.1 to 1.2 | 1.2 | 1.1 to 1.3 | 0.2 | 0.4 | yes |
| 1 | 1 | smooth | still | 18.1 | 0% | | | | | | 0.1 to 0.2 | 0.1 | yes |
| 1 | 1 | smooth | all moving | 18.1 to 36.0 | 4.3%, 7.3%, 15.5% | 18.3 to 21.4 | 2.0 to 3.2 | 1.3 | 7.3 to 9.1 | 1.4 to 1.6 | 0.3 | 1.1 | **no** |
| 2 | 1 | straight | still | 18.1 | 0% | | | | | | 0.1 | 0.2 | yes |
| 2 | 1 | straight | all moving | 18.1 | 0%, 0%, 0% | 9.8 to 13.8 | 1.8 to 2.1 | 1.0 to 1.3 | 1.2 to 1.3 | 1.1 to 1.4 | 0.2 to 0.3 | 0.4 to 0.5 | yes |
| 2 | 1 | smooth | still | 18.1 | 0% | | | | | | 0.1 | 0.1 to 0.2 | yes |
| 2 | 1 | smooth | all moving | 35.4 to 36.0 | 21.7%, 16.5%, 6.2% | 19.0 to 20.8 | 3.0 to 4.8 | 1.2 to 1.4 | 7.6 to 8.6 | 1.2 to 1.7 | 0.3 | 1.0 to 1.2 | **no** |

`input` was 0.5 to 0.7 ms on every animated row. Where a straight row missed
ticks it was one interval in 1,200, none longer than 36.0 ms; the still rows
missed none. The longest interval in each run of the smooth all-moving rows
was 54.0 to 88.5 ms.

**Paired with plain shapes**, to separate the tiers from the date: six more
runs after the twelve above, in the same launch, at DPR 1 only, with
`--edges=smooth --nodes=shapes,rich --moving=1`, so each run measured both
node modes on the same scene, shapes first in every run. `fit` and zoom 1
alternated, three of each, load average 0.0 to 1.2 at the start of each.
Missed ticks with every node moving, and the medians of the steps between
retargets summed (`advance`, `setNodes`, `setEdges`, `render`, `input` and,
in `rich`, `richNodes` and `sync`), in milliseconds:

| Pair | Zoom | `shapes` | `rich` | Step sum, `shapes` | Step sum, `rich` |
| --- | --- | --- | --- | --- | --- |
| 1 | fit | 3.9% | 8.9% | 14.4 | 16.6 |
| 1 | 1 | 4.3% | 7.8% | 14.9 | 15.5 |
| 2 | fit | 3.6% | 5.3% | 14.6 | 15.6 |
| 2 | 1 | 4.6% | 6.8% | 14.5 | 15.6 |
| 3 | fit | 3.8% | 16.6% | 14.2 | 16.1 |
| 3 | 1 | 12.3% | 16.0% | 16.2 | 16.5 |

The still modes missed 0% in every run. In the pairs, `setEdges` read 7.5
to 8.4 ms in `rich` against 7.3 to 7.9 in `shapes`, `advance` 2.7 to 3.9
against 3.4 to 4.9, and a retarget's `apply` 18.3 to 20.4 against 18.6 to
23.9, while `richNodes` added 1.4 to 2.0 ms and `sync` 0.2 to 0.3.

**GPU time per frame**, from `--gpu` in a second launch with the helper
started with `DAGR_CHROMIUM_ARGS=--enable-webgpu-developer-features`, one
run at each zoom and DPR after the pairs, load average 3.0 to 9.5 at the
start of each. As at `fit` and zoom 1 without rich nodes, the runner exits
non-zero on all four, because the timestamps were still rounded to 1,024
ns. Medians / 95th percentiles of the frame's passes summed, in
milliseconds:

| DPR | Zoom | Edges | Still | All moving |
| --- | --- | --- | --- | --- |
| 1 | fit | straight | 0.03 / 0.03 | 0.03 / 0.03 |
| 1 | fit | smooth | 0.46 / 0.50 | 0.47 / 0.51 |
| 2 | fit | straight | 0.21 / 1.27 | 1.27 / 1.29 |
| 2 | fit | smooth | 1.40 / 1.43 | 1.33 / 1.36 |
| 1 | 1 | straight | 0.11 / 0.12 | 0.10 / 0.79 |
| 1 | 1 | smooth | 0.38 / 0.39 | 0.37 / 0.40 |
| 2 | 1 | straight | 0.66 / 0.68 | 0.66 / 0.68 |
| 2 | 1 | smooth | 0.76 / 0.78 | 0.72 / 0.75 |

The longest single GPU frame was 2.49 ms. With timestamp queries on, the
smooth all-moving rows missed 5.5% and 15.7% of ticks at `fit` (DPR 1 and
2) and 14.6% and 19.0% at zoom 1, and the straight rows at most 0.3%. The
overlay is DOM, which these timestamps do not see. Straight edges at `fit`
and DPR 2 read 0.21 ms still against 1.27 moving, which fits the GPU
clocking down when the frame leaves it idle, as in the earlier NVIDIA
sections; not traced.

- **Straight edges hold the tick with rich nodes at both zooms and both
  DPRs.** No straight row in the table missed more than one interval in
  1,200, and none in the `--gpu` runs more than 0.3%.
- **Smooth edges with every node moving miss more with rich nodes, at
  both zooms.** That row missed 5.6% to 18.1% of ticks at `fit` and 4.3% to
  21.7% at zoom 1, and in every one of the six same-launch pairs `rich`
  missed more than `shapes`: 5.3% to 16.6% against 3.6% to 3.9% at `fit`,
  and 6.8% to 16.0% against 4.3% to 12.3% at zoom 1. Unlike the Apple M4,
  where the gap was established only at zoom 1, here it shows at `fit` too,
  where no tier is open and the overlay holds no elements, so DOM work from
  labels does not explain it there. `rich` ran second in every pair, so an
  order effect is not ruled out.
- **The timed tier work lands on a frame already near the tick.** The
  shared steps barely moved in `rich` (`setEdges` 0.2 ms lower to 0.7 ms
  higher than the same run's `shapes`, `advance` the same or lower, a
  retarget's `apply` 1.0 ms higher to 4.6 ms lower), and the tiers'
  `richNodes` and `sync` added 1.6 to 2.2 ms between retargets, so the
  step sum rose by 0.3 to 2.2 ms, to 15.5 to 16.6 ms against this launch's
  17.5 to 17.8 ms tick. Across the twelve table runs, the smooth all-moving
  step sum was 14.3 to 18.6 ms, and the runs at 17 ms or more missed 12.1%
  to 21.7% of ticks, those below 16.5 ms 4.3% to 8.1%.
- **Against the unpaired plain-shape rows, the ranges overlap.** The
  2026-10-30 matrix's `fit` row missed 3.9% to 9.3%, and on the same day as
  these rows, in an earlier launch, the [zoom 1
  section](#zoom-1-at-10000-nodes-on-the-nvidia-rtx-4090-2026-11-18)'s row
  missed 11.5% to 18.0% and its undisturbed `fit` readings 7.1% to 16.1%,
  all counted against a 16.7 ms control tick. These are unpaired with these
  rows and paced at another rate, and they read at or above this launch's
  paired `shapes` at `fit` (3.6% to 3.9%), so the pairs above are the
  comparison to use.
- **The GPU frame is not what misses the tick.** It is about 1.4 ms or
  less at the median and p95 on every row, and the tiers' labels are DOM,
  which these timestamps do not see.

Hit testing is not in these rows. Still not covered, all on the NVIDIA
adapter: unrounded GPU timestamps and the WebGL2 fallback.

### The WebGL2 fallback at 10,000 on the NVIDIA RTX 4090 (2026-11-30)

`tsk_ad4b7ce0d93b`, the matrix's first fallback rows on its first machine. The
rows [at 10,000](#results-matrix-at-10000-nodes-m410-2026-10-30) at `fit`,
drawn through `--backend=webgl2` as [on the Apple
M4](#the-webgl2-fallback-at-10000-on-the-apple-m4-2026-11-14) and paired with
`--backend=webgpu` in the same launch, on main `6bd21ee`, nothing changed.

```
export WSL_INTEROP=/run/WSL/1_interop          # only from an SSH session
python3 -m http.server 8733 --bind 127.0.0.1   # from the repo root
node bench/browser/windows-chrome.mjs          # headed, left running
DAGR_CDP=http://127.0.0.1:9445 node bench/browser/backend-probe.mjs --parity
DAGR_CDP=http://127.0.0.1:9445 node bench/browser/frame-profile.mjs --backend=webgl2 \
  --motion=springs --sizes=10000 --edges=straight,smooth --moving=1,0.1 --frames=1200 --dpr=1
  # then --backend=webgpu, and both again with --dpr=2
```

The WSL2 machine (AMD Ryzen 9 9900X), driven over SSH from the Mac mini and
started in the signed-in session as [the smaller
sizes](#sizes-below-10000-on-the-nvidia-rtx-4090-2026-11-17) describe, driving
Google Chrome 158.0.8127.38 on the Windows side, headed, no flags beyond the
helper's. The parity check passed before the runs. `renderer.backend` was the
backend asked for on every row of every run. Every WebGL2 context named
`ANGLE (NVIDIA, NVIDIA GeForce RTX 4090 (0x00002684) Direct3D11 vs_5_0 ps_5_0,
D3D11)`, not SwiftShader, and on the WebGPU runs the adapter was `nvidia`
`lovelace`, not a fallback. Every row's first frame lit pixels: the same
number on both backends with straight edges, and 25 (DPR 1) and 34 (DPR 2)
more on WebGL2 with smooth edges, of 362,426 and 1,195,557. Viewport 1280 by
720, `fit` (zoom 0.0715), 13,169 edges, 60 warm-up and 1,200 measured frames
per mode.

Three pairs at each DPR, DPR 1 and 2 alternating, WebGPU first in the first
and third pairs and WebGL2 first in the second, one run at a time. The twelve
runs took from 15:48 to 16:33 UTC. Each waited for a one-minute load average
under 0.5 in WSL2, and that load, sampled every 10 seconds during the runs,
never passed 0.73; it does not see work on the Windows side. The control tick
read 17.6 to 17.9 ms in every run, the slower pacing the [rich-node
rows](#rich-nodes-at-10000-on-the-nvidia-rtx-4090-2026-11-18) also had, still
not traced, so ticks are counted at that rate. Columns as at 10,000, the still
rows folding both still passes of each run.

| Backend | DPR | Edges | Motion | Interval p95 | Past one tick | `apply` | `advance` | `setNodes` | `setEdges` | `render` | Holds the tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `webgl2` | 1 | straight | still | 18.1 | 0% | | | | | 0.1 | yes |
| `webgl2` | 1 | straight | all moving | 18.1 | 0%, 0%, 0% | 8.3 to 12.6 | 1.9 to 2.7 | 1.2 | 1.1 to 1.2 | 0.4 | yes |
| `webgl2` | 1 | straight | a tenth | 18.1 | 0%, 0%, 0% | 1.2 to 1.3 | 0.4 to 0.5 | 1.1 to 1.2 | 0.7 | 0.3 | yes |
| `webgl2` | 1 | smooth | still | 18.1 | 0% | | | | | 0.1 | yes |
| `webgl2` | 1 | smooth | all moving | 35.2 to 36.0 | 7.2%, 6.5%, 5.3% | 16.4 to 19.0 | 3.3 to 4.1 | 1.3 | 8.1 to 8.4 | 0.8 | **no** |
| `webgl2` | 1 | smooth | a tenth | 18.1 | 0%, 0%, 0% | 2.0 to 2.1 | 0.5 to 0.7 | 1.1 to 1.2 | 2.1 to 2.3 | 0.8 | yes |
| `webgl2` | 2 | straight | still | 18.1 | 0% | | | | | 0.1 to 0.2 | yes |
| `webgl2` | 2 | straight | all moving | 18.1 | 0%, 0%, 0% | 12.8 to 13.5 | 1.8 to 1.9 | 1.2 | 1.2 | 0.4 | yes |
| `webgl2` | 2 | straight | a tenth | 18.1 | 0%, 0%, 0% | 1.3 to 1.4 | 0.5 | 1.1 to 1.2 | 0.7 to 0.8 | 0.3 | yes |
| `webgl2` | 2 | smooth | still | 18.1 | 0% | | | | | 0.1 | yes |
| `webgl2` | 2 | smooth | all moving | 18.1 to 18.5 | 4.6%, 2.3%, 1.6% | 15.8 to 19.2 | 2.6 | 1.3 | 8.3 to 8.6 | 0.8 | **no** |
| `webgl2` | 2 | smooth | a tenth | 18.1 | 0%, 0%, 0% | 1.9 to 2.1 | 0.5 | 1.2 | 2.1 to 2.3 | 0.8 | yes |
| `webgpu` | 1 | straight | still | 18.1 | 0% | | | | | 0.2 | yes |
| `webgpu` | 1 | straight | all moving | 18.1 | 0%, 0%, 0% | 11.0 to 12.7 | 2.1 to 2.5 | 1.2 | 1.2 | 0.5 | yes |
| `webgpu` | 1 | straight | a tenth | 18.1 | 0%, 0%, 0% | 1.2 | 0.4 to 0.5 | 1.0 to 1.1 | 0.7 | 0.4 | yes |
| `webgpu` | 1 | smooth | still | 18.1 | 0% | | | | | 0.2 | yes |
| `webgpu` | 1 | smooth | all moving | 18.2 to 35.2 | 5.1%, 4.0%, 3.8% | 17.3 to 17.4 | 3.6 to 3.9 | 1.3 | 8.9 to 9.1 | 1.1 | **no** |
| `webgpu` | 1 | smooth | a tenth | 18.1 | 0%, 0%, 0% | 1.6 to 2.0 | 0.5 to 0.6 | 1.2 | 2.2 to 2.4 | 1.1 | yes |
| `webgpu` | 2 | straight | still | 18.1 | 0% | | | | | 0.2 | yes |
| `webgpu` | 2 | straight | all moving | 18.1 | 0%, 0%, 0% | 13.3 to 13.9 | 1.8 to 1.9 | 1.2 | 1.2 to 1.3 | 0.5 | yes |
| `webgpu` | 2 | straight | a tenth | 18.1 | 0%, 0%, 0% | 1.3 | 0.5 | 1.0 to 1.1 | 0.7 to 0.8 | 0.4 | yes |
| `webgpu` | 2 | smooth | still | 18.1 | 0% | | | | | 0.2 | yes |
| `webgpu` | 2 | smooth | all moving | 18.1 to 18.2 | 3.9%, 3.2%, 3.2% | 16.8 to 17.3 | 2.5 to 2.6 | 1.3 | 8.8 to 9.0 | 1.1 | **no** |
| `webgpu` | 2 | smooth | a tenth | 18.1 | 0%, 0%, 0% | 1.6 to 1.8 | 0.4 | 1.1 to 1.2 | 2.3 to 2.5 | 1.1 | yes |

On the animated rows `input` was 0.5 to 0.7 ms and the interval median 17.7 to
18.0, with 46 to 49 retargets per mode with smooth edges all moving and 44 on
the others. The longest interval in each run of the smooth all-moving rows was
36.2 to 108.0 ms on WebGL2 and 54.0 to 54.6 on WebGPU, and at most 18.9 ms on
every other row.

**An earlier set the same day is set aside.** Three pairs at each DPR, from
09:16 to 09:58 UTC in another launch, overlapped other work on the machine,
with a load average of 0.0 to 11.8 at their starts, which does not predict the
runs one for one. Two of its WebGL2 runs missed 30.0% (DPR 1) and 40.7% (DPR
2) of ticks on smooth edges with every node moving, 5.1% and 5.2% on straight,
and 2.9% and 3.3% on smooth with a tenth moving. Its other runs missed 2.3% to
7.2% on the smooth all-moving row on WebGL2 and 2.9% to 6.9% on WebGPU, apart
from one WebGPU run's 20.2%, and at most 0.3% on any other row. WebGL2 missed
more in two of its three pairs at each DPR. The whole set was repeated rather
than picked from, and the bullets on missed ticks and steps below are about
the repeat.

**GPU time per frame**, from `--gpu` in a separate launch that day, 09:59 to
10:20 UTC, before the runs above, with the helper started with
`DAGR_CHROMIUM_ARGS=--enable-webgpu-developer-features`, two WebGL2 runs and
one WebGPU run at each DPR, load average 0.0 to 0.7 at the start of each. The
parity check passed before them. The runner exits non-zero on all six: the
readings were rounded to 1,024 ns on both backends (128 ns in one WebGL2 still
mode), as on WebGPU in the earlier NVIDIA sections. On WebGL2 every frame had
a reading. Medians / 95th percentiles in milliseconds, the WebGL2 column [a
timer query per frame](#gpu-time-per-frame-on-the-webgl2-fallback) over two
runs, the WebGPU column the frame's passes summed:

| DPR | Edges | Motion | WebGL2 | WebGPU |
| --- | --- | --- | --- | --- |
| 1 | straight | still | 0.29 to 2.36 / 18.03 to 20.60 | 0.16 to 0.17 / 0.21 to 0.24 |
| 1 | straight | all moving | 1.30 / 1.31 to 1.32 | 0.14 / 0.15 |
| 1 | straight | a tenth | 1.30 to 1.31 / 14.19 to 14.35 | 0.14 / 0.15 |
| 1 | smooth | still | 0.78 to 0.83 / 18.02 to 18.08 | 1.21 to 1.22 / 1.24 to 1.25 |
| 1 | smooth | all moving | 3.76 to 3.77 / 4.05 | 0.50 / 1.20 |
| 1 | smooth | a tenth | 4.95 to 4.98 / 11.69 to 11.70 | 0.53 / 0.55 |
| 2 | straight | still | 3.93 to 4.69 / 17.94 to 19.86 | 1.25 to 2.22 / 2.23 to 2.28 |
| 2 | straight | all moving | 4.37 to 4.40 / 14.39 to 14.75 | 1.27 / 1.29 |
| 2 | straight | a tenth | 4.53 to 4.54 / 15.75 to 15.77 | 1.25 / 1.27 |
| 2 | smooth | still | 4.81 to 4.91 / 17.90 to 17.93 | 1.50 to 1.51 / 2.59 |
| 2 | smooth | all moving | 3.40 to 3.50 / 7.17 to 7.20 | 1.31 / 1.36 |
| 2 | smooth | a tenth | 3.72 to 3.75 / 12.56 to 12.63 | 0.50 / 1.39 |

The longest WebGL2 reading was 23.92 ms, in a still mode, and the longest
WebGPU frame 3.57 ms. With `--gpu` on, smooth edges with every node moving
missed 6.0% and 6.9% of ticks at DPR 1 and 4.5% and 3.3% at DPR 2 on WebGL2,
against 4.2% and 5.5% on WebGPU; every other row missed none.

- **The fallback holds the same rows as WebGPU.** Every row but smooth edges
  with every node moving missed no tick in any of the twelve runs, on either
  backend.
- **That row misses more on WebGL2 at DPR 1, and does not separate at DPR
  2.** At DPR 1 WebGL2 missed more in all three pairs: 7.2%, 6.5% and 5.3%
  against 5.1%, 4.0% and 3.8%. At DPR 2 it missed 4.6%, 2.3% and 1.6% against
  3.9%, 3.2% and 3.2%, more in one pair and less in two. On the Apple M4 the
  fallback missed more at both DPRs, by far more at DPR 2.
- **On that row `render` has a long tail on WebGL2 that medians hide.** At DPR
  1 its p99 is 16.4 to 17.0 ms and its longest 22.3 to 29.3, against 1.4 to
  1.6 and 2.3 to 2.9 on WebGPU; at DPR 2 its p99 is 12.9, 7.8 and 1.5 over the
  three runs, falling as the misses fall, against 1.5. On every other WebGL2
  row `render` stays at or below 1.7 ms. So at least 1% of WebGL2 frames at
  DPR 1 spend about a tick inside the call that issues the frame, against a
  gap of 1.5 to 2.5 points, so it could account for part or all of it. What
  blocks there, and on which frames, was not traced.
- **The medians alone favour WebGL2.** Between retargets that row's step
  medians sum to 14.2 to 15.2 ms on WebGL2 against 15.7 to 15.9 on WebGPU
  (13.6 to 13.9 against 14.3 to 14.6 at DPR 2), with `setEdges` 0.6 to 0.9 ms
  lower (0.2 to 0.6 at DPR 2) and `render` 0.3 ms lower. A retarget's `apply`
  at DPR 1 was higher on WebGL2 in two pairs of three (16.4 to 19.0 ms against
  17.3 to 17.4).
- **The WebGL2 GPU readings cannot be read as GPU work time on this machine.**
  Still frames, which hold every tick, read 17.9 to 20.6 ms at p95, about one
  tick, where WebGPU's read 2.6 ms or less, which suggests the query brackets
  something other than this frame's drawing; what was not established. So the
  WebGL2 column does not rank the two backends' GPU cost. On the Apple M4 the
  still p95 stayed below 7.4 ms.

Hit testing is not in these rows. Still not covered, all on the NVIDIA
adapter: unrounded GPU timestamps, a usable GPU time on the WebGL2 fallback,
and the fallback at zoom 1, below 10,000 and with rich nodes.

### The WebGL2 fallback at zoom 1 on the NVIDIA RTX 4090 (2026-11-30)

`tsk_f57f88aafd7f`, the next fallback rows of the matrix (`tsk_ad4b7ce0d93b`)
on its first machine.
The rows of [the fallback at
10,000](#the-webgl2-fallback-at-10000-on-the-nvidia-rtx-4090-2026-11-30) above
at zoom 1, the zoom of the [WebGPU zoom 1
rows](#zoom-1-at-10000-nodes-on-the-nvidia-rtx-4090-2026-11-18), each WebGL2
run paired with a WebGPU run in the same launch, on main `ac3f7f7`, nothing
changed.

```
export WSL_INTEROP=/run/WSL/1_interop          # only from an SSH session
python3 -m http.server 8733 --bind 127.0.0.1   # from the repo root
node bench/browser/windows-chrome.mjs          # headed, left running
DAGR_CDP=http://127.0.0.1:9445 node bench/browser/backend-probe.mjs --parity
DAGR_CDP=http://127.0.0.1:9445 node bench/browser/frame-profile.mjs --backend=webgl2 \
  --motion=springs --sizes=10000 --edges=straight,smooth --moving=1,0.1 --frames=1200 --zoom=1 --dpr=1
  # then --backend=webgpu, and both again with --dpr=2
```

The WSL2 machine (AMD Ryzen 9 9900X), driven over SSH from the Mac mini and
started in the signed-in session as [the smaller
sizes](#sizes-below-10000-on-the-nvidia-rtx-4090-2026-11-17) describe, driving
Google Chrome 158.0.8127.38 on the Windows side, headed, no flags beyond the
helper's. The parity check passed before the runs. `renderer.backend` was the
backend asked for on every row of every run. Every WebGL2 context named
`ANGLE (NVIDIA, NVIDIA GeForce RTX 4090 (0x00002684) Direct3D11 vs_5_0 ps_5_0,
D3D11)`, not SwiftShader, and on the WebGPU runs the adapter was `nvidia`
`lovelace`, not a fallback. Every row's first frame lit the same number of
pixels on both backends: 348,688 with straight edges and 353,428 with smooth
at DPR 1, 1,395,816 and 1,405,048 at DPR 2. Viewport 1280 by 720, zoom 1 about
the fitted view's centre, 13,169 edges, 60 warm-up and 1,200 measured frames
per mode.

Three pairs at each DPR, DPR 1 and 2 alternating, WebGPU first in the first
and third pairs and WebGL2 first in the second, one run at a time. The twelve
runs took from 21:02 to 21:44 UTC, the whole set, with none repeated or set
aside. Each waited for a one-minute load average under 0.5 in WSL2, and that
load, sampled every 10 seconds during the runs, never passed 0.63; it does not
see work on the Windows side. The control tick read 17.6 to 17.9 ms in every
run, as at `fit`, still not traced. Columns as at 10,000, the still rows
folding both still passes of each run.

| Backend | DPR | Edges | Motion | Interval p95 | Past one tick | `apply` | `advance` | `setNodes` | `setEdges` | `render` | Holds the tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `webgl2` | 1 | straight | still | 18.1 | 0% | | | | | 0.1 | yes |
| `webgl2` | 1 | straight | all moving | 18.1 | 0%, 0%, 0% | 11.4 to 12.4 | 2.3 to 2.8 | 1.2 | 1.1 | 0.4 | yes |
| `webgl2` | 1 | straight | a tenth | 18.1 | 0%, 0%, 0% | 1.3 | 0.5 | 1.2 | 0.7 | 0.3 | yes |
| `webgl2` | 1 | smooth | still | 18.1 | 0% | | | | | 0.1 | yes |
| `webgl2` | 1 | smooth | all moving | 35.3 to 36.0 | 6.6%, 5.7%, 6.3% | 17.0 to 17.3 | 3.7 to 3.9 | 1.3 | 8.1 to 8.3 | 0.8 | **no** |
| `webgl2` | 1 | smooth | a tenth | 18.1 | 0%, 0%, 0% | 2.1 | 0.5 to 0.7 | 1.1 | 2.1 to 2.3 | 0.8 | yes |
| `webgl2` | 2 | straight | still | 18.1 | 0% | | | | | 0.1 to 0.2 | yes |
| `webgl2` | 2 | straight | all moving | 18.1 | 0%, 0%, 0% | 12.9 to 13.7 | 1.6 to 2.0 | 1.2 | 1.2 | 0.3 to 0.4 | yes |
| `webgl2` | 2 | straight | a tenth | 18.1 | 0%, 0%, 0% | 1.3 to 1.4 | 0.4 to 0.5 | 1.1 to 1.2 | 0.7 to 0.8 | 0.3 | yes |
| `webgl2` | 2 | smooth | still | 18.1 | 0% | | | | | 0.1 | yes |
| `webgl2` | 2 | smooth | all moving | 18.1 to 18.4 | 2.5%, 3.8%, 4.3% | 16.5 to 17.8 | 2.5 to 2.7 | 1.3 | 8.4 to 8.9 | 0.8 | **no** |
| `webgl2` | 2 | smooth | a tenth | 18.1 | 0%, 0%, 0% | 1.9 to 2.2 | 0.5 to 0.6 | 1.1 to 1.2 | 2.0 to 2.3 | 0.8 | yes |
| `webgpu` | 1 | straight | still | 18.1 | 0% | | | | | 0.2 | yes |
| `webgpu` | 1 | straight | all moving | 18.1 | 0%, 0%, 0% | 10.9 to 13.1 | 2.0 to 2.5 | 1.2 | 1.2 | 0.5 | yes |
| `webgpu` | 1 | straight | a tenth | 18.1 | 0%, 0%, 0% | 1.3 | 0.4 to 0.5 | 1.1 | 0.7 | 0.4 | yes |
| `webgpu` | 1 | smooth | still | 18.1 | 0% | | | | | 0.2 | yes |
| `webgpu` | 1 | smooth | all moving | 18.2 to 35.6 | 5.8%, 4.5%, 5.8% | 17.1 to 18.5 | 3.8 to 4.1 | 1.3 | 9.1 to 9.4 | 1.1 | **no** |
| `webgpu` | 1 | smooth | a tenth | 18.1 | 0%, 0%, 0% | 2.0 to 2.1 | 0.6 | 1.1 to 1.2 | 2.2 | 1.1 | yes |
| `webgpu` | 2 | straight | still | 18.1 | 0% | | | | | 0.2 | yes |
| `webgpu` | 2 | straight | all moving | 18.1 | 0%, 0%, 0% | 13.1 to 13.3 | 1.7 to 1.8 | 1.2 | 1.2 | 0.5 | yes |
| `webgpu` | 2 | straight | a tenth | 18.1 | 0%, 0%, 0% | 1.3 | 0.4 | 1.0 to 1.1 | 0.7 to 0.8 | 0.4 | yes |
| `webgpu` | 2 | smooth | still | 18.1 | 0% | | | | | 0.2 | yes |
| `webgpu` | 2 | smooth | all moving | 18.1 | 3.0%, 2.5%, 3.7% | 16.8 to 18.0 | 2.3 to 2.4 | 1.3 to 1.4 | 8.9 to 9.1 | 1.1 | **no** |
| `webgpu` | 2 | smooth | a tenth | 18.1 | 0%, 0%, 0% | 1.6 to 1.7 | 0.4 to 0.5 | 1.2 | 2.2 to 2.5 | 1.1 | yes |

On the animated rows `input` was 0.5 to 0.7 ms and the interval median 17.7 to
18.0, with 47 to 49 retargets per mode with smooth edges all moving and 44 on
the others. The longest interval in each run of the smooth all-moving rows was
54.0 to 72.1 ms on WebGL2 and 36.6 to 72.0 on WebGPU, and at most 18.8 ms on
every other row.

No GPU time, since `--gpu` was not run on either backend: the fallback's timer
query [cannot be read as GPU work on this machine](#the-webgl2-fallback-at-10000-on-the-nvidia-rtx-4090-2026-11-30).

- **Zoom 1 holds the same rows as `fit`, on both backends.** Every row but
  smooth edges with every node moving missed no tick in any of the twelve
  runs.
- **On that row the fallback misses slightly more at DPR 1, and does not
  separate at DPR 2.** At DPR 1 it missed 6.6%, 5.7% and 6.3% of ticks against
  its pair's 5.8%, 4.5% and 5.8%, more in all three pairs but by 0.5 to 1.2
  points, and the ranges overlap. At DPR 2 it missed 2.5%, 3.8% and 4.3%
  against 3.0%, 2.5% and 3.7%, more in two pairs and less in one. `fit` that
  day read 5.3% to 7.2% against 3.8% to 5.1%, and 1.6% to 4.6% against 3.2% to
  3.9%, in another launch and on main `6bd21ee`, so the zooms are not paired
  and no difference between them is established.
- **The `render` tail is there at zoom 1 too.** On that row its p99 on WebGL2
  is 15.4 to 16.6 ms at DPR 1 and 9.1 to 9.9 at DPR 2, and its longest 17.9 to
  21.0 and 14.2 to 22.2. On WebGPU, over both ratios, the p99 is 1.4 to 1.7
  and the longest 2.1 to 3.3. WebGL2's p95 stays at 1.0 ms (1.3 on WebGPU), so
  the tail is at most 5% of frames. On every other WebGL2 row `render` stays at
  or below 2.2 ms. Since most of the graph is off screen at zoom 1, the tail
  does not need the whole graph in view. What blocks there was not traced.
- **The medians alone favour WebGL2, as at `fit`.** Between retargets that
  row's step medians sum to 14.5 to 14.9 ms on WebGL2 against 16.0 to 16.5 at
  DPR 1, and 13.6 to 14.2 against 14.3 to 14.5 at DPR 2. A retarget's `apply`
  overlaps at both ratios (17.0 to 17.3 ms against 17.1 to 18.5, and 16.5 to
  17.8 against 16.8 to 18.0).

Hit testing is not in these rows. Still not covered, all on the NVIDIA
adapter: unrounded GPU timestamps, a usable GPU time on the WebGL2 fallback,
and the fallback below 10,000 and with rich nodes.

### The WebGL2 fallback below 10,000 on the NVIDIA RTX 4090 (2026-12-01)

`tsk_62d78abc69bc`, the next fallback rows of the matrix (`tsk_ad4b7ce0d93b`)
on its first machine. The [smaller
sizes](#sizes-below-10000-on-the-nvidia-rtx-4090-2026-11-17) at `fit`, drawn
through `--backend=webgl2` as [on the Apple
M4](#the-webgl2-fallback-below-10000-on-the-apple-m4-2026-11-14), each WebGL2
run paired with a WebGPU run in the same launch, on main `c0697c7`, nothing
changed.

```
export WSL_INTEROP=/run/WSL/1_interop          # only from an SSH session
python3 -m http.server 8733 --bind 127.0.0.1   # from the repo root
node bench/browser/windows-chrome.mjs          # headed, left running
DAGR_CDP=http://127.0.0.1:9445 node bench/browser/backend-probe.mjs --parity
DAGR_CDP=http://127.0.0.1:9445 node bench/browser/frame-profile.mjs --backend=webgl2 \
  --motion=springs --sizes=1000,2500,5000 --edges=straight,smooth --moving=1,0.1 --frames=1200 --dpr=1
  # then --backend=webgpu, and both again with --dpr=2
```

The WSL2 machine (AMD Ryzen 9 9900X), driven over SSH from the Mac mini and
started in the signed-in session as the smaller sizes describe, driving Google
Chrome 158.0.8127.38 on the Windows side, headed, no flags beyond the
helper's, NVIDIA driver 621.40. The parity check passed before the runs.
`renderer.backend` was the backend asked for on every row of every run. Every
WebGL2 context named `ANGLE (NVIDIA, NVIDIA GeForce RTX 4090 (0x00002684)
Direct3D11 vs_5_0 ps_5_0, D3D11)`, not SwiftShader, and on the WebGPU runs the
adapter was `nvidia` `lovelace`, not a fallback. Every row's first frame lit
pixels, between 249,599 and 1,079,926: with straight edges the same number on
both backends at every size and DPR but 1,000 at DPR 1, where WebGL2 lit one
more, and with smooth edges within 11 of each other. Viewport 1280 by 720,
`fit` (zoom 0.2215, 0.1407 and 0.1007 at the three sizes), 1,281, 3,238 and
6,551 edges, 60 warm-up and 1,200 measured frames per mode, 44 retargets per
animated mode.

Three pairs at each DPR, DPR 1 and 2 alternating, WebGPU first in the first
and third pairs and WebGL2 first in the second, one run at a time. The twelve
runs took from 03:15 to 05:07 UTC, none of them repeated or set aside. An
earlier attempt, started at 03:03, was stopped at 03:13, because the SSH
session holding it would have ended before the set did, and the set was
started again from the beginning; the attempt's one finished run, WebGPU at
DPR 1, missed no tick and is not in the table. Each run waited for a
one-minute load average under 0.5 in WSL2, and that load, sampled every 10
seconds during the runs, never passed 0.73; it does not see work on the
Windows side. The control tick read 17.6 to 17.8 ms in every run, as at
10,000, still not traced. Columns as at 10,000, the still rows folding both
still passes of each run.

| Backend | DPR | Nodes | Edges | Motion | Interval p95 | Past one tick | `apply` | `advance` | `setNodes` | `setEdges` | `render` | Holds the tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `webgl2` | 1 | 1,000 | straight | still | 18.1 | 0% | | | | | 0.1 | yes |
| `webgl2` | 1 | 1,000 | straight | all moving | 18.1 | 0%, 0%, 0% | 0.9 to 1.1 | 0.2 to 0.3 | 0.1 to 0.2 | 0.2 | 0.2 | yes |
| `webgl2` | 1 | 1,000 | straight | a tenth | 18.1 | 0%, 0%, 0% | 0.2 | 0.1 | 0.2 | 0.2 | 0.2 | yes |
| `webgl2` | 1 | 1,000 | smooth | still | 18.1 | 0% | | | | | 0.1 | yes |
| `webgl2` | 1 | 1,000 | smooth | all moving | 18.1 | 0%, 0%, 0% | 1.6 to 1.8 | 0.3 | 0.1 to 0.2 | 0.9 to 1.0 | 0.2 | yes |
| `webgl2` | 1 | 1,000 | smooth | a tenth | 18.1 | 0%, 0%, 0% | 0.3 | 0.1 | 0.2 | 0.3 | 0.2 | yes |
| `webgl2` | 1 | 2,500 | straight | still | 18.1 | 0% | | | | | 0.1 | yes |
| `webgl2` | 1 | 2,500 | straight | all moving | 18.1 | 0%, 0%, 0% | 2.0 to 2.2 | 0.5 to 0.6 | 0.3 | 0.5 | 0.2 | yes |
| `webgl2` | 1 | 2,500 | straight | a tenth | 18.1 | 0%, 0%, 0% | 0.4 | 0.1 | 0.3 to 0.4 | 0.2 | 0.2 | yes |
| `webgl2` | 1 | 2,500 | smooth | still | 18.1 | 0% | | | | | 0.1 | yes |
| `webgl2` | 1 | 2,500 | smooth | all moving | 18.1 | 0%, 0%, 0% | 3.4 to 3.9 | 0.7 to 0.9 | 0.3 | 1.8 | 0.3 | yes |
| `webgl2` | 1 | 2,500 | smooth | a tenth | 18.1 | 0%, 0%, 0% | 0.6 | 0.2 | 0.3 to 0.4 | 0.6 | 0.3 | yes |
| `webgl2` | 1 | 5,000 | straight | still | 18.1 | 0% | | | | | 0.1 | yes |
| `webgl2` | 1 | 5,000 | straight | all moving | 18.1 | 0%, 0%, 0% | 3.8 to 4.1 | 0.9 to 1.0 | 0.6 to 0.7 | 0.8 | 0.2 | yes |
| `webgl2` | 1 | 5,000 | straight | a tenth | 18.1 | 0%, 0%, 0% | 0.6 to 0.7 | 0.2 | 0.6 to 0.7 | 0.4 | 0.2 | yes |
| `webgl2` | 1 | 5,000 | smooth | still | 18.1 | 0% | | | | | 0.1 | yes |
| `webgl2` | 1 | 5,000 | smooth | all moving | 18.1 | 0%, 0%, 0% | 7.9 to 8.0 | 1.3 to 1.9 | 0.6 | 3.2 | 0.4 | yes |
| `webgl2` | 1 | 5,000 | smooth | a tenth | 18.1 | 0%, 0%, 0% | 1.1 | 0.3 | 0.6 to 0.7 | 1.1 to 1.2 | 0.4 | yes |
| `webgl2` | 2 | 1,000 | straight | still | 18.1 | 0% | | | | | 0.1 | yes |
| `webgl2` | 2 | 1,000 | straight | all moving | 18.1 | 0%, 0%, 0% | 1.1 | 0.2 to 0.3 | 0.1 to 0.2 | 0.2 | 0.2 | yes |
| `webgl2` | 2 | 1,000 | straight | a tenth | 18.1 | 0%, 0%, 0% | 0.2 | 0.1 | 0.2 | 0.2 | 0.2 | yes |
| `webgl2` | 2 | 1,000 | smooth | still | 18.1 | 0% | | | | | 0.1 | yes |
| `webgl2` | 2 | 1,000 | smooth | all moving | 18.1 | 0%, 0%, 0% | 1.7 | 0.3 to 0.4 | 0.1 to 0.2 | 1.0 | 0.2 | yes |
| `webgl2` | 2 | 1,000 | smooth | a tenth | 18.1 | 0%, 0%, 0% | 0.3 | 0.1 | 0.2 | 0.3 | 0.2 | yes |
| `webgl2` | 2 | 2,500 | straight | still | 18.1 | 0% | | | | | 0.1 | yes |
| `webgl2` | 2 | 2,500 | straight | all moving | 18.1 | 0%, 0%, 0% | 2.1 to 2.2 | 0.5 to 0.6 | 0.3 to 0.4 | 0.4 to 0.5 | 0.2 | yes |
| `webgl2` | 2 | 2,500 | straight | a tenth | 18.1 | 0%, 0%, 0% | 0.4 | 0.1 | 0.3 to 0.4 | 0.2 | 0.2 | yes |
| `webgl2` | 2 | 2,500 | smooth | still | 18.1 | 0% | | | | | 0.1 | yes |
| `webgl2` | 2 | 2,500 | smooth | all moving | 18.1 | 0%, 0%, 0% | 3.5 to 3.6 | 0.8 to 1.0 | 0.3 | 1.8 to 1.9 | 0.3 | yes |
| `webgl2` | 2 | 2,500 | smooth | a tenth | 18.1 | 0%, 0%, 0% | 0.6 | 0.2 | 0.3 to 0.4 | 0.6 to 0.7 | 0.3 | yes |
| `webgl2` | 2 | 5,000 | straight | still | 18.1 | 0% | | | | | 0.1 | yes |
| `webgl2` | 2 | 5,000 | straight | all moving | 18.1 | 0%, 0%, 0% | 3.8 to 4.1 | 0.9 to 1.2 | 0.6 to 0.7 | 0.8 | 0.2 | yes |
| `webgl2` | 2 | 5,000 | straight | a tenth | 18.1 | 0%, 0%, 0% | 0.6 to 0.7 | 0.2 | 0.6 to 0.7 | 0.4 | 0.2 | yes |
| `webgl2` | 2 | 5,000 | smooth | still | 18.1 | 0% | | | | | 0.1 | yes |
| `webgl2` | 2 | 5,000 | smooth | all moving | 18.1 | 0%, 0%, 0% | 7.4 to 7.9 | 1.9 to 2.0 | 0.6 | 3.2 to 3.3 | 0.4 to 0.5 | yes |
| `webgl2` | 2 | 5,000 | smooth | a tenth | 18.1 | 0%, 0%, 0% | 1.1 | 0.3 | 0.6 | 1.1 to 1.2 | 0.4 | yes |
| `webgpu` | 1 | 1,000 | straight | still | 18.1 | 0% | | | | | 0.2 | yes |
| `webgpu` | 1 | 1,000 | straight | all moving | 18.1 | 0%, 0%, 0% | 0.9 | 0.2 | 0.1 | 0.2 | 0.2 | yes |
| `webgpu` | 1 | 1,000 | straight | a tenth | 18.1 | 0%, 0%, 0% | 0.2 | 0.1 | 0.2 | 0.1 to 0.2 | 0.2 | yes |
| `webgpu` | 1 | 1,000 | smooth | still | 18.1 | 0% | | | | | 0.2 | yes |
| `webgpu` | 1 | 1,000 | smooth | all moving | 18.1 | 0%, 0%, 0% | 1.4 to 1.5 | 0.3 | 0.1 to 0.2 | 1.0 to 1.1 | 0.2 | yes |
| `webgpu` | 1 | 1,000 | smooth | a tenth | 18.1 | 0%, 0%, 0% | 0.3 | 0.1 | 0.2 | 0.3 | 0.2 | yes |
| `webgpu` | 1 | 2,500 | straight | still | 18.1 | 0% | | | | | 0.2 | yes |
| `webgpu` | 1 | 2,500 | straight | all moving | 18.1 | 0%, 0%, 0% | 1.8 to 1.9 | 0.4 to 0.5 | 0.3 | 0.4 to 0.5 | 0.2 | yes |
| `webgpu` | 1 | 2,500 | straight | a tenth | 18.1 | 0%, 0%, 0% | 0.3 to 0.4 | 0.1 | 0.3 | 0.2 | 0.2 | yes |
| `webgpu` | 1 | 2,500 | smooth | still | 18.1 | 0% | | | | | 0.2 | yes |
| `webgpu` | 1 | 2,500 | smooth | all moving | 18.1 | 0%, 0%, 0% | 2.9 to 3.2 | 0.6 to 0.8 | 0.3 | 1.8 to 2.2 | 0.3 | yes |
| `webgpu` | 1 | 2,500 | smooth | a tenth | 18.1 | 0%, 0%, 0% | 0.5 to 0.6 | 0.1 to 0.2 | 0.3 to 0.4 | 0.5 to 0.6 | 0.3 | yes |
| `webgpu` | 1 | 5,000 | straight | still | 18.1 | 0% | | | | | 0.2 | yes |
| `webgpu` | 1 | 5,000 | straight | all moving | 18.1 | 0%, 0%, 0% | 3.2 to 3.6 | 0.8 to 1.1 | 0.6 | 0.8 | 0.3 | yes |
| `webgpu` | 1 | 5,000 | straight | a tenth | 18.1 | 0%, 0%, 0% | 0.5 to 0.6 | 0.2 | 0.6 | 0.4 | 0.3 | yes |
| `webgpu` | 1 | 5,000 | smooth | still | 18.1 | 0% | | | | | 0.2 | yes |
| `webgpu` | 1 | 5,000 | smooth | all moving | 18.1 | 0%, 0%, 0% | 6.3 to 7.3 | 1.0 to 1.6 | 0.6 | 3.4 to 4.1 | 0.5 to 0.6 | yes |
| `webgpu` | 1 | 5,000 | smooth | a tenth | 18.1 | 0%, 0%, 0% | 0.9 to 1.0 | 0.3 | 0.6 | 1.1 | 0.5 | yes |
| `webgpu` | 2 | 1,000 | straight | still | 18.1 | 0% | | | | | 0.2 | yes |
| `webgpu` | 2 | 1,000 | straight | all moving | 18.1 | 0%, 0%, 0% | 1.0 to 1.1 | 0.2 to 0.3 | 0.1 | 0.2 | 0.2 | yes |
| `webgpu` | 2 | 1,000 | straight | a tenth | 18.1 | 0%, 0%, 0% | 0.2 | 0.1 | 0.2 | 0.2 | 0.2 | yes |
| `webgpu` | 2 | 1,000 | smooth | still | 18.1 | 0% | | | | | 0.2 | yes |
| `webgpu` | 2 | 1,000 | smooth | all moving | 18.1 | 0%, 0%, 0% | 1.5 | 0.3 | 0.1 | 1.1 | 0.2 | yes |
| `webgpu` | 2 | 1,000 | smooth | a tenth | 18.1 | 0%, 0%, 0% | 0.3 | 0.1 | 0.2 | 0.3 | 0.2 | yes |
| `webgpu` | 2 | 2,500 | straight | still | 18.1 | 0% | | | | | 0.2 | yes |
| `webgpu` | 2 | 2,500 | straight | all moving | 18.1 | 0%, 0%, 0% | 1.9 to 2.0 | 0.4 to 0.5 | 0.3 | 0.4 to 0.5 | 0.2 | yes |
| `webgpu` | 2 | 2,500 | straight | a tenth | 18.1 | 0%, 0%, 0% | 0.3 to 0.4 | 0.1 | 0.3 | 0.2 | 0.2 | yes |
| `webgpu` | 2 | 2,500 | smooth | still | 18.1 | 0% | | | | | 0.2 | yes |
| `webgpu` | 2 | 2,500 | smooth | all moving | 18.1 | 0%, 0%, 0% | 3.1 to 3.4 | 0.8 | 0.3 | 2.0 to 2.2 | 0.3 to 0.4 | yes |
| `webgpu` | 2 | 2,500 | smooth | a tenth | 18.1 | 0%, 0%, 0% | 0.5 to 0.6 | 0.1 to 0.2 | 0.3 to 0.4 | 0.6 | 0.3 | yes |
| `webgpu` | 2 | 5,000 | straight | still | 18.1 | 0% | | | | | 0.2 | yes |
| `webgpu` | 2 | 5,000 | straight | all moving | 18.1 | 0%, 0%, 0% | 3.2 to 3.4 | 0.8 to 1.0 | 0.6 | 0.8 | 0.3 | yes |
| `webgpu` | 2 | 5,000 | straight | a tenth | 18.1 | 0%, 0%, 0% | 0.6 | 0.2 | 0.6 | 0.4 | 0.3 | yes |
| `webgpu` | 2 | 5,000 | smooth | still | 18.1 | 0% | | | | | 0.2 | yes |
| `webgpu` | 2 | 5,000 | smooth | all moving | 18.1 | 0%, 0%, 0% | 6.0 to 8.1 | 1.6 | 0.6 | 3.4 to 3.5 | 0.5 to 0.6 | yes |
| `webgpu` | 2 | 5,000 | smooth | a tenth | 18.1 | 0%, 0%, 0% | 0.9 to 1.0 | 0.3 | 0.6 to 0.7 | 1.1 | 0.5 | yes |

On the animated rows `input` was 0.3 ms or less. The interval median was 17.6
to 18.0 ms on every row, and the longest interval 19.4 ms on an animated row
and 19.3 on a still one.

No GPU time, since `--gpu` was not run on either backend: the fallback's timer
query [cannot be read as GPU work on this machine](#the-webgl2-fallback-at-10000-on-the-nvidia-rtx-4090-2026-11-30).

- **Every row holds the tick on both backends at all three sizes.** No row
  missed a tick in any of the twelve runs, smooth edges with every node moving
  included. That row misses on both backends at 10,000.
- **The `render` tail seen at 10,000 is not there.** On smooth edges with
  every node moving, `render`'s p99 on WebGL2 is 0.4 to 0.9 ms over the three
  sizes and both ratios and its longest 1.3, against 0.4 to 0.8 and 1.3 on
  WebGPU. At 10,000 and `fit` on that row, in another launch, its p99 was 16.4
  to 17.0 ms at DPR 1, and 12.9, 7.8 and 1.5 over the three runs at DPR 2. The
  longest `render` on any WebGL2 row here is 2.9 ms, on smooth edges with a
  tenth moving at 5,000, where the six runs' longest were 1.0 to 2.9 (0.8 to
  1.1 on WebGPU). Sizes between 5,000 and 10,000 were not measured, and what
  blocks at 10,000 was not traced.
- **A retarget's `apply` reads higher on the fallback with every node
  moving.** It is higher in every pair at 2,500 and 5,000 but one, by 0.1 to
  0.9 ms with straight edges and 0.1 to 1.7 with smooth. The one is smooth
  edges at 5,000, DPR 2, where WebGL2 read 0.2 ms lower and the ranges
  overlap (7.4 to 7.9 ms against 6.0 to 8.1). At 1,000 it is 0.2 to 0.3
  higher in every pair with smooth edges and 0.0 to 0.2 with straight.
  `advance` is 0.2 to 0.4 ms higher in every pair on smooth edges with every
  node moving at 5,000. These steps do not call the backend; as on the Apple
  M4, where the rise comes from was not traced.
- **At 5,000 `render` reads slightly lower on the fallback, and so does
  `setEdges` on the heaviest row.** `render` is 0 to 0.2 ms lower on every
  animated row. On smooth edges with every node moving `setEdges` is 0.1 to
  0.9 ms lower in every pair. Between retargets that row's step medians,
  `input` included, sum to 5.8 to 6.6 ms on WebGL2 and 5.8 to 7.2 on WebGPU,
  and with a retarget's `apply` to 13.8 to 14.4 and 12.1 to 14.6, both inside
  one tick.

Hit testing is not in these rows. Still not covered, all on the NVIDIA
adapter: unrounded GPU timestamps, a usable GPU time on the WebGL2 fallback,
and the fallback with rich nodes.

### The WebGL2 fallback with rich nodes at 10,000 on the NVIDIA RTX 4090 (2026-12-01)

`tsk_b7ff9cf898aa`, the last fallback frame-time rows of the matrix
(`tsk_ad4b7ce0d93b`) on its first machine. The [rich-node
rows](#rich-nodes-at-10000-on-the-nvidia-rtx-4090-2026-11-18) at `fit` and at
zoom 1, drawn through `--backend=webgl2` as [on the Apple
M4](#the-webgl2-fallback-with-rich-nodes-at-10000-on-the-apple-m4-2026-11-15),
each WebGL2 run paired with a WebGPU run in the same launch, on main
`f03c12f`, nothing changed. As there, the harness refuses `--moving=0.1` with
rich nodes, so there are no tenth-moving rows.

```
export WSL_INTEROP=/run/WSL/1_interop          # only from an SSH session
python3 -m http.server 8733 --bind 127.0.0.1   # from the repo root
node bench/browser/windows-chrome.mjs          # headed, left running
DAGR_CDP=http://127.0.0.1:9445 node bench/browser/backend-probe.mjs --parity
DAGR_CDP=http://127.0.0.1:9445 node bench/browser/frame-profile.mjs --backend=webgl2 \
  --motion=springs --sizes=10000 --edges=straight,smooth --nodes=rich --moving=1 --frames=1200 --zoom=fit --dpr=1
  # then --backend=webgpu, both again with --dpr=2, and all four with --zoom=1
```

The WSL2 machine (AMD Ryzen 9 9900X), driven over SSH from the Mac mini and
started in the signed-in session as [the smaller
sizes](#sizes-below-10000-on-the-nvidia-rtx-4090-2026-11-17) describe, driving
Google Chrome 158.0.8127.38 on the Windows side, headed, no flags beyond the
helper's. The parity check passed before the runs. `renderer.backend` was the
backend asked for on every row of every run. Every WebGL2 context named `ANGLE
(NVIDIA, NVIDIA GeForce RTX 4090 (0x00002684) Direct3D11 vs_5_0 ps_5_0,
D3D11)`, not SwiftShader, and on the WebGPU runs the adapter was `nvidia`
`lovelace`, not a fallback. Every row's first frame lit pixels: 348,126 to
362,451 at DPR 1 and 1,157,790 to 1,405,048 at DPR 2, the same number on both
backends except smooth edges at `fit`, where WebGL2 lit 25 more at DPR 1 and 34
more at DPR 2. Viewport 1280 by 720, 13,169 edges, 60 warm-up and 1,200
measured frames per mode. At `fit` (zoom 0.0715) the overlay held no elements;
at zoom 1 it had 85 to 88 labels attached at the end of each mode.

Three pairs at each zoom and DPR, in the order `fit` DPR 1, `fit` DPR 2, zoom
1 DPR 1, zoom 1 DPR 2, three times over, WebGPU first in the first and third
pairs and WebGL2 first in the second, one run at a time. The twenty-four runs
took from 09:02 to 09:51 UTC, the whole set, with none repeated or set aside.
Each waited for a one-minute load average under 0.5 in WSL2. That load,
sampled every 10 seconds during the runs, reached 1.32 in the first WebGPU run
at zoom 1 and DPR 1, whose smooth row (26.9%) sits between the other two, and
never passed 0.56 in the others; it does not see work on the Windows side. The
control tick read 17.6 to 17.9 ms in every run, as at 10,000 without rich
nodes, still not traced. Columns as [in the rich-node
rows](#rich-nodes-at-10000-on-the-nvidia-rtx-4090-2026-11-18).

| Backend | DPR | Zoom | Edges | Motion | Interval p95 | Past one tick | `apply` | `advance` | `setNodes` | `setEdges` | `richNodes` | `sync` | `render` | Holds the tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `webgl2` | 1 | fit | straight | still | 18.1 | 0% | | | | | | 0.2 | 0.1 | yes |
| `webgl2` | 1 | fit | straight | all moving | 18.1 | 0%, 0%, 0% | 13.4 to 13.9 | 2.0 to 2.4 | 1.2 | 1.2 | 1.3 | 0.2 | 0.3 to 0.4 | yes |
| `webgl2` | 1 | fit | smooth | still | 18.1 | 0% | | | | | | 0.2 to 0.3 | 0.1 | yes |
| `webgl2` | 1 | fit | smooth | all moving | 36.1 | 18.3%, 17.6%, 18.7% | 22.2 to 23.1 | 4.4 to 4.7 | 1.3 | 8.9 to 9.3 | 1.4 to 1.6 | 0.2 to 0.4 | 0.8 to 0.9 | **no** |
| `webgl2` | 2 | fit | straight | still | 18.1 | 0% | | | | | | 0.2 | 0.1 | yes |
| `webgl2` | 2 | fit | straight | all moving | 18.1 | 0%, 0.1%, 0.1% | 13.7 to 14.3 | 1.9 to 2.0 | 1.2 to 1.3 | 1.2 | 1.4 | 0.2 | 0.3 to 0.4 | yes |
| `webgl2` | 2 | fit | smooth | still | 18.1 | 0% | | | | | | 0.2 | 0.1 | yes |
| `webgl2` | 2 | fit | smooth | all moving | 36.0 to 36.1 | 16.5%, 10.5%, 10.2% | 18.4 to 21.0 | 3.1 to 4.4 | 1.3 to 1.4 | 8.7 to 8.9 | 1.4 to 1.6 | 0.2 | 0.8 to 0.9 | **no** |
| `webgl2` | 1 | 1 | straight | still | 18.1 | 0% | | | | | | 0.1 | 0.1 | yes |
| `webgl2` | 1 | 1 | straight | all moving | 18.1 | 0%, 0.2%, 0% | 11.6 to 14.2 | 1.9 to 2.3 | 1.2 | 1.2 | 1.3 | 0.3 | 0.4 | yes |
| `webgl2` | 1 | 1 | smooth | still | 18.1 | 0% | | | | | | 0.1 to 0.2 | 0.1 | yes |
| `webgl2` | 1 | 1 | smooth | all moving | 36.0 to 36.1 | 13.3%, 22.9%, 22.3% | 19.9 to 23.0 | 2.9 to 5.9 | 1.3 to 1.4 | 8.2 to 8.9 | 1.6 to 1.7 | 0.3 to 0.4 | 0.8 | **no** |
| `webgl2` | 2 | 1 | straight | still | 18.1 | 0% | | | | | | 0.1 | 0.1 | yes |
| `webgl2` | 2 | 1 | straight | all moving | 18.1 | 0%, 0.1%, 0% | 13.8 to 14.5 | 2.0 | 1.2 | 1.2 | 1.5 | 0.3 | 0.4 | yes |
| `webgl2` | 2 | 1 | smooth | still | 18.1 | 0% | | | | | | 0.2 | 0.1 | yes |
| `webgl2` | 2 | 1 | smooth | all moving | 36.0 | 14.2%, 20.0%, 13.4% | 17.7 to 21.5 | 3.2 to 4.3 | 1.3 to 1.4 | 8.6 to 8.9 | 1.5 to 1.8 | 0.3 to 0.4 | 0.8 to 0.9 | **no** |
| `webgpu` | 1 | fit | straight | still | 18.1 | 0% | | | | | | 0.2 | 0.2 | yes |
| `webgpu` | 1 | fit | straight | all moving | 18.1 | 0%, 0.2%, 0.1% | 13.4 to 14.2 | 2.1 to 2.3 | 1.2 | 1.2 to 1.3 | 1.2 | 0.2 | 0.5 | yes |
| `webgpu` | 1 | fit | smooth | still | 18.1 | 0% | | | | | | 0.2 | 0.2 | yes |
| `webgpu` | 1 | fit | smooth | all moving | 36.0 to 36.1 | 21.3%, 19.3%, 16.0% | 19.6 to 19.9 | 4.4 to 4.7 | 1.3 to 1.4 | 9.0 to 9.9 | 1.3 to 1.5 | 0.2 to 0.5 | 1.1 to 1.2 | **no** |
| `webgpu` | 2 | fit | straight | still | 18.1 | 0% | | | | | | 0.2 | 0.2 | yes |
| `webgpu` | 2 | fit | straight | all moving | 18.1 | 0%, 0%, 0.1% | 12.6 to 14.3 | 1.9 to 2.3 | 1.2 | 1.2 to 1.3 | 1.2 | 0.2 | 0.5 | yes |
| `webgpu` | 2 | fit | smooth | still | 18.1 | 0% | | | | | | 0.2 | 0.2 | yes |
| `webgpu` | 2 | fit | smooth | all moving | 36.0 to 36.1 | 16.9%, 19.1%, 17.8% | 19.3 to 22.9 | 4.2 to 4.7 | 1.3 | 8.8 to 9.3 | 1.4 to 1.9 | 0.2 to 0.4 | 1.1 | **no** |
| `webgpu` | 1 | 1 | straight | still | 18.1 | 0% | | | | | | 0.1 | 0.2 | yes |
| `webgpu` | 1 | 1 | straight | all moving | 18.1 | 0.2%, 0.3%, 0% | 11.2 to 14.1 | 2.0 | 1.2 | 1.3 | 1.3 to 1.4 | 0.3 | 0.5 | yes |
| `webgpu` | 1 | 1 | smooth | still | 18.1 | 0% | | | | | | 0.2 | 0.2 | yes |
| `webgpu` | 1 | 1 | smooth | all moving | 36.1 | 26.9%, 27.1%, 25.0% | 17.6 to 22.7 | 3.9 to 4.2 | 1.3 | 9.5 to 9.6 | 1.7 to 1.8 | 0.3 | 1.1 | **no** |
| `webgpu` | 2 | 1 | straight | still | 18.1 | 0% | | | | | | 0.1 | 0.2 | yes |
| `webgpu` | 2 | 1 | straight | all moving | 18.1 | 0%, 0%, 0.1% | 13.9 to 14.2 | 2.0 | 1.2 to 1.3 | 1.3 | 1.3 to 1.4 | 0.3 | 0.5 | yes |
| `webgpu` | 2 | 1 | smooth | still | 18.1 | 0% | | | | | | 0.2 | 0.2 | yes |
| `webgpu` | 2 | 1 | smooth | all moving | 36.1 | 25.8%, 24.6%, 23.6% | 17.9 to 22.6 | 3.8 to 4.0 | 1.3 to 1.4 | 9.4 to 9.6 | 1.6 | 0.3 to 0.4 | 1.1 to 1.2 | **no** |

On the animated rows `input` was 0.5 to 0.7 ms. The interval median was 17.6
to 18.0 ms on every row. Smooth edges with every node moving had 51 to 58
retargets per mode and the straight rows 44 or 45, since a mode whose 1,200
frames take longer gets more. The longest interval in each run of the smooth
all-moving rows was 54.1 to 90.1 ms on WebGL2 and 54.1 to 72.7 on WebGPU; on
the straight all-moving rows it was at most 36.1 ms, and on the still rows
18.8.

No GPU time, since `--gpu` was not run on either backend: the fallback's timer
query [cannot be read as GPU work on this machine](#the-webgl2-fallback-at-10000-on-the-nvidia-rtx-4090-2026-11-30).

- **The fallback holds the same rows with rich nodes as WebGPU.** Straight
  edges hold the tick at both zooms and ratios, missing at most 0.2% of ticks
  on WebGL2 and 0.3% on WebGPU, and no still row missed one. Smooth edges with
  every node moving miss on both.
- **On that row the fallback misses less than WebGPU, in eleven pairs of
  twelve.** At zoom 1 it missed 13.3% to 22.9% of ticks at DPR 1 and 13.4% to
  20.0% at DPR 2, against 25.0% to 27.1% and 23.6% to 25.8%, less in all six
  pairs by 2.7 to 13.6 points (the widest is the pair with the 1.32 load; the
  next is 11.6). At `fit` and DPR 2 it missed 10.2% to 16.5% against 16.9% to
  19.1%, less in all three pairs but by 0.4 points in the first, and at `fit`
  and DPR 1 17.6% to 18.7% against 16.0% to 21.3%, less in two pairs and more
  in one, which does not separate. At DPR 2 this is the reverse of the Apple
  M4, where the fallback missed more than the one WebGPU run at each zoom. At
  zoom 1 and DPR 1 it is the reverse of this machine's plain shapes, where the
  fallback missed more in all three pairs.
- **WebGPU itself misses more here than in the [2026-11-18
  rows](#rich-nodes-at-10000-on-the-nvidia-rtx-4090-2026-11-18)** (Chrome 157,
  main `3fe6d80`, load not controlled): 16.9% to 19.1% against 5.6% to 8.1% at
  `fit` and DPR 2, 25.0% to 27.1% against 4.3% to 15.5% at zoom 1 and DPR 1,
  and 23.6% to 25.8% against 6.2% to 21.7% at zoom 1 and DPR 2, none
  overlapping; only `fit` and DPR 1 overlaps (16.0% to 21.3% against 12.1% to
  18.1%). The two dates are not paired and the rise was not traced, so the
  comparison with the fallback rests on this launch's pairs alone. WebGL2 here
  also reads above those WebGPU rows at `fit` and DPR 2, and overlaps them
  elsewhere.
- **The step medians are lower on the fallback, and the sums sit at the
  tick.** Between retargets that row's medians (`advance`, `setNodes`,
  `setEdges`, `richNodes`, `sync`, `render` and `input`) sum to less on WebGL2
  in every pair, by 0.1 to 2.3 ms: 16.4 to 18.7 ms against 18.1 to 19.5, with
  `setEdges` lower in every pair by 0.1 to 1.4 ms and `render` by 0.2 to 0.4.
  The five WebGL2 runs that summed to 16.4 to 16.7, under the 17.6 to 17.9 ms
  tick, missed 10.2% to 14.2%; the other seven, at 17.8 or more, missed 16.5%
  to 22.9%, and the twelve WebGPU runs 16.0% to 27.1%. Those five are also the
  runs whose `advance` read 2.9 to 3.2 ms, against 4.3 to 5.9 in the other
  seven and 3.8 to 4.7 on WebGPU. Neither `advance` nor `setEdges` calls the
  backend, and where either gap comes from was not traced.
- **`render`'s tail is there with rich nodes too, and reaches p95 in eleven
  runs of twelve.** On that row on WebGL2 its p95 is 8.0 to 9.3 ms at `fit` and
  1.1 to 4.7 at zoom 1, its p99 9.7 to 12.3 and 6.4 to 7.3, and its longest
  12.2 to 18.9 and 8.5 to 13.1, against 1.3 to 1.4, 1.5 to 1.6 and 2.1 to 6.0
  on WebGPU over both zooms. Without rich nodes, in other launches, the zoom 1
  p95 was 1.0 ms, and the p99 15.4 to 17.0 at DPR 1 and, at DPR 2, 9.1 to 9.9
  at zoom 1 and 12.9, 7.8 and 1.5 at `fit`, so the p99 is lower here except at
  `fit` and DPR 2 (10.3 to 12.1). Not traced. On the straight rows `render`
  stays at or below 3.3 ms on both backends.
- **A retarget's `apply` separates only at `fit` and DPR 1, where it is higher
  on the fallback.** There it read 22.2 to 23.1 ms against 19.6 to 19.9; at
  the other three zoom and ratio combinations the ranges overlap (17.7 to 23.0
  ms against 17.6 to 22.9).
- **The tiers are not established as the cause of the extra misses.** The row
  misses more than the plain-shape rows of [2026-11-30 at
  `fit`](#the-webgl2-fallback-at-10000-on-the-nvidia-rtx-4090-2026-11-30) and
  [at zoom 1](#the-webgl2-fallback-at-zoom-1-on-the-nvidia-rtx-4090-2026-11-30)
  on both backends, but in other launches, and no run here measured plain
  shapes.

Hit testing is not in these rows. Still not covered, all on the NVIDIA
adapter: unrounded GPU timestamps and a usable GPU time on the WebGL2 fallback.

### Timestamp steps and the WebGL2 timer query on the NVIDIA RTX 4090 (2026-12-01)

`tsk_d6038eef08ea`, the last two NVIDIA cells of the matrix (`tsk_ad4b7ce0d93b`),
at main `6c1a212`. The WSL2 machine (AMD Ryzen 9 9900X), driving Google Chrome
158.0.8127.38 on the Windows side, headed, driver 621.40, adapter `nvidia`
`lovelace`, not a fallback. WebGL2 contexts named ANGLE's D3D11 renderer for the
RTX 4090. **Two driver resets stopped the work**; see the end of the section
before running any of it again.

**The 1,024 ns step is not Chrome's rounding.** A page outside the renderer, one
canvas pass per frame (and twenty back to back in one mode), took the largest
number dividing every WebGPU timestamp, over three modes per launch:

| Launch flags | Divisor of every timestamp |
| --- | --- |
| none | 65,536 ns |
| `--enable-webgpu-developer-features` | 1,024 ns |
| `--enable-unsafe-webgpu` | 1,024 ns |
| `--enable-webgpu-developer-features --disable-dawn-features=timestamp_quantization` | 1,024 ns |

So the developer flag does turn Chrome's rounding off here, as the [GPU time
section](#gpu-time-per-pass-on-webgpu-m410) says, and 1,024 ns is what is left.
With no flags the WebGL2 elapsed times on the same page were also multiples of
1,024 ns, apart from one of 64. A D3D11 program outside Chrome, issuing
timestamp queries on the default adapter (its name was not recorded), read a 1
GHz clock: 1,067 of 2,000 timestamps taken back to back were multiples of
1,024, and the rest were divisible by only 32 to 512; of 300 taken about 16 ms
apart, 263 were, and the rest were divisible by only 32 to 256. So most of what
that program read has the 1,024 ns step too, but a finer one exists, as in the
32 ns mode of an earlier section, and it does not reproduce Chrome's uniform
1,024. What selects the step was not traced, nor whether it belongs to the
driver or the GPU. The runner still exits non-zero at 1,000 ns or more, so
every NVIDIA `--gpu` run so far has failed on it; on WebGPU its message now
tells Chrome's rounding from a finer step.

**On a simple pass the timer query agrees with WebGPU.** On the same page, in
different launches, a full-screen draw of one loop-heavy shader read 1.444 ms
at the median from the WebGL2 query and from the WebGPU timestamps with the
developer flag. The profile's frames are where the two differ.

**A flush removes the one-tick readings on still frames, and after the query
also the long ones with a tenth moving.** With the profile's
page edited (not committed) to call `gl.flush()` before the query begins or
after it ends, `--motion=springs --sizes=10000 --edges=straight,smooth
--moving=1,0.1 --frames=600 --dpr=1`, one run each in one launch with the
developer flag, parity check passed first, load average at most 0.58. Medians /
95th percentiles in milliseconds, the WebGPU column the frame's passes summed
in the same launch:

| Edges | Moving | Mode | No flush | Flush before | Flush after | WebGPU |
| --- | --- | --- | --- | --- | --- | --- |
| straight | all | still | 0.33 / 18.10 | 0.27 / 0.37 | 0.37 / 0.59 | 0.16 / 0.22 |
| straight | all | animated | 1.29 / 1.31 | 1.30 / 1.30 | 1.29 / 1.31 | 0.14 / 0.15 |
| straight | a tenth | still | 0.36 / 18.15 | 0.35 / 0.38 | 0.44 / 0.54 | 0.17 / 0.22 |
| straight | a tenth | animated | 1.30 / 14.19 | 1.30 / 14.12 | 1.29 / 1.30 | 0.15 / 0.15 |
| smooth | all | still | 0.80 / 18.20 | 0.73 / 0.77 | 0.86 / 1.09 | 1.22 / 1.24 |
| smooth | all | animated | 3.77 / 4.05 | 3.78 / 4.06 | 3.77 / 4.06 | 0.49 / 0.53 |
| smooth | a tenth | still | 0.87 / 18.12 | 0.75 / 0.79 | 0.86 / 1.10 | 1.22 / 1.25 |
| smooth | a tenth | animated | 4.82 / 11.56 | 4.96 / 11.62 | 4.42 / 4.46 | 0.56 / 0.57 |

An earlier pass over straight edges with every node moving, without the developer
flag, agreed: still p95 18.06 with no flush, 0.63 with one after, 0.40 with one
before. Ending the query when three binds the canvas and beginning another left
the readings in the first part (still p95 18.03) and in the second (14.07). This
fits a query whose two ends are submitted at different times, which was not
traced. With a flush after it, the 95th percentile is at most 1.31 ms on the
straight and still rows and 4.46 on the smooth animated ones, where without it
the still rows read 18.1 to 18.2. A flush before it leaves the rows with a
tenth moving at 11.6 and 14.1.
Even so **the fallback's GPU time is not established**. Animated medians stay
above WebGPU's: 3.8 to 4.4 ms against 0.5 to 0.6 with smooth edges, 1.3 against
0.1 to 0.2 with straight. The query covers the uploads of `setNodes` and
`setEdges`, which the WebGPU passes leave out, but that cannot explain the still
smooth rows, where the fallback reads less (0.9 ms against 1.2). At DPR 2 only
the run with no flush finished (still p95 19.86 to 22.28).

**Two driver resets stopped it.** Windows logged `nvlddmkm` 14 and 153
(`UCodeReset TDR`, then a reset) at 21:20:39 and 21:24:48 UTC, 4 and 3 seconds
after runs with the flush after the query started, at DPR 2 and DPR 1. Whether
a flush had been issued by then was not recorded. The same variant had finished
twice before (600 frames at DPR 1). No such event was in that log between
2026-11-24 and then, though profiles ran there on 2026-11-30 and 2026-12-01.
The runs were unattended and did not stop at the first reset: the script
started that variant four more times, one of which met the second reset, and
the other three failed as follows. From each reset on, creating a context failed
on both backends, except for one WebGPU run between them (21:22:55 to 21:24:45,
within 0.06 ms of the table's column, where the smallest values are 0.15), so 18
of the 24 planned runs failed, the two that met the resets included, and
nothing here has the planned three repeats. That machine has an open history of
such resets under other workloads, so the variant is not shown to cause them.
The flush is not in the page. A script that repeats any of this should stop at
the first failed run.

Open: what selects the step, what the fallback's query covers,
and whether the flush is safe. Measuring that needs the maintainer's
agreement, since the GPU is in a desktop, or a machine without that history.

### PR #159 refreshed with reclaimable, partial-motion spares (2026-11-18)

At measurement time PR #159 was unmerged. This is not acceptance of the
historical strong spare's 16.4 to 33.6 MB retained-memory trade. Main still allocates
fresh edge arrays. The refresh preserves the later routing arithmetic and
edge layers, keeps fresh geometry/attributes and GPU buffers, and preserves
synchronous render, completed geometry swap, old geometry disposal, then
spare recording. Only disposed CPU arrays may be overwritten.

An initial weak-spare candidate (`14cceff`) made the spare collectible but
still used it for every workload. Its three pairs consistently reduced
partial-motion `setEdges` (3.0 to 3.2 ms against 2.1 to 2.2), but all-moving
`apply` medians increased from 16.2, 17.5, 19.4 to 17.0, 18.4, 21.4 ms,
and `advance` from 2.8, 3.3, 3.0 to 3.7, 3.7, 4.0. Ticks missed went both
ways. That whole-frame cost signal rejected unconditional weak reuse.
All its results remain in the archive, including natural heap snapshots.

The narrowed candidate (`91f829099d659ced08b36a3ea502efd5654647c6`, against
main `d402d97b67319e6c4448c27c94af2b8e0c521987`) records how many vertices
the tessellator already copied from unchanged routes. It retains a weak
spare only when that count is nonzero. Fully changed steady-state builds
hold no spare and allocate exact colour/intensity arrays, as main does.
A transition from partial to full motion may consume the existing disposed
spare once before dropping it. No extra route scan, public option or motion
fraction threshold was added. A cache miss always allocates fresh arrays.

Three paired rounds, in orders main/candidate, candidate/main,
main/candidate, on the AMD Ryzen 9 9900X and Windows Chrome 157.0.8103.79,
headed, NVIDIA GeForce RTX 4090 (`nvidia`, `lovelace`, not fallback),
`--enable-webgpu-developer-features`, WebGPU on every row. Each run used
`--motion=springs --sizes=10000 --edges=smooth --nodes=shapes --moving=0.1,1
--frames=1200 --warmup=60 --zoom=1 --dpr=1`. The unmodified runner's actual
canvas guard passed on every row. Partial then all motion ran in each
invocation, without forced GC between frame rows. Animated medians and
p95 in milliseconds, and ticks missed as percentages, in pair order:

| Moving | Build | `setEdges` | p95 | `apply` | `advance` | Past one tick |
| --- | --- | --- | --- | --- | --- | --- |
| tenth | main | 3.2, 3.1, 3.2 | 5.6, 5.3, 5.3 | 2.0, 2.4, 2.5 | 0.6, 0.6, 0.7 | 0%, 0.3%, 0% |
| tenth | narrowed | 2.2, 2.2, 2.2 | 3.1, 3.6, 3.3 | 2.0, 2.1, 2.1 | 0.6, 0.6, 0.7 | 0%, 0%, 0% |
| all | main | 7.5, 8.3, 8.2 | 10.9, 11.4, 11.4 | 17.3, 19.9, 18.8 | 4.2, 3.9, 3.9 | 5.1%, 6.4%, 7.3% |
| all | narrowed | 7.5, 7.5, 8.1 | 10.4, 10.2, 11.4 | 18.0, 18.5, 20.6 | 3.3, 3.5, 4.0 | 3.8%, 3.8%, 6.7% |

This supports a partial-motion CPU-step improvement, not an all-moving
60 Hz result. `apply` is still slower in two of three all-moving pairs.
Control ticks were 17.6, 16.7, 16.7 ms on main against 17.6, 17.7, 16.7:
pair 2 has mismatched pacing, and pair 1 is not an exact 16.7 ms tick.
Other motion fractions, browsers and GPUs were not reprofiled.

The existing `--memory --sizes=10000 --edges=smooth --nodes=shapes
--frames=120 --zoom=1 --dpr=1` harness reports 15.703 to 15.892 MiB of
moving-edge retained memory on main against 15.594 to 15.939 on the narrowed
candidate. This is the initial edges' `heapDelta` plus `moveEdges.heapDelta`,
including V8, backing stores and embedder heap, after forced collections.
GPU bytes created per moving frame stay about 12.50 MB in both.

A separate supplement reuses the page's graph, spring and draw helpers,
with a deterministic spring input clock and 120 sampled frames per phase.
Whole-page backing stores after GC, in MiB (ranges across all three runs):

| Phase | Main | Narrowed |
| --- | --- | --- |
| 10k, tenth moving | 18.666 | 19.050 to 19.164 |
| 10k, all moving | 16.477 | 16.481 |
| shrink to 1k, all moving | 5.264 | 5.268 |
| 1k, tenth moving | 5.471 | 5.522 to 5.525 |
| empty | 4.021 | 4.025 |
| regrow to 10k, tenth moving | 18.666 | 19.147 to 19.164 |
| regrow to 10k, all moving | 16.477 | 16.481 |
| disposed | 4.007 | 4.011 |

The page's graph-only baseline differs by about 4 KiB. Partial-motion
headroom still adds about 0.4 to 0.5 MiB after GC; the old large spare is
not pinned through shrink/empty/full-motion phases. Weak retention is
opportunistic, not a hard memory budget: eviction is not guaranteed, and
natural-GC peak memory is unmeasured and not bounded by this cache. Raw
unforced heap snapshots are retained but are neither peaks nor proof of
memory parity. The historical strong-spare trade has not been accepted.

Each hardware window held the canonical exclusive compute lock from setup
through owned browser/server teardown, with an isolated Chrome profile and
ports. Windows processes are outside that lock's guarantee. No explicit
handoff from the former Windows measurement owner was obtainable; idle GPU
and process preflight and repeated process/GPU monitoring detected no
competing measurements (69 and 70 samples), not guaranteed Windows quietness.
A standalone deterministic follow-up after the first window refused its
1% GPU-load preflight and ran no measurements; it was preserved, not retried.
The distinct narrowed-policy campaign later included the deterministic
supplement. All 36 measurement commands and both probes exited zero.

Native `WeakRef` enables the cache. If its constructor is unavailable,
builds retain no spare and allocate fresh exact colour/intensity arrays.
This compatibility guard was added after the timings above; the measured
native-WeakRef policy is unchanged. The constructor and `deref` are supported from
Chrome 84, Firefox 79, Safari 14.1 and Node 14.6 according to
[MDN compatibility data](https://github.com/mdn/browser-compat-data/blob/main/javascript/builtins/WeakRef.json).
The shipped renderer already uses native private methods, whose engine
floors are Chrome 84, Firefox 90, Safari 15 and Node 14.6 in
[MDN's class compatibility data](https://github.com/mdn/browser-compat-data/blob/main/javascript/classes.json).
This comparison does not validate GC behavior on those browsers. Runtime
checks here used Chrome 157 and Node 22.22.1. Tests also cover an unavailable
constructor, a discarded target, full-to-partial resumption, topology
replacement, shrink/empty/regrow, and failed rebuilds that would change
the cache policy.

The [readable summary](results/pr159-2026-11-18.summary.json),
[manifest and checksums](results/pr159-2026-11-18.manifest.json), and
[compressed raw evidence](results/pr159-2026-11-18.raw.json.gz) retain both
candidate rounds, the failed preflight, scripts and monitor records. Home
and worktree paths and ephemeral Chrome process handles are explicitly
redacted, with original/public file hashes recorded. No timing, status,
adapter, timestamp or ownership classification was altered; originals
remain in the investigation's local evidence store. No baseline changed.
