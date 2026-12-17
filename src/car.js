import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import bullIcon from './redbull.svg?raw'
import { ids } from './parts'

const v = (...xyz) => new T.Vector3(...xyz)
const pi = Math.PI
const blue = 0x092376,
  navy = 0x041337,
  black = 0x080a10,
  carbon = 0x1a1d23,
  red = 0xef092f,
  yellow = 0xffc300,
  steel = 0x717785

// Rounded body sections along the car's longitudinal axis: x, center height, half width, half height.
function shell(keys, exponent = 0.63) {
  const spline = new T.CatmullRomCurve3(
    keys.map(([, y, w, h]) => v(y, w, h)),
    false,
    'catmullrom',
    0.42,
  )
  const rows = []
  for (let i = 0; i < keys.length - 1; i++) {
    for (let step = 0; step < 5; step++) {
      const t = step / 5
      rows.push([
        T.MathUtils.lerp(keys[i][0], keys[i + 1][0], t),
        ...spline.getPoint((i + t) / (keys.length - 1)).toArray(),
      ])
    }
  }
  rows.push(keys.at(-1))
  const vertices = [],
    indices = []
  const pow = (x) => Math.sign(x) * Math.abs(x) ** exponent
  rows.forEach(([x, y, w, h], i) => {
    for (let j = 0; j < 24; j++) {
      const angle = (pi * j) / 12
      vertices.push(x, y + h * pow(Math.cos(angle)), w * pow(Math.sin(angle)))
      const a = i * 24 + j,
        b = i * 24 + ((j + 1) % 24)
      if (i) indices.push(a - 24, b - 24, a, a, b - 24, b)
      if (i === 0 && j > 0 && j < 23) indices.push(0, b, a)
      if (i === rows.length - 1 && j > 0 && j < 23) indices.push(i * 24, a, b)
    }
  })
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('uv', new T.BufferAttribute(new Float32Array((vertices.length / 3) * 2), 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

// Sweep a cambered airfoil between span stations, with separate upper and lower skins.
function aerofoil(front, flap) {
  const points = [],
    index = []
  for (let i = 0; i <= 48; i++) {
    const span = i / 24 - 1,
      t = Math.abs(span)
    for (let j = 0; j < 24; j++) {
      const angle = (j * pi) / 12
      const u = (1 - Math.cos(angle)) * 0.5
      const thickness = Math.sin(angle) * (1 - 0.65 * u)
      const load = Math.sin(t * pi) ** 2
      if (front) {
        const chord = (flap === 0 ? 0.233 : 0.142) * (1 - 0.21 * t + 0.18 * load)
        const x = -2.641 + 0.105 * t * t + (flap === 0 ? 0 : 0.195 + (flap - 1) * 0.118) + chord * u
        const y =
          -0.397 +
          0.028 * t +
          0.021 * load +
          (flap === 0 ? 0 : 0.049 + (flap - 1) * 0.063) +
          u * u * (0.033 + flap * 0.017 + 0.035 * load) +
          thickness * 0.021
        points.push(x, y, span * 0.924)
      } else {
        const x = 2.002 + flap * 0.194 + u * (flap ? 0.183 : 0.227) + 0.041 * t * t
        const y =
          0.236 + 0.091 * t ** 4 + flap * 0.137 + (flap ? 0.144 : 0.116) * u ** 1.5 + 0.029 * thickness
        points.push(x, y, span * 0.582)
      }
      if (i) {
        const a = i * 24 + j,
          b = i * 24 + ((j + 1) % 24)
        index.push(a - 24, a, b, b, b - 24, a - 24)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('uv', new T.BufferAttribute(new Float32Array((points.length / 3) * 2), 2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return geo
}
function plate(coords, depth) {
  const shape = new T.Shape(coords.map(([x, y]) => new T.Vector2(x, y)))
  return new T.ExtrudeGeometry(shape, {
    depth,
    bevelThickness: 0.004,
    bevelSize: 0.006,
    bevelSegments: 3,
  }).translate(0, 0, -depth / 2)
}

function rubber() {
  const data = new Uint8Array(256 * 256)
  let seed = 3441
  for (let i = 0; i < data.length; i++) {
    seed = (seed * 16807) % 2147483647
    data[i] = Math.floor(94 + (seed / 2147483647) * 122 + 21 * Math.sin((i % 256) * 1.09))
  }
  const texture = new T.DataTexture(data, 256, 256, T.RedFormat)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.repeat.set(3, 1)
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return new T.MeshStandardMaterial({
    color: 0x101012,
    roughness: 0.57,
    bumpMap: texture,
    bumpScale: 0.0018,
    envMapIntensity: 0.53,
    side: T.DoubleSide,
  })
}

function artwork(draw, w = 1024, h = 256) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')
  draw(c, w, h)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return new T.MeshBasicMaterial({
    map: texture,
    alphaTest: 0.32,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  })
}
function text(label, color = 'white', bg = null) {
  return artwork((c, w, h) => {
    if (bg) {
      c.fillStyle = bg
      c.fillRect(0, 0, w, h)
    }
    c.fillStyle = color
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = label === 'ORACLE' ? '500 217px Arial' : '900 212px Arial'
    if (label === 'Red Bull') {
      c.strokeStyle = 'white'
      c.lineWidth = 9
      c.strokeText(label, w / 2, h * 0.54, w * 0.96)
    }
    c.fillText(label, w / 2, h * 0.54, w * 0.96)
  })
}

export function makeShadow() {
  const map = artwork(
    (c) => {
      function blob(x, y, w, h, alpha) {
        c.save()
        c.translate(x, y)
        c.scale(w, h)
        const gradient = c.createRadialGradient(0, 0, 0.12, 0, 0, 1)
        gradient.addColorStop(0, `rgba(10,23,44,${alpha})`)
        gradient.addColorStop(1, 'rgba(10,23,44,0)')
        c.fillStyle = gradient
        c.fillRect(-1, -1, 2, 2)
        c.restore()
      }
      blob(512, 256, 510, 240, 0.28)
      blob(560, 256, 358, 181, 0.83)
      blob(137, 256, 87, 207, 0.56)
      for (const x of [254, 774])
        for (const y of [129, 383]) {
          blob(x, y, 97, 72, 0.64)
          blob(x, y, 41, 33, 0.97)
        }
    },
    1024,
    512,
  )
  map.alphaTest = 0
  map.transparent = true
  map.depthWrite = false
  const shadow = new T.Mesh(new T.PlaneGeometry(6.6, 3.3), map)
  shadow.rotation.x = -pi / 2
  shadow.position.y = -0.46
  const group = new T.Group()
  group.add(shadow)
  return group
}
export function makeCar() {
  const root = new T.Group(),
    groups = {},
    cache = new Map()
  for (const key of ids) {
    const g = new T.Group()
    g.name = key
    groups[key] = g
    root.add(g)
  }
  function add(key, geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = groups[key]
    if (!cache.has(key)) cache.set(key, new Map())
    const mats = cache.get(key)
    if (!mats.has(color))
      mats.set(
        color,
        color.isMaterial
          ? color.clone()
          : [blue, navy, red, yellow].includes(color)
            ? new T.MeshPhysicalMaterial({
                color,
                roughness: 0.235,
                metalness: 0.42,
                clearcoat: 0.7,
                clearcoatRoughness: 0.18,
                side: T.DoubleSide,
              })
            : new T.MeshStandardMaterial({
                color,
                side: T.DoubleSide,
                roughness: color === black ? 0.56 : 0.34,
                metalness: color === steel ? 0.91 : 0.36,
                envMapIntensity: color === black ? 0.23 : color === carbon ? 0.5 : 1,
              }),
      )
    const o = new T.Mesh(geo, mats.get(color))
    o.position.set(x, y, z)
    o.rotation.set(rx, ry, rz)
    g.add(o)
    return o
  }
  const box = (key, c, w, h, d, ...p) => add(key, new T.BoxGeometry(w, h, d), c, ...p)
  const rounded = (key, c, w, h, d, r, ...p) => add(key, new RoundedBoxGeometry(w, h, d, 3, r), c, ...p)
  const sticker = (key, c, w, h, ...p) => add(key, new T.PlaneGeometry(w, h), c, ...p)
  const wrap = (mesh, art, w, h, x, y, z, rx, ry, rz, depth = 0.31) => {
    mesh.updateMatrixWorld()
    add(
      mesh.parent.name,
      new DecalGeometry(mesh, v(x, y, z), new T.Euler(rx, ry, rz), v(w, h, depth)),
      art,
    )
  }
  const rod = (key, c, r, a, b) => {
    const from = v(...a),
      to = v(...b),
      mid = from.clone().lerp(to, 0.5)
    const m = add(key, new T.CylinderGeometry(r, r, from.distanceTo(to), 10), c, ...mid.toArray())
    m.quaternion.setFromUnitVectors(v(0, 1, 0), to.sub(from).normalize())
  }
  const disc = (key, c, r, d, x, y, z) =>
    add(key, new T.CylinderGeometry(r, r, d, 56), c, x, y, z, pi / 2)
  const ring = (key, c, r, t, x, y, z) => add(key, new T.TorusGeometry(r, t, 8, 64), c, x, y, z)
  const oracle = text('ORACLE'),
    bull = text('Red Bull', '#ff1742'),
    ford = text('Ford'),
    number = artwork(
      (c) => {
        c.font = 'italic 900 246px Arial'
        c.fillStyle = 'white'
        c.textAlign = 'center'
        c.fillText('3', 128, 215)
      },
      256,
      256,
    )
  const pirelli = artwork(
    (c) => {
      c.translate(256, 256)
      c.fillStyle = '#f93837'
      c.font = 'italic 900 32px Arial'
      c.textAlign = 'center'
      for (const name of ['PIRELLI', 'P ZERO']) {
        ;[...name].forEach((letter, i) => {
          c.save()
          c.rotate((i - (name.length - 1) / 2) * 0.126)
          c.fillText(letter, 0, -191)
          c.restore()
        })
        c.rotate(pi)
      }
    },
    512,
    512,
  )
  const chargingBull = artwork(
    (c) => {
      c.fillStyle = '#ffce00'
      c.beginPath()
      c.arc(271, 186, 169, 0, pi * 2)
      c.fill()
      c.fillStyle = '#f00b36'
      c.translate(1011, -341)
      c.scale(-56, 41)
      c.lineWidth = 0.19
      c.strokeStyle = '#fff'
      c.clip(new Path2D('M0 6H11.75L13 8.4 15.5 10 16.4 13.5 17.8 15.2 16.3 15.9 12 16 11 19H0Z'))
      const shape = new Path2D(bullIcon.match(/ d="([^"]+)"/)[1])
      c.stroke(shape)
      c.fill(shape)
    },
    1024,
    360,
  )
  const tire = rubber()
  for (const axle of [-1.67, 1.7]) {
    const rear = axle > 0,
      d = rear ? 0.37 : 0.29
    for (const s of [-1, 1]) {
      const z = s * (0.965 - d / 2),
        outer = s * 0.965,
        y = -0.091
      const key = 'wheels'
      const profile = [
        [0.213, 0],
        [0.235, 0],
        [0.248, -0.002],
        [0.275, -0.004],
        [0.297, -0.003],
        [0.315, 0],
        [0.334, 0.005],
        [0.347, 0.016],
        [0.352, 0.029],
        [0.354, 0.051],
        [0.355, d * 0.41],
      ]
      const edges = profile.map(([r, offset]) => new T.Vector2(r, -d / 2 + offset))
      const section = [...edges, ...edges.map((p) => new T.Vector2(p.x, -p.y)).reverse()]
      add(key, new T.LatheGeometry(section, 88), tire, axle, y, z, pi / 2)
      for (const r of [0.246, 0.311, 0.317]) ring(key, 0x242427, r, 0.0017, axle, y, outer + s * 0.002)
      ring(key, 0xed1728, 0.302, 0.003, axle, y, outer + s * 0.005)
      ring(key, 0xed1728, 0.254, 0.002, axle, y, outer + s * 0.005)
      sticker(key, pirelli, 0.7, 0.7, axle, y, outer + s * 0.007, 0, s < 0 ? pi : 0)
      disc(key, black, 0.228, d - 0.08, axle, y, z)
      ring(key, steel, 0.22, 0.006, axle, y, outer)
      ring(key, carbon, 0.207, 0.013, axle, y, outer - s * 0.009)
      disc(key, carbon, 0.156, 0.02, axle, y, outer - s * 0.034)
      for (const r of [0.084, 0.119, 0.149]) ring(key, black, r, 0.004, axle, y, outer - s * 0.022)
      for (let i = 0; i < 14; i++) {
        const a = (i * pi) / 7
        box(
          key,
          0x37393d,
          0.165,
          0.013,
          0.023,
          axle + 0.127 * Math.cos(a),
          y + 0.127 * Math.sin(a),
          outer - s * 0.008,
          0,
          0,
          a + 0.13,
        )
      }
      disc(key, carbon, 0.07, 0.04, axle, y, outer - s * 0.013)
      ring(key, steel, 0.045, 0.005, axle, y, outer + s * 0.01)
      disc(key, black, 0.038, 0.047, axle, y, outer - s * 0.012)
      for (let bolt = 0; bolt < 6; bolt++) {
        const a = (bolt * pi) / 3
        disc(
          key,
          steel,
          0.005,
          0.006,
          axle + 0.056 * Math.sin(a),
          y + 0.056 * Math.cos(a),
          outer + s * 0.008,
        )
      }
      for (const height of [-0.18, 0.033]) {
        for (const sign of [-1, 1]) {
          rod(
            'suspension',
            carbon,
            0.019,
            [axle + sign * 0.36, height + 0.033, s * 0.11],
            [axle, height, s * 0.72],
          )
        }
      }
      rod('suspension', black, 0.024, [axle + 0.16, 0.112, s * 0.14], [axle, -0.22, s * 0.73])
      rod('suspension', steel, 0.01, [axle - 0.17, -0.08, s * 0.17], [axle - 0.06, -0.103, s * 0.73])
    }
  }
  const chassis = 'nose'
  const nose = add(
    chassis,
    shell([
      [-2.56, -0.26, 0.075, 0.049],
      [-2.27, -0.14, 0.103, 0.08],
      [-1.83, 0.002, 0.124, 0.103],
      [-1.34, 0.062, 0.155, 0.136],
      [-0.84, 0.052, 0.235, 0.183],
      [-0.52, -0.02, 0.31, 0.28],
      [-0.22, -0.07, 0.34, 0.304],
      [0.29, -0.09, 0.33, 0.266],
    ]),
    blue,
  )
  add(
    chassis,
    shell([
      [-2.61, -0.27, 0.049, 0.031],
      [-2.55, -0.244, 0.09, 0.06],
      [-2.26, -0.132, 0.109, 0.083],
      [-2.05, -0.065, 0.118, 0.095],
    ]),
    yellow,
  )
  wrap(nose, number, 0.15, 0.224, -1.9, 0.098, 0, -pi / 2, 0, -pi / 2, 0.17)
  wrap(nose, bull, 0.51, 0.18, -1.38, 0.209, 0, -pi / 2, 0, 0)
  wrap(nose, oracle, 0.36, 0.16, -0.86, 0.245, 0, -pi / 2, 0, 0)
  const floor = 'floor'
  add(
    floor,
    shell(
      [
        [-1.12, -0.386, 0.21, 0.013],
        [-0.94, -0.383, 0.59, 0.018],
        [-0.79, -0.382, 0.764, 0.022],
        [0.24, -0.379, 0.751, 0.025],
        [1.02, -0.379, 0.752, 0.024],
        [1.26, -0.376, 0.671, 0.024],
        [1.42, -0.365, 0.566, 0.028],
        [1.97, -0.344, 0.554, 0.03],
      ],
      0.22,
    ),
    black,
  )
  box(floor, carbon, 0.75, 0.055, 1.24, 1.96, -0.32, 0, 0, 0, 0.18)
  for (let i = -3; i <= 3; i++) box(floor, black, 0.49, 0.125, 0.018, 2.06, -0.332, i * 0.19)
  const wing = 'front_wing',
    rear = 'rear_wing'
  const flaps = [0, 1, 2].map((i) => add(wing, aerofoil(true, i), i === 0 ? carbon : navy))
  const mobil = text('Mobil 1'),
    hp = text('HPE'),
    partner = text('TAG HEUER'),
    rokt = text('ROKT')
  for (const s of [-1, 1]) {
    add(
      wing,
      plate(
        [
          [-2.58, -0.408],
          [-2.55, -0.35],
          [-2.38, -0.229],
          [-2.249, -0.166],
          [-2.08, -0.15],
          [-2.093, -0.335],
          [-2.22, -0.389],
        ],
        0.016,
      ),
      blue,
      0,
      0,
      s * 0.918,
    )
    rod(wing, red, 0.009, [-2.57, -0.401, s * 0.932], [-2.18, -0.378, s * 0.932])
    rod(wing, carbon, 0.013, [-2.46, -0.397, s * 0.83], [-2.119, -0.359, s * 0.8])
    sticker(wing, mobil, 0.253, 0.081, -2.262, -0.29, s * 0.937, 0, s < 0 ? pi : 0, 0.15 * s)
    wrap(flaps[0], oracle, 0.54, 0.114, -2.5, -0.35, s * 0.51, -pi / 2, 0, -pi / 2, 0.2)
    wrap(flaps[2], rokt, 0.23, 0.065, -2.247, -0.233, s * 0.42, -pi / 2, 0, -pi / 2, 0.17)
    for (const z of [0.21, 0.52, 0.79]) {
      const x = -2.437 + 0.105 * z * z
      rod(wing, steel, 0.005, [x, -0.353, z * s], [x + 0.143, -0.217, z * s])
    }
    rod(rear, black, 0.026, [1.92, -0.23, s * 0.136], [2.155, 0.296, s * 0.121])
    add(
      rear,
      plate(
        [
          [2.034, 0.332],
          [2.038, 0.428],
          [2.18, 0.544],
          [2.42, 0.602],
          [2.427, 0.37],
          [2.368, 0.14],
          [2.264, 0.082],
          [2.154, 0.088],
        ],
        0.02,
      ),
      navy,
      0,
      0,
      s * 0.584,
    )
    sticker(rear, mobil, 0.305, 0.129, 2.238, 0.39, s * 0.602, 0, s < 0 ? pi : 0)
    sticker(rear, hp, 0.137, 0.066, 2.299, 0.231, s * 0.602, 0, s < 0 ? pi : 0)
    rod(rear, red, 0.008, [2.422, 0.573, s * 0.599], [2.422, 0.394, s * 0.599])
    for (const [x, y] of [
      [2.102, 0.42],
      [2.311, 0.5],
      [2.36, 0.306],
    ])
      disc(rear, steel, 0.009, 0.01, x, y, s * 0.599)
  }
  add(rear, aerofoil(false, 0), carbon)
  const upper = add(rear, aerofoil(false, 1), navy)
  add(
    rear,
    new DecalGeometry(
      upper,
      v(2.296, 0.444, 0),
      new T.Euler(0, -pi / 2, -0.9, 'ZYX'),
      v(1.06, 0.183, 0.3),
    ),
    oracle,
  )
  rod(rear, carbon, 0.014, [2.08, 0.28, 0], [2.29, 0.462, 0])
  rod(rear, steel, 0.058, [1.79, -0.122, 0], [2.22, -0.09, 0])
  rod(rear, black, 0.049, [2.213, -0.091, 0], [2.226, -0.09, 0])
  rounded(rear, carbon, 0.18, 0.14, 0.126, 0.016, 2.21, -0.235, 0)
  for (let i = 0; i < 4; i++) box(rear, red, 0.01, 0.018, 0.093, 2.301, -0.27 + i * 0.025, 0)
  const pods = 'sidepods'
  add(
    pods,
    shell([
      [0.285, -0.09, 0.329, 0.266],
      [0.48, -0.111, 0.307, 0.233],
      [1.35, -0.19, 0.207, 0.207],
      [1.96, -0.205, 0.15, 0.131],
    ]),
    blue,
  )
  for (const s of [-1, 1]) {
    const side = add(
      pods,
      shell([
        [-0.56, -0.07, 0.19, 0.131],
        [-0.44, -0.07, 0.26, 0.187],
        [-0.18, -0.095, 0.297, 0.214],
        [0.32, -0.122, 0.274, 0.195],
        [0.8, -0.161, 0.21, 0.154],
        [1.19, -0.251, 0.127, 0.079],
        [1.44, -0.296, 0.055, 0.046],
      ]),
      blue,
      0,
      0,
      s * 0.415,
    )
    rounded(pods, navy, 0.134, 0.178, 0.423, 0.052, -0.533, -0.012, s * 0.436, 0, 0, 0.15)
    rounded(pods, black, 0.068, 0.115, 0.364, 0.031, -0.593, -0.002, s * 0.444, 0, 0, 0.15)
    rounded(pods, blue, 0.193, 0.035, 0.452, 0.016, -0.578, 0.059, s * 0.45, 0, 0, 0.12)
    wrap(side, oracle, 0.79, 0.142, 0.047, -0.065, s * 0.718, 0, s < 0 ? pi : 0, -0.063 * s)
    wrap(side, bull, 0.695, 0.103, 0.124, 0.033, s * 0.56, 0, s < 0 ? pi : 0, -0.03 * s, 0.38)
    wrap(side, hp, 0.18, 0.085, -0.29, -0.172, s * 0.694, 0, s < 0 ? pi : 0, 0)
    wrap(side, partner, 0.32, 0.084, 0.11, -0.19, s * 0.677, 0, s < 0 ? pi : 0, 0)
    add(
      floor,
      plate(
        [
          [-0.899, -0.379],
          [-0.758, -0.271],
          [-0.568, -0.28],
          [-0.426, -0.327],
          [0.23, -0.359],
          [1.08, -0.29],
          [1.28, -0.34],
          [1.105, -0.37],
        ],
        0.009,
      ),
      carbon,
      0,
      0,
      s * 0.752,
    )
    for (let i = 0; i < 4; i++)
      add(
        floor,
        plate(
          [
            [-0.15, -0.369],
            [-0.108, -0.267],
            [0.054, -0.236],
            [0.113, -0.331],
            [0.142, -0.36],
          ],
          0.009,
        ),
        navy,
        -0.83 + i * 0.086,
        0,
        s * (0.667 + i * 0.03),
        0,
        -s * 0.17,
      )
    rod(floor, steel, 0.006, [0.096, -0.153, s * 0.56], [0.155, -0.364, s * 0.75])
    rod(floor, steel, 0.006, [0.848, -0.172, s * 0.548], [0.89, -0.354, s * 0.75])
    for (let i = 0; i < 3; i++) {
      const x = 0.58 + i * 0.143
      rod(floor, carbon, 0.009, [x, -0.368, s * 0.626], [x + 0.074, -0.355, s * 0.745])
    }
    const edge = new T.CatmullRomCurve3([
      v(-0.79, -0.35, s * 0.756),
      v(-0.44, -0.342, s * 0.766),
      v(0.24, -0.363, s * 0.757),
      v(1.06, -0.332, s * 0.75),
    ])
    add(floor, new T.TubeGeometry(edge, 32, 0.006, 6), 0x364566)
    for (let i = 0; i < 7; i++)
      box(pods, navy, 0.026, 0.018, 0.17, 0.42 + i * 0.058, 0.048 - i * 0.011, s * 0.476, 0, 0.26 * s, 0)
    wrap(nose, ford, 0.263, 0.118, -0.856, 0.02, s * 0.24, 0, s < 0 ? pi : 0, 0)
  }
  const cover = add(
    pods,
    shell([
      [0.218, 0.111, 0.231, 0.236],
      [0.35, 0.13, 0.315, 0.347],
      [0.64, 0.104, 0.31, 0.314],
      [1.1, 0.045, 0.245, 0.235],
      [1.57, -0.039, 0.164, 0.154],
      [1.99, -0.114, 0.122, 0.074],
    ]),
    blue,
  )
  for (const s of [-1, 1]) {
    wrap(cover, chargingBull, 1.02, 0.283, 0.797, 0.212, s * 0.223, 0, s < 0 ? pi : 0, -0.202 * s, 0.44)
    wrap(cover, number, 0.29, 0.169, 1.463, 0.023, s * 0.178, 0, s < 0 ? pi : 0, 0)
  }
  add(
    pods,
    plate(
      [
        [0.378, 0.301],
        [0.43, 0.454],
        [1.468, 0.219],
        [1.59, 0.081],
        [1.11, 0.127],
      ],
      0.012,
    ),
    blue,
  )
  rod(pods, 0x315dca, 0.007, [0.446, 0.455, 0], [1.461, 0.225, 0])
  const cabin = 'cockpit'
  add(cabin, new T.SphereGeometry(1, 24, 12), black, -0.13, 0.206, 0).scale.set(0.366, 0.081, 0.218)
  add(
    cabin,
    shell([
      [0.18, 0.438, 0.112, 0.093],
      [0.32, 0.44, 0.154, 0.125],
      [0.53, 0.38, 0.126, 0.087],
      [0.74, 0.327, 0.052, 0.051],
    ]),
    yellow,
  )
  rounded(cabin, black, 0.042, 0.139, 0.185, 0.02, 0.177, 0.44, 0)
  rod(cabin, carbon, 0.013, [0.32, 0.54, 0], [0.306, 0.612, 0])
  rounded(cabin, black, 0.1, 0.035, 0.062, 0.012, 0.312, 0.615, 0)
  rod(cabin, black, 0.004, [-0.817, 0.24, 0], [-0.819, 0.388, 0])
  rounded(cabin, carbon, 0.04, 0.116, 0.246, 0.017, -0.313, 0.284, 0)
  rounded(cabin, navy, 0.013, 0.074, 0.114, 0.005, -0.288, 0.293, 0)
  for (const s of [-1, 1]) {
    rounded(cabin, black, 0.056, 0.104, 0.036, 0.016, -0.302, 0.289, 0.121 * s)
    for (let i = 0; i < 3; i++)
      rod(
        cabin,
        [yellow, red, blue][i],
        0.009,
        [-0.29, 0.313 - i * 0.023, 0.081 * s],
        [-0.278, 0.313 - i * 0.023, 0.081 * s],
      )
    rounded(cabin, carbon, 0.141, 0.173, 0.054, 0.025, 0.109, 0.269, 0.16 * s)
  }
  rod(cabin, black, 0.026, [-0.506, 0.206, 0], [-0.43, 0.373, 0])
  const halo = new T.CatmullRomCurve3([
    v(0.207, 0.26, -0.253),
    v(-0.17, 0.377, -0.25),
    v(-0.435, 0.377, 0),
    v(-0.17, 0.377, 0.25),
    v(0.207, 0.26, 0.253),
  ])
  add(cabin, new T.TubeGeometry(halo, 40, 0.024, 10), navy)
  for (const s of [-1, 1]) {
    rod(cabin, carbon, 0.013, [-0.48, 0.166, s * 0.25], [-0.482, 0.205, s * 0.524])
    rounded(cabin, blue, 0.104, 0.073, 0.173, 0.03, -0.478, 0.219, s * 0.542)
    rounded(cabin, steel, 0.012, 0.051, 0.149, 0.005, -0.426, 0.219, s * 0.542)
    sticker(cabin, hp, 0.121, 0.044, -0.532, 0.22, s * 0.542, 0, -pi / 2)
  }
  // Cutaway assemblies share the exterior's axle centers and longitudinal axis.
  const alloy = 0xa3abb3,
    gunmetal = 0x414751,
    copper = 0xc77b45,
    orange = 0xf88016
  const pipe = (id, color, r, points) =>
    add(id, new T.TubeGeometry(new T.CatmullRomCurve3(points.map((p) => v(...p))), 20, r, 8), color)
  const motor = 'engine'
  rounded(motor, gunmetal, 0.75, 0.32, 0.35, 0.034, 0.695, -0.168, 0)
  rounded(motor, carbon, 0.69, 0.067, 0.342, 0.014, 0.7, -0.304, 0)
  rounded(motor, black, 0.535, 0.12, 0.19, 0.048, 0.68, 0.204, 0)
  rounded(motor, steel, 0.296, 0.047, 0.12, 0.011, 0.682, 0.26, 0)
  rod(motor, steel, 0.067, [1.015, -0.06, 0], [1.235, -0.06, 0])
  disc(motor, alloy, 0.119, 0.14, 1.132, 0.067, 0)
  for (const s of [-1, 1]) {
    // Inboard supports remain visible once the fairing has been lifted away.
    pipe('steering', gunmetal, 0.027, [
      [-1.99, 0.018, 0.1 * s],
      [-1.39, 0.069, 0.128 * s],
      [-0.91, 0.117, 0.179 * s],
      [-0.41, 0.096, 0.218 * s],
    ])
    pipe('steering', carbon, 0.035, [
      [-1.98, -0.153, 0.112 * s],
      [-1.35, -0.155, 0.128 * s],
      [-0.898, -0.305, 0.177 * s],
    ])
    rod('steering', steel, 0.016, [-1.78, -0.148, 0.112 * s], [-1.54, 0.062, 0.117 * s])
    rod('steering', steel, 0.016, [-1.54, 0.062, 0.117 * s], [-1.32, -0.155, 0.128 * s])
    rod('steering', carbon, 0.026, [-2.379, -0.345, 0.081 * s], [-1.98, -0.153, 0.112 * s])
    rod('steering', carbon, 0.022, [-1.98, 0.018, 0.1 * s], [-2.379, -0.345, 0.081 * s])
    ring(motor, steel, 0.091, 0.032, 1.132, 0.067, 0.065 * s)
    disc(motor, black, 0.059, 0.012, 1.132, 0.067, 0.085 * s)
    rounded(motor, alloy, 0.571, 0.192, 0.155, 0.018, 0.672, 0.025, 0.131 * s, -s * 0.62)
    rounded(motor, gunmetal, 0.584, 0.051, 0.176, 0.015, 0.67, 0.12, 0.194 * s, -s * 0.62)
    rounded(motor, red, 0.475, 0.012, 0.034, 0.005, 0.67, 0.145, 0.223 * s, -s * 0.62)
    for (let i = 0; i < 3; i++) {
      const x = 0.477 + i * 0.188
      rod(motor, steel, 0.038, [x, 0.093, 0.127 * s], [x, 0.187, 0.063 * s])
      disc(motor, carbon, 0.049, 0.039, x, -0.012, 0.22 * s)
      pipe(motor, copper, 0.026, [
        [x, -0.016, 0.227 * s],
        [x + 0.021, -0.03, (0.335 - i * 0.028) * s],
        [x + 0.143, -0.127, (0.33 - i * 0.034) * s],
        [0.998, -0.108 + i * 0.036, 0.226 * s],
        [1.132, 0.067, 0.105 * s],
      ])
      for (const offset of [-0.049, 0.049])
        disc(motor, alloy, 0.009, 0.024, x + offset, 0.082, 0.257 * s)
    }
    pipe(motor, carbon, 0.036, [
      [0.892, 0.205, 0.039 * s],
      [1.015, 0.222, 0.087 * s],
      [1.129, 0.164, 0.098 * s],
    ])
    const rad = 'radiators'
    rounded(rad, gunmetal, 0.73, 0.296, 0.078, 0.011, -0.015, -0.118, 0.546 * s, -0.49 * s)
    for (let i = 0; i < 34; i++) {
      box(rad, alloy, 0.009, 0.262, 0.009, -0.347 + i * 0.02, -0.096, 0.585 * s, -0.49 * s)
    }
    for (const end of [-1, 1]) {
      rod(
        rad,
        steel,
        0.018,
        [-0.38, -0.118 + 0.125 * end, (0.546 - 0.066 * end) * s],
        [0.349, -0.118 + 0.125 * end, (0.546 - 0.066 * end) * s],
      )
      rounded(rad, alloy, 0.043, 0.308, 0.095, 0.01, -0.014 + 0.365 * end, -0.118, 0.546 * s, -0.49 * s)
      pipe(rad, 0x19598e, 0.016, [
        [0.344, -0.118 + 0.12 * end, (0.545 - 0.067 * end) * s],
        [0.455, -0.146 + 0.09 * end, 0.451 * s],
        [0.485, -0.2, 0.188 * s],
      ])
    }
    rod('gearbox', steel, 0.024, [1.7, -0.091, s * 0.127], [1.7, -0.091, s * 0.821])
    for (let i = 0; i < 5; i++)
      disc('gearbox', black, 0.055, 0.023, 1.7, -0.091, s * (0.191 + i * 0.029))
    for (const x of [-1.67, 1.7]) {
      const hub = x < 0 ? 0.807 : 0.763
      const b = 'brakes'
      disc(b, gunmetal, 0.102, 0.186, x, -0.091, (hub - 0.067) * s)
      rounded(b, carbon, 0.089, 0.294, 0.069, 0.022, x, -0.091, 0.718 * s)
      disc(b, 0x595b61, 0.176, 0.039, x, -0.091, hub * s)
      ring(b, alloy, 0.168, 0.004, x, -0.091, (hub + 0.019) * s)
      ring(b, steel, 0.113, 0.003, x, -0.091, (hub + 0.021) * s)
      disc(b, carbon, 0.097, 0.052, x, -0.091, (hub + 0.018) * s)
      disc(b, steel, 0.049, 0.078, x, -0.091, (hub + 0.049) * s)
      disc(b, black, 0.029, 0.083, x, -0.091, (hub + 0.049) * s)
      for (let i = 0; i < 24; i++) {
        const a = (i * pi) / 12
        disc(
          b,
          black,
          0.006,
          0.005,
          x + Math.cos(a) * 0.144,
          -0.091 + Math.sin(a) * 0.144,
          (hub + 0.021) * s,
        )
        if (i % 4 === 0)
          disc(
            b,
            alloy,
            0.01,
            0.017,
            x + Math.cos(a) * 0.074,
            -0.091 + Math.sin(a) * 0.074,
            (hub + 0.045) * s,
          )
      }
      rounded(b, 0xc52c22, 0.081, 0.167, 0.098, 0.024, x - Math.sign(x) * 0.138, -0.091, s * hub)
    }
    rod('steering', steel, 0.022, [-1.711, 0.019, 0.132 * s], [-1.73, -0.095, 0.71 * s])
    disc('steering', gunmetal, 0.052, 0.061, -1.709, 0.02, s * 0.103)
    rod('steering', carbon, 0.023, [-1.411, 0.032, 0.08 * s], [-0.86, -0.027, 0.145 * s])
    rounded('seat', black, 0.441, 0.127, 0.061, 0.025, -0.116, 0.248, 0.154 * s)
    rounded('seat', carbon, 0.486, 0.252, 0.033, 0.012, -0.106, 0.078, 0.147 * s)
    rod('seat', gunmetal, 0.018, [-0.317, 0.153, 0.135 * s], [-0.506, -0.128, 0.14 * s])
    rounded('seat', red, 0.305, 0.024, 0.047, 0.007, -0.04, 0.261, 0.071 * s, 0, 0, 0.254)
    rounded('seat', steel, 0.058, 0.017, 0.054, 0.004, -0.05, 0.27, 0.071 * s, 0, 0, 0.254)
    pipe('battery', orange, 0.013, [
      [-0.493, -0.182, 0.168 * s],
      [-0.584, -0.121, 0.167 * s],
      [-0.449, -0.095, 0.186 * s],
      [0.34, -0.219, 0.172 * s],
    ])
  }
  const gear = 'gearbox'
  add(
    gear,
    shell([
      [1.04, -0.176, 0.141, 0.126],
      [1.22, -0.169, 0.169, 0.14],
      [1.66, -0.134, 0.19, 0.179],
      [1.834, -0.159, 0.16, 0.15],
      [2.034, -0.178, 0.092, 0.076],
    ]),
    gunmetal,
  )
  for (let i = 0; i < 6; i++)
    rod(gear, steel, 0.134 + i * 0.007, [1.209 + i * 0.077, -0.138, 0], [1.225 + i * 0.077, -0.138, 0])
  disc(gear, steel, 0.119, 0.381, 1.7, -0.091, 0)
  rod('steering', alloy, 0.029, [-1.709, 0.019, -0.177], [-1.709, 0.019, 0.177])
  pipe('steering', steel, 0.018, [
    [-1.698, 0.019, 0],
    [-1.309, 0.033, 0],
    [-0.891, 0.102, 0],
    [-0.311, 0.269, 0],
  ])
  for (let i = 0; i < 7; i++)
    rod('steering', 0xc7a342, 0.033, [-1.427 + i * 0.041, 0.044, 0], [-1.411 + i * 0.041, 0.044, 0])
  rounded('seat', carbon, 0.515, 0.131, 0.298, 0.053, -0.12, 0.178, 0)
  rounded('seat', black, 0.115, 0.203, 0.273, 0.036, 0.098, 0.266, 0, 0, 0, -0.24)
  rounded('seat', steel, 0.068, 0.026, 0.104, 0.008, -0.142, 0.257, 0)
  rounded('seat', gunmetal, 0.481, 0.074, 0.305, 0.012, -0.103, -0.082, 0)
  rounded('battery', gunmetal, 0.781, 0.136, 0.351, 0.026, -0.127, -0.251, 0)
  for (let i = 0; i < 10; i++)
    rounded('battery', i % 2 ? steel : alloy, 0.063, 0.026, 0.306, 0.005, -0.451 + i * 0.071, -0.181, 0)
  // Batch rigid pieces per material, preserving one logical picking group per component.
  for (const g of root.children) {
    const batches = new Map()
    for (const child of g.children) {
      child.updateMatrix()
      const geo = child.geometry.applyMatrix4(child.matrix)
      if (!batches.has(child.material)) batches.set(child.material, [])
      batches.get(child.material).push(geo.index ? geo.toNonIndexed() : geo)
    }
    g.clear()
    g.userData.materials = [...batches.keys()]
    for (const [mat, geos] of batches) {
      const geometry = mergeGeometries(geos)
      const mesh = new T.Mesh(geometry, mat)
      if (['wheels', 'radiators', 'brakes'].includes(g.name)) {
        const attr = geometry.attributes.position
        const exploded = attr.clone()
        for (let i = 0; i < attr.count; i++)
          exploded.setZ(
            i,
            attr.getZ(i) +
              Math.sign(attr.getZ(i)) * { wheels: 1.05, brakes: 0.34, radiators: 0.65 }[g.name],
          )
        geometry.morphAttributes.position = [exploded]
        mesh.updateMorphTargets()
      }
      g.add(mesh)
    }
  }
  return root
}
