import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// These enlarged teaching diagrams have independent coordinate systems. They
// aren't part of the measured atlas and must never contribute to body bounds.
const v = (a) => new T.Vector3(...a)
const ball = (xyz, x, y = x, z = x) => new T.SphereGeometry(1, 24, 16).scale(x, y, z).translate(...xyz)
const tube = (points, radius) =>
  new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v)), Math.max(12, points.length * 3), radius, 10)
const steps = (n, fn) => Array.from({ length: n }, (_, i) => fn(i))
const path = (n, fn) => steps(n + 1, (i) => fn(i / n))
const pink = '#e89388',
  gold = '#ffc062',
  blue = '#559aea',
  teal = '#48cfb6',
  violet = '#aa85ed'

export function addLessons(nodes, parts) {
  function lesson(id, name, parent, text, layer, existing) {
    const node = { id, name, parent, text, children: [], parts: existing || [], diagram: !existing }
    nodes[id] = node
    ;(nodes[parent].links ??= []).push(id)
    return (name, tint, shapes, destination, alpha = 1) => {
      const geometry = Array.isArray(shapes) ? mergeGeometries(shapes) : shapes
      geometry.computeBoundingBox()
      const { min, max } = geometry.boundingBox
      const p = {
        id: `${id}-${node.parts.length}`,
        name,
        geometry,
        layer,
        system: layer,
        tint,
        alpha,
        destination,
        bounds: [min.toArray(), max.toArray()],
        center: geometry.boundingBox.getCenter(new T.Vector3()).toArray(),
      }
      node.parts.push(p)
      parts.push(p)
      nodes[p.id] = {
        id: p.id,
        name,
        parent: id,
        children: [],
        parts: [p],
        text,
        diagram: true,
        component: true,
        links: destination ? [destination] : [],
      }
    }
  }
  lesson(
    'cortex',
    'Cerebral cortex',
    'cerebrum',
    'The outer gray matter of the cerebrum forms folds called gyri. Its networks of neurons process information. This view isolates the modeled folds.',
    'nervous',
    nodes.cerebrum.parts.filter((p) => /gyrus|lobule|occipital lobe|insula/i.test(p.name)),
  )
  for (const id of ['frontal', 'parietal', 'temporal', 'occipital']) nodes[id].links = ['cortex']
  const neuron = lesson(
    'neuron',
    'Neuron',
    'cortex',
    'Dendrites receive inputs. If the membrane reaches threshold, an electrical impulse travels down the axon toward its terminals. The gold pulse illustrates this direction.',
    'nervous',
  )
  const dendrites = []
  for (let i = 0; i < 9; i++) {
    const angle = 0.65 + i * 0.62
    function branch(start, a, length, depth) {
      const end = [
        start[0] + Math.cos(a) * length,
        start[1] + Math.sin(a) * length,
        start[2] + 0.07 * Math.sin(a * 5),
      ]
      dendrites.push(
        tube(
          [start, [(start[0] + end[0]) / 2 + 0.03, (start[1] + end[1]) / 2 + 0.02, end[2]], end],
          0.006 + depth * 0.006,
        ),
      )
      if (depth)
        for (const sign of [-1, 1])
          branch(end, a + sign * (0.48 + 0.17 * Math.cos(i)), length * 0.66, depth - 1)
    }
    branch([-0.47, 0, 0], angle, 0.26, 3)
  }
  neuron('Dendrites', teal, dendrites)
  neuron('Cell body', teal, ball([-0.47, 0, 0], 0.2, 0.18, 0.15), 'soma')
  neuron('Cell nucleus', violet, ball([-0.5, 0, 0.11], 0.088), 'nucleus')
  neuron('Axon', gold, tube(path(60, axon), 0.026))
  neuron(
    'Myelin sheath',
    '#eed2a6',
    steps(6, (i) =>
      tube(
        path(8, (t) => axon(0.12 + i * 0.135 + t * 0.108)),
        0.059,
      ),
    ),
  )
  const ends = steps(7, (i) => [1 + 0.08 * Math.cos(i), 0.085 * (i - 3), 0.07 * Math.sin(i)])
  neuron(
    'Axon terminals',
    teal,
    ends.flatMap((end) => [tube([axon(1), [0.91, end[1] * 0.65, 0], end], 0.013), ball(end, 0.034)]),
  )

  const soma = lesson(
    'soma',
    'Neuronal cell body',
    'neuron',
    'The soma contains the nucleus and organelles that maintain the neuron. Mitochondria supply energy, and ribosomes build proteins.',
    'nervous',
  )
  soma('Cell membrane', teal, ball([0, 0, 0], 0.85, 0.76, 0.68), null, 0.2)
  soma('Nucleus', violet, ball([-0.08, 0, 0], 0.36), 'nucleus')
  soma(
    'Mitochondria',
    gold,
    steps(11, (i) =>
      ball([0, 0, 0], 0.123, 0.049, 0.062)
        .rotateZ(i + 0.4)
        .translate(0.59 * Math.cos(i * 2.4), 0.51 * Math.sin(i * 2.4), Math.sin(i * 5) * 0.24),
    ),
  )
  soma(
    'Endoplasmic reticulum',
    '#6e9eea',
    steps(5, (i) =>
      tube(
        path(50, (t) => [
          0.43 * Math.cos(t * 4 + i * 0.25),
          0.42 * Math.sin(t * 4 + i * 0.25),
          0.07 * i - 0.13,
        ]),
        0.023,
      ),
    ),
  )
  const nucleus = lesson(
    'nucleus',
    'Cell nucleus',
    'soma',
    'The nuclear envelope separates the genome from the cytoplasm. DNA wraps around proteins to form chromatin. The nucleolus helps assemble ribosomes.',
    'nervous',
  )
  nucleus('Nuclear envelope', violet, ball([0, 0, 0], 0.77), null, 0.19)
  nucleus('Nucleolus', pink, ball([0.12, 0.1, 0.12], 0.18))
  nucleus(
    'Chromatin',
    gold,
    steps(5, (i) =>
      tube(
        path(120, (t) => {
          const a = t * Math.PI * 2
          const r = 0.46 + 0.084 * Math.sin(9 * a + i)
          return [Math.cos(a) * r, Math.sin(a) * r, 0.15 * (i - 2) + 0.1 * Math.sin(a * 5 + i)]
        }),
        0.016,
      ),
    ),
    'dna',
  )
  const dna = lesson(
    'dna',
    'DNA',
    'nucleus',
    'DNA stores genetic information in two paired strands. Adenine pairs with thymine, and guanine pairs with cytosine. This is a simplified double helix.',
    'nervous',
  )
  const helix = (t, s) => [s * 0.29 * Math.sin(t * 14), t * 1.9 - 0.95, s * 0.29 * Math.cos(t * 14)]
  for (const sign of [-1, 1]) {
    dna(
      'Sugar-phosphate backbone',
      sign === 1 ? teal : blue,
      tube(
        path(90, (t) => helix(t, sign)),
        0.046,
      ),
    )
    dna(
      'Paired bases',
      sign === 1 ? gold : pink,
      steps(23, (i) => tube([helix(i / 22, sign), [0, (i / 22) * 1.9 - 0.95, 0]], 0.026)),
    )
  }
  const muscle = lesson(
    'myocardium',
    'Cardiac muscle tissue',
    'heart',
    'Cardiomyocytes form branching fibers. They connect through intercalated discs, allowing electrical impulses to coordinate contraction.',
    'circulatory',
  )
  const fibers = []
  for (let j = -2; j <= 2; j++) {
    const point = (t) => [1.9 * t - 0.95, j * 0.25 + 0.08 * Math.sin(t * 5 + j), 0.08 * Math.sin(j)]
    fibers.push(
      tube(path(24, point), 0.111),
      tube([point(0.33), [0, j * 0.25 + 0.13, 0], [0.26, j * 0.25 + 0.23, 0]], 0.08),
    )
  }
  muscle('Cardiac muscle fibers', '#d76156', fibers, 'myocyte')
  muscle(
    'Central nuclei',
    violet,
    steps(5, (i) => ball([0.42 * Math.cos(i * 4), (i - 2) * 0.25, 0.1], 0.091, 0.04, 0.038)),
  )
  const cell = lesson(
    'myocyte',
    'Cardiac muscle cell',
    'myocardium',
    'A cardiac muscle cell contains contractile myofibrils arranged in repeating units called sarcomeres. Mitochondria provide energy for each contraction.',
    'circulatory',
  )
  cell('Cell membrane', pink, ball([0, 0, 0], 1, 0.36, 0.33), null, 0.24)
  cell(
    'Myofibrils',
    '#e78061',
    steps(11, (i) =>
      tube(
        [
          [-0.8, 0.21 * Math.cos(i * 2.4), 0.17 * Math.sin(i * 2.4)],
          [0.8, 0.21 * Math.cos(i * 2.4), 0.17 * Math.sin(i * 2.4)],
        ],
        0.045,
      ),
    ),
  )
  cell(
    'Z discs',
    '#9c4247',
    steps(17, (i) =>
      new T.CylinderGeometry(0.25, 0.25, 0.014, 24)
        .rotateZ(Math.PI / 2)
        .translate(i * 0.094 - 0.75, 0, 0),
    ),
    null,
    0.62,
  )
  cell('Central nucleus', violet, ball([0, 0, 0.15], 0.19, 0.09, 0.086), 'nucleus')

  lesson(
    'bronchi',
    'Bronchi',
    'lungs',
    'The trachea divides into two main bronchi. Smaller branches lead toward bronchioles and then alveoli, where gas exchange takes place.',
    'respiratory',
    nodes.lungs.parts.filter((p) => /bronch|trachea/i.test(p.name)),
  )
  const sacs = lesson(
    'alveoli',
    'Alveoli',
    'bronchi',
    'Thin-walled air sacs sit next to capillaries. Oxygen diffuses into the blood while carbon dioxide moves into the air to be exhaled.',
    'respiratory',
  )
  sacs(
    'Alveolar duct',
    '#ffc69c',
    tube(
      [
        [0, 0.94, 0],
        [0, 0.12, 0],
      ],
      0.125,
    ),
  )
  sacs(
    'Air sacs',
    pink,
    steps(32, (i) => {
      const y = i / 18 - 1,
        r = 0.47 * Math.sqrt(1 - y * y)
      return ball([r * Math.cos(i * 2.4), y * 0.55 - 0.14, r * Math.sin(i * 2.4)], 0.204)
    }),
  )
  for (const sign of [1, -1])
    sacs(
      'Capillary network',
      sign > 0 ? '#ef4e43' : blue,
      tube(
        path(180, (t) => {
          const r = 0.66 * Math.sin(t * 2.35 + 0.43)
          return [
            sign * r * Math.cos(t * 21),
            0.59 * Math.cos(t * 2.35 + 0.43) - 0.14,
            r * Math.sin(t * 21),
          ]
        }),
        0.019,
      ),
    )

  for (const stroke of [true, false]) {
    const id = stroke ? 'stroke' : 'asthma'
    const add = lesson(
      id,
      stroke ? 'Ischemic stroke' : 'Asthma',
      stroke ? 'brain' : 'lungs',
      stroke
        ? 'A clot blocks this artery, interrupting oxygen delivery to downstream brain tissue. The two sections compare an open vessel with a blocked one.'
        : 'Inflammation and muscle contraction narrow the airway. Compare the openings and watch how less air moves through the narrowed passage.',
      stroke ? 'circulatory' : 'respiratory',
    )
    for (const side of [-1, 1]) {
      const r = side === 1 ? (stroke ? 0.245 : 0.135) : 0.32
      const ring = (inner, outer) =>
        new T.LatheGeometry(
          [
            [inner, -0.18],
            [outer, -0.18],
            [outer, 0.18],
            [inner, 0.18],
            [inner, -0.18],
          ].map((p) => new T.Vector2(...p)),
          64,
        )
          .rotateX(Math.PI / 2)
          .translate(0.52 * side, 0, 0)
      add(side < 0 ? 'Healthy wall' : 'Affected wall', side < 0 ? '#de9486' : '#cd594c', ring(r, 0.45))
      add('Lining', side < 0 ? '#febfb1' : '#fd946b', ring(r - 0.035, r))
    }
    if (stroke)
      add(
        'Obstructing clot',
        '#8e2539',
        steps(22, (i) =>
          ball(
            [0.52 + 0.14 * Math.sin(i * 2.4), 0.14 * Math.cos(i * 2.4), 0.05 * Math.cos(i * 5)],
            0.133,
          ),
        ),
      )
  }
  const loop = lesson(
    'circulation',
    'Blood circulation',
    'heart',
    'Blue represents oxygen-poor blood going from the body through the right heart to the lungs. Red returns through the left heart to supply the body. Follow the moving dots.',
    'circulatory',
  )
  loop('Right heart', blue, ball([-0.16, 0, 0], 0.178, 0.21, 0.14), 'heart')
  loop('Left heart', '#cc4945', ball([0.16, 0, 0], 0.178, 0.21, 0.14), 'heart')
  loop(
    'Lung capillaries',
    pink,
    [-1, 1].map((s) => ball([s * 0.17, 0.69, 0], 0.19, 0.165, 0.084)),
    'lungs',
  )
  loop('Body capillaries', violet, ball([0, -0.69, 0], 0.36, 0.13, 0.075))
  for (const [i, curve] of circuits.entries())
    loop(
      i ? 'Oxygen-rich path' : 'Oxygen-poor path',
      i ? '#ee4c47' : blue,
      new T.TubeGeometry(curve, 100, 0.047, 12),
      null,
      0.6,
    )
  // A callout can lead into the next level of detail instead of a single mesh.
  nodes.neuron.callouts = {
    'neuron-0': [-0.74, 0.27, 0.02, -1, -0.1],
    soma: [-0.45, -0.09, 0.1, -1, 0.14],
    'neuron-3': [0.34, -0.04, 0.02, 1, 0.18],
    'neuron-4': [0.13, 0.03, 0.04, 1, -0.18],
  }
  nodes.soma.callouts = { nucleus: [-0.1, 0.05, 0.28, -1, -0.14], 'soma-2': [0.59, 0, 0, 1, 0.13] }
  nodes.nucleus.callouts = {
    'nucleus-1': [0.12, 0.1, 0.15, 1, -0.13],
    dna: [-0.46, -0.02, 0.12, -1, 0.12],
  }
  nodes.dna.callouts = { 'dna-0': [-0.22, 0.19, 0.14, -1, -0.09], 'dna-1': [0.08, -0.19, 0.12, 1, 0.09] }
  nodes.myocardium.callouts = {
    myocyte: [0.52, 0.23, 0.1, 1, -0.08],
    'myocardium-1': [-0.4, -0.25, 0.1, -1, 0.09],
  }
  nodes.myocyte.callouts = { 'myocyte-1': [0.52, 0.07, 0.15, 1, -0.1], nucleus: [0, 0, 0.15, -1, 0.11] }
  nodes.alveoli.callouts = {
    'alveoli-0': [0, 0.68, 0, -1, -0.03],
    'alveoli-1': [0.36, -0.25, 0.32, 1, 0.1],
  }
  nodes.circulation.callouts = {
    lungs: [0.14, 0.69, 0, 1, 0],
    'circulation-0': [-0.16, 0, 0.1, -1, -0.07],
    'circulation-1': [0.16, 0, 0.1, 1, 0.07],
    'circulation-3': [0, -0.69, 0, -1, 0],
  }
  for (const id of ['stroke', 'asthma']) {
    nodes[id].callouts = {
      [id + '-0']: [-0.73, -0.24, 0.18, -1, 0.14],
      [id + '-2']: [0.73, -0.24, 0.18, 1, 0.14],
    }
    nodes[id + '-0'].name = 'Healthy'
    nodes[id + '-2'].name = id === 'stroke' ? 'Blocked' : 'Narrowed'
  }
}

