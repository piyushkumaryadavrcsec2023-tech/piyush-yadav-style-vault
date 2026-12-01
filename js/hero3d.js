import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const canvas = document.getElementById('scene');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
catch (e) { canvas.remove(); throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, .1, 100);
camera.position.set(0, 0, 10);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;

const C = ['#1168ed', '#2e4ef1', '#5e2cf0', '#8c0ff3', '#a303f7'].map(c => new THREE.Color(c));
const gradAt = u => { u = Math.min(.999, Math.max(0, u)) * (C.length - 1); const i = Math.floor(u); return C[i].clone().lerp(C[i + 1], u - i); };

// --- hero group (right side) ---
const hero = new THREE.Group(); scene.add(hero);

// main torus knot with brand gradient vertex colours
const knotGeo = new THREE.TorusKnotGeometry(1.25, .38, 320, 40, 2, 3);
{ const pos = knotGeo.attributes.position, col = new Float32Array(pos.count * 3); for (let i = 0; i < pos.count; i++) { const c = gradAt((pos.getY(i) + 1.7) / 3.4); col.set([c.r, c.g, c.b], i * 3); } knotGeo.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
const knot = new THREE.Mesh(knotGeo, new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: .45, roughness: .16, clearcoat: 1, clearcoatRoughness: .08, iridescence: .8, iridescenceIOR: 1.35, envMapIntensity: 1.25 }));
hero.add(knot);

// logo coin orbiting the knot
const logoTex = new THREE.CanvasTexture(document.createElement('canvas'));
{
  const cv = logoTex.image; cv.width = cv.height = 512; const g = cv.getContext('2d');
  const grd = g.createRadialGradient(256, 200, 40, 256, 256, 300); grd.addColorStop(0, '#ffffff'); grd.addColorStop(1, '#e6defc');
  g.fillStyle = grd; g.beginPath(); g.arc(256, 256, 256, 0, Math.PI * 2); g.fill();
  const img = new Image(); img.src = 'assets/logo.png';
  img.onload = () => { const w = 360, h = w * img.height / img.width; g.drawImage(img, 256 - w / 2, 256 - h / 2 - 6, w, h); logoTex.needsUpdate = true; };
  logoTex.colorSpace = THREE.SRGBColorSpace; logoTex.center.set(.5, .5); logoTex.rotation = Math.PI / 2; logoTex.anisotropy = 8;
}
const rim = new THREE.MeshPhysicalMaterial({ color: '#6a3cff', metalness: .9, roughness: .2, clearcoat: 1 });
const face = new THREE.MeshPhysicalMaterial({ map: logoTex, metalness: .1, roughness: .35, clearcoat: 1 });
const coin = new THREE.Mesh(new THREE.CylinderGeometry(.62, .62, .12, 72), [rim, face, face]);
coin.rotation.x = Math.PI / 2;
const coinPivot = new THREE.Group(); coinPivot.add(coin); hero.add(coinPivot);

// floating gems
const gems = [];
const gemGeos = [new THREE.IcosahedronGeometry(.32, 0), new THREE.OctahedronGeometry(.3, 0), new THREE.TorusGeometry(.26, .09, 16, 48), new THREE.SphereGeometry(.22, 32, 32), new THREE.DodecahedronGeometry(.28, 0)];
for (let i = 0; i < 11; i++) {
  const glass = i % 3 === 0;
  const mat = glass
    ? new THREE.MeshPhysicalMaterial({ color: '#c9b8ff', transmission: 1, thickness: .6, roughness: .05, ior: 1.45, iridescence: .6, envMapIntensity: 1.3 })
    : new THREE.MeshPhysicalMaterial({ color: gradAt(i / 10), metalness: .6, roughness: .22, clearcoat: 1, flatShading: true });
  const m = new THREE.Mesh(gemGeos[i % gemGeos.length], mat);
  const a = i / 11 * Math.PI * 2, r = 2.3 + (i % 3) * .55;
  m.userData = { a, r, y: Math.sin(i * 1.7) * 1.6, sp: .12 + (i % 4) * .05, rot: new THREE.Vector3(Math.random(), Math.random(), Math.random()) };
  m.scale.setScalar(.8 + (i % 3) * .3); hero.add(m); gems.push(m);
}

