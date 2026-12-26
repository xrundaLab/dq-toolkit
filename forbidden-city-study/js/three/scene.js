// 太和殿数字空间：Three.js 几何建模（教学示意，非测绘复原）。
// 尺寸口径来自资料包：地面 y=0，台面参考 8.13，含台基通高参考 35.05；11×5 为开间数，不直接当长宽比。
import * as THREE from '../../vendor/three/three.module.js'
import {OrbitControls} from '../../vendor/three/OrbitControls.js'

export const DIM = {
  Y0: 8.13,
  BODY: {w: 60, d: 36, h: 11.5},
  LOWER_EAVE_Y: 19.63,
  UPPER: {w: 54, d: 32, y0: 21.5, y1: 27.0},
  ROOF_UP: {W: 64, D: 42, L: 30, h: 7.2},
  ROOF_LO: {W: 76, D: 54, L: 40, h: 3.6},
  LIFT: 0.9,
  PLATFORM: {southZ: 36, northZ: -170, baseW: 104, tierH: 2.71, tiers: 3},
  ZHONGHE_Z: -75,
  BAOHE_Z: -128,
}

// ---------- 热点锚点（世界坐标）、朝向提示与特写镜头 ----------
const upRoofTop = DIM.UPPER.y1 + DIM.ROOF_UP.h
const ridgeEnd = new THREE.Vector3(DIM.ROOF_UP.L / 2, upRoofTop, 0)
const eaveCorner = new THREE.Vector3(DIM.ROOF_UP.W / 2, DIM.UPPER.y1 + DIM.LIFT, DIM.ROOF_UP.D / 2)
const beastAnchor = ridgeEnd.clone().lerp(eaveCorner, 0.55)
export const HOTSPOTS = {
  hall: [
    {id: 'K01', anchor: [0, DIM.Y0 + 6, 18.6], facing: [0, 0, 1]},
    {id: 'K02', anchor: [0, upRoofTop + 0.8, 0], facing: [0, 1, 0.2], threshold: -0.35},
    {id: 'K03', anchor: [beastAnchor.x, beastAnchor.y, beastAnchor.z], facing: [0.6, 0.5, 0.6], threshold: -0.2},
    {id: 'K04', anchor: [-18, DIM.LOWER_EAVE_Y - 0.9, 18.4], facing: [0, 0, 1]},
    {id: 'K06', anchor: [46, 4.2, 30], facing: [1, 0.2, 0.4]},
    {id: 'K07', anchor: [0, 4.4, 44], facing: [0, 0.4, 1]},
  ],
  rear: [
    {id: 'K08', anchor: [0, 4.6, -178], facing: [0, 0.4, -1]},
    {id: 'K11', anchor: [0, 30.5, DIM.BAOHE_Z], facing: [0, 1, -0.2], threshold: -0.35},
  ],
}
export const PRESETS = {
  hall: {
    front: {pos: [0, 13, 92], target: [0, 15, 0], label: '正面'},
    oblique: {pos: [62, 42, 74], target: [0, 14, -8], label: '斜上方'},
    top: {pos: [0.1, 128, 48], target: [0, 6, -30], label: '俯视'},
  },
  rear: {
    rear: {pos: [0, 11, -206], target: [0, 14, DIM.BAOHE_Z], label: '殿后'},
    stone: {pos: [0, 7.5, -196], target: [0, 4, -176], label: '看石雕'},
  },
}
export const FOCUS = {
  K01: {pos: [8, 17, 54], target: [0, 14, 18]},
  K02: {pos: [28, 46, 48], target: [0, 32, 0]},
  K03: {pos: [46, 37, 42], target: [beastAnchor.x, beastAnchor.y, beastAnchor.z]},
  K04: {pos: [-22, 22, 40], target: [-18, 19.5, 18]},
  K06: {pos: [62, 9, 64], target: [42, 4, 30]},
  K07: {pos: [0, 8, 64], target: [0, 4.5, 40]},
  K08: {pos: [0, 7.5, -198], target: [0, 4, -176]},
  K11: {pos: [0, 30, -178], target: [0, 26, DIM.BAOHE_Z]},
}

