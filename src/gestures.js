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

// Scale only the overlay, keeping the active gesture point under the cursor.
const displayPalm = 72
function displayPoints({ points, tip, palm }, mode) {
  const pivot = mode === 'rotate' || mode === 'reset' || mode === 'spread' ? palm : tip
  const scale = displayPalm / Math.max(1, distance(points[0], points[9]), distance(points[5], points[17]))
  return points.map(({ x, y }) => ({
    x: pivot.x + (x - pivot.x) * scale,
    y: pivot.y + (y - pivot.y) * scale,
  }))
}

// Merge the palm and tapered fingers before tinting, so folded fingers
// stay as transparent as the rest of the hand.
let silhouette
function glassHand(ctx, points) {
  const size = displayPalm
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const pad = size * 0.38 + 4
  const x = Math.floor(Math.min(...xs) - pad)
  const y = Math.floor(Math.min(...ys) - pad)
  const w = Math.ceil(Math.max(...xs) + pad - x)
  const h = Math.ceil(Math.max(...ys) + pad - y)
  silhouette ??= document.createElement('canvas')
  // Grow in blocks to avoid reallocating the buffer on every camera frame.
  if (silhouette.width < w) silhouette.width = Math.ceil(w / 128) * 128
  if (silhouette.height < h) silhouette.height = Math.ceil(h / 128) * 128
  const mask = silhouette.getContext('2d')
  mask.save()
  mask.clearRect(0, 0, w, h)
  mask.translate(-x, -y)
  mask.lineJoin = 'round'
  mask.lineWidth = size * 0.22
  // Use the knuckle axis so the wrist follows either hand as it rotates.
  const wrist = points[0]
  const wx = (points[5].x - points[17].x) * 0.26
  const wy = (points[5].y - points[17].y) * 0.26
  mask.beginPath()
  mask.moveTo(wrist.x + wx, wrist.y + wy)
  for (const i of [1, 5, 9, 13, 17]) mask.lineTo(points[i].x, points[i].y)
  mask.lineTo(wrist.x - wx, wrist.y - wy)
  mask.closePath()
  mask.fill()
  mask.stroke()

  function joint(p, r) {
    mask.beginPath()
    mask.arc(p.x, p.y, r, 0, Math.PI * 2)
    mask.fill()
  }
  for (const start of [1, 5, 9, 13, 17]) {
    const radius = size * (start === 1 ? 0.16 : start === 17 ? 0.094 : 0.116)
    joint(points[start], radius)
    for (let i = 0; i < 3; i++) {
      const a = points[start + i]
      const b = points[start + i + 1]
      const angle = Math.atan2(b.y - a.y, b.x - a.x)
      const dx = Math.sin(angle), dy = -Math.cos(angle)
      const r = radius * (1 - i * 0.12)
      const end = r - radius * 0.12
      mask.beginPath()
      mask.moveTo(a.x + dx * r, a.y + dy * r)
      mask.lineTo(b.x + dx * end, b.y + dy * end)
      mask.lineTo(b.x - dx * end, b.y - dy * end)
      mask.lineTo(a.x - dx * r, a.y - dy * r)
      mask.fill()
      joint(b, end)
    }
  }
  mask.restore()

  mask.save()
  mask.globalCompositeOperation = 'source-in'
  mask.fillStyle = '#eefaff'
  mask.fillRect(0, 0, w, h)
  const stamp = (dx, dy) => ctx.drawImage(silhouette, 0, 0, w, h, x + dx, y + dy, w, h)
  ctx.save()
  ctx.globalAlpha = 0.42
  stamp(-1, -1)
  ctx.globalAlpha = 0.19
  stamp(1, 1)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'destination-out'
  stamp(0, 0)
  ctx.restore()

  const sheen = mask.createLinearGradient(0, 0, w, h)
  sheen.addColorStop(0, '#e5faff26')
  sheen.addColorStop(0.45, '#e5faff06')
  sheen.addColorStop(0.56, '#e5faff17')
  sheen.addColorStop(1, '#e5faff04')
  mask.fillStyle = sheen
  mask.fillRect(0, 0, w, h)
  mask.restore()
  stamp(0, 0)
}

export function drawTracking(canvas, { hands, mode, anchor, progress }, accent = 'currentColor') {
  if (canvas.width !== innerWidth || canvas.height !== innerHeight) {
    canvas.width = innerWidth
    canvas.height = innerHeight
  }
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  for (const hand of hands) glassHand(ctx, displayPoints(hand, mode))
  ctx.save()
  ctx.lineWidth = 1.5
  ctx.strokeStyle = '#f5fcffcc'
  ctx.shadowColor = '#0c1a28aa'
  ctx.shadowBlur = 3
  function ring(p, r, arc = 1) {
    ctx.beginPath()
    ctx.arc(p.x, p.y, r, -Math.PI / 2, Math.PI * (arc * 2 - 0.5))
    ctx.stroke()
  }
  if (mode === 'point' || mode === 'grab' || mode === 'zoom')
    for (const { tip } of hands) ring(tip, 8)
  if (progress) {
    ctx.strokeStyle = accent
    ctx.lineWidth = 3
    ctx.lineCap = 'round'
    ring(anchor, 18, progress)
  }
  ctx.restore()
}
