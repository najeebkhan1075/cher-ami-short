// Cher Ami: Yale camp, troop ship, trench (distant/gentle), spy
// chase, smoke-alarm home analogy, hospital, parade golden, museum.
// War is gentle: no graphic detail. update(id,f,camera) poses all (pure).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, prop, Kit, kitClone } from "./build";
import { beam, ctex, planksHD, grassHD, cloudHD, roofHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, splashFx, sparkFx } from "./cast";
import { FPS, D0, SHOTS, camAt, smooth, clamp01, FOREGROUND, ShotDef } from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_fat", "tree_cone", "tree-high-round", "plant_bushLarge",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  1: { az: 165, el: 20 }, 2: { az: 162 }, 3: { az: 162 }, 4: { az: 162 }, 5: { az: 162 },
  6: { az: 162 }, 7: { az: 162 }, 8: { az: 165, el: 20 }, 9: { az: 165, el: 20 }, 10: { az: 162 },
  11: { az: 162 }, 12: { az: 165, el: 20 }, 13: { az: 165, el: 20 }, 14: { az: 162 }, 15: { az: 165, el: 18 },
};
function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
};
const bx = (mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  mesh(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 0), mat);
const sph = (mat: THREE.Material, r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, 18, 14), mat, x, y, z); m.scale.set(sx, sy, sz); return m;
};
const cyl = (mat: THREE.Material, r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 14) =>
  mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y, z);

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private camp = new THREE.Group(); private ship = new THREE.Group();
  private trench = new THREE.Group(); private home = new THREE.Group();
  private hospital = new THREE.Group(); private parade = new THREE.Group();
  private museum = new THREE.Group();
  private dog = new THREE.Group(); private dogBody = new THREE.Group();
  private dogHead = new THREE.Group(); private dogTail = new THREE.Group();
  private legs: THREE.Group[] = []; private blanket = new THREE.Group();
  private bandage: THREE.Mesh | null = null; private ears: THREE.Mesh[] = [];
  private gas: THREE.Mesh[] = []; private smokeWisps: THREE.Mesh[] = [];
  private alarmLight: THREE.Mesh | null = null; private confetti: THREE.Mesh[] = [];
  private flag = new THREE.Group(); private spyMap = new THREE.Group();
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph2 = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    const M = (key: string, color: string) => lam(key, () => ({ color }));
    const cream = M("cream", "#f2e3c2"), white = M("white", "#f7f2e4"), stone = M("stoneGrey", "#b8ab94");
    const brick = M("yaleBrick", "#a85a44"), steelD = M("steelDark", "#3d444c");
    const steel = twoTone(new THREE.MeshPhongMaterial({ color: "#7e8894", specular: "#d8dde2", shininess: 45 }), 0.15);
    const wood = lam("woodBeam", () => ({ map: beam() }));
    const planks = lam("planksHD", () => ({ map: planksHD() }));
    const glassSolid = M("glassSolid", "#7fb6c9");
    const glass = twoTone(new THREE.MeshPhongMaterial({ color: "#9fd4e8", specular: "#ffffff", shininess: 90, transparent: true, opacity: 0.35, side: THREE.DoubleSide }), 0.1);
    const olive = M("oliveDrab", "#6f7350"), oliveD = M("oliveDark", "#565c3e");
    const black = M("nearBlack", "#23262e"), red = M("signalRed", "#c0353a"), yellow = M("ochre", "#e8b93a");
    const gold = M("medalGold", "#e8b93a"), earth = M("earth", "#8a7355"), earthD = M("earthDark", "#6e5a42");
    const sand = M("sandbag", "#b3a078"), canvasM = M("tentCanvas", "#d8cfae");
    // ---------- Yale training camp ----------
    {
      const G = this.camp, b = new Batch();
      b.add(quadUp(-60, 60, -50, 30, 40, 26, -0.05), lam("campGrass", () => ({ map: grassHD() })));
      b.add(quadUp(-16, 16, -12.5, 7, 12, 8, 0.0), M("paradeDirt", "#c2ab7e"));
      for (let i = 0; i < 14; i++) {
        const x = -26 + i * 4.1, z = i % 2 ? 8.5 : -13 - (i % 3) * 3;
        if (Math.abs(x) < 13 && z > 0) continue;
        prop(b, kit, i % 3 ? "tree_oak" : "tree_fat", x, 0, z, 6.5 + (i % 4));
      }
      for (const dx of [-11, 11]) prop(b, kit, "hedge", dx, 0, 5.5, 1.6);
      b.build(G, false);
      // Yale brick hall + tower behind
      const hall = new THREE.Group(); hall.position.set(-7, 0, -19);
      hall.add(bx(brick, -9, 0, -2.5, 9, 8, 2.5));
      const rf = mesh(new THREE.ConeGeometry(7.5, 3.4, 4), lam("roofSlate", () => ({ map: roofHD("#5a6474", true) })), 0, 9.7, 0);
      rf.rotation.y = Math.PI / 4; rf.scale.set(1.5, 1, 0.55); hall.add(rf);
      for (let i = 0; i < 6; i++) hall.add(bx(glassSolid, -7.5 + i * 3 - 0.7, 2.2, 2.5, -7.5 + i * 3 + 0.7, 5.6, 2.62));
      hall.add(bx(cream, -9.3, 8, -2.8, 9.3, 8.45, 2.8));
      const tower = new THREE.Group(); tower.position.set(11.5, 0, -20);
      tower.add(bx(brick, -2.2, 0, -2.2, 2.2, 15, 2.2));
      tower.add(bx(glassSolid, -0.8, 10.5, 2.2, 0.8, 13.4, 2.34));
      const spire = mesh(new THREE.ConeGeometry(3.1, 5.5, 4), M("spire", "#3e5a52"), 0, 17.7, 0);
      spire.rotation.y = Math.PI / 4; tower.add(spire);
      G.add(hall, tower);
      // canvas tents row
      for (let i = 0; i < 4; i++) {
        const tx = -13.5 + i * 4.6, tent = new THREE.Group(); tent.position.set(tx, 0, -8.6);
        tent.add(bx(canvasM, -1.7, 0, -1.5, 1.7, 1.5, 1.5));
        const top = mesh(new THREE.CylinderGeometry(0.05, 2.15, 1.7, 4), olive, 0, 2.3, 0);
        top.rotation.y = Math.PI / 4; top.scale.set(1.15, 1, 1); tent.add(top);
        tent.add(bx(earthD, -0.55, 0, 1.5, 0.55, 1.45, 1.62));
        G.add(tent);
      }
      // flag pole with US flag (stripes + blue canton, no labels)
      const F = this.flag; F.position.set(8.6, 0, -6.5);
      F.add(cyl(steelD, 0.07, 0.09, 9.5, 0, 4.75, 0));
      F.add(sph(gold, 0.22, 0, 9.65, 0));
      for (let i = 0; i < 7; i++) F.add(bx(i % 2 ? white : red, 0.1, 7.55 + i * 0.27, -0.03, 3.9, 7.82 + i * 0.27, 0.03));
      F.add(bx(M("flagBlue", "#2c4a7c"), 0.1, 8.36, -0.045, 1.8, 9.44, 0.045));
      G.add(F);
      // crates, barrels, bugle stand
      for (let i = 0; i < 4; i++) G.add(bx(M("crate" + (i % 3), ["#a97c50", "#8a6a44", "#7d8c46"][i % 3]), -12.5 + i * 1.35, 0, -5.6, -11.4 + i * 1.35, 1.0, -4.5));
      for (const bxPos of [[9.8, 3.8], [11, 4.6]]) G.add(cyl(oliveD, 0.62, 0.62, 1.35, bxPos[0], 0.68, bxPos[1]));
      // pigeon coop / mobile loft: raised hutch with round entry holes + perch
      const coop = new THREE.Group(); coop.position.set(-3.2, 0, -5.6);
      for (const [lx,lz] of [[-1.6,-0.9],[1.6,-0.9],[-1.6,0.9],[1.6,0.9]] as const) coop.add(cyl(wood,0.11,0.13,1.7,lx,0.85,lz));
      coop.add(bx(planks,-2.1,1.7,-1.25,2.1,4.3,1.25));
      const croof = mesh(new THREE.ConeGeometry(3.0,1.3,4), M("coopRoof","#a34a3a"),0,4.95,0); croof.rotation.y=Math.PI/4; croof.scale.set(1.15,1,0.75); coop.add(croof);
      for(let i=0;i<6;i++){ const hole=cyl(black,0.3,0.3,0.1,-1.55+(i%3)*1.55,3.65-Math.floor(i/3)*1.05,1.28,16); hole.rotation.x=Math.PI/2; coop.add(hole);
        coop.add(bx(wood,-1.85+(i%3)*1.55,3.18-Math.floor(i/3)*1.05,1.25,-1.25+(i%3)*1.55,3.3-Math.floor(i/3)*1.05,1.75)); }
      coop.add(cyl(wood,0.07,0.07,4.4,0,2.05,1.85)).children;
      const perch=cyl(wood,0.07,0.07,4.4,0,2.05,1.85); perch.rotation.z=Math.PI/2; coop.add(perch);
      G.add(coop);
      R.add(G);
    }
    // ---------- troop ship ----------
    {
      const G = this.ship;
      const sea = mesh(new THREE.PlaneGeometry(320, 160), M("seaBlue", "#2f7fa3"), 0, -2.6, -55);
      sea.rotation.x = -Math.PI / 2; sea.castShadow = false; G.add(sea);
      for (let i = 0; i < 12; i++) { // whitecaps
        const wcap = sph(white, 1, -34 + ((i * 53) % 68), -2.45, -18 - ((i * 29) % 26), 2.2, 0.16, 0.7);
        wcap.castShadow = false; G.add(wcap);
      }
      G.add(bx(planks, -20, -0.35, -9, 20, 0, 8)); // deck
      G.add(bx(M("hull", "#4a4f55"), -20, -3.2, 7.6, 20, 0.9, 8.4)); // near bulwark
      G.add(bx(red, -20, 0.9, 7.6, 20, 1.12, 8.4));
      G.add(bx(white, -13, 0, -8.6, 13, 3.4, -5.4)); // superstructure
      for (let i = 0; i < 8; i++) G.add(bx(glassSolid, -11 + i * 3 - 0.65, 1.5, -5.4, -11 + i * 3 + 0.65, 2.7, -5.28));
      G.add(bx(steelD, -13.4, 3.4, -9, 13.4, 3.75, -5));
      const funnel = cyl(black, 1.7, 1.95, 6.4, 5.5, 6.6, -7); G.add(funnel);
      G.add(cyl(red, 1.78, 1.82, 1.1, 5.5, 8.9, -7));
      const mast = cyl(wood, 0.12, 0.16, 11, -9, 5.5, -3); G.add(mast);
      G.add(bx(wood, -12.5, 8.6, -3.12, -5.5, 8.85, -2.88));
      // coal bin crate (unused ship set, kept from pattern)
      const bin = new THREE.Group(); bin.position.set(0.4, 0, 1.6);
      bin.add(bx(wood, -1.9, 0, -1.4, 1.9, 0.25, 1.4));
      bin.add(bx(planks, -1.9, 0.25, 1.15, 1.9, 1.5, 1.4));
      bin.add(bx(planks, -1.9, 0.25, -1.4, 1.9, 1.5, -1.15));
      bin.add(bx(planks, -1.9, 0.25, -1.4, -1.65, 1.5, 1.4));
      bin.add(bx(planks, 1.65, 0.25, -1.4, 1.9, 1.5, 1.4));
      for (let i = 0; i < 14; i++)
        bin.add(sph(black, 0.34 + ((i * 37) % 10) / 28, -1.35 + ((i * 53) % 27) / 10, 1.28, -0.9 + ((i * 41) % 18) / 10, 1, 0.75, 1));
      G.add(bin);
      for (let i = 0; i < 5; i++) G.add(bx(M("shipCrate" + (i % 3), ["#a97c50", "#8a6a44", "#7d8c46"][i % 3]), -11 + i * 2.2, 0, 5.2, -9.9 + i * 2.2, 1.05, 6.3));
      for (const rx of [-14, -7, 7, 14]) { // life rings on superstructure
        const ring = mesh(new THREE.TorusGeometry(0.62, 0.17, 10, 22), white, rx * 0.8, 2.5, -5.25);
        G.add(ring);
        const seg = mesh(new THREE.TorusGeometry(0.62, 0.185, 10, 8, 1.5), red, rx * 0.8, 2.5, -5.25);
        G.add(seg);
      }
      R.add(G);
    }
    // ---------- trench (distant, gentle) ----------
    {
      const G = this.trench, b = new Batch();
      b.add(quadUp(-70, 70, -55, 26, 46, 27, -0.08), M("trenchGround", "#9a8a62"));
      b.add(quadUp(-18, 18, -17, 6, 14, 9, 0.0), earth);
      b.build(G, false);
      // distant hills + broken trees far behind (no man's land kept distant)
      for (let i = 0; i < 5; i++) {
        const hill = sph(M("hill" + (i % 3), ["#7d8c5a", "#8a9668", "#6e7f52"][i % 3]), 13, -38 + i * 19, -3.0, -30 - (i % 2) * 6, 1.25, 0.42, 0.7);
        hill.castShadow = false; G.add(hill);
      }
      for (let i = 0; i < 7; i++) {
        const tx = -30 + i * 10 + ((i * 37) % 4), tz = -24 - ((i * 29) % 8);
        const trunk = cyl(earthD, 0.16, 0.3, 4.6, tx, 2.3, tz, 7); trunk.rotation.z = ((i * 31) % 10 - 5) / 22; G.add(trunk);
        const br = cyl(earthD, 0.07, 0.13, 2.2, tx + 0.8, 4.4, tz, 6); br.rotation.z = -0.9; G.add(br);
      }
      // Argonne forest: dense colourful trees behind/around (kit props)
      { const fb=new Batch();
        for(let i=0;i<22;i++){ const tx=-34+i*3.3+((i*37)%3), tz=-19-((i*29)%9); prop(fb,kit,i%3?"tree_oak":(i%2?"tree_cone":"tree_fat"),tx,0,tz,7.5+(i%4)*1.3); }
        for(const tx of [-16.5,16.5,-19,19]) prop(fb,kit,"tree_oak",tx,0,-7,8.5);
        fb.build(G,false); }
      // distant friendly artillery silhouettes far behind hills (gentle, no firing close-up)
      for(const ax of [-15,0,15]){ const gun=new THREE.Group(); gun.position.set(ax,1.1,-27); gun.rotation.y=0.25;
        const barrel=cyl(steelD,0.22,0.3,4.6,0,1.15,0,10); barrel.rotation.x=Math.PI/2-0.5; gun.add(barrel);
        for(const wz of [-1,1]){ const wheel=cyl(earthD,1.05,1.05,0.22,0,0.55,wz*1.05,16); wheel.rotation.x=Math.PI/2; gun.add(wheel); }
        gun.add(bx(oliveD,-0.5,0.2,-0.8,1.8,0.95,0.8)); G.add(gun); }
      // sandbag parapets front + back
      const bagRow = (z: number, y: number, off: number) => {
        for (let i = 0; i < 17; i++) {
          const bag = sph(i % 3 ? sand : M("sandbag2", "#a3906a"), 0.62, -14.5 + i * 1.82 + off, y, z, 1.45, 0.62, 0.95);
          bag.rotation.y = ((i * 41) % 10 - 5) / 18; G.add(bag);
        }
      };
      bagRow(-4.6, 0.42, 0); bagRow(-4.75, 1.05, 0.9); bagRow(-4.6, 1.66, 0.2);
      bagRow(5.4, 0.42, 0.5); bagRow(5.55, 1.0, 0);
      // duckboards
      for (let x = -13; x <= 13; x += 1.35) G.add(bx(planks, x - 0.55, 0.02, -1.5, x + 0.55, 0.16, 1.5));
      // dugout entrance + crates + lanterns
      const dug = new THREE.Group(); dug.position.set(-9.5, 0, -4.2);
      dug.add(bx(earthD, -2.3, 0, -0.6, 2.3, 3.1, 0.4));
      dug.add(bx(black, -1.05, 0, 0.4, 1.05, 2.35, 0.55));
      dug.add(bx(wood, -2.5, 3.1, -0.7, 2.5, 3.45, 0.6));
      G.add(dug);
      for (let i = 0; i < 4; i++) G.add(bx(M("trenchCrate" + (i % 3), ["#a97c50", "#8a6a44", "#7d8c46"][i % 3]), 8.2 + i * 1.65, 0, -3.6, 9.6 + i * 1.65, 1.3, -2.3));
      for (const lx of [-6, 6.5]) {
        G.add(bx(steelD, lx - 0.06, 0, -4.1, lx + 0.06, 2.7, -3.98));
        const lamp = sph(new THREE.MeshBasicMaterial({ color: "#ffe2a8" }), 0.3, lx, 2.85, -4.05);
        lamp.castShadow = false; G.add(lamp);
      }
      // poppies in front of the parapet
      for (let i = 0; i < 26; i++) {
        const px = -14 + ((i * 61) % 280) / 10, pz = 3.4 + ((i * 37) % 16) / 10;
        G.add(sph(red, 0.14, px, 0.42, pz, 1, 0.7, 1));
        G.add(cyl(M("poppyStem", "#4c7a3a"), 0.025, 0.025, 0.42, px, 0.21, pz, 5));
      }
      // gentle gas wisps (transparent, distant drift)
      for (let i = 0; i < 10; i++) {
        const gm = mesh(new THREE.SphereGeometry(1.15 + ((i * 37) % 10) / 7, 12, 10),
          new THREE.MeshBasicMaterial({ color: "#d8c9a8", transparent: true, opacity: 0.34 }));
        gm.castShadow = false; gm.visible = false; gm.layers.set(NOINK);
        this.gas.push(gm); G.add(gm);
      }
      // spy's map board (blank parchment with trench lines, no labels)
      const SM = this.spyMap; SM.position.set(5.9, 1.55, -1.5); SM.rotation.y = -0.35;
      SM.add(bx(cream, -0.85, -0.6, -0.05, 0.85, 0.6, 0.05));
      for (let i = 0; i < 3; i++) SM.add(bx(earthD, -0.65, -0.32 + i * 0.32, 0.05, 0.6 - i * 0.18, -0.24 + i * 0.32, 0.09));
      SM.add(bx(red, 0.32, 0.22, 0.05, 0.5, 0.4, 0.09));
      G.add(SM);
      R.add(G);
    }
    // ---------- home analogy (smoke alarm) ----------
    {
      const G = this.home;
      G.add(bx(M("homeFloor", "#b98d5f"), -15, -0.3, -7, 15, 0, 9));
      G.add(bx(M("homeWall", "#f2dfc0"), -15, 0, -7.4, 15, 9.5, -6.8));
      G.add(bx(white, -15, 0, -6.85, 15, 0.5, -6.7));
      // window with curtains
      G.add(bx(glassSolid, -9.5, 3.4, -6.85, -4.5, 7.6, -6.72));
      G.add(bx(white, -7.15, 3.4, -6.78, -6.85, 7.6, -6.7));
      G.add(bx(M("curtainRed", "#b54a52"), -10.1, 3.2, -6.7, -9.2, 7.9, -6.55));
      G.add(bx(M("curtainRed2", "#b54a52"), -4.8, 3.2, -6.7, -3.9, 7.9, -6.55));
      // smoke alarm high on wall + blinking light
      const alarm = cyl(white, 0.72, 0.8, 0.34, 0.4, 5.7, -6.55, 22);
      alarm.rotation.x = Math.PI / 2; G.add(alarm);
      const alarmRing = mesh(new THREE.TorusGeometry(0.48, 0.09, 10, 24), M("alarmGrey", "#c9c2b2"), 0.4, 5.7, -6.36);
      G.add(alarmRing);
      this.alarmLight = sph(new THREE.MeshBasicMaterial({ color: "#ff5a4a" }), 0.17, 0.4, 5.7, -6.3);
      this.alarmLight.castShadow = false; G.add(this.alarmLight);
      // kitchen counter + toaster with toast (gentle smoke source)
      G.add(bx(M("counter", "#7d8c9a"), 3.4, 0, -6.6, 8.6, 2.5, -4.4));
      G.add(bx(cream, 3.2, 2.5, -6.8, 8.8, 2.78, -4.2));
      const toaster = new THREE.Group(); toaster.position.set(4.3, 2.78, -5.4);
      toaster.add(bx(steel, -0.95, 0, -0.6, 0.95, 1.05, 0.6));
      toaster.add(bx(M("toast", "#d9a45c"), -0.62, 1.0, -0.14, 0.05, 1.85, 0.14));
      toaster.add(bx(M("toast2", "#c98f45"), 0.18, 1.0, -0.14, 0.78, 1.72, 0.14));
      G.add(toaster);
      for (let i = 0; i < 8; i++) {
        const sm = mesh(new THREE.SphereGeometry(0.34 + ((i * 31) % 10) / 22, 10, 8),
          new THREE.MeshBasicMaterial({ color: "#e8e2d4", transparent: true, opacity: 0.5 }));
        sm.castShadow = false; sm.visible = false; sm.layers.set(NOINK);
        this.smokeWisps.push(sm); G.add(sm);
      }
      // sofa + rug + picture (blank landscape)
      const sofa = new THREE.Group(); sofa.position.set(-6.8, 0, -2.6);
      sofa.add(bx(M("sofa", "#4a7d8c"), -2.9, 0.45, -1.15, 2.9, 1.35, 1.15));
      sofa.add(bx(M("sofa2", "#3e6d7c"), -2.9, 1.35, -1.15, 2.9, 2.7, -0.55));
      sofa.add(bx(M("sofa3", "#558a99"), -3.25, 0.45, -1.15, -2.9, 2.1, 1.15));
      sofa.add(bx(M("sofa4", "#558a99"), 2.9, 0.45, -1.15, 3.25, 2.1, 1.15));
      G.add(sofa);
      const rug = cyl(M("rug", "#b54a52"), 3.6, 3.6, 0.07, 0.4, 0.04, 1.6, 26); rug.scale.z = 0.68; G.add(rug);
      // big friendly phone on counter (text-message analogy, blank screen, no labels)
      const phone=new THREE.Group(); phone.position.set(0.9,2.15,-5.3); phone.rotation.z=-0.08;
      phone.add(bx(black,-0.95,-1.75,-0.12,0.95,1.75,0.12));
      phone.add(bx(M("phoneScreen","#bfe3f2"),-0.78,-1.45,0.12,0.78,1.45,0.18));
      phone.add(bx(white,-0.6,0.75,0.18,0.45,1.18,0.24));
      phone.add(bx(M("phoneBubble","#7fc97f"),-0.25,0.05,0.18,0.62,0.5,0.24));
      phone.add(bx(white,-0.6,-0.65,0.18,0.3,-0.22,0.24));
      phone.add(sph(red,0.17,0.62,1.28,0.24,1,1,0.4));
      G.add(phone);
      G.add(bx(wood, 5.6, 5.0, -6.82, 9.2, 7.6, -6.68));
      G.add(bx(M("pictureSky", "#9fc8e8"), 5.85, 5.25, -6.7, 8.95, 7.35, -6.62));
      G.add(sph(M("pictureSun", "#f4d35e"), 0.45, 8.3, 6.85, -6.58, 1, 1, 0.25));
      R.add(G);
    }
    // ---------- hospital ----------
    {
      const G = this.hospital;
      G.add(bx(M("hospFloor", "#cbbfa6"), -15, -0.3, -7, 15, 0, 9));
      G.add(bx(cream, -15, 0, -7.4, 15, 9, -6.8));
      for (const wx of [-9, 0, 9]) {
        G.add(bx(glassSolid, wx - 1.9, 3.4, -6.85, wx + 1.9, 7.4, -6.72));
        G.add(bx(white, wx - 0.1, 3.4, -6.78, wx + 0.1, 7.4, -6.7));
      }
      G.add(bx(white, 5.2, 7.0, -6.8, 7.4, 8.8, -6.62));
      G.add(bx(red, 6.05, 7.25, -6.66, 6.55, 8.55, -6.58));
      G.add(bx(red, 5.6, 7.65, -6.66, 7.0, 8.15, -6.58));
      for (const bedX of [-3.8, 3.9]) {
        const bed = new THREE.Group(); bed.position.set(bedX, 0, -1.6);
        bed.add(bx(steel, -3.2, 0.75, -1.2, 3.2, 1.05, 1.2));
        bed.add(bx(white, -3.15, 1.05, -1.15, 3.15, 1.4, 1.15));
        bed.add(bx(M("blanketTeal", "#3e7d86"), -0.4, 1.4, -1.22, 3.2, 1.68, 1.22));
        bed.add(bx(white, -3.05, 1.4, -0.9, -1.6, 1.82, 0.9));
        bed.add(bx(steel, -3.35, 0.4, -1.25, -3.15, 2.4, 1.25));
        bed.add(bx(steel, 3.15, 0.4, -1.25, 3.35, 1.9, 1.25));
        G.add(bed);
      }
      G.add(bx(planks, -0.7, 0, -2.4, 0.7, 1.5, -1.1));
      G.add(cyl(glassSolid, 0.34, 0.42, 0.85, 0, 1.95, -1.75, 12));
      R.add(G);
    }
    // ---------- parade street ----------
    {
      const G = this.parade, b = new Batch();
      b.add(quadUp(-55, 55, -45, 28, 36, 24, -0.06), lam("paradeGrass", () => ({ map: grassHD() })));
      b.add(quadUp(-20, 20, -12.5, 8, 16, 8, 0.0), M("street", "#9a8f7a"));
      for (let i = 0; i < 10; i++) {
        const x = -24 + i * 5.3;
        if (Math.abs(x) < 15) continue;
        prop(b, kit, i % 3 ? "tree_oak" : "tree_fat", x, 0, 7.5, 6.5 + (i % 4));
      }
      b.build(G, false);
      const cols = ["#e8d9b8", "#d9b48f", "#c9d4dc", "#e3c2a8", "#d8cfae", "#cbb7a0"];
      for (let i = 0; i < 9; i++) {
        const x = -26 + i * 6.5, h = 6 + ((i * 41) % 4);
        const hg = new THREE.Group(); hg.position.set(x, 0, -13.5);
        hg.add(bx(M("paradeHouse" + (i % 6), cols[i % 6]), -2.9, 0, -2.4, 2.9, h, 2.4));
        const rf = mesh(new THREE.ConeGeometry(4.2, 2.4, 4), lam("paradeRoof" + (i % 2), () => ({ map: roofHD(i % 2 ? "#8f97a8" : "#a34a3a", i % 2 === 1) })), 0, h + 1.2, 0);
        rf.rotation.y = Math.PI / 4; rf.scale.set(1.12, 1, 0.85); hg.add(rf);
        for (const wx of [-1.5, 1.5]) hg.add(bx(glassSolid, wx - 0.55, h * 0.42, 2.4, wx + 0.55, h * 0.42 + 1.5, 2.52));
        hg.add(bx(M("awning" + (i % 3), ["#c0353a", "#2c6aa8", "#3e7d4a"][i % 3]), -2.7, 2.5, 2.4, 2.7, 2.85, 3.7));
        G.add(hg);
      }
      // bunting strings across the street
      const buntCols = ["#c0353a", "#f7f2e4", "#2c4a7c", "#e8b93a"];
      for (const bz of [-6.5, 2.5]) for (let i = 0; i < 22; i++) {
        const bxPos = -15 + i * 1.42, sag = Math.sin((i / 21) * Math.PI) * -0.85;
        const tri = mesh(new THREE.ConeGeometry(0.3, 0.68, 3), M("bunt" + (i % 4), buntCols[i % 4]), bxPos, 8.1 + sag, bz);
        tri.rotation.x = Math.PI; tri.scale.z = 0.18; G.add(tri);
      }
      for (const px of [-15.5, 15.5]) for (const pz of [-6.5, 2.5]) G.add(cyl(steelD, 0.09, 0.11, 8.2, px, 4.1, pz));
      for (let i = 0; i < 36; i++) { // confetti
        const cf = mesh(new THREE.PlaneGeometry(0.34, 0.22),
          new THREE.MeshBasicMaterial({ color: buntCols[i % 4], side: THREE.DoubleSide }));
        cf.castShadow = false; cf.visible = false; cf.layers.set(NOINK);
        this.confetti.push(cf); G.add(cf);
      }
      R.add(G);
    }
    // ---------- museum ----------
    {
      const G = this.museum;
      G.add(bx(M("museumFloor", "#d8cdb4"), -16, -0.3, -8, 16, 0, 10));
      G.add(bx(M("museumWall", "#e8dcc2"), -16, 0, -8.4, 16, 11, -7.7));
      G.add(bx(cream, -16, 9.6, -8.2, 16, 10.3, -7.5));
      for (const cx of [-11, -5.5, 5.5, 11]) {
        G.add(cyl(stone, 0.85, 0.95, 9.6, cx, 4.8, -6.4, 18));
        G.add(bx(stone, cx - 1.15, 9.3, -7.4, cx + 1.15, 9.75, -5.4));
        G.add(bx(stone, cx - 1.15, 0, -7.4, cx + 1.15, 0.55, -5.4));
      }
      // display case with the medal blanket on a stand
      const dc = new THREE.Group(); dc.position.set(0, 0, -2.6);
      dc.add(bx(wood, -3.1, 0, -1.35, 3.1, 1.15, 1.35));
      dc.add(bx(cream, -2.85, 1.15, -1.15, 2.85, 1.38, 1.15));
      const caseGlass = bx(twoTone(new THREE.MeshPhongMaterial({ color: "#cfe8f2", specular: "#ffffff", shininess: 90, transparent: true, opacity: 0.08, side: THREE.DoubleSide }), 0.1), -2.85, 1.38, -1.15, 2.85, 4.6, 1.15);
      caseGlass.castShadow = false; dc.add(caseGlass);
      dc.add(bx(steelD, -2.95, 4.6, -1.25, 2.95, 4.85, 1.25));
      // blanket draped over a low arch stand + medals
      // Cher Ami himself on a perch: grey-blue body, dark head, capsule + cross medal beside
      const mb = sph(M("museumBird", "#7d93a8"), 1.05, -0.25, 2.55, 0, 1.45, 0.92, 0.82); dc.add(mb);
      dc.add(sph(M("museumBirdHead","#3e5a6e"),0.52,1.05,3.15,0,1,0.95,0.9));
      dc.add(sph(M("museumNeck","#3e8c7a"),0.42,0.72,2.82,0,1,0.9,0.85));
      const mbeak=mesh(new THREE.ConeGeometry(0.16,0.55,10),M("museumBeak","#e8b93a"),1.62,3.08,0); mbeak.rotation.z=-Math.PI/2; dc.add(mbeak);
      for(const sz of [-1,1]){ const mw=sph(M("museumWing","#6e8299"),0.72,-0.35,2.72,sz*0.72,1.5,0.75,0.28); mw.rotation.x=sz*0.25; dc.add(mw);
        dc.add(sph(black,0.09,1.28,3.32,sz*0.3)); }
      const mtail=bx(M("museumTail","#5a6e82"),-2.05,2.25,-0.5,-1.15,2.55,0.5); mtail.rotation.z=0.22; dc.add(mtail);
      const mperch=cyl(wood,0.09,0.09,3.6,-0.2,1.72,0); mperch.rotation.z=Math.PI/2; dc.add(mperch);
      dc.add(cyl(red,0.05,0.05,0.55,0.15,1.95,0.28,8)); dc.add(cyl(red,0.05,0.05,0.55,0.15,1.95,-0.28,8));
      const mcap=cyl(gold,0.17,0.17,0.62,1.55,1.95,0.72,12); mcap.rotation.z=Math.PI/2; dc.add(mcap);
      dc.add(bx(M("blanketTrim", "#e8b93a"), -2.0, 1.55, 0.95, 2.0, 1.78, 1.08));
      for (let i = 0; i < 9; i++) {
        const mx = -1.55 + (i % 5) * 0.78, my = 2.0 - Math.floor(i / 5) * 0.55;
        const medal = cyl(i % 3 ? gold : M("medalSilver", "#c9ced4"), 0.21, 0.21, 0.07, mx, my, 1.02, 16);
        medal.rotation.x = Math.PI / 2; dc.add(medal);
        dc.add(bx(M("ribbon" + (i % 3), ["#c0353a", "#2c4a7c", "#3e7d4a"][i % 3]), mx - 0.11, my + 0.18, 0.98, mx + 0.11, my + 0.52, 1.04));
      }
      G.add(dc);
      // side exhibits: helmet + flag case (blank)
      for (const ex of [-8.2, 8.2]) {
        G.add(bx(wood, ex - 1.6, 0, -3.4, ex + 1.6, 1.5, -1.4));
        const cg = bx(glass, ex - 1.45, 1.5, -3.25, ex + 1.45, 3.9, -1.55); cg.castShadow = false; G.add(cg);
      }
      const helmet = sph(oliveD, 0.85, -8.2, 2.35, -2.4, 1.15, 0.62, 1.15); G.add(helmet);
      G.add(cyl(oliveD, 1.05, 1.12, 0.14, -8.2, 2.05, -2.4, 20));
      for (let i = 0; i < 5; i++) G.add(bx(i % 2 ? white : red, 7.15, 2.0 + i * 0.3, -2.42, 9.25, 2.3 + i * 0.3, -2.36));
      G.add(bx(M("flagBlue2", "#2c4a7c"), 7.15, 3.05, -2.44, 8.05, 3.5, -2.34));
      const bench = new THREE.Group(); bench.position.set(0, 0, 2.4); bench.scale.setScalar(0.8);
      bench.add(bx(planks, -3.2, 0.95, -0.7, 3.2, 1.18, 0.7));
      bench.add(bx(steelD, -2.8, 0, -0.55, -2.55, 0.95, 0.55));
      bench.add(bx(steelD, 2.55, 0, -0.55, 2.8, 0.95, 0.55));
      G.add(bench);
      R.add(G);
    }
    // ---------- Cher Ami: homing pigeon hero (3D, oversized cartoon) ----------
    {
      const grey = M("pigeonGrey", "#93a7bc"), greyD = M("pigeonDark", "#66798e");
      const slate = M("pigeonHead", "#3e5a6e"), teal = M("pigeonNeck", "#2e9c7f");
      const purple = M("pigeonNeck2", "#7a5aa8"), creamF = M("pigeonBreast", "#c9d4dc");
      const D = this.dog, B = this.dogBody; D.add(B);
      // body along +x (head +x, tail -x), centre ~y0.95
      B.add(sph(grey, 0.62, 0, 0.95, 0, 1.5, 0.95, 0.85));
      B.add(sph(creamF, 0.5, 0.45, 0.82, 0, 0.95, 0.82, 0.75)); // breast
      for (let i = 0; i < 2; i++) { // dark wing bars hint on body sides
        for (const sz of [1,-1]) { const bar = sph(greyD, 0.3, -0.25 + i*0.42, 1.12, sz*0.5, 0.55, 0.5, 0.22); B.add(bar); }
      }
      // iridescent neck + head
      B.add(sph(teal, 0.42, 0.78, 1.18, 0, 0.95, 1.05, 0.88));
      B.add(sph(purple, 0.34, 0.68, 1.02, 0, 0.9, 0.9, 0.85));
      const H = this.dogHead; H.position.set(1.08, 1.48, 0); B.add(H);
      H.add(sph(slate, 0.4, 0, 0, 0, 1.05, 0.98, 0.9));
      H.add(sph(white, 0.16, 0.34, -0.08, 0, 1.1, 0.7, 0.8)); // cere
      const beak = mesh(new THREE.ConeGeometry(0.14, 0.52, 10), M("beak","#e8a13a"), 0.52, -0.1, 0);
      beak.rotation.z = -Math.PI/2 - 0.12; H.add(beak);
      for (const sz of [-1, 1]) {
        H.add(sph(M("pigeonEye","#e8762a"), 0.115, 0.26, 0.14, sz * 0.27));
        H.add(sph(black, 0.062, 0.33, 0.15, sz * 0.3));
        H.add(sph(white, 0.026, 0.36, 0.2, sz * 0.32));
      }
      // wings: pivots at shoulders, stored in ears[] (flap rotation.x)
      for (const sz of [1, -1]) {
        const wing = new THREE.Group(); wing.position.set(0.18, 1.28, sz * 0.42);
        const w1 = sph(grey, 0.62, -0.28, 0.02, sz * 0.72, 1.35, 0.32, 1.25); wing.add(w1);
        const w2 = sph(greyD, 0.5, -0.62, 0.0, sz * 1.28, 1.25, 0.24, 1.05); wing.add(w2);
        for (let i = 0; i < 3; i++) { const f = sph(i%2?greyD:grey, 0.3, -0.95 - i*0.12, -0.02, sz*(1.05+i*0.34), 1.5, 0.18, 0.55); wing.add(f); }
        const bar = sph(slate, 0.34, -0.3, 0.14, sz*0.78, 0.5, 0.3, 1.5); wing.add(bar);
        B.add(wing); this.ears.push(wing as unknown as THREE.Mesh);
      }
      // tail fan (dogTail pivot)
      const T = this.dogTail; T.position.set(-0.85, 1.02, 0); B.add(T);
      for (let i = -2; i <= 2; i++) {
        const tf = sph(i%2?greyD:grey, 0.34, -0.62, 0.05 + Math.abs(i)*0.02, i*0.24, 1.9, 0.22, 0.62);
        tf.rotation.y = i * 0.16; T.add(tf);
      }
      T.add(sph(slate, 0.3, -1.18, 0.06, 0, 0.7, 0.24, 1.7)); // dark tail band
      // red legs + feet; leg0 (z+) carries the message capsule, dangles when wounded
      const legPos: [number, number][] = [[0.28, 0.3], [0.28, -0.3]];
      legPos.forEach(([lx, lz], i) => {
        const leg = new THREE.Group(); leg.position.set(lx, 0.52, lz);
        leg.add(cyl(red, 0.055, 0.045, 0.52, 0, -0.24, 0, 8));
        for (let toe = -1; toe <= 1; toe++) {
          const tmesh = cyl(red, 0.035, 0.028, 0.34, 0.13, -0.52, toe*0.11, 6);
          tmesh.rotation.z = Math.PI/2 - 0.15; tmesh.rotation.y = -toe*0.45; leg.add(tmesh);
        }
        if (i === 0) {
          // brass message capsule tied to this leg + tiny white note roll
          const cap = cyl(gold, 0.09, 0.09, 0.4, 0.03, -0.3, 0.11, 14);
          cap.rotation.z = Math.PI/2; leg.add(cap);
          leg.add(sph(gold, 0.09, 0.24, -0.3, 0.11));
          leg.add(sph(white, 0.07, -0.18, -0.3, 0.11));
          const tie = mesh(new THREE.TorusGeometry(0.11, 0.028, 8, 16), earthD, 0, -0.3, 0.05);
          tie.rotation.x = Math.PI/2; leg.add(tie);
          this.bandage = cyl(white, 0.085, 0.075, 0.3, 0, -0.18, 0, 10);
          this.bandage.visible = false; leg.add(this.bandage);
        }
        B.add(leg); this.legs.push(leg);
      });
      // Croix de Guerre: bronze cross medal on breast (blanket group = medal, toggled)
      const BL = this.blanket;
      BL.add(bx(M("croixRibbon","#3e7d4a"), 0.86, 0.98, -0.09, 0.94, 1.38, 0.09));
      BL.add(bx(M("croixBronze","#b07a3a"), 0.9, 0.62, -0.07, 1.0, 1.02, 0.07));
      BL.add(bx(M("croixBronze2","#b07a3a"), 0.9, 0.75, -0.24, 1.0, 0.9, 0.24));
      BL.add(sph(gold, 0.09, 0.97, 0.82, 0));
      BL.add(bx(M("croixSide","#b07a3a"), 0.62, 0.66, 0.52, 0.74, 1.02, 0.6));
      BL.add(bx(M("croixSide2","#b07a3a"), 0.5, 0.78, 0.52, 0.86, 0.9, 0.6));
      BL.visible = false; B.add(BL);
      D.traverse((o) => { o.frustumCulled = false; });
      D.scale.setScalar(1.25);
      R.add(D);
    }
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  // Pose Cher Ami: flap 0 folded..1 flying, perch 0 flying..1 standing, dangle = wounded leg hangs, proud = head up
  private poseDog(t: number, x: number, y: number, z: number, yaw: number, flap: number, proud: number, perch: number, dangle = 0, peck = 0) {
    const D = this.dog, B = this.dogBody;
    D.position.set(x, y, z); D.rotation.y = yaw;
    const flying = flap > 0.05;
    const bob = flying ? Math.sin(t * 13) * 0.09 * flap : Math.sin(t * 2.4) * 0.015;
    B.position.y = bob;
    B.rotation.z = perch * 0.38 - flap * 0.06 + peck * Math.sin(t*7)*0.1; // perched upright, flight level
    B.rotation.x = flying ? Math.sin(t * 3.1) * 0.06 * flap : 0; // gentle banking
    const flapA = flying ? Math.sin(t * 13) * 0.72 * flap : 0;
    this.ears.forEach((w, i) => {
      const sz = i === 0 ? 1 : -1;
      // folded: wings swept back/down against body; flying: big flap around x-axis
      w.rotation.x = sz * (flapA - (1 - flap) * 0.12);
      w.rotation.y = (1 - flap) * sz * 0.95;
      w.rotation.z = (1 - flap) * 0.18;
      w.scale.set(1, 1, 0.28 + flap * 0.72);
    });
    this.dogTail.rotation.z = 0.12 + perch * -0.25 + (flying ? Math.sin(t*13+1)*0.06 : 0);
    this.dogTail.rotation.y = flying ? Math.sin(t * 2.6) * 0.12 : 0;
    // legs: tucked in flight, standing when perched; wounded leg dangles loose + swings
    this.legs[0].rotation.z = -flap * 0.9 * (1 - dangle) + dangle * (0.25 + Math.sin(t*5.2)*0.22) + perch * 0.1;
    this.legs[0].rotation.x = dangle * Math.sin(t*4.1)*0.3;
    this.legs[1].rotation.z = -flap * 0.9 + perch * 0.1;
    this.dogHead.rotation.z = proud * 0.22 - perch * 0.15 + (flying ? Math.sin(t*13)*0.04 : Math.sin(t*3.7)*0.06) - peck*0.3;
    this.dogHead.rotation.y = proud * 0.15 + Math.sin(t * 1.9) * 0.1 * (1 - flap);
    this.dogHead.position.y = 1.48 + proud * 0.08 + (flying ? 0 : Math.abs(Math.sin(t*5.5))*0.035);
  }
  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
    }
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;

    // ---- sets per shot ----
    this.camp.visible = id === 2 || id === 11;
    this.ship.visible = false;
    this.trench.visible = id === 3 || id === 4 || id === 5 || id === 6 || id === 7 || id === 12;
    this.home.visible = id === 10;
    this.hospital.visible = id === 13;
    this.parade.visible = id === 1 || id === 8 || id === 9 || id === 15;
    this.museum.visible = id === 14;
    this.flag.rotation.y = Math.sin(t * 1.8) * 0.14;
    this.spyMap.visible = id === 5 || id === 6 || id === 11; // the desperate note board
    if (this.spyMap.visible) this.spyMap.position.y = 1.55 + Math.sin(t * 3) * 0.05;

    // ---- Cher Ami per shot (flap, proud, perch, dangle, peck) ----
    this.dog.visible = id !== 14; // museum: he rests in the case
    this.blanket.visible = id === 1 || id === 13 || id === 15; // Croix de Guerre medal
    if (this.bandage) this.bandage.visible = id === 13;
    const yawTo = (dx: number, dz: number) => -Math.atan2(dz, dx);
    if (id === 1) { // hook: golden flight toward camera, capsule leg dangling gently
      const u = smooth(tau / 4.2);
      this.poseDog(t, -2.6 + 4.6*u, 2.45 + Math.sin(u*Math.PI)*0.4, -1.3, yawTo(1, 0.55), 1, 0.6, 0, 0.75);
    } else if (id === 2) { // perched on coop perch, proud, troops below
      this.poseDog(t, 0.2, 0.35, 0.9, yawTo(0.65, 1), 0, 0.7, 1, 0, tau > 7.2 ? 0.4 : 0);
      this.dog.position.x += Math.sin(t*0.9)*0.5;
    } else if (id === 3) { // in the ravine with trapped troops, alert perch on crate-height
      this.poseDog(t, 0.2, 0.55, 0.7, yawTo(0.5, 1), 0, 0.3, 1);
    } else if (id === 4) { // artillery distant: startled flutter, settles
      const fl = Math.max(0, Math.sin((tau-13.87)*2.2)) * (tau < 16.5 ? 0.8 : 0.15);
      this.poseDog(t, 0.2, 0.55 + fl*0.35, 0.7, yawTo(0.4, 1), fl, 0, 1 - fl*0.7);
    } else if (id === 5) { // beside Whittlesey writing the note
      this.poseDog(t, -0.9, 0.55, 0.9, yawTo(0.9, 0.7), 0, 0.45, 1, 0, 0.35);
    } else if (id === 6) { // capsule tied: proud, leg presented, small hop
      const hop = Math.sin(smooth((tau-25.6)/0.8)*Math.PI)*0.4;
      this.poseDog(t, 0.1, 0.55 + hop, 0.9, yawTo(0.75, 0.85), hop > 0.1 ? 0.7 : 0, 0.9, hop > 0.1 ? 0.3 : 1);
    } else if (id === 7) { // rise through trees, shot (gentle dip, feather puff in cast fx), climb again
      const rise = smooth((tau-27.07)/1.9); // up
      const dip = smooth((tau-29.16)/0.45) * (1 - smooth((tau-29.9)/0.9)); // fall then recover
      const climb = smooth((tau-29.9)/2.0);
      const x = -3.2 + 4.6*Math.max(rise, climb*0.9);
      const y = 0.7 + rise*2.6 - dip*1.9 + climb*1.1;
      this.poseDog(t, x, y, 0.4, yawTo(1, 0.45), dip > 0.6 ? 0.25 : 1, 0.4, 0, smooth((tau-29.16)/0.5));
      this.dogBody.rotation.x += dip * 0.5;
    } else if (id === 8) { // luckily/unluckily: golden flight, capsule leg dangling (no graphic detail)
      const u = (tau - 32.0) / 5.37;
      this.poseDog(t, -3.2 + 6.4*u, 2.7 + Math.sin(u*Math.PI*2)*0.3, -1.3, yawTo(1, 0.5), 1, 0.5, 0, 1);
    } else if (id === 9) { // 25 miles home, golden, steady strong flight
      const u = (tau - 37.37) / 3.37;
      this.poseDog(t, -4.2 + 8.4*u, 2.8 + Math.sin(u*Math.PI)*0.35, -1.4, yawTo(1, 0.42), 1, 0.75, 0, 0.9);
    } else if (id === 10) { // text message with wings: happy circles over the rug
      const a = (tau - 40.73) * 1.7;
      this.poseDog(t, Math.cos(a)*1.7, 2.65 + Math.sin(a*2)*0.25, 0.7 + Math.sin(a)*0.9, yawTo(-Math.sin(a), Math.cos(a)*0.5), 1, 0.5, 0, 0.25);
    } else if (id === 11) { // HQ: lands at coop, note found, relief
      const land = smooth((tau-45.53)/1.6);
      this.poseDog(t, -0.5 - 2.7*land, 3.0 - 1.5*land, -0.8 - 2.95*land, yawTo(-0.4, 0.9), 1-land, 0.8, land, 0.7*(1-land*0.5));
    } else if (id === 12) { // men walk out; Cher Ami flies a golden circle above
      const a = (tau - 48.97) * 1.25;
      this.poseDog(t, Math.cos(a)*1.6, 2.95 + Math.sin(a*2)*0.2, -1.6 + Math.sin(a)*0.8, yawTo(-Math.sin(a), Math.cos(a)*0.45), 1, 0.8, 0, 0.55);
    } else if (id === 13) { // medics, bandaged leg, Croix de Guerre, proud perch golden
      this.poseDog(t, 0.1, 0.75, 0.9, yawTo(0.55, 1), 0, 1, 1, 0.15);
    } else if (id === 15) { // golden callback: smallest messenger, biggest message
      const u = smooth((tau-60.0)/4.76);
      this.poseDog(t, -3.0 + 5.6*u, 2.5 + Math.sin(u*Math.PI)*0.45, -1.3, yawTo(1, 0.55), 1, 1, 0, 0.6);
    }

    // ---- gentle effects ----
    this.gas.forEach((gm, i) => {
      gm.visible = id === 4 || id === 7; // distant shell dust / feather-soft puffs
      if (!gm.visible) return;
      const cyc = ((t * 0.07 + i / 10) % 1);
      gm.position.set(-16 + cyc * 32, 1.15 + Math.sin(i * 2.4 + t * 0.7) * 0.35, -7.5 + ((i * 37) % 5));
      gm.scale.set(1.7, 0.55, 1);
      (gm.material as THREE.MeshBasicMaterial).opacity = 0.3 * Math.sin(cyc * Math.PI);
    });
    this.smokeWisps.forEach((sm, i) => {
      sm.visible = id === 10;
      if (!sm.visible) return;
      const cyc = ((t * 0.32 + i / 8) % 1);
      sm.position.set(4.3 + Math.sin(i * 2.1 + t * 2) * 0.35 * cyc, 4.6 + cyc * 1.6, -5.4);
      const sc2 = 0.6 + cyc * 1.5; sm.scale.set(sc2, sc2 * 0.8, sc2);
      (sm.material as THREE.MeshBasicMaterial).opacity = 0.48 * (1 - cyc);
    });
    if (this.alarmLight) {
      const on = id === 10 && Math.sin(t * 9) > -0.2;
      (this.alarmLight.material as THREE.MeshBasicMaterial).color.set(on ? "#ff4030" : "#8c2f28");
      this.alarmLight.scale.setScalar(on ? 1.5 : 1);
    }
    this.confetti.forEach((cf, i) => {
      cf.visible = id === 1 || id === 12 || id === 15;
      if (!cf.visible) return;
      const cyc = ((t * 0.16 + i / 36) % 1);
      cf.position.set(-9 + ((i * 61) % 180) / 10, 7.2 - cyc * 7.0, -3 + ((i * 37) % 70) / 10);
      cf.rotation.set(t * (2 + (i % 5)), t * 3 + i, i);
    });

    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right }, 0);
    splashFx(tau, st); sparkFx(tau, st, 0);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