export function detectWebGL() {
  // Three.js r163+ 仅支持 WebGL2：只探测 webgl2，避免“探测通过但渲染器创建失败”的误报
  try {
    const gl = window.WebGL2RenderingContext && document.createElement('canvas').getContext('webgl2')
    if (!gl) return false
    gl.getExtension('WEBGL_lose_context')?.loseContext()   // 探测完立即释放，不占用浏览器的 WebGL 上下文配额
    return true
  } catch { return false }
}

// ---------- 材质 ----------
const M = {
  roof: new THREE.MeshStandardMaterial({color: 0xe2b04a, roughness: 0.55, metalness: 0.05, flatShading: true, side: THREE.DoubleSide}),
  ridge: new THREE.MeshStandardMaterial({color: 0xb07f2a, roughness: 0.5, metalness: 0.1}),
  red: new THREE.MeshStandardMaterial({color: 0xa8322a, roughness: 0.6}),
  wall: new THREE.MeshStandardMaterial({color: 0x7e2420, roughness: 0.7}),
  stone: new THREE.MeshStandardMaterial({color: 0xe9e2d3, roughness: 0.85}),
  dou: new THREE.MeshStandardMaterial({color: 0x3f6f66, roughness: 0.6}),
  gong: new THREE.MeshStandardMaterial({color: 0x345c7a, roughness: 0.6}),
  gold: new THREE.MeshStandardMaterial({color: 0xc9902e, roughness: 0.4, metalness: 0.2}),
  ground: new THREE.MeshStandardMaterial({color: 0xcfc6b4, roughness: 1}),
  gable: new THREE.MeshStandardMaterial({color: 0x8f2a25, roughness: 0.7, side: THREE.DoubleSide}),
  beast: new THREE.MeshStandardMaterial({color: 0xc58f33, roughness: 0.5}),
}

// ---------- 贴图（Canvas 程序生成，无外部资源） ----------
function canvasTex(w, h, paint, repeat = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  paint(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(repeat[0], repeat[1])
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
function tileTexture() {
  return canvasTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#e2b04a'; ctx.fillRect(0, 0, w, h)
    for (let x = 0; x < w; x += 16) {
      ctx.fillStyle = 'rgba(120,70,10,.28)'; ctx.fillRect(x, 0, 3, h)
      ctx.fillStyle = 'rgba(255,240,200,.25)'; ctx.fillRect(x + 3, 0, 3, h)
    }
    for (let y = 0; y < h; y += 32) { ctx.fillStyle = 'rgba(120,70,10,.12)'; ctx.fillRect(0, y, w, 2) }
  }, [28, 7])
}
function latticeTexture() {
  return canvasTex(128, 256, (ctx, w, h) => {
    ctx.fillStyle = '#6a1c17'; ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 3
    for (let y = 16; y < h - 60; y += 24) for (let x = 12; x < w; x += 24) { ctx.strokeRect(x, y, 14, 14); ctx.beginPath(); ctx.moveTo(x + 7, y); ctx.lineTo(x + 7, y - 12); ctx.stroke() }
    ctx.fillStyle = '#8f2a25'; ctx.fillRect(0, h - 56, w, 56)
    ctx.fillStyle = '#d9a441'; ctx.fillRect(0, h - 60, w, 4)
  }, [18, 1])
}
function groundTexture() {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#cfc6b4'; ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = 'rgba(90,70,50,.12)'; ctx.lineWidth = 2
    for (let i = 0; i <= w; i += 64) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke() }
  }, [90, 90])
}
function slabTexture(kind) {
  return canvasTex(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#d9cdb5'; ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#8f7f5f'; ctx.lineWidth = 3
    for (const x of [14, w - 14]) { ctx.beginPath(); for (let y = 20; y < h; y += 40) { ctx.moveTo(x, y); ctx.quadraticCurveTo(x + (x < w / 2 ? 14 : -14), y + 20, x, y + 40) } ctx.stroke() }
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 4
    for (const [cx, cy, r] of [[70, 90, 18], [180, 150, 22], [90, 230, 20], [190, 300, 16], [70, 360, 18]]) {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0.2, Math.PI * 1.6); ctx.arc(cx + r * 1.1, cy - 4, r * 0.7, 0, Math.PI * 1.7); ctx.stroke()
    }
    ctx.strokeStyle = kind === 'yunlong' ? '#7a5a2a' : '#8a6a3a'; ctx.lineWidth = 12; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(50, h * 0.62); ctx.bezierCurveTo(110, h * 0.40, 150, h * 0.70, 210, h * 0.48); ctx.stroke()
    ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(50, h * 0.62); ctx.lineTo(30, h * 0.58); ctx.moveTo(48, h * 0.64); ctx.lineTo(28, h * 0.68); ctx.stroke()
    if (kind === 'yunlong') {
      ctx.strokeStyle = '#5f7f95'; ctx.lineWidth = 4
      for (let row = 0; row < 3; row++) {
        ctx.beginPath()
        for (let x = 0; x <= w; x += 24) { ctx.moveTo(x, h - 40 - row * 22); ctx.quadraticCurveTo(x + 12, h - 56 - row * 22, x + 24, h - 40 - row * 22) }
        ctx.stroke()
      }
    }
  })
}
function initTextures() {
  M.roof.map = tileTexture(); M.roof.needsUpdate = true
  M.ground.map = groundTexture(); M.ground.needsUpdate = true
  M.lattice = new THREE.MeshStandardMaterial({map: latticeTexture(), roughness: 0.7})
  M.danbi = new THREE.MeshStandardMaterial({map: slabTexture('danbi'), roughness: 0.9})
  M.yunlong = new THREE.MeshStandardMaterial({map: slabTexture('yunlong'), roughness: 0.9})
}

