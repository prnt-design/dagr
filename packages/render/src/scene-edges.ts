import { BufferAttribute, BufferGeometry, Mesh, MeshBasicNodeMaterial, Vector3 } from 'three/webgpu';
import type { UniformNode } from 'three/webgpu';
import { attribute, uniform, varying, vec3 } from 'three/tsl';
import { linearFromHex } from './instance-attributes.js';
import { ribbonAlpha, ribbonArcPixels, ribbonWorldPosition } from './ribbon-nodes.js';
import { fitsAsSpare, repeatedFloats, requireRibbonStyle, spareFloats, tessellateRibbons } from './ribbon.js';
import type {
  RibbonGeometry,
  RibbonOptions,
  RibbonRange,
  RibbonSizeHint,
  RibbonStyle,
} from './ribbon.js';
import type { GpuResource, Vec2, WorldBounds } from './types.js';
import { requireAtLeast, requireFinite } from './validate.js';

/**
 * The seam M4.5 exists to name: a caller hands over EDGES, and this keeps a
 * mesh per draw group agreeing with them.
 *
 * The sibling of `scene-nodes.ts`, and deliberately not the same shape, because
 * an edge is not a node in the two ways that decide a design:
 *
 * **Edges are not instanced.** `ribbon.ts` carries that argument in full: every
 * route has its own point count, so the only thing an instance could be is a
 * segment, and a per-segment instance computes its joins in the vertex shader
 * where no test in this repository can execute them. A group is therefore ONE
 * indexed mesh, rebuilt when the routes change, which for a layout is rarely.
 *
 * **Layering is the caller's, and it has to be.** M4.3 established that blend
 * order within a mesh is SLOT order and that a slot is not durable across a
 * removal, so two ribbons in one draw call cannot be reliably ordered against
 * each other. Groups are drawn in the order they were declared, and that is the
 * ordering within a layer: dashed routed edges under solid overlay lines is
 * two groups. A group can also opt into drawing above nodes, for chart lines
 * that cross filled bars. Ordinary graph edges stay below nodes.
 *
 * ## Geometry and style are separate calls, and that is the whole ergonomics
 *
 * {@link SceneEdges.setEdges} rebuilds a group's buffers. {@link
 * SceneEdges.setStyle} writes uniforms and touches no buffer. They are split
 * because the screen-space width decision makes the second one a PER FRAME
 * call: a scene that clamps its ribbon width against the zoom, and fades it
 * below the floor the way {@link ribbonWidthAt} describes, does that on every
 * draw, and a seam that made width a property of the geometry would
 * re-tessellate 7,100 routes to change a uniform. Nothing in a tessellation
 * reads a camera, which is what makes the split possible at all.
 *
 * No three.js type appears in anything this file exports, the rule `types.ts`
 * sets, except {@link SceneEdges.meshes}, which is the same exception
 * `SceneNodes.meshes` takes: the renderer has to put them in a `Scene`, and
 * neither type reaches `index.ts`.
 */

/** One edge to draw: an id, its centreline in world units, and its colour. */
export interface SceneEdge {
  /**
   * The caller's own id: named in the error when a route cannot be drawn,
   * handed to `setEdgeIntensity`'s function, and how the next `setEdges` finds
   * an unchanged route to copy. An edge has no other durable per-instance
   * state, which is why this file has no equivalent of `NodePlacement`: a
   * group's geometry is rebuilt whole or not at all.
   */
  readonly id: string;

  /**
   * The centreline, world units, y up, source to target.
   *
   * `RoutedEdge.points` from `@prnt/dagr-layout` after the caller's y flip is
   * exactly this, and the direction is a contract there, which is what makes a
   * flowing dash mean "towards the target".
   */
  readonly points: readonly Vec2[];

  /** The ribbon's colour, as `0xRRGGBB`. Converted to linear on the way in. */
  readonly color: number;
}

/** How one {@link SceneEdges.setEdges} call builds its edges. */
export interface SetEdgesOptions {
  /**
   * The finest a `'smooth'` group's curves are flattened to by this call, as the
   * farthest a drawn line may be from its curve, in WORLD units. Nothing is
   * flattened finer than it would be without this, and a polyline group ignores
   * it.
   *
   * For the frames of an animation, where `0.1 / camera.zoom` is a tenth of a CSS
   * pixel. Leave it out on the settled frame: a later zoom does not flatten the
   * edges again, so what was too small to see would show.
   */
  readonly minFlattenToleranceWorld?: number | undefined;

  /**
   * The part of the world a `'smooth'` group's curves are wanted in, in WORLD
   * units. An edge whose curve cannot enter it is drawn along its points instead,
   * and a polyline group ignores it.
   *
   * For the frames of an animation, where `camera.visibleWorldBounds()` leaves out
   * every edge nobody sees. Leave it out on the settled frame: a later pan does not
   * smooth the edges again.
   */
  readonly smoothNear?: WorldBounds | undefined;
}

