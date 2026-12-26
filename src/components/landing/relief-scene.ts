import {
  BufferAttribute,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  type ColorRepresentation,
  DirectionalLight,
  Group,
  HemisphereLight,
  InstancedMesh,
  type Material,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Scene,
  SphereGeometry,
  CylinderGeometry,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
} from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import relief from "./relief-data.json";

/** Scroll-driven pose. GSAP writes, the scene reads. */
export interface ReliefPose {
  /** Camera position along the three acts, 0 to 2. */
  shot: number;
  /** 0 while the circular is unsigned, 1 once bridging tankers run and stations are covered. */
  signed: number;
}

interface ReliefScene {
  render: (pose: ReliefPose, seconds: number, pointer: { x: number; y: number }) => void;
  resize: () => void;
  recolor: () => void;
  dispose: () => void;
}

const FOV = 24;
const SHEETS = {
  jember: "--relief-focus",
  land: "--relief-land",
  ply0: "--relief-focus",
  ply1: "--ply-pertamina",
  ply2: "--ply-pumps",
  ply3: "--ply-citizens",
} as const;
const TRUCK_SCALE = 0.72;
/** Laps per second along the northern detour, slow enough to read as a long drive. */
const TRUCK_SPEED = 0.012;
const NORTH_TRUCKS = 5;
const WEST_TRUCKS = 4;
/** Tankers standing at the closed road, as fractions of the stretch before the barrier. */
const QUEUE = [0.965, 0.85, 0.735];
/** Same red in both themes: the pin heads sit on light paper either way. */
const DRY = "#E5391F";
/** Blank border around the land in `landing-shadow.webp`, in map units. */
const SHADOW_MARGIN = 3;
const UP = new Vector3(0, 1, 0);

/** Camera framing per act: look-at point, compass angle, elevation, and how close it sits. */
const SHOTS = [
  { target: [0.1, -0.2, 0.3], azimuth: -0.2, elevation: 0.66, zoom: 0.98 },
  { target: [0.2, -0.1, 0], azimuth: 0.06, elevation: 0.44, zoom: 1.08 },
  { target: [-1.5, 0, 0.3], azimuth: -0.2, elevation: 0.62, zoom: 1.34 },
] as const;

function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** Map coordinates (east, north, height) to the scene's y-up axes. */
function place(point: readonly number[]): Vector3 {
  const [east = 0, north = 0, height = 0] = point;
  return new Vector3(east, height, -north);
}

function curveOf(points: readonly (readonly number[])[]): CatmullRomCurve3 {
  return new CatmullRomCurve3(points.map(place));
}

function road(curve: CatmullRomCurve3, radius: number, color: string): Mesh<TubeGeometry, MeshBasicMaterial> {
  const mesh = new Mesh(new TubeGeometry(curve, curve.points.length * 2, radius, 6), new MeshBasicMaterial());
  mesh.userData.token = color;
  return mesh;
}

/** Soft dark patch that grounds an object, painted once instead of a live shadow map. */
function blobTexture(inset: number): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.filter = `blur(${inset / 2.4}px)`;
    ctx.fillStyle = "#000";
    ctx.fillRect(inset, inset, 256 - inset * 2, 256 - inset * 2);
  }
  return new CanvasTexture(canvas);
}

function shadow(width: number, depth: number, inset: number, opacity: number): Mesh {
  const mesh = new Mesh(
    new PlaneGeometry(width, depth).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ map: blobTexture(inset), transparent: true, opacity, depthWrite: false }),
  );
  return mesh;
}

/**
 * Eastern East Java lifted out along its coastline: paper contours from real elevation, on four
 * strata in the colours of the four copies (built in Blender, light baked).
 * Returns null when WebGL is not available, so the page keeps its text layout.
 */
