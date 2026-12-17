// All coordinates are in display pixels. Normalize poses by palm size so users
// can move towards or away from the camera without changing gestures.
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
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