/** One draw group: an id, how its edges are drawn, and the curve they take. */
export interface SceneEdgeGroup {
  /** The name `Renderer.setEdges` and `Renderer.setEdgeStyle` address it by. */
  readonly id: string;

  /**
   * Where this group's ribbons sit relative to nodes. Default `'below-nodes'`.
   * Use `'above-nodes'` for chart lines that must remain visible over bars.
   * Groups within each layer keep declaration order.
   */
  readonly layer?: 'below-nodes' | 'above-nodes' | undefined;

  /**
   * The width and dash pattern this group starts at. See {@link RibbonStyle}.
   *
   * The width here is a SEED, not a ceiling: the first `Renderer.setEdgeStyle`
   * overwrites it, and a draw loop calling that every frame means this value is
   * only ever seen before one arrives. Whether it also serves as a maximum is
   * the caller's convention, and the campaign demo's is to pass it to
   * `ribbonWidthAt` as one. The dash SHAPE is different: its period and duty
   * are fixed here, and whether a group is dashed at all is decided when the
   * material is built, so those cannot be changed per frame.
   */
  readonly style: RibbonStyle;

  /**
   * How the control points are treated: `'polyline'`, the default, draws them
   * as they are, and `'smooth'` runs a curve THROUGH every one of them.
   *
   * A routed edge wants the default, because its bends are where a layout put
   * a dummy and rounding them off would second-guess the crossing the order
   * stage chose. A line a caller drew between two boxes wants `'smooth'`,
   * because its control points are a curve waiting to happen.
   */
  readonly curve?: 'polyline' | 'smooth' | undefined;
}

/**
 * The attribute names the ribbon material reads. Local to this file's material.
 *
 * **SIX, and the sixth is the one with a budget question attached.** three binds
 * one vertex buffer slot per non-interleaved attribute THE SHADER READS, and
 * WebGPU's default `maxVertexBuffers` is eight, which is the limit
 * `instance-attributes.ts` counts against for the instanced NODE pipeline: that
 * one reads seven of eight and has a single slot left, spoken for by nobody:
 * M4.6's springs turned out to want nothing on the device, and M4.8a's pick
 * bytes are read by the pick material, which is a different pipeline, on the
 * same rule this paragraph turns on.
 *
 * A ribbon is a different mesh with a different material, so it has its own
 * eight. This graph reads at most these six and not `positionGeometry` (the position
 * comes from {@link POSITION}, and `positionNode` replaces the built-in), so
 * {@link INTENSITY} takes the ribbon pipeline from five of eight to six and
 * spends nothing the instanced path was saving. That is the whole of the channel
 * budget decision D3 had to make, and it is recorded on M4.3 and M4.10 as well
 * as here, because the paragraph everyone reads about the free slot is the
 * instanced one.
 */
const POSITION = 'ribbonPosition';
const OFFSET = 'ribbonOffset';
const ACROSS = 'ribbonAcross';
const ARC = 'ribbonArc';
const COLOR = 'ribbonColor';
const INTENSITY = 'ribbonIntensity';

/** What an edge draws at when nobody has said otherwise: the group's own width and alpha. */
const FULL_INTENSITY = 1;

/**
 * The uniforms one group's material carries, and the reason each is a uniform
 * rather than an attribute: every one of them is a property of the FRAME, not
 * of an edge. A caller changing any of them changes no buffer.
 */
interface RibbonUniforms {
  readonly halfWidthPixels: UniformNode<'float', number>;
  readonly pixelsPerWorldUnit: UniformNode<'float', number>;
  readonly dashPeriodPixels: UniformNode<'float', number>;
  readonly dashDuty: UniformNode<'float', number>;
  readonly dashFlowPixels: UniformNode<'float', number>;
  readonly alpha: UniformNode<'float', number>;
  /** Linear, and read only by a material built without per-edge attributes. */
  readonly color: UniformNode<'vec3', Vector3>;
}

function createRibbonUniforms(style: RibbonStyle): RibbonUniforms {
  return {
    halfWidthPixels: uniform(style.halfWidthPixels),
    pixelsPerWorldUnit: uniform(1),
    dashPeriodPixels: uniform(style.dash?.periodPixels ?? 1),
    dashDuty: uniform(style.dash?.duty ?? 0.5),
    dashFlowPixels: uniform(0),
    alpha: uniform(1),
    color: uniform(new Vector3()),
  };
}

/**
 * A material one group draws with: the vertex expansion and the coverage from
 * `ribbon-nodes.ts`, over this file's attributes and uniforms.
 *
 * With `perEdge` it reads {@link COLOR} and {@link INTENSITY}. Without, every
 * edge is at full intensity in one uniform colour, and neither is uploaded: they
 * are 16 of the 36 bytes a solid vertex takes, sent again on every frame of a
 * moving graph.
 *
 * **Whether there is a dash is decided HERE, once, when the material is built**,
 * and never per fragment. `ribbonCoverage` takes the dash as an optional input
 * and omits its arithmetic entirely when there is none, so a solid group's
 * shader carries no `fract` and no divide it does not use. That is also why a
 * group's dash cannot be switched on later by a uniform: a caller that wants
 * both draws two groups, which is what it wants anyway for the layering.
 */
