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
        return {
          x: last.x + (p.x - last.x) * k,
          y: last.y + (p.y - last.y) * k,
          z: (last.z ?? 0) * (1 - k) + (p.z ?? 0) * k,
        }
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

// Orthographic depth rendering in a small reusable tile keeps the glass
// overlay independent of the atlas WebGL context.
let glass
function makeGlass() {
  const displayScale = 3
  const resolution = 2
  const size = 288 * resolution
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  const image = ctx.createImageData(size, size)
  const depth = new Float32Array(size * size)
  const smooth = new Float32Array(depth.length)
  const neighbors = [-1, 1, -size, size]
  const length = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)

  // Sweep a sphere along each bone. Only the nearest surface is visible.
  function bone(a, b, from, to) {
    from *= resolution
    to *= resolution
    const steps = clamp(Math.ceil(length(a, b) / 2), 1, size)
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const cx = a.x + (b.x - a.x) * t
      const cy = a.y + (b.y - a.y) * t
      const cz = a.z + (b.z - a.z) * t
      const r = from + (to - from) * t
      for (let y = Math.max(1, Math.ceil(cy - r)); y < size - 1 && y <= cy + r; y++) {
        const rr = r * r - (y - cy) ** 2
        const span = Math.sqrt(rr)
        for (let x = Math.max(1, Math.ceil(cx - span)); x < size - 1 && x <= cx + span; x++) {
          const k = y * size + x
          const z = cz + Math.sqrt(rr - (x - cx) ** 2)
          if (z > depth[k]) depth[k] = z
        }
      }
    }
  }

  function shade() {
    const rgba = image.data
    rgba.fill(0)
    // Blend adjacent knuckles, preserving depth edges where fingers cross.
    for (let k = size; k < depth.length - size; k++) {
      const z = depth[k]
      if (!z) continue
      let sum = z * 2
      for (const offset of neighbors) {
        const next = depth[k + offset]
        sum += Math.abs(next - z) < 5 ? next : z
      }
      smooth[k] = sum / 6
    }
    // Surface normals drive a cool edge reflection and a soft key light.
    for (let k = size; k < depth.length - size; k++) {
      if (!depth[k]) continue
      const dx = smooth[k - 1] - smooth[k + 1]
      const dy = smooth[k - size] - smooth[k + size]
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 4)
      const rim = (1 - 2 * inv) ** 2
      const light = Math.max(0, (1.48 - 0.49 * dx - 0.46 * dy) * inv)
      const shine = light ** 24
      rgba[k * 4] = 105 + 100 * light + 65 * shine + 100 * rim
      rgba[k * 4 + 1] = 170 + 60 * light + 40 * shine + 55 * rim
      rgba[k * 4 + 2] = 218 + 37 * light + 37 * rim
      rgba[k * 4 + 3] = 25 + 16 * light + 80 * shine + 145 * rim
    }
    ctx.putImageData(image, 0, 0)
  }

  return (overlay, { points, tip, palm }, mode) => {
    depth.fill(0)
    smooth.fill(0)
    const middle = points[9]
    const scale = 72 * resolution / Math.max(1, length(points[0], middle), length(points[5], points[17]))
    const p = points.map(({ x, y, z }) => ({
      x: size / 2 + (x - middle.x) * scale,
      y: size / 2 + (y - middle.y) * scale,
      // View the opposite side without mirroring the on-screen gesture.
      z: size - (z - middle.z) * scale,
    }))
    // Lift the displayed thumb gradually from its base to the tip.
    for (let i = 2; i <= 4; i++) p[i].y -= (i - 1) * 1.5 * resolution
    // Fan the metacarpals out from a narrower wrist across the palm.
    for (let j = 0; j <= 9; j++) {
      const gap = Math.min(2, Math.floor(j / 3))
      const i = 5 + gap * 4
      const t = j / 3 - gap
      const base = {}
      const knuckle = {}
      for (const axis of ['x', 'y', 'z']) {
        base[axis] = p[0][axis] + (p[17][axis] - p[5][axis]) * (j / 9 - 0.5) * 0.52
        knuckle[axis] = p[i][axis] * (1 - t) + p[i + 4][axis] * t
      }
      const arch = Math.sin(Math.PI * j / 9)
      bone(base, knuckle, 12 + arch * 3, 10 + arch * 2)
    }
    bone(p[0], p[1], 14, 16)
    for (const i of [1, 5, 9, 13, 17]) {
      const r = i === 1 ? 10 : i === 17 ? 6.6 : 8
      bone(p[i], p[i + 1], i === 1 ? 16 : r * 1.2, r)
      bone(p[i + 1], p[i + 2], r, r * 0.83)
      bone(p[i + 2], p[i + 3], r * 0.85, r * 0.73)
    }
    shade()
    const usePalm = mode === 'rotate' || mode === 'reset' || mode === 'spread'
    const anchor = usePalm ? palm : tip
    const pivot = p[usePalm ? 9 : 8]
    const scaleToScreen = displayScale / resolution
    overlay.drawImage(
      canvas,
      anchor.x - pivot.x * scaleToScreen,
      anchor.y - pivot.y * scaleToScreen,
      size * scaleToScreen,
      size * scaleToScreen,
    )
  }
}

export function drawTracking(canvas, { hands, mode, anchor, progress }, accent = 'currentColor') {
  if (canvas.width !== innerWidth || canvas.height !== innerHeight) {
    canvas.width = innerWidth
    canvas.height = innerHeight
  }
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  for (const hand of hands) {
    glass ??= makeGlass()
    glass(ctx, hand, mode)
  }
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