// ---------- 几何工具 ----------
function box(w, h, d, mat, x, y, z, parent) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true
  parent.add(m)
  return m
}
/** 庑殿（四坡）屋顶：W×D 底面，脊长 L，高 h，檐角上翘 lift。顶点：檐口 6 + 正脊 3 + 东西檐中点 2 */
function hipRoofGeometry({W, D, L, h, lift}) {
  const hw = W / 2, hd = D / 2, hl = L / 2
  const v = [
    [-hw, lift, hd], [0, 0, hd], [hw, lift, hd],      // 0-2 南檐
    [hw, lift, -hd], [0, 0, -hd], [-hw, lift, -hd],   // 3-5 北檐
    [-hl, h, 0], [0, h, 0], [hl, h, 0],               // 6-8 正脊
    [-hw, 0, 0], [hw, 0, 0],                          // 9 西檐中点, 10 东檐中点
  ]
  // 每个面从外侧看为逆时针
  const F = [[0, 1, 7, 6], [1, 2, 8, 7], [5, 4, 7, 8], [4, 3, 6, 7], [2, 10, 8], [10, 3, 8], [0, 6, 9], [9, 6, 5]]
  const pos = [], uv = [], idx = []
  const push = (i) => { pos.push(...v[i]); uv.push((v[i][0] + hw) / W * 4, v[i][1] / h) }
  for (const f of F) {
    const s = pos.length / 3
    f.forEach(push)
    idx.push(s, s + 1, s + 2)
    if (f.length === 4) idx.push(s, s + 2, s + 3)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
function beam(parent, p1, p2, w, h, mat) {
  const len = p1.distanceTo(p2)
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, len), mat)
  m.position.copy(p1).add(p2).multiplyScalar(0.5)
  m.lookAt(p2)
  m.castShadow = true
  parent.add(m)
  return m
}
/** 加一座庑殿顶：屋面 + 正脊 + 大吻 + 四条垂脊；gable=true 时两端加山花（歇山示意） */
function addHipRoof(parent, {W, D, L, h, lift, y, gable = false, ridge = true}) {
  const g = new THREE.Group(); g.position.y = y; parent.add(g)
  const mesh = new THREE.Mesh(hipRoofGeometry({W, D, L, h, lift}), M.roof)
  mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh)
  const hw = W / 2, hd = D / 2, hl = L / 2
  if (ridge && L > 1) {
    box(L + 1.2, 1.1, 1.4, M.ridge, 0, h + 0.5, 0, g)
    for (const s of [-1, 1]) { box(1.6, 3.0, 1.6, M.ridge, s * (hl + 0.6), h + 1.8, 0, g); box(1.2, 1.4, 1.2, M.ridge, s * (hl + 1.2), h + 3.2, 0, g) }
  }
  const corners = [[-hw, hd], [hw, hd], [hw, -hd], [-hw, -hd]]
  const ends = [[-hl, 1], [hl, 1], [hl, -1], [-hl, -1]]
  corners.forEach(([x, z], i) => beam(parent, new THREE.Vector3(ends[i][0], h + y, 0), new THREE.Vector3(x, lift + y, z), 0.7, 0.6, M.ridge))
  if (gable) {
    for (const s of [-1, 1]) {
      const tri = new THREE.BufferGeometry()
      tri.setAttribute('position', new THREE.Float32BufferAttribute([s * hl, h, 0, s * hl, h * 0.42, D * 0.2, s * hl, h * 0.42, -D * 0.2], 3))
      tri.computeVertexNormals()
      const m = new THREE.Mesh(tri, M.gable); m.castShadow = true; g.add(m)
    }
  }
  return {group: g, ridgeEnds: [new THREE.Vector3(-hl, h + y, 0), new THREE.Vector3(hl, h + y, 0)], corners: corners.map(([x, z]) => new THREE.Vector3(x, lift + y, z))}
}

