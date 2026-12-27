/* Pomlo 柚子舞台：柚子切面＝選單，手臂把選到的那一瓣夾到盤子上。
   整段動作是時間 t 的純函式 pose(t)：往前播＝夾過來，倒著播＝放回去，任何時候都能中斷反轉。
   畫面沒有變化時不重畫（render on demand）。 */
import {
  ACESFilmicToneMapping, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, CircleGeometry, Color, CylinderGeometry,
  DirectionalLight, Fog, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PCFShadowMap,
  PerspectiveCamera, PlaneGeometry, PMREMGenerator, Raycaster, RepeatWrapping, Scene, SphereGeometry, SpotLight, SRGBColorSpace,
  TextureLoader, TubeGeometry, Vector2, Vector3, WebGLRenderer
} from 'three';
import { slimShadow } from './slim.js';
import { loadArm } from './irb.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const N = 8, W = Math.PI * 2 / N, R = 1.6, H = .74, STAND = .78, TOP = STAND + H;
const PICK = -.16;                      // 夾取站角度（世界座標，繞 y）
const GRIP_R = 1.12;                    // 夾在離中心多遠
const BASE = new Vector3(3.0, 0, -2.15), PLATE = new Vector3(4.15, 0, 1.35), PLATE_Y = .13;
const FORK = [-.82, 1.51, .95];     // 叉子相對盤心的位置與角度：沿盤緣斜放，點開後也看得到
const K = 5.4, A1 = .33 * K, A2 = .345 * K, A3 = Math.hypot(.34, .04) * K, BEND = Math.atan2(.04, .34), TOOL = 1.18;   // GP8 的尺寸（公尺）乘上場景比例
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * x * (x * (x * 6 - 15) + 10); };
const polar = (r, a, y) => new Vector3(r * Math.cos(a), y, -r * Math.sin(a));
const bez = (a, b, c, d, t, o) => { const u = 1 - t; return o.set(0, 0, 0).addScaledVector(a, u * u * u).addScaledVector(b, 3 * u * u * t).addScaledVector(c, 3 * u * t * t).addScaledVector(d, t * t * t); };

const THEME = {
  dark: { bg: '#0c0f0b', floor: '#0d130c', key: 62, rim: 60, fill: .75, env: .3, glow: .95, exp: 1.02, table: .55 },
  light: { bg: '#d3dac5', floor: '#bcc6a9', key: 100, rim: 30, fill: 1.0, env: .62, glow: .5, exp: 1.0, table: .8 }
};

/* 商標：用原廠標誌檔，改成白色貼在前臂兩側 */
async function logoTex() {
  const i = new Image(1136, 173); i.src = 'img/pomlo/brand/logo-yaskawa.svg'; await i.decode(); const c = document.createElement('canvas'); c.width = 1136; c.height = 173; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 1136, 173); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#f4f6f8'; x.fillRect(0, 0, 1136, 173);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