export async function createReliefScene(
  canvas: HTMLCanvasElement,
  shortStations: readonly boolean[],
): Promise<ReliefScene | null> {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch {
    return null;
  }
  const [model, light, fall] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("/landing-relief.glb"),
    new TextureLoader().loadAsync("/landing-relief.webp"),
    new TextureLoader().loadAsync("/landing-shadow.webp"),
  ]);
  light.colorSpace = SRGBColorSpace;
  light.anisotropy = 8;
  model.scene.updateMatrixWorld(true);

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 1, 120);
  const sun = new DirectionalLight("#ffffff", 2.4);
  sun.position.set(-6, 7, -3);
  scene.add(sun, new HemisphereLight("#ffffff", "#aab0c8", 2.1));

  const painted: { material: MeshBasicMaterial; token: string }[] = [];
  const flat = (mesh: Mesh<TubeGeometry, MeshBasicMaterial>) => {
    painted.push({ material: mesh.material, token: String(mesh.userData.token) });
    scene.add(mesh);
    return mesh;
  };

  const meshNamed = (name: string): Mesh => {
    const node = model.scene.getObjectByName(name);
    const mesh = node instanceof Mesh ? node : node?.children.find((child) => child instanceof Mesh);
    if (!(mesh instanceof Mesh)) throw new Error(`Relief model has no "${name}" mesh`);
    return mesh;
  };

  for (const [name, color] of Object.entries(SHEETS)) {
    const source = meshNamed(name);
    const geometry = source.geometry.clone();
    const position = geometry.getAttribute("position");
    const uv = new Float32Array(position.count * 2);
    const point = new Vector3();
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(source.matrixWorld);
      uv[i * 2] = point.x / relief.width + 0.5;
      uv[i * 2 + 1] = 0.5 - point.z / relief.depth;
    }
    geometry.setAttribute("uv", new BufferAttribute(uv, 2));
    const material = new MeshBasicMaterial({ vertexColors: true, map: name.startsWith("ply") ? null : light });
    const mesh = new Mesh(geometry, material);
    mesh.applyMatrix4(source.matrixWorld);
    painted.push({ material, token: color });
    scene.add(mesh);
  }
  // The land floats: its own outline, blurred, falls on the desk away from the sun.
  const cast = new Mesh(
    new PlaneGeometry(relief.width + SHADOW_MARGIN * 2, relief.depth + SHADOW_MARGIN * 2).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ map: fall, transparent: true, opacity: 0.34, depthWrite: false }),
  );
  cast.position.set(0.9, -2.3, 0.5);
  scene.add(cast);

  const propMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
  const prop = (name: string, scale: number, footprint: [number, number]): Group => {
    const source = meshNamed(name);
    const group = new Group();
    const mesh = new Mesh(source.geometry, propMaterial);
    mesh.applyMatrix4(source.matrixWorld);
    const ground = shadow(footprint[0], footprint[1], 56, 0.42);
    ground.position.set(0.06, 0.012, 0.05);
    group.add(mesh, ground);
    group.scale.setScalar(scale);
    scene.add(group);
    return group;
  };

  const closed = curveOf(relief.routes.gumitir);
  const barrierAt = nearestFraction(closed, place(relief.gumitir));
  const before = new CatmullRomCurve3(slice(closed, 0, barrierAt - 0.012));
  const after = new CatmullRomCurve3(slice(closed, barrierAt + 0.012, 1));
  const north = curveOf(relief.routes.north);
  const west = curveOf(relief.routes.west);
  flat(road(before, 0.05, "--status-crisis-fg"));
  flat(road(after, 0.035, "--border-strong"));
  flat(road(north, 0.05, "--relief-road"));
  const westRoad = flat(road(west, 0.06, "--accent-primary"));
  const westIndices = westRoad.geometry.index?.count ?? 0;

  const barrier = prop("barrier", 1.1, [1.5, 0.9]);
  barrier.position.copy(closed.getPointAt(barrierAt));
  const heading = closed.getTangentAt(barrierAt);
  barrier.rotation.y = Math.atan2(-heading.z, heading.x) + Math.PI / 2;
  const office = prop("office", 0.85, [1.9, 1.6]);
  office.position.copy(place(relief.city));
  office.rotation.y = -0.2;

  const fleet = (count: number) => Array.from({ length: count }, () => prop("truck", TRUCK_SCALE, [1.55, 0.72]));
  const queue = fleet(QUEUE.length);
  const northFleet = fleet(NORTH_TRUCKS);
  const westFleet = fleet(WEST_TRUCKS);
  const side = new Vector3();
  const lift = new Vector3();
  const basis = new Matrix4();
  const drive = (truck: Object3D, curve: CatmullRomCurve3, t: number) => {
    const forward = curve.getTangentAt(t);
    side.crossVectors(forward, UP).normalize();
    lift.crossVectors(side, forward);
    truck.position.copy(curve.getPointAt(t));
    truck.position.y += 0.03;
    truck.quaternion.setFromRotationMatrix(basis.makeBasis(forward, lift, side));
  };
  queue.forEach((truck, i) => drive(truck, before, QUEUE[i] ?? 0));

  const pins = relief.stations.map((station, i) => ({ at: place(station), short: shortStations[i] ?? false }));
  const stems = new InstancedMesh(new CylinderGeometry(0.016, 0.016, 0.42, 6).translate(0, 0.21, 0), new MeshBasicMaterial({ color: "#14161F" }), pins.length);
  const heads = new InstancedMesh(new SphereGeometry(0.105, 20, 14).translate(0, 0.46, 0), new MeshStandardMaterial({ roughness: 0.4 }), pins.length);
  scene.add(stems, heads);
  const covered = new Color();
  const dry = new Color();
  const tint = new Color();
  const matrix = new Matrix4();
  const still = new Quaternion();
  const size = new Vector3();

  const recolor = () => {
    for (const { material, token: name } of painted) material.color.set(token(name) as ColorRepresentation);
    covered.set(token("--brand-fold"));
    dry.set(DRY);
  };
  recolor();

  let wide = true;
  /** Text sits on top of the canvas only when it fills the window; beside it the map stays centred. */
  let underText = true;
  let span = { width: 1, height: 1 };
  const resize = () => {
    const { clientWidth, clientHeight } = canvas;
    if (clientWidth === 0 || clientHeight === 0) return;
    span = { width: clientWidth, height: clientHeight };
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    underText = clientHeight >= window.innerHeight * 0.9;
    wide = underText && camera.aspect > 1.05;
  };
  resize();

  const look = new Vector3();
  const render: ReliefScene["render"] = (pose, seconds, pointer) => {
    const step = MathUtils.clamp(pose.shot, 0, SHOTS.length - 1);
    const from = SHOTS[Math.floor(step)] ?? SHOTS[0];
    const to = SHOTS[Math.ceil(step)] ?? from;
    const t = MathUtils.smootherstep(step % 1, 0, 1);
    const mix = (a: number, b: number) => MathUtils.lerp(a, b, t);

    // Map width that has to fit across the canvas: the relief takes the right part next to the text.
    const across = (wide ? relief.width * 1.5 : relief.width * 1.02) / mix(from.zoom, to.zoom);
    const distance = across / (2 * Math.tan(MathUtils.degToRad(FOV / 2)) * camera.aspect);
    const azimuth = mix(from.azimuth, to.azimuth) + pointer.x * 0.06;
    const elevation = mix(from.elevation, to.elevation) + pointer.y * 0.03;
    look.set(mix(from.target[0], to.target[0]), mix(from.target[1], to.target[1]), mix(from.target[2], to.target[2]));
    camera.position
      .set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation))
      .multiplyScalar(distance)
      .add(look);
    camera.lookAt(look);
    camera.setViewOffset(span.width, span.height, wide ? -span.width * 0.265 : 0, underText && !wide ? -span.height * 0.2 : 0, span.width, span.height);

    const signed = MathUtils.clamp(pose.signed, 0, 1);
    northFleet.forEach((truck, i) => drive(truck, north, (seconds * TRUCK_SPEED + (i + 0.45) / NORTH_TRUCKS) % 1));
    westRoad.geometry.setDrawRange(0, Math.floor((westIndices * Math.min(1, signed * 1.6)) / 36) * 36);
    westFleet.forEach((truck, i) => {
      const at = (seconds * TRUCK_SPEED * 1.4 + (i + 0.3) / WEST_TRUCKS) % 1;
      truck.visible = signed * 1.6 > at && signed > 0;
      if (truck.visible) drive(truck, west, at);
    });

    pins.forEach((pin, i) => {
      // Stations turn from short to covered one after another, west to east, as tankers come in.
      const order = (pin.at.x + 6) / 8;
      const done = pin.short ? MathUtils.smoothstep(signed * 1.9 - order * 0.7, 0.2, 0.5) : 1;
      const bump = pin.short ? 1.25 - 0.25 * done + Math.sin(done * Math.PI) * 0.35 : 1;
      matrix.compose(pin.at, still, size.setScalar(bump));
      stems.setMatrixAt(i, matrix);
      heads.setMatrixAt(i, matrix);
      heads.setColorAt(i, tint.copy(dry).lerp(covered, done));
    });
    stems.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    if (heads.instanceColor) heads.instanceColor.needsUpdate = true;

    renderer.render(scene, camera);
  };

  return {
    render,
    resize,
    recolor,
    dispose: () => {
      scene.traverse((node) => {
        if (!(node instanceof Mesh)) return;
        node.geometry.dispose();
        const material: Material | Material[] = node.material;
        for (const one of Array.isArray(material) ? material : [material]) {
          if (one instanceof MeshBasicMaterial) one.map?.dispose();
          one.dispose();
        }
      });
      renderer.dispose();
    },
  };
}

function slice(curve: CatmullRomCurve3, from: number, to: number): Vector3[] {
  const count = Math.max(8, Math.round(curve.points.length * (to - from)));
  return Array.from({ length: count + 1 }, (_, i) => curve.getPointAt(from + ((to - from) * i) / count));
}

function nearestFraction(curve: CatmullRomCurve3, target: Vector3): number {
  let best = 0;
  let bestDistance = Infinity;
  for (let i = 0; i <= 400; i++) {
    const distance = curve.getPointAt(i / 400).distanceToSquared(target);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = i / 400;
    }
  }
  return best;
}
