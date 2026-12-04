import type {
  BufferGeometry,
  Group,
  Mesh,
  PerspectiveCamera,
  Scene,
  Texture,
  WebGLRenderer,
} from "three";

export type TagSceneHandle = {
  setPointer: (x: number, y: number) => void;
  setReducedMotion: (reduced: boolean) => void;
  resize: () => void;
  dispose: () => void;
};

type ThreeModule = typeof import("three");

/**
 * A dark studio made of a few large, soft light panels. The mesh is pure metal,
 * so these panels are what create the long highlights and moving reflections.
 */
function createStudioEnvironment(THREE: ThreeModule) {
  const environment = new THREE.Scene();
  environment.background = new THREE.Color(0x0a0c10);

  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(30, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vDirection;
        void main() {
          vDirection = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vDirection;
        void main() {
          float h = clamp(vDirection.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 low = vec3(0.03, 0.034, 0.04);
          vec3 high = vec3(0.16, 0.18, 0.21);
          vec3 color = mix(low, high, smoothstep(0.38, 0.72, h));
          gl_FragColor = vec4(color, 1.0);
        }
      `,
    }),
  );
  environment.add(shell);

  const panel = (
    width: number,
    height: number,
    color: number,
    intensity: number,
    position: [number, number, number],
  ) => {
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    mesh.position.set(...position);
    mesh.lookAt(0, 0, 0);
    environment.add(mesh);
  };

  panel(4, 6, 0xffffff, 1.5, [-5, 3, 6]);
  panel(0.8, 4.5, 0xffffff, 2.6, [3.5, 0, 8]);
  panel(4, 0.6, 0xffffff, 2.2, [-1, 2.5, 8]);
  panel(1.6, 1.6, 0xffffff, 3.2, [1.5, -1.5, 8.5]);
  panel(3, 2, 0xffd7ae, 1.4, [-3, -4, 6]);
  panel(1.5, 5, 0x8fb7ff, 1.8, [-6, 1, -3]);
  panel(14, 14, 0x8a97a8, 0.1, [0, 0, -9]);

  return environment;
}

function createLabelTexture(THREE: ThreeModule, renderer: WebGLRenderer) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 640;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("BAG ID label canvas is unavailable.");

  const roundedRect = (x: number, y: number, width: number, height: number, radius: number) => {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + width, y, x + width, y + height, radius);
    context.arcTo(x + width, y + height, x, y + height, radius);
    context.arcTo(x, y + height, x, y, radius);
    context.arcTo(x, y, x + width, y, radius);
    context.closePath();
  };

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.save();
  context.shadowColor = "rgba(0,0,0,0.55)";
  context.shadowBlur = 28;
  context.shadowOffsetY = 10;
  roundedRect(46, 46, 932, 548, 44);
  context.fillStyle = "#f4f2ec";
  context.fill();
  context.restore();

  context.save();
  roundedRect(46, 46, 932, 548, 44);
  context.clip();
  const sheen = context.createLinearGradient(0, 0, 1024, 640);
  sheen.addColorStop(0, "rgba(255,255,255,0.85)");
  sheen.addColorStop(0.55, "rgba(255,255,255,0)");
  sheen.addColorStop(1, "rgba(0,0,0,0.09)");
  context.fillStyle = sheen;
  context.fillRect(0, 0, 1024, 640);
  context.restore();

  roundedRect(46, 46, 932, 548, 44);
  context.strokeStyle = "rgba(17,18,20,0.24)";
  context.lineWidth = 5;
  context.stroke();

  roundedRect(64, 64, 896, 512, 34);
  context.strokeStyle = "rgba(255,255,255,0.55)";
  context.lineWidth = 2;
  context.stroke();

  context.lineCap = "round";
  context.strokeStyle = "#17181a";
  context.lineWidth = 11;
  [42, 72, 102].forEach((radius) => {
    context.beginPath();
    context.arc(116, 160, radius, -Math.PI / 3, Math.PI / 3);
    context.stroke();
  });

  context.fillStyle = "#151619";
  context.font = '700 88px "Inter Tight", Inter, system-ui, sans-serif';
  context.textBaseline = "middle";
  context.fillText("BAG ID", 246, 160);

  context.fillStyle = "rgba(21,22,25,0.44)";
  context.font = '600 25px Inter, system-ui, sans-serif';
  context.textAlign = "right";
  context.fillText("NFC", 946, 140);
  context.textAlign = "left";

  context.strokeStyle = "rgba(21,22,25,0.14)";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(70, 288);
  context.lineTo(954, 288);
  context.stroke();

  context.fillStyle = "rgba(21,22,25,0.44)";
  context.font = '600 24px Inter, system-ui, sans-serif';
  context.fillText("SCAN TO IDENTIFY", 70, 352);

  context.fillStyle = "#24262a";
  context.font = '500 42px "Geist Mono", ui-monospace, monospace';
  context.fillText("bagid.sk/b/8F2C9A", 70, 426);

  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      context.fillStyle =
        row === 1 && column === 1 ? "rgba(21,22,25,0.18)" : "rgba(21,22,25,0.72)";
      context.fillRect(812 + column * 46, 330 + row * 46, 22, 22);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return texture;
}

/**
 * The hero scene for the real BAG ID STL.
 *
 * Geometry comes from /models/bag-id-tag.stl (binary STL, X = width, Y = height,
 * Z = thickness). The front and back are flat, so the studio reflections do most
 * of the chrome work.
 */
export async function createTagScene(
  canvas: HTMLCanvasElement,
  reducedMotion: boolean,
): Promise<TagSceneHandle> {
  const [THREE, { STLLoader }] = await Promise.all([
    import("three"),
    import("three/examples/jsm/loaders/STLLoader.js"),
  ]);

  const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
  const renderer: WebGLRenderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarsePointer ? 1.5 : 2));

  const scene: Scene = new THREE.Scene();
  const camera: PerspectiveCamera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  camera.position.set(0, 0.1, 12);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment: Texture = pmrem.fromScene(createStudioEnvironment(THREE), 0.02).texture;
  scene.environment = environment;
  scene.environmentIntensity = 1.2;
  pmrem.dispose();

  const loader = new STLLoader();
  let geometry: BufferGeometry;
  try {
    geometry = await loader.loadAsync("/models/bag-id-tag.stl");
  } catch (error) {
    environment.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    throw error;
  }

  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  if (!box) throw new Error("BAG ID STL has no bounding box.");

  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  geometry.translate(-center.x, -center.y, -center.z);

  const tagAspect = size.x / size.y;
  geometry.scale(1 / size.y, 1 / size.y, 1 / size.y);
  geometry.computeBoundingSphere();

  const chrome = new THREE.MeshPhysicalMaterial({
    color: 0xdfe5ec,
    metalness: 1,
    roughness: 0.045,
    envMapIntensity: 1.25,
  });

  const mesh: Mesh = new THREE.Mesh(geometry, chrome);
  const group: Group = new THREE.Group();
  group.add(mesh);

  const labelTexture = createLabelTexture(THREE, renderer);
  const labelGeometry = new THREE.PlaneGeometry(0.46, 0.288);
  const labelMaterial = new THREE.MeshBasicMaterial({
    map: labelTexture,
    transparent: true,
    alphaTest: 0.01,
    side: THREE.FrontSide,
  });
  const label = new THREE.Mesh(labelGeometry, labelMaterial);
  label.position.set(0.02, 0.02, 0.0252);
  label.rotation.z = -0.055;
  group.add(label);

  group.rotation.set(0.06, -0.42, 0);
  scene.add(group);

  const fit = () => {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    const visibleHeight =
      2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    const visibleWidth = visibleHeight * camera.aspect;
    const byWidth = (visibleWidth * 0.72) / tagAspect;
    const targetHeight = Math.min(4.1, byWidth, visibleHeight * 0.72);
    group.scale.setScalar(targetHeight);
  };

  const baseTilt = 0.06;
  let spin = -0.42;
  let pointerTargetX = 0;
  let pointerTargetY = 0;
  let pointerX = 0;
  let pointerY = 0;
  let elapsed = 0;
  let reduced = reducedMotion;
  let active = true;
  let inView = true;
  let pageVisible = !document.hidden;
  let lastFrame = 0;
  let frameId = 0;

  const render = (now: number) => {
    frameId = 0;
    if (!lastFrame) lastFrame = now;
    const delta = Math.min((now - lastFrame) / 1000, 0.05);
    lastFrame = now;

    const ease = 1 - Math.exp(-delta * 3.2);
    pointerX += (pointerTargetX - pointerX) * ease;
    pointerY += (pointerTargetY - pointerY) * ease;

    if (!reduced) {
      elapsed += delta;
      spin += delta * 0.15;
      group.position.set(Math.sin(elapsed * 0.55) * 0.035, Math.sin(elapsed * 0.8) * 0.07, 0);
      group.rotation.set(baseTilt - pointerY * 0.12, spin + pointerX * 0.2, 0);
    } else {
      group.position.set(0, 0, 0);
      group.rotation.set(baseTilt, -0.42, 0);
    }

    camera.position.x = pointerX * 0.16;
    camera.position.y = 0.1 + pointerY * 0.1;
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);

    if (!reduced && active) frameId = requestAnimationFrame(render);
  };

  const schedule = () => {
    if (frameId || !active) return;
    lastFrame = 0;
    frameId = requestAnimationFrame(render);
  };

  const syncActive = () => {
    const next = inView && pageVisible;
    if (next === active) return;
    active = next;
    if (active) {
      schedule();
    } else if (frameId) {
      cancelAnimationFrame(frameId);
      frameId = 0;
    }
  };

  fit();

  const resizeObserver = new ResizeObserver(() => {
    fit();
    schedule();
  });
  resizeObserver.observe(canvas);

  const intersectionObserver = new IntersectionObserver(
    (entries) => {
      inView = entries[0]?.isIntersecting ?? true;
      syncActive();
    },
    { threshold: 0.01 },
  );
  intersectionObserver.observe(canvas);

  const onVisibilityChange = () => {
    pageVisible = !document.hidden;
    syncActive();
  };
  document.addEventListener("visibilitychange", onVisibilityChange);

  schedule();

  return {
    setPointer(x, y) {
      if (reduced) return;
      pointerTargetX = THREE.MathUtils.clamp(x, -1, 1);
      pointerTargetY = THREE.MathUtils.clamp(y, -1, 1);
      schedule();
    },
    setReducedMotion(next) {
      reduced = next;
      if (reduced) {
        pointerTargetX = 0;
        pointerTargetY = 0;
        pointerX = 0;
        pointerY = 0;
      }
      lastFrame = 0;
      schedule();
    },
    resize() {
      fit();
      schedule();
    },
    dispose() {
      active = false;
      cancelAnimationFrame(frameId);
      frameId = 0;
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      geometry.dispose();
      chrome.dispose();
      labelGeometry.dispose();
      labelMaterial.dispose();
      labelTexture.dispose();
      environment.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