// wire shell + rings
const shell = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(3.6, 1)), new THREE.LineBasicMaterial({ color: '#7a5cff', transparent: true, opacity: .16 }));
hero.add(shell);
const ringMat = new THREE.MeshBasicMaterial({ color: '#8c0ff3', transparent: true, opacity: .35, side: THREE.DoubleSide });
const ring1 = new THREE.Mesh(new THREE.TorusGeometry(2.75, .012, 8, 160), ringMat); ring1.rotation.x = 1.25; hero.add(ring1);
const ring2 = new THREE.Mesh(new THREE.TorusGeometry(3.15, .01, 8, 160), ringMat.clone()); ring2.material.color.set('#1168ed'); ring2.rotation.set(1.1, .5, 0); hero.add(ring2);

// --- background particles (whole page) ---
const N = 2200, pGeo = new THREE.BufferGeometry(), pPos = new Float32Array(N * 3), pCol = new Float32Array(N * 3);
for (let i = 0; i < N; i++) {
  const r = 7 + Math.random() * 16, th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
  pPos.set([r * Math.sin(ph) * Math.cos(th), r * Math.sin(ph) * Math.sin(th) * .7, r * Math.cos(ph) - 6], i * 3);
  const c = gradAt(Math.random()); pCol.set([c.r, c.g, c.b], i * 3);
}
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.3, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: .11, map: dot, vertexColors: true, transparent: true, opacity: .85, depthWrite: false, blending: THREE.AdditiveBlending }));
scene.add(particles);

// lights
scene.add(new THREE.AmbientLight('#ffffff', .25));
const l1 = new THREE.PointLight('#1168ed', 40, 30); l1.position.set(-4, 3, 4); scene.add(l1);
const l2 = new THREE.PointLight('#a303f7', 50, 30); l2.position.set(4, -2, 4); scene.add(l2);
const l3 = new THREE.DirectionalLight('#ffffff', 1.2); l3.position.set(2, 5, 6); scene.add(l3);

// --- layout / interaction ---
let W = 0, H = 0, mobile = false;
function resize() {
  W = innerWidth; H = innerHeight; mobile = W < 900;
  renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
  hero.position.set(mobile ? 0 : 3.3, mobile ? 3.0 : 0, mobile ? -3.5 : 0);
  hero.scale.setScalar(mobile ? .62 : 1);
}
resize(); addEventListener('resize', resize);

const mouse = new THREE.Vector2(), target = new THREE.Vector2();
addEventListener('pointermove', e => { target.set(e.clientX / W * 2 - 1, -(e.clientY / H) * 2 + 1); }, { passive: true });
let scrollY = 0; addEventListener('scroll', () => { scrollY = window.scrollY; }, { passive: true });
let paused = false; addEventListener('vault:modal', e => { paused = e.detail; if (!paused) requestAnimationFrame(loop); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && !paused) requestAnimationFrame(loop); });

const clock = new THREE.Clock();
let running = false;
function loop() {
  if (paused || document.hidden) { running = false; return; }
  running = true;
  const t = reduced ? 2 : clock.getElapsedTime();
  mouse.lerp(target, .05);
  const sp = Math.min(1, scrollY / H);
  knot.rotation.set(t * .18 + mouse.y * .4, t * .26 + mouse.x * .6, 0);
  coinPivot.rotation.set(.35, t * .6, 0); coin.position.set(2.15, 0, 0);
  coin.lookAt(camera.position); coin.rotateX(Math.PI / 2); coin.rotateZ(Math.sin(t * 1.3) * .45);
  gems.forEach(m => { const u = m.userData; const a = u.a + t * u.sp; m.position.set(Math.cos(a) * u.r, u.y + Math.sin(t * .8 + u.a) * .3, Math.sin(a) * u.r * .6); m.rotation.x += u.rot.x * .01; m.rotation.y += u.rot.y * .012; });
  shell.rotation.set(t * .05, t * .07, 0); ring1.rotation.z = t * .15; ring2.rotation.z = -t * .1;
  hero.rotation.set(mouse.y * .18, mouse.x * .28 + sp * 1.2, 0);
  hero.position.y = (mobile ? 3.0 : 0) + sp * 4.8;
  hero.visible = sp < .9;
  particles.rotation.y = t * .015 + mouse.x * .05; particles.rotation.x = mouse.y * .04 - scrollY * .00015;
  camera.position.y = -scrollY * .0012;
  renderer.render(scene, camera);
  if (!reduced) requestAnimationFrame(loop); else running = false;
}
requestAnimationFrame(loop);
