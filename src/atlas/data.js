import { addLessons } from './models.js'

export const systems = {
  muscular: 'Muscular',
  skeletal: 'Skeletal',
  nervous: 'Nervous',
  circulatory: 'Circulatory',
  respiratory: 'Respiratory',
  digestive: 'Digestive',
  urinary: 'Urinary',
  lymphatic: 'Lymphatic',
}
export const all = Object.keys(systems)

const layers = {
  arterial: 'circulatory',
  venous: 'circulatory',
  cardiac: 'circulatory',
  sensory: 'nervous',
  connective: 'muscular',
  endocrine: 'nervous',
}

async function get(file) {
  const r = await fetch(`/atlas/${file}`)
  if (!r.ok) throw Error(file)
  return r
}
let index
export function loadIndex() {
  const json = async (file) => (await get(file)).json()
  index ??= Promise.all([json('atlas.json'), json('supplement.json')]).then(
    ([{ parts, concepts }, extra]) => {
      const raw = parts.concat(extra)
      return { raw, ...buildTree(raw, concepts) }
    },
  )
  return index
}
export async function loadAtlas(progress) {
  const [{ raw, parts, nodes }, shading] = await Promise.all([
    loadIndex(),
    get('shading.bin').then((r) => r.arrayBuffer()),
  ])
  let offset = 0
  for (const p of raw) {
    p.occlusion = new Uint8Array(shading, offset, p.vertexCount)
    offset += p.vertexCount
  }
  let count = 0
  const buffers = await Promise.all(
    Array.from({ length: 16 }, async (_, i) => {
      const bytes = await (await get(`body-${i}.bin.gz`)).arrayBuffer()
      const unpacked =
        new Uint8Array(bytes)[0] === 31
          ? await new Response(
              new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')),
            ).arrayBuffer()
          : bytes
      progress(++count / 16)
      return unpacked
    }),
  )
  return { parts, nodes, buffers }
}