function createRibbonMaterial(
  style: RibbonStyle,
  uniforms: RibbonUniforms,
  perEdge: boolean,
): MeshBasicNodeMaterial {
  const position = attribute<'vec2'>(POSITION, 'vec2');
  const offset = attribute<'vec2'>(OFFSET, 'vec2');
  const across = varying(attribute<'float'>(ACROSS, 'float'));

  /**
   * The per-edge highlight, in `[0, 1]`, multiplying the group's width AND its
   * alpha.
   *
   * **Both, and that is the decision this attribute exists to make.** Alpha
   * alone leaves a dimmed edge exactly as wide as a highlighted one, so a
   * hairball stays a hairball at a lower contrast; width alone leaves it as
   * bright, and a thin bright line still catches an eye. Together they are the
   * same idiom `ribbonWidthAt` already uses for the far view: an edge that
   * matters less carries less ink, in both of the ways a ribbon can carry it.
   *
   * The width is scaled HERE rather than in the tessellation because the
   * geometry carries a unit offset and the vertex stage multiplies it by the
   * width in pixels, which is the whole reason nothing has to be rebuilt when
   * the camera moves. Scaling the same uniform by this attribute costs one
   * multiply per vertex and keeps that property: a highlight is a slice write
   * into one float per vertex, not a re-tessellation.
   */
  const intensity = perEdge ? attribute<'float'>(INTENSITY, 'float') : undefined;
  const highlightedHalfWidth =
    intensity === undefined ? uniforms.halfWidthPixels : uniforms.halfWidthPixels.mul(intensity);
  // The fragment stage needs the SAME half width the vertex stage expanded by,
  // or the coverage ramp and the triangles it runs inside disagree. Passing it
  // as a varying rather than recomputing it there is exact, because the value is
  // constant along a route: every vertex of one edge carries one intensity.
  const fragmentHalfWidth =
    intensity === undefined ? uniforms.halfWidthPixels : varying(highlightedHalfWidth);

  // The arc reaches the fragment stage already in device pixels: one multiply
  // per vertex against the same number computed per fragment, and exact under
  // an orthographic camera because its interpolation is affine.
  const arcPixels = varying(
    ribbonArcPixels(attribute<'float'>(ARC, 'float'), uniforms.pixelsPerWorldUnit),
  );

  const world = ribbonWorldPosition({
    position,
    offset,
    halfWidthPixels: highlightedHalfWidth,
    pixelsPerWorldUnit: uniforms.pixelsPerWorldUnit,
  });

  const coverage = ribbonAlpha({
    across,
    halfWidthPixels: fragmentHalfWidth,
    ...(style.dash === undefined
      ? {}
      : {
          dash: {
            arcPixels,
            periodPixels: uniforms.dashPeriodPixels,
            duty: uniforms.dashDuty,
            flowPixels: uniforms.dashFlowPixels,
          },
        }),
  });

  const material = new MeshBasicNodeMaterial();
  material.positionNode = vec3(world, 0);
  material.colorNode = perEdge ? attribute<'vec3'>(COLOR, 'vec3') : uniforms.color;
  // The group's frame alpha, then the edge's own. Multiplied rather than
  // combined any other way because the two answer different questions and both
  // have to be able to say no: the uniform is how far a group has faded at this
  // zoom, and the attribute is how much this one edge matters right now.
  const groupAlpha = coverage.mul(uniforms.alpha);
  material.opacityNode = intensity === undefined ? groupAlpha : groupAlpha.mul(varying(intensity));
  // The two flags every shape in this package draws with, and the reasons M4.2
  // gave: alpha for the antialiasing ramps, and no depth write because a
  // transparent fragment that writes depth occludes whatever is drawn behind it
  // afterwards. Ribbons and nodes share the z = 0 plane, so the ribbons' place
  // relative to nodes comes from their render order and scene insertion order.
  material.transparent = true;
  material.depthWrite = false;
  return material;
}