/* ---------- 幾何 ---------- */
function gridGeo(nu, nv, fn) {          // fn(u,v) → [x,y,z,tu,tv]
  const P = new Float32Array((nu + 1) * (nv + 1) * 3), T = new Float32Array((nu + 1) * (nv + 1) * 2), I = [];
  for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) {
    const p = fn(i / nu, j / nv); P.set(p.slice(0, 3), k * 3); T.set(p.slice(3), k * 2);
    if (i < nu && j < nv) { const a = k, b = k + 1, c = k + nu + 1, d = c + 1; I.push(a, b, d, a, d, c); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('uv', new BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const rimR = y => R * (Math.sqrt(1 - (y / (H * 1.32)) ** 2));       // 果皮鼓起來的弧度，y 從 -H/2 到 H/2
const RT = rimR(H / 2), GAP = .011, BEV = .028;
function wedge(k) {                     // 以自身中心角 0 建立；貼圖座標用實際角度，每瓣各自不同
  const r0 = .03, a = k * W;
  const cap = s => gridGeo(26, 44, (u, v) => {
    const r = lerp(r0, RT, v), half = Math.max(.0005, W / 2 - Math.asin(clamp(GAP / r, 0, .9))), sgn = u * 2 - 1;
    const th = half * Math.sign(sgn) * (1 - (1 - Math.abs(sgn)) ** 1.35), d = r * Math.sin(half - Math.abs(th));
    const e = clamp(1 - d / BEV), f = clamp(1 - (RT - r) / .03);
    const seg = ss(0, .12, d - .03) * ss(.14, .3, r / R) * ss(.84, .7, r / R);
    let y = H / 2 + .02 * seg - .006 * ss(.8, .9, r / R); y -= BEV * (1 - Math.sqrt(1 - e * e)) + .02 * (1 - Math.sqrt(1 - f * f));
    const x = r * Math.cos(th), z = -r * Math.sin(th), R2 = r / RT / 1.02 * .5;
    return [x, y * s, z, .5 + R2 * Math.cos(th * s + a), .5 + R2 * Math.sin(th * s + a)];
  });
  const flip = g => { const i = g.index.array; for (let q = 0; q < i.length; q += 3) { const t = i[q]; i[q] = i[q + 1]; i[q + 1] = t; } g.computeVertexNormals(); return g; };
  const top = flip(cap(1)), bot = cap(-1);
  const sideF = s => gridGeo(30, 10, (u, v) => {
    const y = lerp(-H / 2 + BEV * .9, H / 2 - BEV * .9, v), r = lerp(r0, rimR(y), u), th = s * (W / 2 - Math.asin(clamp(GAP / r, 0, .9)));
    return [r * Math.cos(th), y, -r * Math.sin(th), r / R, v];
  });
  const s1 = flip(sideF(1)), s2 = sideF(-1);
  const rind = gridGeo(18, 12, (u, v) => {
    const y = lerp(-H / 2 + .012, H / 2 - .012, v), r = rimR(y) + .002, th = lerp(-1, 1, u) * (W / 2 - GAP / R);
    return [r * Math.cos(th), y, -r * Math.sin(th), (th + a) * 1.55, v * .72];
  });
  return { top, bot, s1, s2, rind };
}
const lathe = (pts, n = 72) => new LatheGeometry(pts.map(p => new Vector2(p[0], p[1])), n);
function puck(r, h, b = .05) {          // 圓角圓柱，沿 y，中心在原點
  const p = [[0, -h / 2]]; for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; p.push([r - b + b * Math.sin(a), -h / 2 + b - b * Math.cos(a)]); }
  for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; p.push([r - b + b * Math.cos(a), h / 2 - b + b * Math.sin(a)]); } p.push([0, h / 2]);
  return lathe(p, 56);
}

export async function createStage(canvas, opt) {
  const small = Math.min(innerWidth, innerHeight) < 640, coarse = matchMedia('(pointer:coarse)').matches;
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping; renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  let dpr = Math.min(devicePixelRatio || 1, coarse ? 1.75 : 2);
  const scene = new Scene(), cam = new PerspectiveCamera(26, 1, .5, 60);

  /* ---------- 環境光：自己搭的柔光箱，不下載 HDR ---------- */
  function buildEnv() {
    const s = new Scene(), box = (x, y, z, w, h, c, i) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(i) })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    s.background = new Color('#1a1d18');
    box(-5, 6, -4, 7, 4, '#fff6e2', 9); box(7, 4, 2, 2, 7, '#f1f7ff', 5); box(-7, 2, 5, 1.2, 6, '#fff', 3); box(0, 9, 3, 5, 2, '#fff', 4); box(2, 3, -9, 9, 1, '#e4f2b0', 4);
    const g = new PMREMGenerator(renderer), t = g.fromScene(s, .03).texture; g.dispose(); return t;
  }
  scene.environment = buildEnv();

  /* ---------- 貼圖 ---------- */
  const base = opt.assets, L = new TextureLoader(), big = Math.max(innerWidth, innerHeight) * dpr > 2400, sz = small || !big || renderer.capabilities.maxTextureSize < 4096 ? 1024 : 2048;   // 大貼圖只給大螢幕，一般螢幕看不出差別
  const tex = async (n, srgb, rep) => { const t = await L.loadAsync(base + n); if (srgb) t.colorSpace = SRGBColorSpace; if (rep) t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t; };
  const [parts, brand, dc, dd, sc, sd, rc, rd] = await Promise.all([loadArm(base + '../gp8.bin.gz'), logoTex(), tex(`disc-${sz}.webp`, 1), tex(`disc-d-${sz}.webp`), tex('side.webp', 1), tex('side-d.webp'), tex('rind.webp', 1, 1), tex('rind-d.webp', 0, 1)]);

  /* 果肉材質：濕潤高光＋透光。data 圖 R=高低、G=果肉遮罩 */
  const uni = { uGlow: { value: .6 } };
  function flesh(map, data, bump) {
    const m = new MeshPhysicalMaterial({ map, bumpMap: data, bumpScale: bump, roughness: 1, clearcoat: 0, envMapIntensity: 1 });
    const own = { uLit: { value: 1 }, uSeen: { value: 0 } }; m.userData.u = own;
    m.onBeforeCompile = s => {
      s.uniforms.uGlow = uni.uGlow; s.uniforms.uLit = own.uLit; s.uniforms.uSeen = own.uSeen;
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow,uLit,uSeen;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          { float g=dot(diffuseColor.rgb,vec3(.3,.5,.2)); vec3 ruby=mix(vec3(.34,.018,.035),vec3(.98,.46,.38),smoothstep(.22,.86,g));
            diffuseColor.rgb=mix(diffuseColor.rgb,ruby,uSeen*texture2D(bumpMap,vBumpMapUv).g); }`)
        .replace('#include <roughnessmap_fragment>', 'vec2 pd=texture2D(bumpMap,vBumpMapUv).rg; float roughnessFactor=mix(.82,mix(.42,.2,pd.r),pd.g);')
        .replace('#include <emissivemap_fragment>', `{
          vec3 V=normalize(vViewPosition); float nv=clamp(dot(normal,V),0.,1.);
          float thin=mix(1.25,.72,pd.r)*(.72+.5*pow(1.-nv,1.5));
          vec3 c=diffuseColor.rgb; vec3 sat=c*c*vec3(1.2,.98,.7);
          totalEmissiveRadiance+=mix(c*vec3(.3,.285,.225),sat*thin,pd.g)*uGlow*uLit*(1.-.42*uSeen); }`);
    };
    return m;
  }
  const rindMat = new MeshPhysicalMaterial({ map: rc, bumpMap: rd, bumpScale: 1.6, roughness: .46, clearcoat: .35, clearcoatRoughness: .38 });

  /* ---------- 柚子 ---------- */
  const fruit = new Group(); scene.add(fruit); fruit.position.y = STAND + H / 2;
  const wedges = [];
  for (let k = 0; k < N; k++) {
    const g = new Group(), geo = wedge(k), top = flesh(dc, dd, 2.2), side = flesh(sc, sd, 2.4), add = (ge, m) => { const o = new Mesh(ge, m); o.castShadow = o.receiveShadow = true; o.userData.k = k; g.add(o); };
    add(geo.top, top); add(geo.bot, top); add(geo.s1, side); add(geo.s2, side); add(geo.rind, rindMat);
    g.userData = { a: k * W, lift: 0, lit: 1, red: opt.seen(k) ? 1 : 0, mats: [top, side] }; g.rotation.y = k * W; fruit.add(g); wedges.push(g);
  }

  /* ---------- 蛋糕架、盤子、桌面 ---------- */
  const stone = new MeshPhysicalMaterial({ color: '#20251d', roughness: .34, clearcoat: .5, clearcoatRoughness: .25 });
  const stand = new Mesh(lathe([[0, 0], [.98, 0], [1.02, .02], [1.0, .06], [.5, .1], [.27, .18], [.2, .34], [.22, .5], [.42, .6], [1.2, .645], [1.86, .67], [1.92, .7], [1.92, .74], [1.89, .765], [1.84, .772], [0, .772]], 96), stone);
  /* 餐具專用的反光環境：亮帶和暗帶交錯，金屬與釉面才有層次 */
  const tableEnv = () => {
    const e = new Scene(), box = (x, y, z, w, h, c, i) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(i) })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
    e.background = new Color('#23271f');
    box(-6, 6, -5, 6, 3.2, '#fff4de', 7); box(-2.2, 8, 1.5, 1.1, 7, '#fffaf0', 5); box(3.5, 7, -3, 1.4, 6, '#f3f8ff', 5); box(8, 3, 1, 1.6, 4, '#eaf3ff', 4); box(0, 3.4, -9, 12, 1.3, '#f6f3e4', 2.6); box(-8, 2.2, 4, 1, 3, '#fff', 2.6); box(0, -4, 0, 14, 14, '#0b0d0a', 1);
    const g = new PMREMGenerator(renderer), t = g.fromScene(e, .012).texture; g.dispose(); return t;
  };
  /* 手作陶盤：釉色、鐵斑、鐵邊與釉面起伏都用畫布畫，不多下載檔案 */
  const PR = 1.5, glaze = (() => {
    const n = small ? 768 : big ? 1536 : 1024, mk = () => { const c = document.createElement('canvas'); c.width = c.height = n; return c; }, col = mk(), bmp = mk(), a = col.getContext('2d'), b = bmp.getContext('2d'), h = n / 2, px = r => r / PR * h * .985;
    let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, blob = (c, x, y, r, k, o) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${k},${o})`); g.addColorStop(1, `rgba(${k},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
    a.fillStyle = '#dcd9cc'; a.fillRect(0, 0, n, n); b.fillStyle = '#808080'; b.fillRect(0, 0, n, n);
    for (let i = 0; i < 150; i++) blob(a, rnd() * n, rnd() * n, (.05 + rnd() * .13) * n, i % 3 ? '238,236,226' : '186,186,166', .1);
    for (let i = 0; i < 420; i++) blob(b, rnd() * n, rnd() * n, (.02 + rnd() * .06) * n, i % 2 ? '255,255,255' : '0,0,0', .07);
    b.lineWidth = n * .006; for (let r = .1; r < 1.45; r += .052 + rnd() * .02) { b.strokeStyle = `rgba(${rnd() > .5 ? '255,255,255' : '0,0,0'},.05)`; b.beginPath(); b.arc(h, h, px(r), 0, 7); b.stroke(); }   // 拉坯留下的淺淺圈紋
    { const g = a.createRadialGradient(h, h, px(.8), h, h, px(1.16)); g.addColorStop(0, 'rgba(150,150,124,0)'); g.addColorStop(.55, 'rgba(150,150,124,.26)'); g.addColorStop(1, 'rgba(150,150,124,0)'); a.fillStyle = g; a.fillRect(0, 0, n, n); }   // 釉料積在轉折處，顏色深一點
    for (let i = 0; i < 620; i++) { const r = (rnd() ** 3 * 1.5 + .45) * n / 1536, x = rnd() * n, y = rnd() * n; a.fillStyle = `rgba(${rnd() > .4 ? '92,66,42' : '58,52,40'},${.2 + rnd() * .5})`; a.beginPath(); a.arc(x, y, r, 0, 7); a.fill(); }
    const g = 900; for (let i = 0; i < g; i++) { const t = i / g * Math.PI * 2, w = .046 + .009 * Math.sin(t * 5 + 1) + .006 * Math.sin(t * 13) + .004 * Math.sin(t * 31 + 2); for (const [o, k, al] of [[w * 1.8, '156,112,70', .22], [w, '116,74,42', .75], [w * .5, '70,42,24', .85]]) { a.strokeStyle = `rgba(${k},${al})`; a.lineWidth = px(o); a.beginPath(); a.arc(h, h, px(PR - o / 2 + .012), t, t + Math.PI * 2 / g * 3); a.stroke(); } }
    const t = [new CanvasTexture(col), new CanvasTexture(bmp)]; t[0].colorSpace = SRGBColorSpace; t.forEach(x => { x.anisotropy = 8; }); return t;
  })();
  const china = new MeshPhysicalMaterial({ map: glaze[0], bumpMap: glaze[1], bumpScale: 1.1, roughness: .42, clearcoat: .85, clearcoatRoughness: .13, envMap: tableEnv() });
  const plate = (() => {      // 盤心平、肩部微微揚起、寬盤緣、圓潤的厚邊，底下有圈足
    const top = r => .085 + .07 * ss(.94, 1.2, r) + .078 * ss(1.0, 1.72, r) * 1.6, p = [], E = PR - .03, y = top(E) - .03;
    p.push([0, .03]); for (const q of [[.7, .03], [.73, .004], [.8, 0], [.84, .006], [.87, .04], [1.0, .05]]) p.push(q);
    for (let i = 1; i < 14; i++) { const r = lerp(1.0, E, i / 14); p.push([r, lerp(.05, y - .03, ss(0, 1, i / 14) * .5 + i / 28)]); }
    for (let i = 0; i <= 14; i++) { const a = -Math.PI / 2 + i / 14 * Math.PI; p.push([E + Math.cos(a) * .03, y + Math.sin(a) * .03]); }
    for (let i = 1; i <= 40; i++) { const r = lerp(E, 0, i / 40); p.push([r, top(r)]); }
    const g = lathe(p, small ? 96 : 160), P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), k = Math.min(1, (PR - .014) / (Math.hypot(x, z) || 1)) / PR * .4925; U.setXY(i, .5 + x * k, .5 - z * k); }
    return new Mesh(g, china);
  })();
  plate.position.copy(PLATE);
  for (const o of [stand, plate]) { o.castShadow = o.receiveShadow = true; scene.add(o); }
  // 甜點叉：靜物的一點生活感
  const steel = new MeshStandardMaterial({ color: '#cfd3cc', metalness: 1, roughness: .24 });
  /* 四齒餐叉：握柄、頸、叉頭、叉齒都照真的比例，沿長度掃出圓潤的斷面 */
  const hair = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#8a8a8a'; x.fillRect(0, 0, 256, 512); for (let i = 0; i < 900; i++) { const v = i * 7919 % 256; x.fillStyle = `rgba(${v},${v},${v},.16)`; x.fillRect(i * 131 % 256, i * 317 % 512, .8, 60 + i * 53 % 260); } const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(3, 1); t.anisotropy = 8; return t; })();
  const cutlery = new MeshPhysicalMaterial({ color: '#dcdcd6', metalness: 1, roughness: .34, roughnessMap: hair, clearcoat: .35, clearcoatRoughness: .06, envMap: china.envMap }), fork = new Group();
  {
    const curve = pts => { const c = new CatmullRomCurve3(pts.map(p => new Vector3(p[0], p[1], 0)), false, 'centripetal').getPoints(240); return z => { let a = 0, b = 240; while (b - a > 1) { const m = (a + b) >> 1; if (c[m].x > z) b = m; else a = m; } return lerp(c[a].y, c[b].y, clamp((z - c[a].x) / (c[b].x - c[a].x || 1))); }; };
    const mid = curve([[-1.1, .135], [-.92, .075], [-.72, .04], [-.55, .05], [-.38, .115], [-.2, .15], [.2, .135], [.65, .085], [1.1, .036]]);     // 側面弧線
    const wide = curve([[-.692, .152], [-.62, .16], [-.53, .156], [-.43, .115], [-.32, .062], [-.2, .044], [.0, .044], [.35, .062], [.75, .096], [.98, .112], [1.1, .1]]);
    const thick = curve([[-1.1, .012], [-.8, .017], [-.45, .022], [-.25, .036], [0, .034], [.6, .024], [1.1, .018]]);
    const cup = (x, z) => ss(-.3, -.6, z) * x * x * 1.7;                                                                                        // 叉頭微微內凹
    const box = z => lerp(.8, .16, ss(-.4, -.58, z) * ss(-.84, -.68, z));      // 齒根一帶斷面變方，叉頭和叉齒才接得平
    const sweep = (z0, z1, cx, half, nz, tip0, tip1) => gridGeo(28, nz, (u, v) => {
      const z = lerp(z0, z1, nz === 70 ? v : 1 - (1 - v) ** 1.7), a = -Math.PI / 2 + u * Math.PI * 2, d0 = tip0 ? (z - z0) / tip0 : 1, d1 = tip1 ? (z1 - z) / tip1 : 1, e = Math.sqrt(1 - (1 - clamp(d0)) ** 2) * Math.sqrt(1 - (1 - clamp(d1)) ** 2), sink = nz === 70 ? .002 * ss(-.71, -.685, z) : 0, n = 2 / box(z), X = Math.cos(a), Y = Math.sign(Math.sin(a)) * Math.max(0, 1 - Math.abs(X) ** n) ** (1 / n);
      const x = cx(z) + half(z) * e * X, y = mid(z) + cup(x, z) + (thick(z) - sink) * Math.max(.12, Math.sqrt(e)) * Y;
      return [x, y, z, u, v * 2];
    });
    const add = g => { const m = new Mesh(g, cutlery); { const N = g.attributes.normal, w = 29, n = new Vector3(); for (let r = 0; r * w < N.count; r++) { const p = r * w, z = p + 28; n.set(N.getX(p) + N.getX(z), N.getY(p) + N.getY(z), N.getZ(p) + N.getZ(z)).normalize(); N.setXYZ(p, n.x, n.y, n.z); N.setXYZ(z, n.x, n.y, n.z); } } m.castShadow = true; fork.add(m); };
    add(sweep(-.69, 1.1, () => 0, wide, 150, 0, .1));
    for (const k of [-1.5, -.5, .5, 1.5]) add(sweep(-1.1, -.55, z => k * lerp(.074, .079, ss(-.62, -1.05, z)), z => lerp(lerp(.0125, .0235, clamp((z + 1.1) / .3)), .04, ss(-.78, -.69, z)), 70, .045, 0));   // 齒根變寬相接，齒縫底部自然成圓弧
    fork.position.set(PLATE.x + FORK[0], 0, PLATE.z + FORK[1]); fork.rotation.y = FORK[2]; scene.add(fork);
  }
  /* 貼地的柔和接觸陰影，東西才坐得住 */
  const contact = (w, h, draw) => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); draw(x); const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.y = .004; m.renderOrder = 1; return m; };
  { const p = contact(3.7, 3.7, x => { const g = x.createRadialGradient(128, 128, 40, 128, 128, 124); g.addColorStop(0, 'rgba(0,0,0,.8)'); g.addColorStop(.45, 'rgba(0,0,0,.6)'); g.addColorStop(.75, 'rgba(0,0,0,.2)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }); p.position.x = PLATE.x; p.position.z = PLATE.z; scene.add(p);
    const f = contact(.7, 2.6, x => { x.filter = 'blur(9px)'; x.fillStyle = 'rgba(0,0,0,.55)'; x.beginPath(); x.ellipse(128, 66, 52, 34, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(128, 208, 32, 36, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(114, 66, 28, 140); }); const g = new Group(); g.add(f); g.position.copy(fork.position); g.rotation.y = fork.rotation.y; scene.add(g); }
  const floorMat = new MeshStandardMaterial({ roughness: .62, metalness: 0, dithering: true }), floor = new Mesh(new CircleGeometry(40, 48), floorMat); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  // 升降台：把選到的那瓣頂起來，夾爪才夾得到兩側
  const lifter = new Group(); { const p = new Mesh(new CylinderGeometry(.27, .27, .03, 40), steel), r = new Mesh(new CylinderGeometry(.05, .05, .8, 20), steel); r.position.y = -.4; lifter.add(p, r); p.castShadow = r.castShadow = true; }
  scene.add(lifter);

  /* ---------- 手臂：YASKAWA GP8，解析 IK ---------- */
  // YASKAWA MOTOMAN GP8：外型、關節與限位照真機，模型由 gp8.py 壓成 assets/gp8.bin.gz；夾爪是自己的
  const paint = new MeshPhysicalMaterial({ color: '#1557d0', roughness: .36, clearcoat: .6, clearcoatRoughness: .22 }), alu = new MeshStandardMaterial({ color: '#b9bdc2', roughness: .32, metalness: .85 }), dark = new MeshPhysicalMaterial({ color: '#4a4f52', roughness: .4, clearcoat: .3 }), pad = new MeshStandardMaterial({ color: '#8fae2c', roughness: .85 });
  const M = (g, m, p) => { const o = new Mesh(g, m); o.castShadow = o.receiveShadow = true; p && p.add(o); return o; };
  const arm = new Group(); arm.position.copy(BASE); scene.add(arm);
  const sign = new MeshStandardMaterial({ map: brand, transparent: true, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const joint = (par, name, x, y) => { const g = new Group(), m = new Group(); g.position.set(x * K, y * K, 0); m.rotation.x = -Math.PI / 2; m.scale.setScalar(K); g.add(m); par.add(g); for (const [k, geo] of parts[name]) M(geo, k ? alu : paint, m); return g; };   // 模型 Z 朝上，轉成 Y 朝上、X 朝前
  joint(arm, 'base_link', 0, 0); const J1 = joint(arm, 'link_1_s', 0, .33), J2 = joint(J1, 'link_2_l', .04, 0), J3 = joint(J2, 'link_3_u', 0, .345), J4 = joint(J3, 'link_4_r', .34, .04), J5 = joint(J4, 'link_5_b', 0, 0), J6 = new Group(); J5.add(J6);
  for (const [side, geo] of parts.logo) { const p = geo.attributes.position, uv = new Float32Array(p.count * 2); geo.computeBoundingBox(); const { min, max } = geo.boundingBox; for (let i = 0; i < p.count; i++) { const u = (p.getX(i) - min.x) / (max.x - min.x); uv[i * 2] = side > 0 ? 1 - u : u; uv[i * 2 + 1] = (p.getZ(i) - min.z) / (max.z - min.z); } geo.setAttribute('uv', new BufferAttribute(uv, 2)); J4.children[0].add(new Mesh(geo, sign)); }
  J6.rotation.order = 'ZYX'; J6.rotation.z = -Math.PI / 2;   // J6 的 +y 指向工具端
  for (const [, geo] of parts.link_6_t) { const g = geo.clone().rotateX(-Math.PI / 2).rotateZ(Math.PI / 2); M(g, alu, J6).scale.setScalar(K); }
  { const c = M(new CylinderGeometry(.165, .165, .16, 48), alu, J6); c.position.y = .54; const b = M(new RoundedBoxGeometry(.3, .2, 1.16, 5, .06), dark, J6); b.position.y = .71;
    const cmr = M(new RoundedBoxGeometry(.16, .24, .22, 4, .03), dark, J6); cmr.position.set(.25, .62, 0); const l = M(new CylinderGeometry(.065, .065, .03, 28), new MeshPhysicalMaterial({ color: '#0a0d12', roughness: .05, clearcoat: 1 }), J6); l.position.set(.25, .75, 0); }
  const fingers = [-1, 1].map(s => { const g = new Group(); J6.add(g); const a = M(new RoundedBoxGeometry(.17, .16, .13, 4, .03), alu, g); a.position.y = .84; const f = new Group(); f.position.y = .87; f.rotation.y = s * W / 2; g.add(f);
    const b = M(new RoundedBoxGeometry(.15, .42, .05, 4, .02), alu, f); b.position.set(0, .16, s * .035); const p = M(new RoundedBoxGeometry(.19, .24, .026, 3, .012), pad, f); p.position.set(0, .26, 0); g.userData.s = s; return g; });

  /* 腕心在世界的 (x,y,z)，工具朝下，yaw 為夾爪方向。q 留著給檢查用：各軸角度（度），正負照真機 */
  const q = [0, 0, 0, 0, 0, 0];
  const setArm = (p, yaw, open) => {
    const dx = p.x - BASE.x, dz = p.z - BASE.z, r = Math.hypot(dx, dz) - .04 * K, q1 = Math.atan2(-dz, dx), y = p.y + TOOL - A1;
    const D = clamp(Math.hypot(r, y), .6, A2 + A3 - .02), el = Math.atan2(y, r), ca = clamp((A2 * A2 + D * D - A3 * A3) / (2 * A2 * D), -1, 1), a = el + Math.acos(ca);
    const f = Math.atan2(y - A2 * Math.sin(a), r - A2 * Math.cos(a)) - BEND;      // 前臂抬起的角度
    J1.rotation.y = q1; J2.rotation.z = a - Math.PI / 2; J3.rotation.z = f - a + Math.PI / 2; J5.rotation.z = -Math.PI / 2 - f;
    J6.rotation.y = -(yaw - q1);        // 工具軸朝下，方向相反
    [q1, -J2.rotation.z, J3.rotation.z, 0, J5.rotation.z, J6.rotation.y].forEach((v, i) => { q[i] = v * 180 / Math.PI; });
    for (const f of fingers) f.position.z = f.userData.s * open;
  };

  /* ---------- 燈光 ---------- */
  const key = new SpotLight('#fff6e6', 90, 0, .52, .75, 1.6); key.position.set(-4.2, 8.2, -4.6); key.target.position.set(1.6, .6, .2); key.castShadow = true;
  slimShadow(key, small ? 1024 : 2048); key.shadow.radius = 5; key.shadow.bias = -.0004; key.shadow.normalBias = .04; key.shadow.camera.near = 3; key.shadow.camera.far = 20;
  const rim = new SpotLight('#dff0ff', 40, 0, .6, 1, 1.6); rim.position.set(8.5, 5, -4); rim.target.position.set(3, .6, .5);
  const fill = new DirectionalLight('#eef4e2', .4); fill.position.set(2, 4, 8); scene.add(key, key.target, rim, rim.target, fill);

  function setTheme(n) { const t = THEME[n] || THEME.dark; scene.background = new Color(t.bg); scene.fog = new Fog(t.bg, 13, 27); floorMat.color.set(t.floor); key.intensity = t.key; rim.intensity = t.rim; fill.intensity = t.fill; scene.environmentIntensity = t.env; china.envMapIntensity = t.table * .55; cutlery.envMapIntensity = t.table * 1.5; uni.uGlow.value = t.glow; renderer.toneMappingExposure = t.exp; kick(); }

  /* ---------- 時間軸 ---------- */
  const T = { lift0: .15, hover: .85, grab: 1.2, up: 1.5, place: 2.75, open: 3.0, end: 3.85 };
  const LIFT = .5, gripY = TOP + LIFT - .26, pickP = polar(GRIP_R, PICK, gripY);
  /* 每瓣各有自己的擺盤角度與鏡位，換主題不會像換投影片：[擺盤角, 方位, 仰角, 距離倍率] */
  const PLATING = [[2.55, 0, 0, 1], [2.3, .08, -.05, .97], [2.78, -.05, .05, 1.03], [2.42, .05, .09, .95], [2.7, -.09, -.04, 1], [2.36, .1, .04, 1.04], [2.62, 0, -.07, .94], [2.82, -.08, .02, .98], [2.46, .06, .1, 1.02], [2.6, -.03, -.03, .96]];
  const sliceMid = .98, sliceAt = new Vector3(), placeP = new Vector3(); let YAW1 = 0;
  const cB = [0, 0, 0, 0].map(() => new Vector3()), cC = [0, 0, 0, 0].map(() => new Vector3());
  const v = (x, y, z) => new Vector3(x, y, z), rest = v(1.3, 2.5, -.35), rest2 = v(4.75, 3.1, -1.7);
  const cA = [rest, v(1.05, 2.6, -.15), pickP.clone().setY(gripY + 1.1), pickP];
  const tcp = new Vector3(), O = .6, C = GRIP_R * Math.sin(W / 2) - .012;
  function plating(k) {
    YAW1 = PLATING[Math.max(0, k)][0]; const d = polar(1, YAW1, 0);
    sliceAt.copy(PLATE).addScaledVector(d, -sliceMid).setY(PLATE_Y - .045 + H / 2);   // 果瓣原點（尖端）
    placeP.copy(PLATE).addScaledVector(d, GRIP_R - sliceMid).setY(sliceAt.y + H / 2 - .26);
    cB[0].copy(pickP); cB[1].copy(pickP).setY(gripY + 1.75); cB[2].copy(placeP).setY(gripY + 1.5); cB[3].copy(placeP);
    cC[0].copy(placeP); cC[1].copy(placeP).setY(placeP.y + 1.6); cC[2].set(4.6, 3.3, -.6); cC[3].copy(rest2);
  }
  plating(0);
  function pose(t, k, bob) {
    const lift = ss(T.lift0, T.hover, t) * LIFT; let yaw = PICK, open = O;
    if (t < T.grab) bez(...cA, ss(0, T.grab - .06, t), tcp); else if (t < T.up) tcp.copy(pickP); else if (t < T.open) { const e = ss(T.up, T.place, t); bez(...cB, e, tcp); yaw = lerp(PICK, YAW1, ss(.1, .92, e)); } else { bez(...cC, ss(T.open, T.end, t), tcp); yaw = YAW1; }
    if (t < .001) tcp.y += bob;
    open = lerp(O, C, ss(T.grab - .04, T.up - .04, t)); if (t > T.place) open = lerp(C, O, ss(T.place + .04, T.open + .1, t));
    setArm(tcp, yaw, open);
    lifter.visible = t > T.lift0 && k >= 0; const ly = t < T.up ? lift : LIFT * (1 - ss(T.up + .2, T.up + .8, t)); lifter.position.copy(polar(GRIP_R * .95, PICK, STAND + ly - .016));
    wedges.forEach((w, i) => {
      const on = i === k && t > T.lift0;      // 整顆轉到定位之前，選到的那瓣留在原位一起轉
      if (!on) { if (w.parent !== fruit) fruit.add(w); w.rotation.set(0, i * W, 0); w.position.set(0, w.userData.lift, 0); w.scale.set(1, 1, 1); return; }
      if (w.parent !== scene) scene.add(w);
      if (t < T.up) { w.position.set(0, STAND + H / 2 + lift + w.userData.lift, 0); w.rotation.y = PICK; }
      else if (t < T.place) { w.rotation.y = yaw; w.position.copy(tcp).addScaledVector(polar(1, yaw, 0), -GRIP_R); w.position.y = tcp.y - (gripY - (STAND + H / 2 + LIFT)); }
      else { w.position.copy(sliceAt); w.rotation.y = YAW1; }
      // 放下去時果肉輕輕晃一下
      const d = t - T.place, j = d > 0 ? Math.exp(-d * 6) * Math.sin(d * 24) * .035 * ss(0, .1, d) : 0; w.scale.set(1 + j * .5, 1 - j, 1 + j * .5);
    });
  }

  const lp = new Vector3(), lw = [];
  const measure = () => opt.labels.forEach((el, k) => { lw[k] = el.offsetWidth; });
  document.fonts && document.fonts.ready.then(() => { measure(); kick(); });
  /* ---------- 鏡頭 ---------- */
  let needSize = true, shotA, shotB, stirred = performance.now(), vw = 1, vh = 1, mobile = false;
  const sph = (c, d, az, el) => ({ c, d, az, el });
  function layout() {
    vw = canvas.clientWidth || innerWidth; vh = canvas.clientHeight || innerHeight; const ar = vw / vh; mobile = (vw < 900 && ar < 1.15) || ar < .85;
    cam.fov = mobile ? 30 : 26; cam.aspect = ar;
    if (mobile) { const f = clamp(.52 / ar, .97, 1.35); shotA = { ...sph(v(.46, 1.2, -.1), 19.8 * f, .2, .6), sx: .015, sy: -.075 }; shotB = { ...sph(v(4.1, .32, 1.35), 11.2 * f, .3, .5), sx: 0, sy: .315 }; }
    else { const low = vh < 520, f = clamp(1.62 / ar, 1, 1.5) * (low ? 1.1 : 1); shotA = { ...sph(v(1.05, 1.5, -.2), 14.9 * f, .2, .54), sx: .175, sy: low ? -.09 : -.035 }; shotB = { ...sph(v(4.1, .4, 1.36), 8.7 * f, .25, .46), sx: -.226, sy: -.02 }; }
    needSize = true; measure(); kick();
  }
  const cc = new Vector3(); let parX = 0, parY = 0, tx = 0, ty = 0;
  function camera(e) {
    const a = shotA, b = shotB, q = PLATING[Math.max(0, cur)], az = lerp(a.az, b.az + q[1], e) + parX * .05, el = lerp(a.el, b.el + q[2], e) + parY * .03, d = lerp(a.d, b.d * q[3], e) + Math.sin(e * Math.PI) * 2.6;
    cc.lerpVectors(a.c, b.c, e); cc.y += Math.sin(e * Math.PI) * .85; cam.position.set(cc.x + d * Math.cos(el) * Math.sin(az), cc.y + d * Math.sin(el), cc.z + d * Math.cos(el) * Math.cos(az)); cam.lookAt(cc); if (scene.fog) { scene.fog.near = Math.max(13, d + .4); scene.fog.far = scene.fog.near + 14; }   // 霧跟著鏡頭距離走，主角永遠乾淨
    cam.setViewOffset(vw, vh, -lerp(a.sx, b.sx, e) * vw, lerp(a.sy, b.sy, e) * vh, vw, vh);
  }

  /* ---------- 狀態 ---------- */
  let frozen = null, cur = -1, want = -1, t = 0, psi = 1.1, vel = 0, spin = null, hover = -1, drag = null, last = 0, raf = 0, idle = 0, bobT = 0, intro = opt.reduced ? 1 : 0, dirty = 3, fresh = true, warm = 0, acc = 0, cnt = 0, trial = null, locked = false, active = true, aim = -1;
  const norm = a => Math.atan2(Math.sin(a), Math.cos(a));
  const faceOf = k => psi + norm(PICK - k * W - psi);
  const front = () => { let b = 0, m = 9; for (let k = 0; k < N; k++) { const d = Math.abs(norm(k * W + psi + Math.PI / 2 - .1)); if (d < m) { m = d; b = k; } } return b; };
  /* 切到文字版或別的分頁一陣子，就把大畫布還給系統，回來再配 */
  let parked = false, nap = 0; const doze = () => { clearTimeout(nap); nap = setTimeout(() => { if (active && !document.hidden) return; parked = true; renderer.setPixelRatio(1); renderer.setSize(1, 1, false); }, 2500); };
  function kick() { dirty = 3; if (parked && active && !document.hidden) { parked = false; needSize = true; } if (active && !raf && !document.hidden) { fresh = true; last = performance.now(); raf = requestAnimationFrame(tick); } }
  function tick(now) {
    if (!fresh && now - last < 12) { raf = requestAnimationFrame(tick); return; }      // 高更新率螢幕不必每格都畫，留顯示晶片給瀏覽器
    raf = 0; const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; let busy = false;
    if (fresh) fresh = false; else if (warm < 90) warm++; else if (raw < 1 && !locked) { acc += raw; if (++cnt >= 30 || acc > 2.5) {
      const avg = acc / cnt; acc = cnt = 0;
      if (trial) { if (avg > trial.avg * .88) { dpr = trial.dpr; locked = true; needSize = true; } trial = null; }
      else if (dpr > 1 ? avg > .0225 : avg > .04 && dpr > .75) { trial = { avg, dpr }; dpr = dpr > 1 ? Math.max(1, dpr * .78) : .75; needSize = true; }
    } }
    if (intro < 1) { intro = Math.min(1, intro + dt / 1.9); busy = true; }
    if (cur !== want && t <= 0) { cur = want; t = 0; if (cur >= 0) { plating(cur); const to = faceOf(cur); spin = { a: psi, b: to, t: 0, d: opt.reduced ? .001 : clamp(Math.abs(to - psi) * .55, .35, 1.05) }; vel = 0; } }
    if (spin) { spin.t = Math.min(1, spin.t + dt / spin.d); psi = lerp(spin.a, spin.b, ss(0, 1, spin.t)); busy = true; if (spin.t >= 1) { spin = null; aim = -1; } }
    const back = cur !== want;
    if (back) { t = opt.reduced ? 0 : Math.max(0, t - dt * (want >= 0 ? 2.5 : 1.7)); busy = true; if (t === 0) { cur = -1; busy = true; } }
    else if (cur >= 0 && t < T.end) { t = opt.reduced ? T.end : Math.min(spin ? T.lift0 : T.end, t + dt * 1.12); busy = true; }
    if (frozen !== null) t = frozen;
    if (cur < 0 && want < 0) {
      if (drag) busy = true; else if (Math.abs(vel) > .02) { psi += vel * dt; vel *= Math.exp(-dt * 2.6); busy = true; }
      else if (!opt.reduced && opt.spinning() && now - stirred < 45000) { idle = lerp(idle, hover >= 0 ? .03 : .11, 1 - Math.exp(-dt * 3)); psi += idle * dt; busy = true; }
    }
    if (!opt.reduced && t <= 0) bobT += dt;
    wedges.forEach((w, i) => { const u = w.userData, h = hover === i && t <= 0 ? .13 : 0, l = hover >= 0 && t <= 0 ? (hover === i ? 1.35 : .72) : cur >= 0 && i !== cur ? lerp(1, .55, ss(0, 1, t)) : 1;
      if (Math.abs(u.lift - h) > .0006 || Math.abs(u.lit - l) > .003) busy = true; const s = 1 - Math.exp(-dt * 11); u.lift = lerp(u.lift, h, s); u.lit = lerp(u.lit, l, s); const rd = opt.seen(i) ? 1 : 0; if (Math.abs(u.red - rd) > .002) { busy = true; u.red += clamp(rd - u.red, -dt / 1.4, dt / 1.4); } else u.red = rd;
      for (const m of u.mats) { m.userData.u.uLit.value = u.lit; m.userData.u.uSeen.value = ss(0, 1, u.red); } });
    if (Math.abs(parX - tx) + Math.abs(parY - ty) > .002) { busy = true; const s = 1 - Math.exp(-dt * 4); parX = lerp(parX, tx, s); parY = lerp(parY, ty, s); }
    if (busy || dirty > 0 || needSize) {
      if (needSize) { needSize = false; renderer.setPixelRatio(dpr); renderer.setSize(vw, vh, false); }   // 改尺寸和重畫同一幀，不會閃空白
      fruit.rotation.y = psi; pose(t, cur, Math.sin(bobT * 1.1) * .035);
      const i = 1 - (1 - intro) ** 4; camera(ss(.55, 3.1, t)); if (intro < 1) { cam.position.y += (1 - i) * 3.2; cam.lookAt(cc); } { renderer.toneMappingExposure = (THEME[opt.theme()] || THEME.dark).exp * i; }
      renderer.render(scene, cam); labels(); dirty--; opt.onframe && opt.onframe(t / T.end, front(), cur === want ? cur : -1);
      raf = requestAnimationFrame(tick);
    }
  }
  function labels() {
    const vis = clamp(1 - t / .5) * clamp(intro * 2.5 - 1.5);
    opt.labels.forEach((el, k) => {
      const a = k * W + psi; lp.copy(polar(R * (mobile ? 1.1 : 1.2), a, STAND + H * .5)).project(cam); const f = clamp((-Math.sin(a) + .55) / 1.1);
      let x = (lp.x * .5 + .5) * vw; const y = (-lp.y * .5 + .5) * vh, ax = clamp(.5 - Math.cos(a - .2) * .62), w = lw[k] || 80; x = clamp(x - ax * w, 6, vw - w - 6); const o = vis * (.7 + .3 * f) * (hover >= 0 && hover !== k ? .45 : 1);
      el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translateY(${(-50 + 60 * -Math.sin(a) * 1).toFixed(1)}%)`; el.style.opacity = o.toFixed(3); el.style.visibility = o < .02 && el !== document.activeElement ? 'hidden' : ''; el.classList.toggle('hot', hover === k);
    });
  }

  /* ---------- 操作 ---------- */
  const ray = new Raycaster(), m2 = new Vector2();
  const hit = e => { const b = canvas.getBoundingClientRect(); m2.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); cam.updateMatrixWorld(); ray.setFromCamera(m2, cam); const h = ray.intersectObjects(wedges, true)[0]; return h ? h.object.userData.k : -1; };
  for (const n of ['pointermove', 'pointerdown', 'keydown']) addEventListener(n, () => { const asleep = performance.now() - stirred > 45000; stirred = performance.now(); if (asleep) kick(); }, { passive: true });
  const setHover = k => { if (k !== hover) { hover = k; canvas.style.cursor = k >= 0 ? 'pointer' : cur < 0 ? 'grab' : ''; kick(); } };
  canvas.addEventListener('pointerdown', e => { if (e.button || drag) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, l: e.clientX, m: 0, at: performance.now() }; canvas.setPointerCapture(e.pointerId); vel = 0; kick(); });
  canvas.addEventListener('pointermove', e => {
    if (drag) { if (e.pointerId !== drag.id) return; const dx = e.clientX - drag.l; drag.l = e.clientX; drag.m += Math.abs(dx); if (cur < 0 && want < 0 && drag.m > 6) { const n = performance.now(), d = dx / vw * (mobile ? 4.6 : 3.4); psi += d; vel = lerp(vel, d / Math.max(.008, (n - drag.at) / 1000), .35); drag.at = n; setHover(-1); kick(); } return; }
    if (e.pointerType === 'mouse') { tx = e.clientX / vw * 2 - 1; ty = e.clientY / vh * 2 - 1; if (opt.reduced) tx = ty = 0; kick(); if (cur < 0) setHover(hit(e)); }
  });
  const up = e => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (performance.now() - d.at > 90) vel = 0; vel = clamp(vel, -5, 5); if (d.m <= 6 && e.type === 'pointerup') { const k = hit(e); if (want < 0 && k >= 0) opt.onpick(k); } kick(); };
  /* 從標籤上開始拖也能轉；沒拖動就照常當連結點 */
  opt.labels.forEach(el => { let p = null; el.draggable = false; el.style.touchAction = getComputedStyle(canvas).touchAction;
    el.addEventListener('pointerdown', e => { p = e.button || drag ? null : { id: e.pointerId, x: e.clientX }; vel = 0; });
    el.addEventListener('pointermove', e => { if (!p || drag || e.pointerId !== p.id || !e.buttons || Math.abs(e.clientX - p.x) <= 6) return; drag = { id: e.pointerId, x: p.x, y: e.clientY, l: p.x, m: 7, at: performance.now() }; p = null; canvas.setPointerCapture(e.pointerId); kick(); });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { p = null; }); });
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => { if (!drag) setHover(-1); });
  canvas.addEventListener('wheel', e => { if (cur < 0 && want < 0) { vel = clamp(vel + (e.deltaY + e.deltaX) * .0022, -3, 3); kick(); } }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; doze(); } else kick(); });
  new ResizeObserver(layout).observe(canvas);
  let lost = 0;
  const setActive = on => { active = on; if (on) layout(); else { cancelAnimationFrame(raf); raf = 0; doze(); } };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); setActive(false); lost = setTimeout(() => opt.onlost && opt.onlost(), 3000); });
  canvas.addEventListener('webglcontextrestored', () => { clearTimeout(lost); scene.environment = buildEnv(); china.envMap = cutlery.envMap = tableEnv(); setActive(true); });

  layout(); setTheme(opt.theme()); pose(0, -1, 0); camera(0);
  await renderer.compileAsync(scene, cam); kick();
  return {
    setActive, refresh: kick,
    select(k) { want = k; hover = -1; kick(); }, hover: setHover, setTheme, front,
    nudge(d) { if (cur < 0) { const k = ((spin && aim >= 0 ? aim : front()) + d + N) % N; aim = k; const to = psi + norm(-Math.PI / 2 + .1 - k * W - psi); spin = { a: psi, b: to, t: 0, d: opt.reduced ? .001 : .6 }; vel = 0; kick(); } },
    debug: {
      /* 目前夾的那瓣，相對自己缺口的偏角 da、水平偏移 dr、抬升 y，以及外緣中點的世界座標 */
      slot() { if (cur < 0) return null; const w = wedges[cur], own = w.parent === fruit, a = own ? psi + w.rotation.y : w.rotation.y, q = polar(1.1, a, 0).add(own ? new Vector3(0, fruit.position.y + w.position.y, 0) : w.position); return { t, k: cur, da: norm(a - psi - cur * W), dr: own ? 0 : Math.hypot(w.position.x, w.position.z), y: q.y - STAND - H / 2, x: q.x, h: q.y, z: q.z }; },
      freeze(x) { frozen = x; kick(); }, info: () => ({ ...renderer.info.render, parked, dpr, t, cur, raf: !!raf, q: q.map(x => +x.toFixed(1)) }), set(o) { if ('t' in o) { t = o.t; } if ('cur' in o) { cur = want = o.cur; plating(cur); psi = faceOf(cur); } if ('psi' in o) psi = o.psi; intro = 1; kick(); } }
  };
}