export function buildTree(raw, concepts) {
  const parts = raw.filter(
    (p) => !['reproductive', 'integumentary'].includes(p.system) && p.name !== 'Pubic hair',
  )
  const nodes = {}
  const byName = new Map(concepts.map((c) => [c.name, new Set(c.elements)]))
  const matches =
    (...names) =>
    (p) =>
      names.some((n) => byName.get(n)?.has(p.id))
  const brain = matches('brain')
  for (const p of parts) {
    p.center = p.bounds[0].map((v, i) => (v + p.bounds[1][i]) / 2)
    const [x, y] = p.center
    if (brain(p) || /lateral ventricle|interventricular foramen/i.test(p.name)) p.system = 'nervous'
    if (/wall of ventricle/i.test(p.name)) p.system = 'cardiac'
    if (/hepatovenous segment/i.test(p.name)) p.system = 'digestive'
    p.layer = layers[p.system] || p.system
    const arm = Math.abs(x) > (y < 1.1 ? 0.185 : 0.152) && y > 0.62
    p.region =
      y > 1.48
        ? 'head'
        : arm
          ? 'arms'
          : y > 1.175
            ? 'chest'
            : y > 0.98
              ? 'abdomen'
              : y > 0.807
                ? 'pelvis'
                : 'legs'
  }
  function group(id, name, parent, predicate, text) {
    const list = parts.filter(predicate)
    nodes[id] = { id, name, parent, parts: list, children: [], text }
    if (parent) nodes[parent].children.push(id)
    return list
  }
  group(
    'body',
    'Full body',
    null,
    () => true,
    'Explore the model by selecting a region or searching for a structure.',
  )
  const regions = [
    ['head', 'Head', 'The skull protects the brain and supports the eyes, nose and jaws.'],
    [
      'chest',
      'Chest',
      'The thorax houses the heart and lungs, enclosed by the ribs and diaphragm.',
    ],
    [
      'arms',
      'Upper limbs',
      'The shoulders, arms, forearms and hands work together to reach and grasp.',
    ],
    [
      'abdomen',
      'Abdomen',
      'The abdominal cavity contains much of the digestive tract and the kidneys.',
    ],
    ['pelvis', 'Pelvis', 'The pelvic girdle transfers weight from the spine to the lower limbs.'],
    [
      'legs',
      'Lower limbs',
      'The thighs, legs and feet support body weight and provide propulsion.',
    ],
  ]
  for (const [id, name, text] of regions) group(id, name, 'body', (p) => p.region === id, text)
  const named = (re) => (p) => re.test(p.name)
  const inBrain = (p) =>
    p.region === 'head' &&
    (brain(p) || (p.system === 'nervous' && !/nerve|ganglion|tentorium|spinal cord/i.test(p.name)))
  const stem = matches('brainstem')
  const cerebellum = matches('cerebellum')
  group(
    'brain',
    'Brain',
    'head',
    inBrain,
    'The brain processes sensory information, coordinates movement and supports thought, memory and emotion.',
  )
  group(
    'cerebrum',
    'Cerebrum',
    'brain',
    (p) =>
      inBrain(p) &&
      /gyrus|lobule|lobe|insula|hippocampus|cerebral hemisphere|corpus callosum|amygdala|putamen|globus pallidus|caudate nucleus|internal capsule|lateral ventricle|cingulum|telencephalon|fornix/i.test(
        p.name,
      ),
    'The largest part of the brain. Its two hemispheres support perception, language, conscious movement and reasoning.',
  )
  group(
    'cerebellum',
    'Cerebellum',
    'brain',
    cerebellum,
    'The cerebellum refines movement, balance and motor learning.',
  )
  group(
    'brainstem',
    'Brainstem',
    'brain',
    stem,
    'The brainstem links the brain to the spinal cord and regulates breathing and heart rate.',
  )
  const lobes = [
    ['frontal', 'Frontal', 'Planning, voluntary motion, speech production and impulse control.'],
    [
      'parietal',
      'Parietal',
      'Integrates touch and spatial information to help locate the body in space.',
    ],
    [
      'temporal',
      'Temporal',
      'Supports hearing, language comprehension and the formation of memories.',
    ],
    [
      'occipital',
      'Occipital',
      'Visual areas at the back of the cerebrum process color, shape and motion.',
    ],
  ]
  for (const [id, name, text] of lobes) {
    const includes = matches(`left ${id} lobe`, `right ${id} lobe`)
    group(
      id,
      `${name} lobe`,
      'cerebrum',
      (p) =>
        includes(p) ||
        (inBrain(p) &&
          (p.name.toLowerCase().includes(id) || (id === 'frontal' && p.name === 'Orbital gyrus'))),
      text,
    )
  }
  group(
    'skull',
    'Skull',
    'head',
    (p) =>
      p.region === 'head' &&
      p.layer === 'skeletal' &&
      !/vertebra|hyoid|thyroid|arytenoid|cricoid/i.test(p.name),
    'The cranium shields the brain. Facial bones form the eye sockets and support the teeth.',
  )
  const matchesEye = matches('left eye', 'right eye')
  group(
    'eyes',
    'Eyes',
    'head',
    (p) => matchesEye(p) || /optic nerve/i.test(p.name),
    'Light enters through the cornea and is focused onto the retina.',
  )
  group(
    'jaw',
    'Mandible',
    'skull',
    named(/^mandible$|lower .*tooth/i),
    'The lower jaw moves during chewing and speech.',
  )
  group(
    'heart',
    'Heart',
    'chest',
    (p) =>
      p.system === 'cardiac' ||
      /coronary (artery|sinus)|ascending aorta|pulmonary trunk|arch of aorta/i.test(p.name),
    'The right side pumps blood to the lungs. The left side supplies oxygenated blood to the rest of the body.',
  )
  group(
    'lungs',
    'Lungs',
    'chest',
    (p) => (p.system === 'respiratory' && p.center[1] < 1.42) || p.name === 'Trachea',
    'Air passes through the trachea into branching airways. Gas exchange takes place in tiny sacs called alveoli.',
  )
  for (const side of ['Left', 'Right'])
    group(
      side + 'Lung',
      side + ' lung',
      'lungs',
      (p) =>
        p.system === 'respiratory' &&
        /bronch|lung/i.test(p.name) &&
        p.center[0] > 0 === (side === 'Left'),
      side === 'Left'
        ? 'The left lung has two lobes and leaves space for the heart.'
        : 'The right lung has upper, middle and lower lobes.',
    )
  group(
    'ribs',
    'Rib cage',
    'chest',
    matches('rib cage'),
    'The ribs protect thoracic organs and move with each breath.',
  )
  group(
    'spine',
    'Spine',
    'chest',
    matches('vertebral column'),
    'The vertebral column supports the trunk and surrounds the spinal canal.',
  )
  group(
    'diaphragm',
    'Diaphragm',
    'chest',
    matches('diaphragm'),
    'A dome-shaped muscle that contracts and flattens during inhalation.',
  )
  const matchesLiver = matches('liver')
  group(
    'liver',
    'Liver',
    'abdomen',
    (p) => p.id === 'FMA7197' || matchesLiver(p),
    'The liver processes nutrients, makes bile and produces important blood proteins.',
  )
  group(
    'stomach',
    'Stomach',
    'abdomen',
    matches('stomach'),
    'Muscular contractions mix food with acid and digestive enzymes.',
  )
  group(
    'intestines',
    'Intestines',
    'abdomen',
    matches('small intestine', 'large intestine'),
    'The small intestine absorbs nutrients. The large intestine recovers water and forms stool.',
  )
  group(
    'kidneys',
    'Kidneys',
    'abdomen',
    matches('kidney'),
    'The kidneys filter blood and regulate fluid and electrolyte balance.',
  )
  group(
    'pancreas',
    'Pancreas',
    'abdomen',
    matches('pancreas'),
    'The pancreas produces digestive enzymes and hormones including insulin.',
  )
  group(
    'hips',
    'Hip bones',
    'pelvis',
    named(/hip bone|sacrum/i),
    'The hip bones meet the sacrum to form a strong ring.',
  )
  group(
    'bladder',
    'Bladder',
    'pelvis',
    matches('urinary bladder'),
    'A hollow muscular organ that stores urine.',
  )
  for (const [id, name, parent, pattern] of [
    ['shoulder', 'Shoulders', 'arms', /deltoid|scapula|clavicle/i],
    ['biceps', 'Biceps', 'arms', /biceps brachii/i],
    ['hands', 'Hands', 'arms', /hand|finger|thumb|carpal|scaphoid|trapezium|lunate/i],
    ['forearms', 'Forearms', 'arms', /radius|ulna$|carpi/i],
    ['femur', 'Femurs', 'legs', /femur/i],
    ['knees', 'Kneecaps', 'legs', /patella/i],
    ['calves', 'Calves', 'legs', /soleus|gastrocnemius/i],
    ['feet', 'Feet', 'legs', /foot|toe|tarsal|calcaneus|talus|hallucis/i],
  ])
    group(
      id,
      name,
      parent,
      (p) => pattern.test(p.name) && (parent === 'arms' ? p.center[1] > 0.65 : p.center[1] < 0.85),
      nodes[parent].text,
    )

  // Attach each source mesh to its deepest curated group, without crowding the region labels.
  const parents = new Map()
  for (const node of Object.values(nodes)) for (const p of node.parts) parents.set(p.id, node.id)
  for (const p of parts)
    nodes[p.id] = {
      id: p.id,
      name: p.name,
      parent: parents.get(p.id),
      parts: [p],
      children: [],
      text: `${systems[p.layer]} system · ${nodes[p.region].name}`,
    }
  addLessons(nodes, parts)
  return { parts, nodes }
}