// ---------- 三台（三层台基，三殿共用）+ 南北台阶 ----------
function buildPlatform(parent) {
  const P = DIM.PLATFORM
  const posts = [], rails = []
  for (let k = 0; k < P.tiers; k++) {
    const w = P.baseW - 8 * k, zS = P.southZ - 4 * k, zN = P.northZ + 4 * k
    box(w, P.tierH, zS - zN, M.stone, 0, k * P.tierH + P.tierH / 2, (zS + zN) / 2, parent)
    const yTop = (k + 1) * P.tierH, xs = w / 2 - 0.7, zs = zS - 0.7, zn = zN + 0.7
    const addPosts = (x0, z0, x1, z1) => {
      const n = Math.max(1, Math.floor(Math.hypot(x1 - x0, z1 - z0) / 2.6))
      for (let i = 0; i <= n; i++) { const t = i / n; posts.push([x0 + (x1 - x0) * t, yTop + 0.65, z0 + (z1 - z0) * t]) }
      rails.push([x0, z0, x1, z1, yTop + 1.15])
    }
    addPosts(-xs, zs, -8, zs); addPosts(8, zs, xs, zs)   // 南面留出台阶口
    addPosts(-xs, zn, -8, zn); addPosts(8, zn, xs, zn)   // 北面留出台阶口
    addPosts(-xs, zs, -xs, zn); addPosts(xs, zs, xs, zn)
  }
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.36, 1.3, 0.36), M.stone, posts.length)
  const m4 = new THREE.Matrix4()
  posts.forEach(([x, y, z], i) => { m4.makeTranslation(x, y, z); inst.setMatrixAt(i, m4) })
  inst.castShadow = true; inst.instanceMatrix.needsUpdate = true; parent.add(inst)
  const railGeo = new THREE.BoxGeometry(1, 0.26, 0.22)
  for (const [x0, z0, x1, z1, y] of rails) {
    const r = new THREE.Mesh(railGeo, M.stone)
    r.scale.x = Math.hypot(x1 - x0, z1 - z0)
    r.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); r.rotation.y = -Math.atan2(z1 - z0, x1 - x0)
    r.castShadow = true; parent.add(r)
  }
}
/** 连续台阶：从 zEdge 外 14.3m 的地面升到台面；两侧台阶，中间斜铺整块长石 */
function buildStairs(parent, {zEdge, dir, slabWidth, slabMat}) {
  const steps = 27, rise = DIM.Y0 / steps, run = 14.3 / steps, width = 7 - slabWidth / 2
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M.stone, steps * 2)
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion()
  let i = 0
  for (let s = 0; s < steps; s++) {
    const z = zEdge + dir * (14.3 - s * run - run / 2), y = (s + 0.5) * rise
    for (const sx of [-1, 1]) {
      m4.compose(new THREE.Vector3(sx * (slabWidth / 2 + width / 2), y, z), q, new THREE.Vector3(width, rise, run + 0.02))
      inst.setMatrixAt(i++, m4)
    }
  }
  inst.castShadow = true; inst.receiveShadow = true; inst.instanceMatrix.needsUpdate = true; parent.add(inst)
  const slab = new THREE.Mesh(new THREE.BoxGeometry(slabWidth, 0.5, Math.hypot(14.3, DIM.Y0) + 0.6), slabMat)
  slab.position.set(0, DIM.Y0 / 2 + 0.1, zEdge + dir * 14.3 / 2)
  slab.rotation.x = dir * Math.atan2(DIM.Y0, 14.3)
  slab.castShadow = true; slab.receiveShadow = true; parent.add(slab)
  return slab
}

