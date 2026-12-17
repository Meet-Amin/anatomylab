import test from 'node:test'
import assert from 'node:assert/strict'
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