function axon(t) {
  return [-0.4 + 1.23 * t, 0.061 * Math.sin(t * 6.28), 0]
}
const circuits = [-1, 1].map(
  (s) =>
    new T.CatmullRomCurve3(
      [
        [0, -0.69],
        [0.54, -0.52],
        [0.16, 0],
        [0.54, 0.52],
        [0, 0.69],
      ].map(([x, y]) => v([s * x, -s * y, 0.07])),
    ),
)

export const animations = {
  heart: 'Heartbeat',
  lungs: 'Breathing',
  circulation: 'Blood flow',
  neuron: 'Nerve impulse',
  asthma: 'Asthma',
  stroke: 'Ischemic stroke',
}

export function createMotion(scene) {
  let clock = 0,
    last,
    mode
  const lights = new T.Group()
  scene.add(lights)
  const sphere = new T.SphereGeometry(1, 14, 10)
  const dots = steps(32, (i) => {
    const dot = new T.Mesh(sphere, new T.MeshBasicMaterial({ color: 0xffffff }))
    lights.add(dot)
    return dot
  })
  function tick(time, state, visible, center) {
    if (mode !== state.id) {
      clock = 0
      mode = state.id
    }
    if (state.playing && last != null) clock += (Math.min(100, time - last) * state.speed) / 1000
    last = state.playing ? time : null
    let count = 0
    function dot(point, radius, color) {
      const m = dots[count++]
      m.position.copy(point)
      m.scale.setScalar(radius)
      m.material.color.set(color)
      m.visible = true
    }
    if (state.simulation && visible.length) {
      if (mode === 'lungs' || mode === 'heart') {
        const breathing = mode === 'lungs'
        const phase = clock * 2 * Math.PI * (breathing ? 0.24 : state.pulse / 60)
        const amount = breathing
          ? 0.085 * (1 - Math.cos(phase))
          : -0.09 * Math.max(0, Math.sin(phase)) ** 2
        const pivot = center.clone()
        if (breathing) pivot.y += 0.095
        for (const m of visible) {
          m.scale.set(1 + amount * 0.8, 1 + amount, 1 + amount)
          m.position.copy(pivot).multiplyScalar(-amount)
          m.position.x *= 0.8
        }
      } else if (mode === 'neuron') {
        for (let i = 0; i < 10; i++)
          dot(
            v(axon((clock * 0.43 + 1 - i * 0.009) % 1)).add(v([0, 0, 0.058])),
            0.038 - i * 0.0028,
            '#ffed6b',
          )
      } else if (mode === 'circulation') {
        circuits.forEach((curve, k) => {
          for (let i = 0; i < 10; i++)
            dot(curve.getPointAt((clock * 0.32 + i / 10) % 1), 0.032, k ? '#ffb7a2' : '#a9edff')
        })
      } else if (mode === 'asthma' || mode === 'stroke') {
        for (const side of [-1, 1]) {
          const blocked = side > 0
          if (mode === 'stroke' && blocked) continue
          for (let i = 0; i < (blocked ? 4 : 16); i++) {
            const r = (blocked ? 0.064 : 0.235) * Math.sqrt(((i % 7) + 1) / 7)
            const t = (clock * 0.72 + i * 0.38) % 1
            const angle = i * 2.4 + 0.28 * Math.sin(t * Math.PI)
            const radius = (blocked ? 0.019 : 0.033) * Math.sin(t * Math.PI)
            dot(
              v([side * 0.52 + r * Math.cos(angle), r * Math.sin(angle), 0.55 * t - 0.27]),
              radius,
              mode === 'stroke' ? '#ff5346' : '#84eeff',
            )
          }
        }
      }
    }
    for (let i = count; i < dots.length; i++) dots[i].visible = false
  }
  return {
    tick,
    dispose() {
      sphere.dispose()
      dots.forEach((m) => m.material.dispose())
    },
  }
}