// ---------- 斗栱带：斗（方块）与栱（弯弓）交错，托住屋檐 ----------
function bracketBand(parent, {w, d, y, spacing = 2.6}) {
  const douGeo = new THREE.BoxGeometry(0.9, 0.5, 0.9), gongX = new THREE.BoxGeometry(2.4, 0.32, 0.5), gongZ = new THREE.BoxGeometry(0.5, 0.32, 2.4)
  const pts = []
  const nx = Math.max(1, Math.round(w / spacing)), nz = Math.max(1, Math.round(d / spacing))
  for (let i = 0; i <= nx; i++) { const x = -w / 2 + (w / nx) * i; pts.push([x, d / 2], [x, -d / 2]) }
  for (let j = 1; j < nz; j++) { const z = -d / 2 + (d / nz) * j; pts.push([-w / 2, z], [w / 2, z]) }
  const n = pts.length
  const dou = new THREE.InstancedMesh(douGeo, M.dou, n * 3), gx = new THREE.InstancedMesh(gongX, M.gong, n * 3), gz = new THREE.InstancedMesh(gongZ, M.gong, n * 3), pl = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.3, 1), M.gold, n)
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1)
  let di = 0, xi = 0, zi = 0, pi = 0
  for (const [x, z] of pts) {
    for (let layer = 0; layer < 3; layer++) {
      const yy = y + layer * 0.62, sc = 1 + layer * 0.35
      m4.compose(new THREE.Vector3(x, yy + 0.25, z), q, one); dou.setMatrixAt(di++, m4)
      m4.compose(new THREE.Vector3(x, yy + 0.62, z), q, new THREE.Vector3(sc, 1, 1)); gx.setMatrixAt(xi++, m4)
      m4.compose(new THREE.Vector3(x, yy + 0.62, z), q, new THREE.Vector3(1, 1, sc)); gz.setMatrixAt(zi++, m4)
    }
    m4.compose(new THREE.Vector3(x, y + 2.05, z), q, new THREE.Vector3(1.6, 1, 1.6)); pl.setMatrixAt(pi++, m4)
  }
  for (const im of [dou, gx, gz, pl]) { im.castShadow = true; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; parent.add(im) }
}

// ---------- 柱列（沿 x 或 z 排布） ----------
function columns(parent, {positions, fixed, axis = 'x', y0, h, r = 0.62}) {
  const inst = new THREE.InstancedMesh(new THREE.CylinderGeometry(r, r, h, 14), M.red, positions.length)
  const m4 = new THREE.Matrix4()
  positions.forEach((p, i) => { m4.makeTranslation(axis === 'x' ? p : fixed, y0 + h / 2, axis === 'x' ? fixed : p); inst.setMatrixAt(i, m4) })
  inst.castShadow = true; inst.instanceMatrix.needsUpdate = true; parent.add(inst)
}