/** One group's mesh, its materials and their uniforms, and the geometry it currently holds. */
class EdgeGroup implements GpuResource {
  readonly id: string;
  readonly mesh: Mesh<BufferGeometry, MeshBasicNodeMaterial>;
  readonly #uniforms: RibbonUniforms;
  /**
   * Two materials rather than one that is rebuilt, because three builds a
   * pipeline from the geometry a material first draws and keeps it when the
   * geometry is swapped, so one material cannot gain or lose an attribute.
   */
  readonly #oneColor: MeshBasicNodeMaterial;
  readonly #perEdge: MeshBasicNodeMaterial;
  #curve: RibbonOptions['curve'];
  #sizeHint: RibbonSizeHint | undefined;
  /** The last build, so a route that has not moved is copied rather than walked. */
  #previous: RibbonGeometry | undefined;
  /** The last build's colours, so an edge whose colour and vertex count held is copied. */
  #previousColors: EdgeColors | undefined;
  /**
   * The build before the last, whose geometry was disposed when the last one
   * replaced it. Weak retention lets GC reclaim this cache between builds.
   * The current build stays strong, and a rebuild overwrites nothing of it but
   * dimmed intensities, once nothing left can throw.
   */
  #spare: WeakRef<SpareBuild> | undefined;
  #disposed = false;
  /**
   * Where each edge's vertices are, from the last {@link setEdges}, so an
   * intensity write is a slice rather than a search.
   *
   * The tessellator returns these already, one per route in input order, which
   * is what makes a highlight cheap: the id a caller names maps to a contiguous
   * span of the one attribute the shader multiplies by.
   */
  #ranges: readonly RibbonRange[] = [];
  /** The live intensity values, one per vertex, mirrored by the GPU attribute. */
  #intensity: Float32Array = new Float32Array(0);
  /** Whether {@link #intensity} has been written since the last build filled it. */
  #dimmed = false;
  /** The attribute wrapping {@link #intensity}, or null while no edge needs its own. */
  #intensityAttribute: BufferAttribute | null = null;
  /** The span of VERTICES written since the last flush. See {@link #flushIntensity}. */
  #dirtyMin = Number.POSITIVE_INFINITY;
  #dirtyMax = Number.NEGATIVE_INFINITY;

