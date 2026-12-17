import test from 'node:test'
import assert from 'node:assert/strict'
import { controller } from '../src/gestures.js'
import { atlasMotion } from '../src/atlas/motion.js'

// A synthetic palm with independently folded fingers, in display pixels.
function hand(shape, x = 300) {
  const pts = Array.from({ length: 21 }, () => ({ x, y: 400 }))
  for (let i = 0; i < 4; i++) {
    const base = 5 + i * 4
    const offset = (i - 1.5) * 25
    pts[base] = { x: x + offset, y: 300 }
    pts[base + 1] = { x: x + offset, y: 260 }
    const up = i < ({ point: 1, v: 2, three: 3, fist: 0 }[shape] ?? 4)
    pts[base + 3] = { x: x + offset, y: up ? 195 : 345 }
  }
  pts[4] = shape === 'pinch' ? { ...pts[8] } : { x: x - 80, y: 335 }
  return pts
}
function setup() {
  let time = 0
  const state = { zoom: 1, spread: 0, hidden: [] }
  const moves = [],
    actions = []
  const step = controller({
    api: {
      pick: (x) => (x > 500 ? 'left_atrium' : 'aorta'),
      move: (...args) => moves.push(args),
      turn: (x, y) => moves.push(['turn', x, y]),
    },
    view: () => state,
    select: (id) => (state.active = id),
    zoom: (d) => (state.zoom += d),
    act: (command) => {
      actions.push(command.action)
      if (command.action === 'explode_layer') state.spread = command.explode_factor
    },
    feedback: () => {},
  })
  const hold = (ms, ...frames) => {
    for (let i = 0; i < ms; i += 50) step(frames, (time += 50))
  }
  return { hold, state, moves, actions }
}
test('a new pinch targets the part under the fingers; a held removal fires once', () => {
  const { hold, state, actions } = setup()
  hold(300, hand('point'))
  assert.equal(state.active, 'aorta')
  hold(350, hand('pinch', 700))
  assert.equal(state.active, 'left_atrium')
  hold(500, hand('three', 700))
  assert.deepEqual(actions, [])
  hold(1300, hand('three', 700))
  assert.deepEqual(actions, ['remove'])
})
test('two pinches zoom without dragging on brief one-hand dropout', () => {
  const { hold, state, moves } = setup()
  hold(250, hand('pinch'), hand('pinch', 600))
  hold(600, hand('pinch', 750), hand('pinch'))
  assert.ok(Math.abs(state.zoom - 1.5) < 0.005)
  hold(250, hand('pinch', 700))
  assert.deepEqual(moves, [])
})
test('spreading palms stays separate from the one-shot palm reset', () => {
  const { hold, state, actions } = setup()
  hold(200, hand('open'), hand('open', 500))
  hold(200, hand('open'), hand('open', 750))
  assert.equal(state.spread, 1)
  hold(1300, hand('open'))
  assert.deepEqual(actions, ['explode_layer'])
  hold(1200, hand('open'))
  assert.deepEqual(actions, ['explode_layer', 'reset_view'])
})
test('point, drag selection, rotate, then isolate with a V sign', () => {
  const { hold, state, moves, actions } = setup()
  hold(300, hand('point'))
  assert.equal(state.active, 'aorta')
  hold(400)
  hold(200, hand('pinch'))
  // Measure total travel after landmark smoothing settles.
  const travel = (id) => moves.filter(([target]) => target === id).reduce((sum, [, dx]) => sum + dx, 0)
  hold(600, hand('pinch', 400))
  assert.ok(Math.abs(travel('aorta') - 100) < 1)
  hold(350, hand('fist'))
  hold(600, hand('fist', 380))
  assert.ok(Math.abs(travel('turn') - 80) < 5)
  hold(1300, hand('v'))
  assert.deepEqual(actions, ['isolate'])
})

function atlasControls() {
  const events = []
  let level = 0
  const step = atlasMotion({
    hitAt: () => ({ key: level, activate: () => events.push(++level) }),
    back: () => events.push('back'),
    home: () => events.push('home'),
    reset: () => events.push('reset'),
    zoom: (factor) => events.push(factor),
    dragAt: () => ({ move: () => events.push('drag') }),
    feedback() {},
  })
  let time = 0
  const hold = (ms, ...frames) => {
    for (let i = 0; i < ms; i += 50)
      step(frames, (time += 50), { width: 960, height: 720, aspect: 4 / 3 })
  }
  return { events, hold }
}

test('atlas dwell cannot click through to a child at the same location', () => {
  const { events, hold } = atlasControls()
  hold(2500, hand('point'))
  hold(100)
  hold(1100, hand('point'))
  assert.deepEqual(events, [1])
  hold(1100, hand('point', 500))
  hold(1800, hand('v', 500))
  hold(1800, hand('three', 500))
  hold(2000, hand('open', 500))
  assert.deepEqual(events, [1, 2, 'back', 'home', 'reset'])
})

test('atlas pinch zoom does not pan during brief hand loss', () => {
  const { events, hold } = atlasControls()
  hold(200, hand('pinch'), hand('pinch', 600))
  hold(600, hand('pinch', 750), hand('pinch'))
  hold(250, hand('pinch'))
  assert.ok(Math.abs(events.reduce((zoom, factor) => zoom * factor, 1) - 1.5) < 0.005)
  hold(450, hand('pinch'))
  assert.equal(events.at(-1), 'drag')
})