// ---------- 三殿 ----------
function buildTaihe(parent) {
  const B = DIM.BODY, U = DIM.UPPER
  box(B.w - 2, B.h, B.d - 2, M.wall, 0, DIM.Y0 + B.h / 2, 0, parent)
  const door = new THREE.Mesh(new THREE.PlaneGeometry(B.w - 4, B.h - 1.5), M.lattice)
  door.position.set(0, DIM.Y0 + B.h / 2 - 0.2, B.d / 2 - 0.95); parent.add(door)
  const xs = Array.from({length: 12}, (_, i) => -(B.w / 2 - 2) + (B.w - 4) * i / 11)   // 十二根檐柱 → 十一开间
  columns(parent, {positions: xs, fixed: B.d / 2 + 0.4, y0: DIM.Y0, h: B.h})
  columns(parent, {positions: xs, fixed: -B.d / 2 - 0.4, y0: DIM.Y0, h: B.h})
  const zs = Array.from({length: 6}, (_, i) => -(B.d / 2 - 3) + (B.d - 6) * i / 5)
  columns(parent, {positions: zs, fixed: B.w / 2 + 0.4, axis: 'z', y0: DIM.Y0, h: B.h})
  columns(parent, {positions: zs, fixed: -B.w / 2 - 0.4, axis: 'z', y0: DIM.Y0, h: B.h})
  bracketBand(parent, {w: B.w, d: B.d, y: DIM.LOWER_EAVE_Y - 2.0})
  addHipRoof(parent, {...DIM.ROOF_LO, lift: DIM.LIFT, y: DIM.LOWER_EAVE_Y})
  box(U.w, U.y1 - U.y0, U.d, M.wall, 0, (U.y0 + U.y1) / 2, 0, parent)
  const xs2 = Array.from({length: 10}, (_, i) => -(U.w / 2 - 2) + (U.w - 4) * i / 9)
  columns(parent, {positions: xs2, fixed: U.d / 2 + 0.35, y0: U.y0 + 0.3, h: U.y1 - U.y0 - 0.3, r: 0.5})
  columns(parent, {positions: xs2, fixed: -U.d / 2 - 0.35, y0: U.y0 + 0.3, h: U.y1 - U.y0 - 0.3, r: 0.5})
  bracketBand(parent, {w: U.w + 1, d: U.d + 1, y: U.y1 - 1.7, spacing: 2.4})
  const up = addHipRoof(parent, {...DIM.ROOF_UP, lift: DIM.LIFT, y: U.y1})
  // 檐角：骑凤仙人领头，沿东南垂脊十个走兽剪影（数量示意）
  const start = up.ridgeEnds[1], end = up.corners[1]
  for (let i = 0; i < 11; i++) {
    const p = start.clone().lerp(end, 0.12 + i * 0.076); p.y += 0.5
    const b = new THREE.Group()
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.36), M.beast); body.position.y = 0.25; b.add(body)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), M.beast); head.position.y = 0.6; b.add(head)
    if (i === 10) { const wing = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 6), M.ridge); wing.position.set(0, 0.35, -0.3); wing.rotation.x = Math.PI / 2; b.add(wing) }
    b.position.copy(p); b.traverse((o) => { o.castShadow = true }); parent.add(b)
  }
}
function buildZhonghe(parent) {
  const z = DIM.ZHONGHE_Z, s = 22, h = 8
  box(s, h, s, M.wall, 0, DIM.Y0 + h / 2, z, parent)
  columns(parent, {positions: [-8, -2.7, 2.7, 8], fixed: z + s / 2 + 0.4, y0: DIM.Y0, h, r: 0.5})
  bracketBand(parent, {w: s + 2, d: s + 2, y: DIM.Y0 + h - 1.4, spacing: 2.4})
  const roof = addHipRoof(parent, {W: 30, D: 30, L: 0.8, h: 7, lift: 0.9, y: DIM.Y0 + h, ridge: false})
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.9, 14, 10), M.gold)
  top.position.set(0, DIM.Y0 + h + 7.4, z); top.castShadow = true; parent.add(top)
  void roof
}
function buildBaohe(parent) {
  const z = DIM.BAOHE_Z, w = 50, d = 30, h = 9
  box(w - 2, h, d - 2, M.wall, 0, DIM.Y0 + h / 2, z, parent)
  const xs = Array.from({length: 10}, (_, i) => -(w / 2 - 2) + (w - 4) * i / 9)
  columns(parent, {positions: xs, fixed: z + d / 2 + 0.4, y0: DIM.Y0, h})
  columns(parent, {positions: xs, fixed: z - d / 2 - 0.4, y0: DIM.Y0, h})
  bracketBand(parent, {w, d, y: DIM.Y0 + h - 1.6})
  addHipRoof(parent, {W: w + 14, D: d + 12, L: w - 6, h: 3, lift: 0.8, y: DIM.Y0 + h})
  const uy0 = DIM.Y0 + h + 2, uy1 = uy0 + 4
  box(w - 8, uy1 - uy0, d - 8, M.wall, 0, (uy0 + uy1) / 2, z, parent)
  bracketBand(parent, {w: w - 6, d: d - 6, y: uy1 - 1.3, spacing: 2.4})
  addHipRoof(parent, {W: w + 4, D: d + 4, L: w - 26, h: 6, lift: 0.8, y: uy1, gable: true})
}

