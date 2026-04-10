import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TransformControls } from "three/addons/controls/TransformControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
  createLayoutDocument,
  validateLayout,
  PIECE_DEFAULTS,
} from "./trackLayout.js";

const SNAP = 0.5;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x12161f);

const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 500);
camera.position.set(12, 10, 14);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const hemi = new THREE.HemisphereLight(0xb8c6e8, 0x2a2520, 0.65);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff4e6, 1.05);
sun.position.set(8, 18, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 0.5;
sun.shadow.camera.far = 80;
sun.shadow.camera.left = -40;
sun.shadow.camera.right = 40;
sun.shadow.camera.top = 40;
sun.shadow.camera.bottom = -40;
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(200, 200),
  new THREE.MeshStandardMaterial({
    color: 0x1e2430,
    roughness: 0.92,
    metalness: 0.05,
  }),
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const grid = new THREE.GridHelper(200, 100, 0x3a4558, 0x252a34);
grid.position.y = 0.001;
scene.add(grid);

const orbit = new OrbitControls(camera, renderer.domElement);
orbit.enableDamping = true;
orbit.target.set(0, 0, 0);

const transform = new TransformControls(camera, renderer.domElement);
transform.addEventListener("dragging-changed", (e) => {
  orbit.enabled = !e.value;
});
transform.addEventListener("change", () => {
  if (snapToggle?.checked && selected) applySnap(selected);
});
scene.add(transform);

const loader = new GLTFLoader();
const piecesRoot = new THREE.Group();
scene.add(piecesRoot);

/** @type {THREE.Object3D | null} */
let selected = null;

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const bar = document.getElementById("toolbar");
  const top = bar ? bar.getBoundingClientRect().height : 0;
  const viewH = Math.max(120, h - top);
  camera.aspect = w / viewH;
  camera.updateProjectionMatrix();
  renderer.setSize(w, viewH, false);
  renderer.domElement.style.marginTop = `${top}px`;
}
window.addEventListener("resize", resize);
resize();

function makePlaceholder(type) {
  const def = PIECE_DEFAULTS[type];
  const g = new THREE.Group();
  g.userData.trackPieceType = type;
  g.userData.isTrackPiece = true;

  let geo;
  if (type === "straight") {
    geo = new THREE.BoxGeometry(2.2, 0.35, 8);
  } else if (type === "curve45") {
    geo = new THREE.BoxGeometry(6, 0.35, 6);
  } else {
    geo = new THREE.BoxGeometry(6, 0.35, 6);
  }
  const mat = new THREE.MeshStandardMaterial({
    color: def.color,
    roughness: 0.55,
    metalness: 0.12,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.isTrackPiece = true;
  mesh.userData.trackPieceType = type;
  g.add(mesh);

  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geo),
    new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2 }),
  );
  g.add(edges);

  return g;
}

async function loadPieceVisual(type) {
  const def = PIECE_DEFAULTS[type];
  const url = new URL(def.asset, import.meta.env.BASE_URL).toString();
  try {
    const gltf = await loader.loadAsync(url);
    const root = gltf.scene;
    root.userData.trackPieceType = type;
    root.userData.isTrackPiece = true;
    root.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.userData.isTrackPiece = true;
        o.userData.trackPieceType = type;
      }
    });
    return root;
  } catch {
    return makePlaceholder(type);
  }
}

function applySnap(obj) {
  obj.position.x = Math.round(obj.position.x / SNAP) * SNAP;
  obj.position.z = Math.round(obj.position.z / SNAP) * SNAP;
  obj.position.y = Math.round(obj.position.y / SNAP) * SNAP;
}

function select(obj) {
  if (selected === obj) return;
  selected = obj;
  if (obj) transform.attach(obj);
  else transform.detach();
}

function collectPieceMeshes() {
  const meshes = [];
  piecesRoot.traverse((o) => {
    if (o.isMesh && o.userData.isTrackPiece) meshes.push(o);
  });
  return meshes;
}

function onPointerDown(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(collectPieceMeshes(), false);
  if (hits.length) {
    let o = hits[0].object;
    while (o.parent && o.parent !== piecesRoot) {
      o = o.parent;
    }
    if (o.parent === piecesRoot && o.userData.trackId) select(o);
  } else if (!transform.dragging) {
    select(null);
  }
}

renderer.domElement.addEventListener("pointerdown", onPointerDown);

function serializePieces() {
  const out = [];
  for (const child of piecesRoot.children) {
    if (!child.userData.trackId) continue;
    const e = new THREE.Euler().setFromQuaternion(child.quaternion, "YXZ");
    out.push({
      id: child.userData.trackId,
      type: child.userData.trackPieceType,
      position: [child.position.x, child.position.y, child.position.z],
      rotation: [e.x, e.y, e.z],
      scale: [child.scale.x, child.scale.y, child.scale.z],
      asset: PIECE_DEFAULTS[child.userData.trackPieceType]?.asset,
    });
  }
  return out;
}

