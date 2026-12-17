import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ids } from './parts'

const V = (...a) => new T.Vector3(...a)
const { sin, cos, PI } = Math
const curve = (points) => new T.CatmullRomCurve3(points.map((p) => V(...p)))
const colors = { red: 0xd33834, blue: 0x3156ac, purple: 0x99415d, coral: 0xdc5652 }

// Sweep a varying radius along the centerline, rolling open ends into a dark lumen.
function vessel(group, points, r, color, open = false) {
  const line = curve(points),
    n = points.length * 4,
    m = open ? 48 : 9
  const frame = line.computeFrenetFrames(n, false)
  const positions = [],
    indices = [],
    shades = []
  const rows = Array.from({ length: n + 1 }, (_, i) => [i, 1, 1])
  if (open)
    rows.push([n, 0.93, 1.3], [n, 0.8, 1.1], [n, 0.76, 0.48], [n - 2, 0.73, 0.16], [n - 3, 0, 0.08])
  rows.forEach(([i, scale, tint], k) => {
    const u = i / n,
      p = line.getPointAt(u)
    const radius = typeof r === 'number' ? r : r(u)
    for (let j = 0; j < m; j++) {
      const a = (j * 2 * PI) / m
      const w = radius * scale * (1 + 0.024 * sin(3 * a + 5 * u) + 0.013 * cos(a * 5 - 11 * u))
      const v = p
        .clone()
        .addScaledVector(frame.normals[i], w * cos(a))
        .addScaledVector(frame.binormals[i], w * sin(a))
      positions.push(...v.toArray())
      shades.push(
        ...new T.Color(color).multiplyScalar(tint * (0.94 + 0.06 * sin(a * 6 + u * 7))).toArray(),
      )
      if (k) {
        const b = k * m + j,
          c = k * m + ((j + 1) % m)
        indices.push(b - m, c - m, b, b, c - m, c)
      }
    }
  })
  mesh(group, positions, indices, shades)
}
function mesh(group, pos, index, colors) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const uv = []
  for (let i = 0; i < pos.length; i += 3) uv.push(pos[i] + pos[i + 2] * 0.3, pos[i + 1])
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  const obj = new T.Mesh(g, group.userData.mat)
  group.add(obj)
  return obj
}
function lobe(group, center, size, color, tilt = 0, wrinkle = 0.025) {
  const g = new T.SphereGeometry(1, 72, 48)
  const p = g.attributes.position,
    colors = []
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const d = wrinkle * (sin(x * 8 + y * 5) + 0.5 * cos(y * 15 + z * 6) + 0.22 * sin(y * 27 + x * 9))
    p.setXYZ(i, x * (1 + d), y * (1 + d), z * (1 + d))
    colors.push(...new T.Color(color).multiplyScalar(0.91 + d * 2 + 0.07 * sin(4 * x + 2 * z)).toArray())
  }
  const obj = mesh(group, p.array, g.index, colors)
  obj.position.set(...center)
  obj.scale.set(...size)
  obj.rotation.z = tilt
}

