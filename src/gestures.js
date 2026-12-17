// All coordinates are in display pixels. Normalize poses by palm size so users
// can move towards or away from the camera without changing gestures.
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
export const cues = [
  ['point', 'Point', 'Select'],
  ['grab', 'Pinch + drag', 'Move part'],
  ['rotate', 'Fist + drag', 'Rotate'],
  ['zoom', 'Two pinches', 'Zoom'],
  ['spread', 'Two palms', 'Separate'],
  ['isolate', 'Hold V sign', 'Isolate'],
  ['remove', 'Hold 3 fingers', 'Remove'],
  ['reset', 'Hold palm', 'Reset'],
]

export function pose(points, previous) {
  const palm = Math.max(1, distance(points[0], points[9]), distance(points[5], points[17]))
  const extended = [8, 12, 16, 20].map(
    (i) => distance(points[i], points[0]) > distance(points[i - 2], points[0]) * 1.17,
  )
  const count = extended.filter(Boolean).length
  const pinched = distance(points[4], points[8]) < palm * (previous === 'grab' ? 0.46 : 0.31)
  if (pinched && (count || distance(points[8], points[0]) > palm)) return 'grab'
  if (count === 0) return 'rotate'
  if (count === 4) return 'reset'
  if (count === 3 && !extended[3]) return 'remove'
  if (count === 2 && extended[0] && extended[1]) return 'isolate'
  if (count === 1 && extended[0]) return 'point'
  return 'idle'
}

export function recognizer() {
  let previous = [],
    lastTime = 0,
    releaseUntil = 0
  return (frames, time) => {
    const interrupted = time - lastTime > 250
    if (interrupted) previous = []
    lastTime = time
    // Match by wrist rather than detector order, which can swap every frame.
    const available = [...previous]
    const hands = frames.map((raw) => {
      available.sort((a, b) => distance(a.points[0], raw[0]) - distance(b.points[0], raw[0]))
      const old = available.shift()
      const nearby = old && distance(old.points[0], raw[0]) < 160
      const points = raw.map((p, i) => {
        if (!nearby) return p
        const last = old.points[i]
        const k = clamp(distance(last, p) / 55, 0.32, 0.87)
        return { x: last.x + (p.x - last.x) * k, y: last.y + (p.y - last.y) * k }
      })
      const kind = pose(points, nearby ? old.kind : null)
      return { points, kind, tip: points[8], palm: points[9] }
    })
    previous = hands
    const [a, b] = hands
    let mode = a?.kind || 'idle'
    if (b) {
      releaseUntil = time + 300
      mode =
        a.kind === b.kind && a.kind === 'grab'
          ? 'zoom'
          : a.kind === b.kind && a.kind === 'reset'
            ? 'spread'
            : 'idle'
    } else if (time < releaseUntil) mode = 'idle'
    const anchor = a && (mode === 'rotate' || mode === 'reset' ? a.palm : a.tip)
    const span = b ? distance(a.palm, b.palm) : 0
    return { hands, mode, anchor, span, interrupted }
  }
}

