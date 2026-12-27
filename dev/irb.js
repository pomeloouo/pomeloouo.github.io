/* ABB IRB 6640-185/2.80：外型、關節位置與限位都照真機。模型來源 ROS-Industrial（Apache-2.0），由 irb.py 壓成 assets/irb6640.bin.gz */
import { BufferAttribute, BufferGeometry, Group, Mesh } from 'three';
export const D2R = Math.PI / 180, R0 = .32, L1 = 1.075, FX = 1.392, FZ = .2, L2 = Math.hypot(FX, FZ), PHI = Math.atan2(FZ, FX), J1H = .78, WR = .2;
export const LIM = [[-170, 170], [-65, 85], [-180, 70], [-300, 300], [-120, 120], [-360, 360]];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export async function loadArm(url) {
  const r = await fetch(url); if (!r.ok) throw new Error('手臂模型讀不到');
  const buf = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), out = {}; let o = 4 + n;
  for (const [name, mat, vc, ic, x, y, z, s] of head) {
    const d = new Uint16Array(buf, o, vc * 3), p = new Float32Array(vc * 3), lo = [x, y, z]; o += vc * 6;
    for (let c = 0; c < 3; c++) { let a = 0; for (let i = 0; i < vc; i++) { a = (a + d[c * vc + i]) & 65535; p[i * 3 + c] = lo[c] + a / 16383 * s; } }
    const e = new Int8Array(buf, o, vc * 3), q = new Int8Array(vc * 3); o += vc * 3 + (vc & 1); for (let i = 0; i < vc; i++) for (let c = 0; c < 3; c++) q[i * 3 + c] = e[c * vc + i];
    const j = new Uint16Array(buf, o, ic), k = new Uint16Array(ic); o += ic * 2; let a = 0; for (let i = 0; i < ic; i++) k[i] = a = (a + j[i]) & 65535;
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('normal', new BufferAttribute(q, 3, true)); g.setIndex(new BufferAttribute(k, 1)); (out[name] ||= []).push([mat, g]);
  }
  return out;
}

/* 組裝：模型是 Z 朝上、X 朝前，這裡轉成畫面的 Y 朝上、關節 0 度時朝 +Z */
export function buildArm(parts, mats) {
  const root = new Group(), z = new Group(); z.rotation.set(-Math.PI / 2, -Math.PI / 2, 0, 'YXZ'); root.add(z);
  const node = (p, name, x, y, h) => { const g = new Group(); g.position.set(x, y, h); p.add(g); for (const [m, geo] of parts[name]) { const o = new Mesh(geo, mats[m]); o.castShadow = o.receiveShadow = true; g.add(o); } return g; };
  const base = node(z, 'base_link', 0, 0, 0), j1 = node(z, 'link_1', 0, 0, J1H), j2 = node(j1, 'link_2', R0, 0, 0), j3 = node(j2, 'link_3', 0, 0, L1), j4 = node(j3, 'link_4', 0, 0, FZ), j5 = node(j4, 'link_5', FX, 0, 0), j6 = node(j5, 'link_6', WR, 0, 0);
  const cyl = node(j1, 'cylinder_link', -.3647, 0, -.1455), pis = node(j2, 'piston_link', -.22, 0, -.0672);
  const tilt = t => { const x = R0 - .22 * Math.cos(t) - .0672 * Math.sin(t) + .3647, h = .22 * Math.sin(t) - .0672 * Math.cos(t) + .1455; return Math.atan2(h, x); }, t0 = tilt(0);
  const set = q => { j1.rotation.z = q[0]; j2.rotation.y = q[1]; j3.rotation.y = q[2]; j4.rotation.x = q[3]; j5.rotation.y = q[4]; j6.rotation.x = q[5]; const c = t0 - tilt(q[1]); cyl.rotation.y = c; pis.rotation.y = c - q[1]; };   /* 平衡缸兩端都有銷，跟著第二軸伸縮 */
  return { root, base, j1, j2, j3, j4, j5, j6, set };
}

/* 逆運動學（工具永遠朝下）：r、h 是手腕中心相對底座中心的水平距離與高度，單位公尺；a 是方位角、yaw 是工具要轉的角度 */
export function ik(r, h, a, yaw) {
  const d = r - R0, v = h - J1H, L = clamp(Math.hypot(d, v), Math.abs(L1 - L2) + .02, L1 + L2 - .004), g = Math.atan2(v, d);
  const i = Math.acos(clamp((L1 * L1 + L * L - L2 * L2) / (2 * L1 * L), -1, 1)), e = Math.acos(clamp((L1 * L1 + L2 * L2 - L * L) / (2 * L1 * L2), -1, 1));
  const q2 = Math.PI / 2 - g - i, q3 = PHI - (g + i - Math.PI + e) - q2; return [a, q2, q3, 0, Math.PI / 2 - q2 - q3, a - yaw];
}