  constructor(group: SceneEdgeGroup) {
    if (group.layer !== undefined && group.layer !== 'below-nodes' && group.layer !== 'above-nodes') {
      throw new RangeError(`group "${group.id}".layer has to be below-nodes or above-nodes`);
    }
    requireRibbonStyle(group.style, `group "${group.id}".style`);
    this.id = group.id;
    this.#uniforms = createRibbonUniforms(group.style);
    this.#oneColor = createRibbonMaterial(group.style, this.#uniforms, false);
    this.#perEdge = createRibbonMaterial(group.style, this.#uniforms, true);
    this.#curve = group.curve;
    // A group declared before its edges arrive still gets its material's
    // attributes, empty, for the reason on {@link #oneColor}: drawn once without
    // them, it would draw nothing whatever edges it is given later.
    this.mesh = new Mesh(new BufferGeometry(), this.#oneColor);
    // Nodes keep three's default renderOrder of 0. Both kinds of mesh are
    // transparent and do not write depth, so an overlay can draw last without
    // changing the z plane or the order of ordinary graph edges.
    this.mesh.renderOrder = group.layer === 'above-nodes' ? 1 : 0;
    this.setEdges([]);
    // The bounding sphere three would compute is of the CENTRELINE, and a
    // ribbon is drawn up to its half width outside that, in pixels, which no
    // geometry knows. Rather than inflate a sphere by a quantity that depends
    // on the camera, this opts out: the alternative is edges vanishing at the
    // frame's edge before their centreline does. `instanced-scene.ts` opts out
    // for the neighbouring reason, a unit quad whose sphere describes nothing.
    this.mesh.frustumCulled = false;
    // Intensity writes are uploaded from here, as ONE merged range, because this
    // is the last moment before a draw at which three lets this object speak.
    // The same arrangement `instanced-scene.ts` uses, and for the same measured
    // reason: `addUpdateRange` pushes a record per call and neither backend
    // merges them, so a range per edge would put thousands of `writeBuffer`
    // calls in front of the one upload the ranges exist to replace.
    this.mesh.onBeforeRender = (): void => {
      this.#flushIntensity();
    };
  }

  /**
   * Replaces this group's geometry with a NEW one, and disposes the old.
   *
   * Not `setAttribute` onto the retained geometry, and that is the hazard
   * `instanced-scene.ts` documents for the same reason: three keys a GPU buffer
   * to the attribute OBJECT and frees buffers only on the geometry's dispose
   * event, and then only for the attributes it holds at that moment. Replacing
   * an attribute therefore leaves the old buffer alive with nothing referencing
   * it, and this method is called on every re-layout and on every recolour P7
   * asks for, so the leak is every buffer of the whole tessellation per
   * call.
   *
   * Building the whole geometry before swapping it in also makes the update
   * atomic. `colorsFor` validates every colour and throws on a bad one; done in
   * place, a rejected colour would leave the vertex attributes replaced and the
   * index still the previous build's, so the group would draw old triangles
   * over new vertices, and on a smaller rebuild those indices run past the
   * arrays.
   */
  setEdges(edges: readonly SceneEdge[], options?: SetEdgesOptions): void {
    const spare = this.#spare?.deref();
    const tessellated = tessellateRibbons(
      edges,
      {
        curve: this.#curve,
        minFlattenToleranceWorld: options?.minFlattenToleranceWorld,
        smoothNear: options?.smoothNear,
      },
      this.#sizeHint,
      this.#previous,
      spare?.geometry,
    );
    this.#sizeHint = { vertexCount: tessellated.vertexCount, indexCount: tessellated.indexCount };
    const retainSpare = tessellated.copiedVertices > 0 && typeof WeakRef === 'function';
    const colors = colorsFor(edges, tessellated, this.#previousColors, spare?.colors, retainSpare);

    // Every edge at full intensity, which is the drawing a group has when
    // nobody has highlighted anything, and it is REBUILT here rather than
    // carried across: the ids and their vertex counts both changed, so an old
    // highlight would land on whatever edge now occupies those vertices. A
    // caller that wants a highlight to survive a re-layout re-applies it, which
    // is one call over data it already holds.
    // The replaced geometry never uploads again, so its array is refilled where
    // it was dimmed and handed on.
    if (this.#dimmed) new Float32Array(this.#intensity.buffer).fill(FULL_INTENSITY);
    const intensity = repeatedFloats(this.#intensity, tessellated.vertexCount, [FULL_INTENSITY]);

    // Reuse helped partial motion, while fully changed builds paid a whole-frame
    // cost. Do not retain a cache when no drawn vertices were copied.
    this.#spare =
      !retainSpare ||
      this.#previous === undefined ||
      this.#previousColors === undefined ||
      !fitsAsSpare(this.#previous, this.#sizeHint)
        ? undefined
        : new WeakRef({
            geometry: this.#previous,
            // A build that kept the last one's colours still draws them.
            colors:
              this.#previousColors.values.buffer === colors.values.buffer
                ? undefined
                : this.#previousColors.values,
          });
    this.#previous = tessellated;
    this.#previousColors = colors;
    this.#ranges = tessellated.ranges;
    this.#intensity = intensity;
    this.#dimmed = false;
    this.#show(tessellated, colors, edges.length > 0 && colors.repeats === undefined);
  }

  /** Swaps in a new geometry over a build's arrays, and the material that reads it. */
  #show(build: RibbonGeometry, colors: EdgeColors, perEdge: boolean): void {
    const geometry = new BufferGeometry();
    geometry.setAttribute(POSITION, new BufferAttribute(build.position, 2));
    geometry.setAttribute(OFFSET, new BufferAttribute(build.offset, 2));
    geometry.setAttribute(ACROSS, new BufferAttribute(build.across, 1));
    geometry.setAttribute(ARC, new BufferAttribute(build.arc, 1));
    this.#intensityAttribute = perEdge ? new BufferAttribute(this.#intensity, 1) : null;
    if (this.#intensityAttribute !== null) {
      geometry.setAttribute(COLOR, new BufferAttribute(colors.values, 3));
      geometry.setAttribute(INTENSITY, this.#intensityAttribute);
    } else if (colors.repeats !== undefined) {
      this.#uniforms.color.value.set(...linearFromHex(colors.repeats, 'color'));
    }
    geometry.setIndex(new BufferAttribute(build.index, 1));
    // Explicit, because three defaults a draw range's count to Infinity.
    geometry.setDrawRange(0, build.indexCount);

    const previous = this.mesh.geometry;
    this.mesh.geometry = geometry;
    this.mesh.material = perEdge ? this.#perEdge : this.#oneColor;
    previous.dispose();

    // Nothing pending against a buffer that no longer exists: the ranges below
    // are vertex indices into the array this call just replaced, and carrying
    // them over would upload a span of the new one for no reason, or past its
    // end when the rebuild is smaller.
    this.#dirtyMin = Number.POSITIVE_INFINITY;
    this.#dirtyMax = Number.NEGATIVE_INFINITY;
  }

  /** Writes one intensity per edge. See {@link SceneEdges.setEdgeIntensity}. */
  setIntensity(intensityOf: (edgeId: string) => number): void {
    for (const range of this.#ranges) {
      // ROUNDED TO FLOAT32 BEFORE ANYTHING COMPARES IT, and this line is the
      // whole of the "only what changed is uploaded" promise. The array stores
      // float32 and reads back the rounded double, so a caller's 0.2 never
      // equals the 0.20000000298023224 that came out of it: without the round,
      // every value that is not exactly representable re-marks every one of its
      // vertices on every call, the merged span grows to the whole buffer, and
      // the ranges cost more than they save. A review caught it against the one
      // number the campaign demo actually dims with.
      const value = Math.fround(
        requireIntensity(intensityOf(range.id), `intensity of edge "${range.id}"`),
      );
      const end = range.vertexStart + range.vertexCount;
      // Compared before written, so a call that changes nothing uploads
      // nothing. That is the common case by construction: a hover moving from
      // one node to the next leaves every edge incident to neither exactly
      // where it was, and at 7,100 edges the alternative is a full 28 KB
      // upload per pointer move.
      for (let vertex = range.vertexStart; vertex < end; vertex += 1) {
        if (this.#intensity[vertex] === value) continue;
        // A new geometry rather than two more attributes on this one: three
        // frees only those read by the material that first drew a geometry.
        if (this.#intensityAttribute === null) this.#show(this.#previous!, this.#previousColors!, true);
        this.#intensity[vertex] = value;
        this.#dimmed = true;
        if (vertex < this.#dirtyMin) this.#dirtyMin = vertex;
        if (vertex > this.#dirtyMax) this.#dirtyMax = vertex;
      }
    }
  }

  /**
   * Turns the written span into ONE update range, immediately before the draw
   * that needs it.
   *
   * A span and not a set, with the same trade `instanced-scene.ts` states: two
   * edges at opposite ends of a group upload everything between them. The win is
   * on clustered writes, and the scattered case is never worse than having no
   * ranges at all. A highlight is as clustered as its scene: the edges incident
   * to one node are contiguous exactly when the caller built them that way.
   */
  #flushIntensity(): void {
    if (this.#dirtyMax < this.#dirtyMin) return;
    const first = this.#dirtyMin;
    const span = this.#dirtyMax - first + 1;
    this.#dirtyMin = Number.POSITIVE_INFINITY;
    this.#dirtyMax = Number.NEGATIVE_INFINITY;
    const attribute = this.#intensityAttribute;
    if (attribute === null) return;
    // Cleared before adding, so a frame that never drew cannot leave a range
    // behind for the next one to upload twice.
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(first, span);
    attribute.needsUpdate = true;
  }

  /** Writes this group's per-frame uniforms. See {@link SceneEdges.setStyle}. */
  setStyle(style: EdgeFrameStyle): void {
    // The same floor `requireRibbonStyle` puts on a group's width, applied to
    // the frame's: below half a pixel the visible band is narrower than the
    // ramp that draws it, so the ribbon does not get thinner, it gets fainter
    // and then vanishes. A frame asking for 0.01 would otherwise walk straight
    // through the check the declared style had to pass.
    requireAtLeast(style.halfWidthPixels, 0.5, 'style.halfWidthPixels');
    requireInRange(style.alpha, 'style.alpha');
    this.#uniforms.halfWidthPixels.value = style.halfWidthPixels;
    this.#uniforms.alpha.value = style.alpha;
    // Nothing to rasterise at zero alpha, and three skips a draw for an
    // invisible mesh: at the campaign's fitted zoom the overlay group is faded
    // out entirely, and that is 3,137 smooth routes transformed every frame to
    // write nothing. The group keeps its buffers, so coming back is a uniform.
    this.mesh.visible = style.alpha > 0;
    if (style.dashFlowPixels !== undefined) {
      requireFinite(style.dashFlowPixels, 'style.dashFlowPixels');
      this.#uniforms.dashFlowPixels.value = style.dashFlowPixels;
    }
  }

  /**
   * Writes the pixels per world unit, which is the CAMERA's business rather
   * than a caller's.
   *
   * Separate from {@link setStyle} because the renderer knows this and a
   * caller would have to re-derive it from a camera it also holds. Written on
   * every frame from `render()`, so a group drawn without any style call is
   * still drawn at the right scale rather than at world scale, which looks
   * like nothing on screen and raises no error.
   */
  setPixelsPerWorldUnit(pixelsPerWorldUnit: number): void {
    this.#uniforms.pixelsPerWorldUnit.value = pixelsPerWorldUnit;
  }

  dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    this.#spare = undefined;
    this.mesh.geometry.dispose();
    this.#oneColor.dispose();
    this.#perEdge.dispose();
  }
}

/**
 * The per-vertex colour buffer: each route's colour written over its own slice.
 *
 * What {@link RibbonGeometry.ranges} is for. The conversion is
 * {@link linearFromHex} and not a copy of it, because a colour reaching a
 * shader as an ATTRIBUTE is converted by nothing: as a uniform three's `Color`
 * does sRGB to linear on the way in, and M4.3 found that skipping it does not
 * throw and does not look broken, it makes every colour lighter and
 * flatter.
 */
function colorsFor(
  edges: readonly SceneEdge[],
  geometry: RibbonGeometry,
  previous: EdgeColors | undefined,
  spare: Float32Array | undefined,
  headroom: boolean,
): EdgeColors {
  const { ranges } = geometry;
  const first = edges[0];
  // While every edge moves, vertex counts change all over the group and the copy
  // below breaks into over a thousand, so a one-colour group is filled whole, and
  // its buffer kept for as long as the colour holds.
  if (first !== undefined && edges.every((edge) => edge.color === first.color)) {
    const values = repeatedFloats(
      previous?.repeats === first.color ? previous.values : undefined,
      geometry.vertexCount * 3,
      linearFromHex(first.color, `edge "${first.id}".color`),
    );
    const hexes = new Float64Array(ranges.length).fill(first.color);
    return { values, hexes, ranges, repeats: first.color };
  }
  // Every vertex belongs to one edge's range and every edge's range is written
  // below, so a spare's old values never survive into the result.
  const colors = spareFloats(spare, geometry.vertexCount * 3, headroom);
  const hexes = new Float64Array(ranges.length).fill(Number.NaN);
  // A slice depends only on its edge's colour and vertex count, so where both
  // match the previous build at the same index it is copied from there, and a
  // stretch of such edges is one copy: a copy per edge is slower than the loop.
  let runStart = 0;
  let runEnd = 0;
  let runFrom = 0;
  const flush = (): void => {
    if (previous === undefined || runEnd === runStart) return;
    colors.set(previous.values.subarray(runFrom * 3, (runFrom + runEnd - runStart) * 3), runStart * 3);
  };
  // A colour is converted only when it differs from the last one converted, because
  // neighbours often share one and the conversion is three `Math.pow` and a
  // label. A repeat is already validated, and `NaN` never equals itself, so it
  // still throws.
  let hex = Number.NaN;
  let r = 0;
  let g = 0;
  let b = 0;
  for (let index = 0; index < ranges.length; index += 1) {
    const edge = edges[index];
    if (edge === undefined) continue;
    const color = edge.color;
    const range = ranges[index]!;
    const before = previous?.ranges[index];
    if (
      before !== undefined &&
      before.vertexCount === range.vertexCount &&
      previous!.hexes[index] === color
    ) {
      hexes[index] = color;
      if (runEnd !== range.vertexStart || runFrom + runEnd - runStart !== before.vertexStart) {
        flush();
        runStart = range.vertexStart;
        runFrom = before.vertexStart;
      }
      runEnd = range.vertexStart + range.vertexCount;
      continue;
    }
    if (color !== hex) {
      [r, g, b] = linearFromHex(color, `edge "${edge.id}".color`);
      hex = color;
    }
    hexes[index] = color;
    const end = (range.vertexStart + range.vertexCount) * 3;
    for (let at = range.vertexStart * 3; at < end; at += 3) {
      colors[at] = r;
      colors[at + 1] = g;
      colors[at + 2] = b;
    }
  }
  flush();
  return { values: colors, hexes, ranges, repeats: undefined };
}

/** The arrays of a build no geometry holds any more. */
interface SpareBuild {
  readonly geometry: RibbonGeometry;
  readonly colors: Float32Array | undefined;
}

/** A build's colour buffer, with the colour and range each edge was given. */
interface EdgeColors {
  readonly values: Float32Array;
  readonly hexes: Float64Array;
  readonly ranges: readonly RibbonRange[];
  /** The colour the whole buffer behind `values` repeats, where it is only one. */
  readonly repeats: number | undefined;
}

/**
 * What a frame says about how a group is drawn: only the things a CALLER
 * decides.
 *
 * The pixels per world unit is deliberately not here. It is the camera's, the
 * renderer holds the camera, and asking a caller for it would be asking them to
 * re-derive `zoom * devicePixelRatio` from state the renderer already has, with
 * a default that draws at world scale and so shows nothing while raising
 * nothing. `render()` writes it every frame instead.
 */
export interface EdgeFrameStyle {
  /**
   * Half the visible width, in DEVICE pixels, floored at 0.5 as a declared
   * style is. `ribbonWidthAt` is the arithmetic that decides it from a zoom,
   * and the alpha below is the other half of its answer.
   */
  readonly halfWidthPixels: number;
  /** A multiplier on the ribbon's coverage, in `[0, 1]`. Zero skips the draw. */
  readonly alpha: number;
  /** How far the dash pattern has travelled towards the target. See `advanceDashFlow`. */
  readonly dashFlowPixels?: number | undefined;
}

/** Rejects an alpha outside `[0, 1]`, which a shader would clamp and never report. */
function requireInRange(value: number, field: string): number {
  if (!(value >= 0) || value > 1) {
    throw new RangeError(`${field} has to be a number in [0, 1], got ${String(value)}`);
  }
  return value;
}

/**
 * Rejects an intensity outside `[0, 1]`, naming the edge it came from.
 *
 * The same range as an alpha and for a sharper reason: this one also scales the
 * WIDTH, and a negative value would fold a ribbon's two sides through each
 * other rather than merely clamping somewhere invisible. Above 1 is refused
 * instead of allowed as an emphasis, because a group's width is already a
 * caller's number and raising it there says the same thing to every edge at
 * once; a channel that could exceed 1 would give a scene two ways to say how
 * wide a ribbon is and no rule for which wins.
 */
function requireIntensity(value: number, field: string): number {
  if (!(value >= 0) || value > 1) {
    throw new RangeError(`${field} has to be a number in [0, 1], got ${String(value)}`);
  }
  return value;
}

/**
 * The scene's edges, across one mesh per declared group.
 *
 * The groups are fixed at construction and their order is the draw order, for
 * the reason `SceneNodes` builds both shape families up front: a mesh created
 * later would have to be added to a `Scene` this object does not hold, which is
 * a reference pointing the wrong way. An empty group costs two materials and a
 * geometry of zero-length attributes, and its draw range of zero rasterises
 * nothing.
 */
export class SceneEdges implements GpuResource {
  readonly #groups: ReadonlyMap<string, EdgeGroup>;
  #disposed = false;

  constructor(groups: readonly SceneEdgeGroup[]) {
    const built = new Map<string, EdgeGroup>();
    try {
      for (const group of groups) {
        if (built.has(group.id)) {
          throw new RangeError(`groups has two entries with the id "${group.id}"`);
        }
        built.set(group.id, new EdgeGroup(group));
      }
    } catch (error) {
      for (const group of built.values()) group.dispose();
      throw error;
    }
    this.#groups = built;
  }

  /** The meshes to add to a `Scene`, in the order the groups were declared. */
  get meshes(): readonly Mesh<BufferGeometry, MeshBasicNodeMaterial>[] {
    return [...this.#groups.values()].map((group) => group.mesh);
  }

  /**
   * Replaces one group's edges, which rebuilds its buffers.
   *
   * The buffers are rebuilt whole, though an edge given exactly the points it
   * had on the previous call is copied from that build rather than tessellated
   * again. An edge's geometry has no durable per-instance state to preserve
   * across the rebuild, which is the difference from `SceneNodes.setNodes` and
   * the reason there is no handle here.
   */
  setEdges(groupId: string, edges: readonly SceneEdge[], options?: SetEdgesOptions): void {
    this.#assertLive('setEdges');
    this.#require(groupId, 'setEdges').setEdges(edges, options);
  }

  /**
   * Writes one group's per-frame uniforms, touching no buffer.
   *
   * The call a draw loop makes every frame: the width a camera implies, the
   * alpha that fades it below the floor, and where the dash has flowed to.
   */
  setStyle(groupId: string, style: EdgeFrameStyle): void {
    this.#assertLive('setStyle');
    this.#require(groupId, 'setStyle').setStyle(style);
  }

  /**
   * Writes one intensity per edge in a group: how much of the group's width and
   * alpha that edge draws at, in `[0, 1]`.
   *
   * **The per-EDGE seam, where {@link setStyle} is the per-GROUP one, and both
   * exist because a highlight is not a style.** A style says how a whole group
   * is drawn at this zoom, which is what a frame decides; this says which
   * members of it matter right now, which is what a pointer decides. Expressing
   * a highlight through groups instead would mean a group per highlight state
   * and a re-tessellation to move an edge between them, and expressing it
   * through {@link setEdges} would rebuild every buffer to change one float.
   *
   * `intensityOf` is called once per edge of the group, in the order the last
   * {@link setEdges} listed them, and its answer is written over that edge's own
   * vertices. Two edges sharing an id get the same answer, as they get the same
   * colour. Passing a function that returns 1 everywhere restores the group.
   *
   * Only the values that CHANGED are uploaded, as one merged range immediately
   * before the next draw, so a pointer moving between two nodes costs the
   * vertices of the edges those two nodes touch rather than the group. The
   * exception is the first value below 1 after {@link setEdges} gives a group one
   * colour: the group was drawn without intensities, and is uploaded again whole.
   *
   * A group whose edges have not been set yet has nothing to write, and this is
   * a no-op rather than an error: the ids a caller would name do not exist yet,
   * so there is nothing it could have got wrong.
   *
   * @throws {RangeError} for a group that was never declared, for an intensity
   * outside `[0, 1]`, and after {@link dispose}.
   */
  setEdgeIntensity(groupId: string, intensityOf: (edgeId: string) => number): void {
    this.#assertLive('setEdgeIntensity');
    this.#require(groupId, 'setEdgeIntensity').setIntensity(intensityOf);
  }

  /**
   * Writes every group's pixels per world unit, from the renderer's own camera.
   *
   * Called once per frame by `render()`, which is what makes
   * {@link SceneEdges.setStyle} optional: a group with edges and no style call
   * is drawn at the right scale in the ribbon's default width.
   */
  setPixelsPerWorldUnit(pixelsPerWorldUnit: number): void {
    this.#assertLive('setPixelsPerWorldUnit');
    for (const group of this.#groups.values()) group.setPixelsPerWorldUnit(pixelsPerWorldUnit);
  }

  dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    for (const group of this.#groups.values()) group.dispose();
  }

  #require(groupId: string, method: string): EdgeGroup {
    const group = this.#groups.get(groupId);
    if (group === undefined) {
      throw new RangeError(`${method} names the group "${groupId}", which was never declared`);
    }
    return group;
  }

  #assertLive(method: string): void {
    if (this.#disposed) throw new RangeError(`${method} was called after dispose()`);
  }
}
