import { animations } from './models.js'

export const paths = [
  ['brain', 'cerebrum', 'cortex', 'neuron', 'soma', 'nucleus', 'dna'],
  ['heart', 'myocardium', 'myocyte'],
  ['lungs', 'bronchi', 'alveoli'],
]
const aliases = {
  'big brain': 'cerebrum',
  'whole body': 'body',
  body: 'body',
  cortex: 'cortex',
  'nerve cell': 'neuron',
  'nerve impulse': 'neuron',
  'neural signal': 'neuron',
  'cell body': 'soma',
  nucleus: 'nucleus',
  heartbeat: 'heart',
  'heart beat': 'heart',
  'blood flow': 'circulation',
  circulation: 'circulation',
  breathing: 'lungs',
  breathe: 'lungs',
  stroke: 'stroke',
  tachycardia: 'heart',
  'air sacs': 'alveoli',
  frontal: 'frontal',
  temporal: 'temporal',
  parietal: 'parietal',
  occipital: 'occipital',
}
const clean = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
export function findNode(text, nodes) {
  const q = clean(text)
  if (!q) return
  if (Object.hasOwn(nodes, q)) return nodes[q]
  const matches = (name) => ` ${q} `.includes(` ${name} `)
  let best = '',
    result
  for (const [name, id] of Object.entries(aliases))
    if (name.length > best.length && matches(name)) {
      best = name
      result = nodes[id]
    }
  for (const n of Object.values(nodes)) {
    const name = clean(n.name)
    if (name.length > best.length && matches(name)) {
      best = name
      result = n
    }
  }
  return result
}
export function command(text, nodes, current) {
  const q = clean(text)
  const target = findNode(text, nodes)
  const id = target?.id || current
  const verbs = [
    ['quiz', /\b(quiz|test me)\b/],
    ['back', /^(go )?back\b/],
    ['reset', /^(reset|restore|reassemble)/],
    ['pause', /^(pause|stop)/],
    ['zoom in', /zoom in/],
    ['zoom out', /zoom out/],
    ['separate', /^(explode|separate|spread)/],
    ['rotate', /^(rotate|turn)/],
    ['highlight', /^highlight/],
  ]
  for (const [action, re] of verbs) if (re.test(q)) return { action, id }
  if (
    animations[id] &&
    /play|animate|simulate|resume|beating|heartbeat|tachycardia|breath|stroke|asthma|circulation|blood flow|nerve impulse|neural signal/.test(
      q,
    )
  )
    return { action: 'play', id, fast: q.includes('tachycardia') }
  if (
    target &&
    (/^(show|open|find|go to|take me|isolate|display|explore|select)/.test(q) ||
      clean(target.name) === q)
  )
    return { action: 'show', id }
  return { action: 'explain', id }
}

const questions = {
  brain: 'Which organ integrates sensory input with thought and movement?',
  cerebellum: 'Which region fine-tunes movement and balance?',
  brainstem: 'Which region connects the brain to the spinal cord and helps regulate breathing?',
  cerebrum: 'Which is the largest part of the brain?',
  frontal: 'Which lobe is especially important for planning and impulse control?',
  temporal: 'Which lobe contains the primary auditory cortex?',
  parietal: 'Which lobe integrates touch with spatial information?',
  occipital: 'Which lobe contains the primary visual cortex?',
  neuron: 'Which cell transmits impulses along an axon?',
  dna: 'Which molecule stores genetic information in paired strands?',
  nucleus: 'Which organelle contains most of a human cell’s DNA?',
  heart: 'Which organ pumps blood into the pulmonary and systemic circuits?',
  myocardium: 'Which tissue makes up the contractile layer of the heart wall?',
  lungs: 'Which paired organs contain the alveoli?',
  alveoli: 'Where does gas exchange with pulmonary capillaries occur?',
  bronchi: 'Which branches receive air directly from the trachea?',
  diaphragm: 'Which dome-shaped muscle flattens during inhalation?',
  liver: 'Which organ produces bile?',
  stomach: 'Where is food mixed with acid and digestive enzymes?',
  kidneys: 'Which organs filter blood and help regulate electrolyte balance?',
  pancreas: 'Which organ releases insulin and digestive enzymes?',
  bladder: 'Which organ stores urine?',
  skull: 'Which bony structure surrounds and protects the brain?',
  jaw: 'Which bone forms the lower jaw?',
}
function shuffle(items) {
  const list = [...items]
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}
export function localQuiz(nodes, id) {
  const ids = shuffle(Object.keys(questions))
  const family = (target) => {
    while (nodes[target].parent && nodes[target].parent !== 'body') target = nodes[target].parent
    return target
  }
  const rank = (k) => (k === id ? 0 : family(k) === family(id) ? 1 : 2)
  return ids
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, 5)
    .map((k) => {
      const choices = shuffle([k, ...shuffle(ids.filter((x) => x !== k)).slice(0, 3)])
      return {
        id: k,
        prompt: questions[k],
        options: choices.map((x) => nodes[x].name),
        correct: choices.indexOf(k),
        explanation: nodes[k].text,
      }
    })
}

export async function askAI(context, question, quiz, signal) {
  const result = await fetch('/api/study', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ context, question, quiz }),
    signal,
  })
  if (!result.ok) throw Error('Tutor unavailable')
  const data = await result.json()
  if (quiz) {
    if (
      data.questions?.length !== 5 ||
      !data.questions.every(
        (q) =>
          typeof q.prompt === 'string' &&
          typeof q.explanation === 'string' &&
          Array.isArray(q.options) &&
          q.options.length === 4 &&
          new Set(q.options).size === 4 &&
          q.options.every((x) => typeof x === 'string') &&
          Number.isInteger(q.correct) &&
          q.correct >= 0 &&
          q.correct < 4,
      )
    )
      throw Error('Invalid quiz')
    return data.questions
  }
  if (typeof data.answer !== 'string') throw Error('Invalid response')
  return data.answer
}