export function controller({ api, view, select, act, zoom, feedback, buttonAt }) {
  const recognize = recognizer()
  let session = {}
  return (frames, time) => {
    const { hands, mode, anchor, span, interrupted } = recognize(frames, time)
    const [a] = hands
    if (interrupted) session = {}
    const button = mode === 'point' && buttonAt?.(a.tip)
    const hit = mode === 'point' && !button ? api.pick(a.tip.x, a.tip.y) : null
    const target = button || hit
    if (session.mode !== mode || session.target !== target) {
      session = { mode, target, anchor, span, start: time, zoom: view().zoom, spread: view().spread }
      if (mode === 'grab') session.id = api.pick(anchor.x, anchor.y) || view().active
    }
    const age = time - session.start
    let progress = 0,
      message = a ? 'Ready' : 'Raise a hand to begin'
    const hold = (delay, perform) => {
      progress = Math.min(1, age / delay)
      if (progress === 1 && !session.done) {
        session.done = true
        perform()
      }
    }
    if (mode === 'point') {
      message = button ? 'Hold to activate' : hit ? 'Selecting' : 'Point at a structure'
      if (button) hold(1050, () => button.click())
      else if (hit) hold(180, () => select(hit))
      if (session.done) message = button ? 'Activated' : 'Selected'
    } else if (mode === 'remove') {
      message = view().active ? 'Hold to remove' : 'Select a part first'
      if (view().active) hold(750, () => act({ action: 'remove', target_component: view().active }))
      if (session.done) message = 'Removed · Select another part'
    } else if (mode === 'reset' || mode === 'isolate') {
      const reset = mode === 'reset'
      message = reset ? 'Hold to reset' : 'Hold to isolate'
      if (!reset && !view().active) message = 'Select a part first'
      else
        hold(reset ? 1300 : 680, () => {
          const all = view().beforeIsolation != null
          act({
            action: reset ? 'reset_view' : 'isolate',
            target_component: reset || all ? 'all' : view().active,
          })
        })
      if (session.done) message = reset ? 'View reset' : 'Isolation toggled'
    } else if (mode === 'rotate' || mode === 'grab') {
      if (age >= 110) {
        if (!session.ready) {
          session.ready = true
          if (mode === 'grab' && session.id) select(session.id)
          session.anchor = anchor
        }
        const dx = anchor.x - session.anchor.x,
          dy = anchor.y - session.anchor.y
        if (mode === 'rotate') api.turn(dx, dy)
        else api.move(session.id, dx, dy)
        session.anchor = anchor
      }
      message = mode === 'rotate' ? 'Rotating' : view().active ? 'Moving selection' : 'Moving model'
    } else if (mode === 'zoom' && age >= 90) {
      const goal = clamp((session.zoom * span) / Math.max(session.span, 40), 0.55, 2.3)
      zoom(goal - view().zoom)
      message = `Zoom · ${Math.round(goal * 100)}%`
    } else if (mode === 'spread' && age >= 100) {
      let f = clamp(session.spread + (span - session.span) / Math.max(180, session.span * 0.85), 0, 1)
      if (f < 0.045) f = 0
      if (f !== view().spread)
        act({ action: 'explode_layer', target_component: 'all', explode_factor: f })
      message = `Separation · ${Math.round(f * 100)}%`
    }
    feedback({ hands, mode, message, progress, anchor })
  }
}

const paths = [
  [0, 1, 2, 3, 4],
  [0, 5, 6, 7, 8],
  [5, 9, 10, 11, 12],
  [9, 13, 14, 15, 16],
  [13, 17, 18, 19, 20],
  [17, 0],
]
export function drawTracking(canvas, { hands, mode, anchor, progress }, accent = '#008e89') {
  if (canvas.width !== innerWidth || canvas.height !== innerHeight) {
    canvas.width = innerWidth
    canvas.height = innerHeight
  }
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  const color = ['grab', 'zoom', 'spread'].includes(mode) ? '#ed840e' : accent
  ctx.lineWidth = 1.7
  ctx.shadowColor = ctx.strokeStyle = color
  ctx.shadowBlur = 0
  function ring(p, r, fill = false, arc = 1) {
    ctx.beginPath()
    ctx.arc(p.x, p.y, r, -Math.PI / 2, Math.PI * (arc * 2 - 0.5))
    if (fill) ctx.fill()
    else ctx.stroke()
  }
  for (const { points, tip } of hands) {
    ctx.beginPath()
    for (const chain of paths) {
      chain.forEach((i, j) => ctx[j ? 'lineTo' : 'moveTo'](points[i].x, points[i].y))
    }
    ctx.stroke()
    ctx.fillStyle = '#e6ffff'
    points.forEach((p) => ring(p, 2.7, true))
    ring(tip, 10)
  }
  if (progress) {
    ctx.lineWidth = 4
    ring(anchor, 21, false, progress)
  }
}
