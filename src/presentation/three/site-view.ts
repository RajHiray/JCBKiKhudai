import {
  Color,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  type Object3D,
  Scene,
  SphereGeometry,
  WebGLRenderer,
} from 'three';
import type { Sticks } from '#domain/controls/pattern.ts';
import type { Marker } from '#domain/exercises/exercise.ts';
import type { MachinePart } from '#domain/exercises/procedure.ts';
import type { CameraView } from '#domain/exercises/stage-run.ts';
import type { SoilGrid } from '#domain/soil/soil-grid.ts';
import type { Observation } from '#domain/worksite/observation.ts';
import { ArmModel, type BucketContents } from './arm-model.ts';
import { CameraRig, type Covered } from './camera-rig.ts';
import { MachineBody } from './machine-body.ts';
import { MarkersView } from './markers-view.ts';
import { COLOURS, solid } from './shapes.ts';
import { TerrainView } from './terrain-view.ts';

export type Detail = 'high' | 'low';

/** Everything needed to draw one moment. */
export interface SiteFrame {
  readonly observation: Observation;
  readonly markers: readonly Marker[];
  readonly sticks: Sticks;
  readonly view: CameraView;
  readonly contents: BucketContents;
  /** Draws the arm see-through, for demonstrations. */
  readonly isGhost: boolean;
  readonly covered: Covered;
}

const GRAINS = 90;
const FALL_SPEED = 3.2;
/** Dots drawn per CSS pixel. Low detail draws fewer and stretches them, which is much faster. */
const pixelRatioFor = (detail: Detail): number =>
  detail === 'high' ? Math.min(window.devicePixelRatio, 2) : Math.min(window.devicePixelRatio * 0.7, 1);

/** Soil pouring out of the bucket. */
class FallingSoil {
  readonly mesh = new InstancedMesh(new SphereGeometry(0.035, 6, 5), solid(COLOURS.looseSoil, 1), GRAINS);
  readonly #grains = Array.from({ length: GRAINS }, () => ({ x: 0, y: -10, z: 0, ground: 0 }));
  #next = 0;

  constructor() {
    this.mesh.frustumCulled = false;
  }

  update({ spill, teeth, soil }: Observation, seconds: number): void {
    if (spill) {
      for (let count = 0; count < 3; count += 1) {
        const x = teeth.x + (Math.random() - 0.5) * 0.45;
        const z = teeth.z + (Math.random() - 0.5) * 0.45;
        this.#grains[this.#next] = { x, y: teeth.y, z, ground: soil.heightAt({ x, z }) };
        this.#next = (this.#next + 1) % GRAINS;
      }
    }
    this.#grains.forEach((grain, index) => {
      grain.y = grain.y > grain.ground ? grain.y - FALL_SPEED * seconds : -10;
      this.mesh.setMatrixAt(index, new Matrix4().makeTranslation(grain.x, grain.y, grain.z));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** The 3D picture of the machine and the ground. One instance is reused for every stage. */
export class SiteView {
  readonly canvas: HTMLCanvasElement;
  readonly detail: Detail;
  readonly #renderer: WebGLRenderer;
  readonly #scene = new Scene();
  readonly #rig = new CameraRig();
  readonly #arm = new ArmModel();
  readonly #body = new MachineBody();
  readonly #markers = new MarkersView();
  readonly #falling = new FallingSoil();
  readonly #sun = new DirectionalLight(0xfff3dc, 2.4);
  readonly #highlight = solid(COLOURS.highlight, 0.4);
  readonly #plain = new Map<Mesh, Material | Material[]>();
  #terrain: TerrainView | null = null;
  #highlighted: MachinePart | null = null;

  /** Throws when the device cannot draw 3D graphics. */
  constructor(detail: Detail) {
    this.detail = detail;
    this.#renderer = new WebGLRenderer({ antialias: detail === 'high', powerPreference: 'high-performance' });
    this.#renderer.localClippingEnabled = true;
    this.canvas = this.#renderer.domElement;
    this.#highlight.emissive.setHex(COLOURS.highlight);
    this.#highlight.emissiveIntensity = 0.45;

    const sky = new Color(COLOURS.sky);
    this.#scene.background = sky;
    this.#scene.fog = new Fog(sky, 26, 48);
    this.#sun.position.set(6, 11, 3);
    this.#sun.target.position.set(0, 0, -2.5);
    const shadow = this.#sun.shadow.camera;
    shadow.left = -8;
    shadow.right = 8;
    shadow.top = 8;
    shadow.bottom = -8;
    this.#sun.shadow.mapSize.set(1536, 1536);
    this.#sun.shadow.bias = -0.0006;
    this.#sun.shadow.normalBias = 0.03;
    const machine = new Group();
    machine.add(this.#arm.group, this.#body.group);
    this.#scene.add(
      new HemisphereLight(0xeef5ff, 0x8a7a5f, 2.1),
      this.#sun,
      this.#sun.target,
      machine,
      this.#markers.group,
      this.#falling.mesh,
    );
  }

  /** Starts a new site. */
  load(soil: SoilGrid): void {
    const isDetailed = this.detail === 'high';
    this.#terrain?.dispose();
    this.#terrain = new TerrainView(soil, isDetailed ? 1 : 2);
    this.#scene.add(this.#terrain.group);
    this.#renderer.shadowMap.enabled = isDetailed;
    this.#sun.castShadow = isDetailed;
    this.#renderer.setPixelRatio(pixelRatioFor(this.detail));
    this.#rig.cut();
  }

  dispose(): void {
    this.#terrain?.dispose();
    this.#renderer.dispose();
  }

  /** Matches the picture to the size of its box on the page. */
  resize(): void {
    const { clientWidth, clientHeight } = this.canvas.parentElement ?? this.canvas;
    if (clientWidth === 0 || clientHeight === 0) return;
    this.#renderer.setSize(clientWidth, clientHeight, false);
    this.#rig.resize(clientWidth, clientHeight);
  }

  render(
    { observation, markers, sticks, view, contents, isGhost, covered }: SiteFrame,
    seconds: number,
  ): void {
    const { swing } = observation.pose;
    const part = markers.find((marker) => marker.kind === 'part')?.part ?? null;
    this.#arm.setGhost(isGhost);
    this.#arm.update(observation.pose, contents);
    this.#body.update(sticks);
    this.#falling.update(observation, seconds);
    this.#showPart(part);
    this.#terrain?.update();
    const cuts = this.#terrain?.showSection(view === 'side' && !part ? swing : null) ?? [];
    this.#markers.update(markers, observation, cuts);
    this.#rig.update(view, swing, part, seconds);
    this.#rig.makeRoom(covered);
    this.#renderer.render(this.#scene, this.#rig.camera);
  }

  /** Colours one part of the machine, for the "what is this called" questions. */
  #showPart(part: MachinePart | null): void {
    if (part === this.#highlighted) return;
    this.#highlighted = part;
    for (const [mesh, material] of this.#plain) mesh.material = material;
    this.#plain.clear();
    if (!part) return;
    const parts: Record<MachinePart, Object3D> = { ...this.#arm.parts, ...this.#body.parts };
    parts[part].traverse((child) => {
      if (!(child instanceof Mesh)) return;
      this.#plain.set(child, child.material as Material | Material[]);
      child.material = this.#highlight;
    });
  }
}