// An oblique tapered shell. Two closed sectors meet along the interventricular groove.
function surface(t, a, lift = 0) {
  const r = Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) * (1.68 - 1.01 * t)
  const ridge =
    1 +
    0.035 * sin(a * 3 + t * 5) +
    0.012 * sin(7 * a - t * 8) +
    0.006 * cos(13 * a + t * 12) +
    0.006 * sin(a * 19 + t * 24)
  const x = -0.21 + 0.97 * t ** 1.7
  return [
    x + (r * ridge + lift) * sin(a),
    0.67 - 2.8 * t + 0.13 * sin(a) * r,
    (0.81 * r * ridge + lift) * cos(a) - 0.05,
  ]
}
function seam(t) {
  return -0.46 + 1.24 * t + 0.1 * sin(8 * t) + 0.03 * sin(17 * t)
}
function ventricle(group, left) {
  const pos = [],
    index = [],
    colors = []
  for (let i = 0; i <= 96; i++) {
    const t = i / 96
    for (let j = 0; j <= 100; j++) {
      const a = seam(t) + ((left ? 1 : -1) * PI * j) / 100
      const edge = Math.min(j, 100 - j)
      const shade =
        (0.78 +
          0.15 * sin(t * 5 + a) +
          0.09 * sin(a * 7 + 6 * t) +
          0.045 * cos(34 * a + t * 48) +
          0.04 * sin(a * 61 + t * 65)) *
        (1 - 0.43 * Math.exp(-edge / 4)) *
        (1 - 0.55 * Math.exp(-(((t - 0.206) / 0.075) ** 2)))
      colors.push(...new T.Color(left ? 0xeb5449 : 0xd34248).multiplyScalar(shade).toArray())
      pos.push(...surface(t, a, -0.021 * Math.exp(-edge)))
      if (i && j) {
        const k = i * 101 + j
        index.push(k - 102, k - 1, k, k - 102, k, k - 101)
      }
    }
  }
  // close the partition
  for (let i = 0; i < 96; i++) {
    const k = i * 101
    index.push(k, k + 100, k + 101, k + 100, k + 201, k + 101)
  }
  mesh(group, pos, index, colors)
  let seed = left ? 361 : 27
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  function branch(t, a, end, b, r, c, depth) {
    const path = []
    for (let i = 0; i <= 24; i++) {
      const u = i / 24,
        y = t + u * (end - t) + 0.012 * sin(u * PI * 2),
        x = a + (b - a) * u ** 1.2 + 0.032 * sin(10 * u) * sin(PI * u) + 0.006 * rand()
      path.push(surface(y, seam(y) + (left ? x : -x), r * (1 - u) * 0.32))
      if (depth && [3, 7, 11, 16, 21].includes(i)) {
        branch(
          y,
          x,
          Math.min(0.978, y + 0.09 + rand() * 0.19),
          Math.min(
            3.1,
            Math.max(0.04, x + (depth === 2 ? 1 : rand() > 0.5 ? 1 : -1) * (0.24 + rand() * 0.74)),
          ),
          r * 0.46,
          c,
          depth - 1,
        )
      }
    }
    vessel(group, path, (u) => r * (1 - 0.9 * u), c)
  }
  branch(0.09, 0.037, 0.982, 0.1, 0.043, left ? 0xb32224 : 0x523363, 2)
  branch(0.13, 0.01, 0.35, 2.95, 0.041, 0xa32629, 2)
  branch(0.16, 0.02, 0.39, 2.8, 0.028, 0x59335b, 1)
  branch(0.27, 1.03, 0.83, 1.1, 0.023, 0xb5262a, 1)
  branch(0.31, 2.88, 0.88, 2.52, 0.035, 0x8a212d, 1)
  // Keep the coronary tree selectable with its chamber in one draw call.
  const geometries = group.children.map((o) => o.geometry)
  const combined = mergeGeometries(geometries)
  group.clear().add(new T.Mesh(combined, group.userData.mat))
  geometries.forEach((g) => g.dispose())
}
export function makeHeart() {
  const root = new T.Group()
  const noise = new Uint8Array(256 * 256)
  for (let i = 0; i < noise.length; i++) noise[i] = Math.random() * 255
  const tex = new T.DataTexture(noise, 256, 256, T.RedFormat)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = tex.minFilter = T.LinearFilter
  tex.needsUpdate = true
  const groups = {}
  for (const id of ids) {
    const g = (groups[id] = new T.Group())
    g.name = id
    g.userData.mat = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.42,
      side: T.DoubleSide,
      bumpMap: tex,
      bumpScale: 0.002,
    })
    root.add(g)
  }
  const {
    aorta: a,
    pulmonary_artery: p,
    vena_cava: v,
    right_atrium: r,
    left_atrium: l,
    aortic_valve: h,
  } = groups
  ventricle(groups.right_ventricle, false)
  ventricle(groups.left_ventricle, true)
  vessel(
    a,
    [
      [0.51, -1, -0.65],
      [0.52, 0.45, -0.72],
      [0.5, 1.33, -0.42],
      [0.19, 1.58, -0.17],
      [-0.22, 1.51, 0.02],
      [-0.42, 1.22, 0.13],
      [-0.36, 0.88, 0.18],
      [-0.08, 0.32, 0.1],
    ],
    (u) => 0.275 + 0.071 * sin(u * PI),
    colors.red,
  )
  vessel(
    a,
    [
      [-0.28, 1.46, 0.02],
      [-0.35, 1.87, 0.04],
      [-0.55, 2.19, 0.18],
    ],
    (u) => 0.209 - 0.068 * u,
    colors.red,
    true,
  )
  vessel(
    a,
    [
      [0.01, 1.58, -0.04],
      [-0.01, 1.98, 0],
      [0.06, 2.32, 0.11],
    ],
    (u) => 0.155 - 0.042 * u,
    colors.red,
    true,
  )
  vessel(
    a,
    [
      [0.27, 1.51, -0.21],
      [0.39, 1.91, -0.18],
      [0.58, 2.12, -0.03],
    ],
    (u) => 0.175 - 0.043 * u,
    colors.red,
    true,
  )
  vessel(
    v,
    [
      [-0.81, -0.75, -0.45],
      [-0.96, 0.05, -0.4],
      [-0.93, 0.98, -0.21],
      [-1.02, 1.77, 0.04],
    ],
    (u) => 0.245 - 0.03 * u,
    colors.blue,
    true,
  )
  vessel(
    v,
    [
      [-0.97, 1.38, -0.11],
      [-1.21, 1.48, -0.1],
      [-1.46, 1.55, 0],
    ],
    0.136,
    colors.blue,
    true,
  )
  for (const side of [-1, 1]) {
    for (const y of [0.47, 0.78]) {
      vessel(
        l,
        [
          [0.29, 0.47, -0.52],
          [0.93 * side, y, -0.52],
          [1.48 * side, y + 0.08, -0.28],
        ],
        0.14,
        colors.red,
        true,
      )
    }
  }
  lobe(l, [0.24, 0.48, -0.56], [0.86, 0.61, 0.49], colors.coral)
  lobe(r, [-0.99, 0.25, -0.03], [0.57, 0.78, 0.67], colors.purple, -0.25, 0.04)
  lobe(r, [-0.78, 0.65, 0.33], [0.48, 0.27, 0.32], 0xaf4359, 0.34, 0.055)
  vessel(
    p,
    [
      [0.05, 0.92, -0.23],
      [-0.62, 1.02, -0.34],
      [-1.42, 1.16, -0.17],
    ],
    0.185,
    colors.blue,
    true,
  )
  vessel(
    p,
    [
      [-0.34, 0.05, 0.51],
      [-0.04, 0.59, 0.53],
      [0.23, 1.01, 0.4],
      [0.64, 1.17, 0.19],
      [1.06, 1.2, 0.12],
      [1.49, 1.34, 0.27],
    ],
    (u) => 0.32 - 0.119 * u,
    0x446ac0,
    true,
  )
  lobe(l, [0.84, 0.5, 0.19], [0.53, 0.49, 0.42], 0xca4d58, -0.27, 0.05)
  lobe(l, [0.61, 0.74, 0.44], [0.39, 0.21, 0.21], 0xd85558, -0.3, 0.067)
  const ring = new T.TorusGeometry(0.28, 0.048, 16, 64)
  const valve = new T.Mesh(ring, new T.MeshStandardMaterial({ color: 0xe99f69 }))
  h.add(valve)
  for (let i = 0; i < 3; i++) {
    const angle = (i * PI * 2) / 3
    lobe(h, [0.14 * cos(angle), 0.14 * sin(angle), 0], [0.15, 0.198, 0.049], 0xffce96, angle)
  }
  return root
}
