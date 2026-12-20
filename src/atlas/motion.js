import { recognizer } from '../gestures.js'

const clamp = (n, min, max) => Math.min(max, Math.max(min, n))
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

// The tracker supplies mirrored screen coordinates. Classify in camera space
// so a portrait screen doesn't turn an open hand into a pinch.
export function atlasMotion(api) {
  const recognize = recognizer()
  let session = {}
  let locked
  let releasedAt
  return (frames, time, { width, height, aspect }) => {
    const cameraWidth = 720 * aspect
    const cameraFrames = frames.map((hand) =>
      hand.map((p) => ({
        x: (p.x * cameraWidth) / width,
        y: (p.y * 720) / height,
        z: ((p.z ?? 0) * cameraWidth) / width,
      })),
    )
    const frame = recognize(cameraFrames, time)
    const { mode, span, interrupted } = frame
    // Keep the wrist inside the camera when reaching for the outer controls.
    const display = (p) => ({
      x: clamp(((p.x / cameraWidth - 0.12) * width) / 0.76, 1, width - 2),
      y: clamp(((p.y / 720 - 0.08) * height) / 0.72, 1, height - 2),
    })
    const anchor = frame.anchor && display(frame.anchor)
    // Only the interaction anchors belong in clamped screen space.
    const hands = frame.hands.map(({ points, tip, palm }) => ({
      points, tip: display(tip), palm: display(palm),
    }))
    if (mode !== 'point') {
      releasedAt ??= time
      if (time - releasedAt > 220) locked = null
    } else {
      releasedAt = null
      if (locked && distance(locked, anchor) > Math.min(30, width * 0.05)) locked = null
    }
    const target = mode === 'point' && !locked ? api.hitAt(anchor) : null
    const moved =
      mode === 'point' &&
      session.origin &&
      distance(anchor, session.origin) > Math.min(28, width * 0.045)
    if (interrupted || session.mode !== mode || session.key !== target?.key || moved) {
      session = { mode, key: target?.key, start: time, origin: anchor, last: anchor, span }
      if (mode === 'grab') session.drag = api.dragAt(anchor)
    }
    const age = time - session.start
    let progress = 0
    let message = hands.length ? 'Ready' : 'Raise a hand to begin'
    const hold = (ms, action) => {
      progress = Math.min(1, age / ms)
      if (progress === 1 && !session.done) {
        session.done = true
        action()
      }
    }
    if (mode === 'point') {
      message = locked ? 'Move to the next target' : target?.name || 'Point at a control or structure'
      if (target)
        hold(target.delay ?? 650, () => {
          locked = anchor
          target.activate()
        })
    } else if (mode === 'isolate' || mode === 'remove' || mode === 'reset') {
      const [verb, delay, action] = {
        isolate: ['Go back', 780, api.back],
        remove: ['Full body', 1050, api.home],
        reset: ['Reset view', 1350, api.reset],
      }[mode]
      hold(delay, action)
      message = session.done ? verb : `Hold · ${verb}`
    } else if (mode === 'rotate' || mode === 'grab') {
      message = mode === 'rotate' ? 'Rotate' : session.drag?.name || 'Pinch'
      if (age >= 120) {
        const dx = anchor.x - session.last.x,
          dy = anchor.y - session.last.y
        if (mode === 'rotate') api.turn(dx, dy)
        else session.drag?.move(dx, dy, anchor)
      }
      session.last = anchor
    } else if (mode === 'zoom' || mode === 'spread') {
      message = mode === 'zoom' ? 'Zoom' : 'Separate parts'
      if (age >= 100 && span > 35 && session.span > 35) {
        if (mode === 'zoom') api.zoom(span / session.span)
        else api.spread((span - session.span) / 360)
      }
      session.span = span
    }
    api.feedback({ mode, hands, anchor, progress, message, element: target?.element })
  }
}