function clearPieces() {
  select(null);
  while (piecesRoot.children.length) {
    const c = piecesRoot.children[0];
    piecesRoot.remove(c);
    c.traverse((o) => {
      if (o.geometry) o.geometry.dispose?.();
      if (o.material) {
        const m = o.material;
        if (Array.isArray(m)) m.forEach((x) => x.dispose?.());
        else m.dispose?.();
      }
    });
  }
}

async function addPiece(type) {
  const visual = await loadPieceVisual(type);
  const root = new THREE.Group();
  root.userData.isTrackPiece = true;
  root.userData.trackPieceType = type;
  root.userData.trackId = THREE.MathUtils.generateUUID();
  root.add(visual);
  root.position.set(0, 0, 0);
  piecesRoot.add(root);
  select(root);
}

async function loadLayoutData(data) {
  const err = validateLayout(data);
  if (err) {
    alert(err);
    return;
  }
  clearPieces();
  const nameInput = document.getElementById("track-name");
  if (nameInput) nameInput.value = data.name || "Imported";

  for (const p of data.pieces) {
    const visual = await loadPieceVisual(p.type);
    const root = new THREE.Group();
    root.userData.isTrackPiece = true;
    root.userData.trackPieceType = p.type;
    root.userData.trackId = p.id;
    root.add(visual);
    root.position.fromArray(p.position);
    root.rotation.set(p.rotation[0], p.rotation[1], p.rotation[2], "YXZ");
    root.scale.fromArray(p.scale);
    piecesRoot.add(root);
  }
  select(null);
}

function exportJson() {
  const nameEl = document.getElementById("track-name");
  const name = nameEl?.value?.trim() || "Track";
  const doc = createLayoutDocument(name, serializePieces());
  const blob = new Blob([JSON.stringify(doc, null, 2)], {
    type: "application/json",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${name.replace(/[^\w\-]+/g, "_")}.track.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

// ── UI ───────────────────────────────────────────────────────────────────────

const snapToggle = document.getElementById("snap-toggle");

document.querySelectorAll("[data-add]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const type = btn.getAttribute("data-add");
    if (type) addPiece(type);
  });
});

document.getElementById("btn-delete")?.addEventListener("click", () => {
  if (!selected) return;
  const toRemove = selected;
  select(null);
  piecesRoot.remove(toRemove);
  toRemove.traverse((o) => {
    if (o.geometry) o.geometry.dispose?.();
    if (o.material) {
      const m = o.material;
      if (Array.isArray(m)) m.forEach((x) => x.dispose?.());
      else m.dispose?.();
    }
  });
});

document.getElementById("btn-dup")?.addEventListener("click", async () => {
  if (!selected) return;
  const type = selected.userData.trackPieceType;
  const visual = await loadPieceVisual(type);
  const root = new THREE.Group();
  root.userData.isTrackPiece = true;
  root.userData.trackPieceType = type;
  root.userData.trackId = THREE.MathUtils.generateUUID();
  root.add(visual);
  root.position.copy(selected.position);
  root.rotation.copy(selected.rotation);
  root.scale.copy(selected.scale);
  root.position.x += 2;
  piecesRoot.add(root);
  select(root);
});

document.getElementById("btn-export")?.addEventListener("click", exportJson);

const fileImport = document.getElementById("file-import");
document.getElementById("btn-import")?.addEventListener("click", () => {
  fileImport?.click();
});
fileImport?.addEventListener("change", () => {
  const f = fileImport.files?.[0];
  if (!f) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result));
      loadLayoutData(data);
    } catch {
      alert("Could not parse JSON");
    }
    fileImport.value = "";
  };
  reader.readAsText(f);
});

const modeButtons = document.querySelectorAll("#gizmo-modes [data-mode]");
function setTransformMode(mode) {
  transform.setMode(mode);
  modeButtons.forEach((b) => {
    b.classList.toggle("active", b.getAttribute("data-mode") === mode);
  });
}
modeButtons.forEach((b) => {
  b.addEventListener("click", () => {
    setTransformMode(b.getAttribute("data-mode") || "translate");
  });
});
setTransformMode("translate");

window.addEventListener("keydown", (e) => {
  if (e.target?.matches?.("input, textarea")) return;
  switch (e.code) {
    case "KeyW":
      e.preventDefault();
      setTransformMode("translate");
      break;
    case "KeyE":
      e.preventDefault();
      setTransformMode("rotate");
      break;
    case "KeyR":
      e.preventDefault();
      setTransformMode("scale");
      break;
    case "Delete":
    case "Backspace":
      document.getElementById("btn-delete")?.click();
      break;
    default:
      break;
  }
});

function tick() {
  requestAnimationFrame(tick);
  orbit.update();
  renderer.render(scene, camera);
}
tick();