// ---------- 场景 ----------
export function createScene({container, markersLayer}) {
  let view = 'hall'
  const renderer = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance'})
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap   // PCFSoftShadowMap 在当前 Three.js 版本已移除
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.0
  renderer.outputColorSpace = THREE.SRGBColorSpace
  container.prepend(renderer.domElement)
  initTextures()

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0xe3ebf3)
  scene.fog = new THREE.Fog(0xe3ebf3, 260, 720)
  const camera = new THREE.PerspectiveCamera(46, 1, 0.5, 1500)
  camera.position.set(...PRESETS.hall.front.pos)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true; controls.dampingFactor = 0.08
  controls.minDistance = 14; controls.maxDistance = 280
  controls.maxPolarAngle = Math.PI / 2 - 0.03
  controls.target.set(...PRESETS.hall.front.target)
  controls.enablePan = true; controls.screenSpacePanning = false
  // 用户交互计量：只在拖动 / 双指 / 滚轮期间累计旋转角与缩放比例，供教学步骤判定“已完成观察动作”
  const inter = {base: null, rotated: 0, zoomed: 0}

  scene.add(new THREE.HemisphereLight(0xeaf1f8, 0xb8a888, 0.95))
  const sun = new THREE.DirectionalLight(0xfff1d6, 1.7)
  sun.position.set(90, 130, 70); sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, {left: -170, right: 170, top: 170, bottom: -170, near: 20, far: 500})
  sun.shadow.bias = -0.0008
  sun.target.position.set(0, 0, -60); scene.add(sun, sun.target)
  // 北向补光：殿后的云龙阶石处在主光阴影中，补光让石雕可读（不投影）
  const fill = new THREE.DirectionalLight(0xeaf2ff, 0.9)
  fill.position.set(-40, 90, -260); fill.target.position.set(0, 4, -150); scene.add(fill, fill.target)

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), M.ground)
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground)
  const world = new THREE.Group(); scene.add(world)
  buildPlatform(world)
  buildStairs(world, {zEdge: DIM.PLATFORM.southZ, dir: 1, slabWidth: 4, slabMat: M.danbi})
  buildStairs(world, {zEdge: DIM.PLATFORM.northZ, dir: -1, slabWidth: 6, slabMat: M.yunlong})
  buildTaihe(world)
  buildZhonghe(world)
  buildBaohe(world)

  // ---- 热点投影到屏幕 ----
  const markerEls = new Map()
  let active = []
  const tmp = new THREE.Vector3(), dir = new THREE.Vector3()
  function projectMarkers() {
    const w = container.clientWidth, hgt = container.clientHeight
    for (const hs of active) {
      const el = markerEls.get(hs.id)
      if (!el) continue
      tmp.set(...hs.anchor)
      dir.copy(camera.position).sub(tmp).normalize()
      const f = hs.facing
      const facingDot = (dir.x * f[0] + dir.y * f[1] + dir.z * f[2]) / Math.hypot(f[0], f[1], f[2])
      tmp.project(camera)
      const hidden = tmp.z > 1 || tmp.z < -1 || Math.abs(tmp.x) > 1.05 || Math.abs(tmp.y) > 1.05 || facingDot < (hs.threshold ?? 0.05)
      el.classList.toggle('hidden', hidden)
      if (!hidden) el.style.transform = `translate(${(tmp.x * 0.5 + 0.5) * w}px, ${(-tmp.y * 0.5 + 0.5) * hgt}px) translate(-50%, -50%)`
    }
  }

  // ---- 相机动画 ----
  let tween = null
  function applyPreset(p, dur = 900) {
    const p0 = camera.position.clone(), t0 = controls.target.clone()
    const t1 = new THREE.Vector3(...p.target)
    // 按屏幕宽高比缩放相机距离：桌面更近，手机竖屏保持原距离
    const k = camera.aspect >= 1.3 ? 0.78 : camera.aspect >= 1 ? 0.9 : 1
    const p1 = new THREE.Vector3(...p.pos).sub(t1).multiplyScalar(k).add(t1)
    const start = performance.now(), d = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : dur
    tween = {tick(now) {
      const k = Math.min(1, (now - start) / d), e = 1 - Math.pow(1 - k, 3)
      camera.position.lerpVectors(p0, p1, e); controls.target.lerpVectors(t0, t1, e)
      if (k >= 1) { tween = null; inter.base = null }
    }}
  }

  // ---- 尺寸与循环 ----
  let raf = 0, disposed = false
  function resize() {
    const w = container.clientWidth, hgt = container.clientHeight
    if (!w || !hgt) return
    renderer.setSize(w, hgt, false)
    camera.aspect = w / hgt; camera.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(resize); ro.observe(container); resize()
  function loop(now) {
    if (disposed) return
    raf = requestAnimationFrame(loop)
    tween?.tick(now)
    controls.update()
    if (!tween) {   // 镜头动画期间不计入；以动画结束（或重置）时的方位 / 距离为基线
      const az = controls.getAzimuthalAngle(), dist = camera.position.distanceTo(controls.target) || 1
      if (!inter.base) inter.base = {az, dist}
      inter.rotated = Math.max(inter.rotated, Math.abs(az - inter.base.az))
      inter.zoomed = Math.max(inter.zoomed, (inter.base.dist - dist) / inter.base.dist)
    }
    projectMarkers()
    renderer.render(scene, camera)
  }
  raf = requestAnimationFrame(loop)

  const api = {
    renderer, camera, controls, scene,
    setHotspots(list) {
      active = list
      for (const hs of list) {
        if (!markerEls.has(hs.id)) {
          const el = document.createElement('button')
          el.type = 'button'; el.className = 'hotspot'; el.dataset.id = hs.id
          el.setAttribute('aria-label', hs.label)
          el.innerHTML = `<span class="pin">${hs.mark || '●'}</span><span class="lbl">${hs.label}</span>`
          markersLayer.append(el)
          markerEls.set(hs.id, el)
        }
      }
      for (const [id, el] of markerEls) if (!list.some((h) => h.id === id)) { el.remove(); markerEls.delete(id) }
    },
    setPreset(name, dur) { const p = PRESETS[view][name]; if (p) applyPreset(p, dur) },
    focus(id, dur = 900) { if (FOCUS[id]) applyPreset(FOCUS[id], dur) },
    setView(v, dur = 900) { view = v; applyPreset(Object.values(PRESETS[v])[0], dur) },
    resize,
    resetInteraction() { inter.rotated = 0; inter.zoomed = 0; inter.base = null },
    getView() { return view },
    interaction() { return {rotated: inter.rotated, zoomed: inter.zoomed} },
    dispose() {
      disposed = true; cancelAnimationFrame(raf); ro.disconnect(); controls.dispose()
      renderer.forceContextLoss()   // 立即释放 WebGL 上下文，避免反复进出页面后耗尽浏览器的上下文配额
      renderer.domElement.remove(); markerEls.forEach((el) => el.remove()); markerEls.clear()
    },
  }
  if (typeof window !== 'undefined') window.__gugongScene = api   // 调试/验收用只读句柄
  return api
}
