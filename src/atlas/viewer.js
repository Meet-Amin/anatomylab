import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createMotion } from './models'

const palette = {
  muscular: '#bd4532',
  skeletal: '#f6e5c8',
  connective: '#f9d9b7',
  arterial: '#ef4535',
  venous: '#4378b3',
  cardiac: '#bf3933',
  digestive: '#de8964',
  urinary: '#b45137',
  lymphatic: '#a84e72',
  nervous: '#ffc092',
  sensory: '#f6d7c1',
  respiratory: '#dc8983',
  endocrine: '#e99852',
}

function color(p) {
  if (p.tint) return p.tint
  const n = p.name
  if (/sclera|tooth/.test(n)) return '#fffaf2'
  if (/iris|cornea|anterior chamber/i.test(n)) return '#274158'
  if (/gingiva/i.test(n)) return '#d27772'
  if (/liver|hepatovenous/i.test(n)) return '#933c33'
  if (/nerve|spinal cord/i.test(n)) return '#ffdc65'
  if (/cartilage/i.test(n)) return '#b7cccd'
  if (/pancreas/i.test(n)) return '#f4bd6c'
  if (/aorta/i.test(n)) return '#fa5442'
  if (/lung/i.test(n)) return '#eb9e98'
  if (/gyrus|lobule|cereb|lobe|insula|matter of/i.test(n)) return '#efa99b'
  return palette[p.system] || '#e9937d'
}

const vertexShader = `
attribute float occlusion;
varying float ao;
varying vec3 N, pos, local;
uniform vec3 low, size;
void main(){
  N = normalMatrix * normal;
  ao = occlusion;
  pos = position;
  local = (position-low)/size;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
}`
const fragmentShader = `
varying float ao;
varying vec3 N,pos,local;
uniform vec3 tint, axis;
uniform float muscle, alpha, section, sectionAxis, highlight;
void main(){
  if ((sectionAxis==0.?pos.z:sectionAxis==1.?pos.x:pos.y)>section) discard;
  vec3 n=normalize(N);
  if(!gl_FrontFacing)n=-n;
  float rim=pow(1.-abs(n.z),2.8);
  vec3 base=tint;
  if(muscle>0.){
    float t=dot(local,axis);
    float f=dot(pos,vec3(1.,.85,.55)-axis*.96)*3900.+sin(t*3.14159)*15.;
    float strands=(sin(f)+.55*sin(1.91*f)+.46*cos(3.43*f))/(1.+fwidth(f)*.36);
    float ends=smoothstep(.31,.52,abs(t-.5)+strands*.04);
    base=mix(base,vec3(.97,.81,.65),ends*.85);
    base*=1.+strands*.13;
  }
  float d=dot(n,normalize(vec3(-.45,.7,.65)));
  float fill=dot(n,normalize(vec3(.8,.1,.3)));
  float gloss=pow(max(0.,dot(n,normalize(vec3(-.32,.46,.83)))),23.);
  vec3 light=vec3(.16,.14,.18)+vec3(1.08,1.,.94)*max(0.,(d+.16)/1.16)
    + vec3(.28,.35,.48)*max(0.,fill);
  vec3 c=base*light+gloss*vec3(.12,.1,.09)+rim*vec3(.12,.27,.37);
  c*=1.-.77*ao;
  gl_FragColor=vec4(mix(c,vec3(.94,.71,.38),highlight),alpha);
  #include <colorspace_fragment>
}`

function createMesh(p, buffer) {
  const g = p.geometry || new T.BufferGeometry()
  if (!p.geometry) {
    const n = p.vertexCount * 3
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(buffer, p.positions, n), 3))
    g.setAttribute('normal', new T.BufferAttribute(new Int16Array(buffer, p.normals, n), 3, true))
    g.setIndex(new T.BufferAttribute(new Uint32Array(buffer, p.indices, p.indexCount), 1))
  }
  g.setAttribute(
    'occlusion',
    new T.BufferAttribute(p.occlusion || new Uint8Array(g.attributes.position.count), 1, true),
  )
  g.boundingBox = new T.Box3(...p.bounds.map((v) => new T.Vector3(...v)))
  const size = g.boundingBox.getSize(new T.Vector3()).max(new T.Vector3(0.0001, 0.0001, 0.0001))
  const axis = new T.Vector3()
  axis.setComponent(size.x > size.y && size.x > size.z ? 0 : size.y > size.z ? 1 : 2, 1)
  const values = {
    tint: new T.Color(color(p)),
    low: g.boundingBox.min,
    size,
    axis,
    muscle: Number(p.system === 'muscular'),
    alpha: 1,
    section: 10,
    sectionAxis: 0,
    highlight: 0,
  }
  const mat = new T.ShaderMaterial({
    uniforms: Object.fromEntries(Object.entries(values).map(([k, value]) => [k, { value }])),
    vertexShader,
    fragmentShader,
    side: T.DoubleSide,
    forceSinglePass: true,
  })
  const mesh = new T.Mesh(g, mat)
  mesh.userData.part = p
  return mesh
}

// Each marker tracks its source coordinates as the camera moves.
const anchors = {
  body: {
    head: [-0.035, 1.645, 0.058, -1, -0.018],
    chest: [0.059, 1.327, 0.104, 1, -0.044],
    arms: [-0.215, 1.122, 0.04, -1, -0.033],
    abdomen: [0.059, 1.077, 0.112, 1, 0.025],
    pelvis: [-0.082, 0.887, 0.056, -1, 0.043],
    legs: [0.093, 0.615, 0.042, 1, 0.06],
  },
  head: {
    brain: [0, 1.662, 0.045, 1, -0.11],
    eyes: [-0.032, 1.588, 0.07, -1, 0.03],
    skull: [-0.056, 1.629, 0.025, -1, -0.12],
  },
  cerebrum: {
    frontal: [0.042, 1.661, 0.032, -1, -0.06],
    parietal: [0.05, 1.67, -0.045, 1, -0.055],
    temporal: [0.052, 1.615, -0.024, -1, 0.07],
    occipital: [0.03, 1.622, -0.09, 1, 0.07],
  },
  chest: {
    heart: [0.025, 1.303, 0.08, 1, 0.03],
    lungs: [-0.082, 1.35, 0.049, -1, -0.08],
    ribs: [0.088, 1.37, 0.044, 1, -0.08],
    spine: [0, 1.25, -0.055, -1, 0.08],
    diaphragm: [0.042, 1.18, 0.052, 1, 0.1],
  },
  lungs: { LeftLung: [0.085, 1.31, 0.04, 1, -0.06], RightLung: [-0.085, 1.31, 0.04, -1, -0.06] },
}
const views = {
  Front: [0, 0, 1],
  Back: [0, 0, -1],
  Left: [1, 0, 0],
  Right: [-1, 0, 0],
  Top: [0, 1, 0.0001],
  Oblique: [0.7, 0.28, 1],
}
const lobeColors = { frontal: '#e68b7c', parietal: '#eabd68', temporal: '#85c8b8', occipital: '#9497dc' }
const boxOf = (list) => {
  const box = new T.Box3()
  for (const p of list) for (const v of p.bounds) box.expandByPoint(new T.Vector3(...v))
  return box
}

export function createViewer(el, atlas, onPick, onView) {
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  })
  const canvas = renderer.domElement
  el.prepend(canvas)
  const scene = new T.Scene()
  const motion = createMotion(scene)
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 20)
  const controls = new OrbitControls(camera, canvas)
  controls.minZoom = 0.25
  controls.maxZoom = 40
  controls.zoomSpeed = 1.35
  const meshes = new Map()
  for (const p of atlas.parts) {
    const mesh = createMesh(p, atlas.buffers[p.chunk])
    meshes.set(p.id, mesh)
    scene.add(mesh)
  }
  let width,
    height,
    state,
    node,
    center,
    span,
    frame,
    animation,
    pointer,
    markers = [],
    currentView
  const ray = new T.Raycaster()
  const visible = []
  let moving = false,
    settle
  function movingView() {
    if (visible.length < 300) return
    moving = true
    clearTimeout(settle)
    settle = setTimeout(() => {
      moving = false
      invalidate()
    }, 130)
  }
  const isBody = () => node.id === 'body'
  const defaultView = () =>
    ['brain', 'cerebrum', 'frontal', 'occipital', 'parietal', 'temporal', 'head', 'cortex'].includes(
      node.id,
    )
      ? 'Left'
      : 'Front'

  function draw(time) {
    frame = null
    if (!state) return
    if (animation) {
      const a = animation
      const t = Math.max(0, Math.min(1, (time - a.start) / 300))
      const ease = t * t * (3 - 2 * t)
      controls.target.lerpVectors(a.from, a.to, ease)
      const dir = a.dir.clone().applyQuaternion(new T.Quaternion().slerp(a.rotation, ease))
      camera.position.copy(controls.target).addScaledVector(dir, 4)
      camera.zoom = a.zoom ** (1 - ease) * (a.endZoom ?? 1) ** ease
      camera.updateProjectionMatrix()
      controls.update()
      if (t >= 1) animation = null
      else invalidate()
    }
    motion.tick(time, state, visible, center)
    if (state.playing) invalidate()
    // Skip fine vessels and tiny structures while orbiting a large assembly.
    // Restore all geometry as soon as the camera settles.
    if (visible.length >= 300) {
      const threshold = moving ? ((camera.top - camera.bottom) * 16) / (height * camera.zoom) : 0
      for (const mesh of visible) {
        const size = mesh.material.uniforms.size.value
        mesh.visible = Math.max(size.x, size.y, size.z) * mesh.scale.x >= threshold
      }
    }
    renderer.render(scene, camera)
    const dir = camera.position.clone().sub(controls.target).normalize()
    const name =
      Object.keys(views).find((k) => dir.dot(new T.Vector3(...views[k]).normalize()) > 0.9999) ||
      'Custom'
    if (name !== currentView) {
      currentView = name
      onView(name)
    }
    const ring = el.querySelector('.ring')
    if (ring)
      ring.hidden =
        !isBody() ||
        !!animation ||
        camera.zoom !== 1 ||
        controls.target.distanceTo(center) > 0.001 ||
        Math.abs(dir.y) > 0.03
    positionMarkers()
    positionPins()
  }
  function invalidate() {
    if (!frame) frame = requestAnimationFrame(draw)
  }
  function resize() {
    width = Math.max(1, el.clientWidth)
    height = Math.max(1, el.clientHeight)
    const ratio = Math.min(devicePixelRatio, 1.6, Math.sqrt(2000000 / (width * height)))
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio)
    if (canvas.clientWidth !== width || canvas.clientHeight !== height) renderer.setSize(width, height)
    if (!state) return
    const aspect = width / height
    const h = isBody() ? Math.max(1.96, 0.98 / aspect) : Math.max(span * 1.45, (span * 1.65) / aspect)
    Object.assign(camera, {
      left: (-h * aspect) / 2,
      right: (h * aspect) / 2,
      top: h / 2,
      bottom: -h / 2,
    })
    camera.updateProjectionMatrix()
    invalidate()
  }
  function orient(name = defaultView(), instant = false) {
    const to = new T.Vector3(...views[name]).normalize()
    if (instant) {
      controls.target.copy(center)
      camera.position.copy(center).addScaledVector(to, 4)
      camera.zoom = 1
      camera.updateProjectionMatrix()
      controls.update()
    } else {
      const dir = camera.position.clone().sub(controls.target).normalize()
      animation = {
        dir,
        rotation: new T.Quaternion().setFromUnitVectors(dir, to),
        start: performance.now(),
        from: controls.target.clone(),
        to: center.clone(),
        zoom: camera.zoom,
      }
    }
    invalidate()
  }
  function update(next) {
    const changed = state?.id !== next.id
    const first = !state
    const oldHeight = (camera.top - camera.bottom) / camera.zoom
    state = next
    node = atlas.nodes[state.id]
    const box = boxOf(node.parts)
    center = box.getCenter(new T.Vector3())
    const size = box.getSize(new T.Vector3())
    span = Math.max(...size.toArray(), 0.001)
    if (isBody()) center.set(0, 0.861, 0)
    for (const m of visible) m.visible = false
    if (first) for (const m of meshes.values()) m.visible = false
    visible.length = 0
    const cut = ['z', 'x', 'y'][state.axis]
    const section = state.cut === 100 ? 10 : box.min[cut] + (size[cut] * state.cut) / 100
    for (const p of node.parts) {
      if (!state.layers.includes(p.layer)) continue
      const m = meshes.get(p.id)
      m.visible = true
      visible.push(m)
      const u = m.material.uniforms
      u.section.value = section
      u.sectionAxis.value = state.axis
      let opacity = (state.opacity / 100) * (node.component ? 1 : (p.alpha ?? 1))
      if (state.id === 'head' && p.layer !== 'nervous') opacity *= 0.23
      if (state.id === 'chest' && ['muscular', 'skeletal'].includes(p.layer)) opacity *= 0.24
      if (state.id === 'abdomen' && p.layer === 'muscular') opacity *= 0.15
      if (
        isBody() &&
        state.layers.length > 1 &&
        state.layers.includes('digestive') &&
        /abdominis|external oblique|linea alba/i.test(p.name)
      )
        opacity *= 0.115
      u.alpha.value = opacity
      m.material.transparent = opacity < 1
      m.material.depthWrite = opacity === 1
      const lobe =
        state.id === 'cerebrum' && node.children.find((id) => atlas.nodes[id].parts.includes(p))
      const edit = state.edits[p.id]
      u.tint.value.set(edit?.tint || state.tint || lobeColors[lobe] || color(p))
      u.highlight.value =
        state.target === p.id
          ? 0.18
          : state.focus && atlas.nodes[state.focus]?.parts.includes(p)
            ? 0.36
            : 0
      const v = state.explode / 100
      m.scale.setScalar((edit?.scale ?? 100) / 100)
      m.rotation.y = T.MathUtils.degToRad(edit?.angle || 0)
      m.position
        .set(...p.center)
        .sub(center)
        .multiplyScalar(v)
      if (edit) {
        const pivot = new T.Vector3(...p.center)
        m.position.add(pivot).sub(pivot.clone().multiplyScalar(m.scale.x).applyQuaternion(m.quaternion))
        m.position.x += (span * (edit.x || 0)) / 100
        m.position.y += (span * (edit.y || 0)) / 100
        m.position.z += (span * (edit.z || 0)) / 100
      }
      if (!state.simulation) {
        m.updateMatrix()
        m.userData.pickBounds ??= new T.Box3()
        m.userData.pickBounds.copy(m.geometry.boundingBox).applyMatrix4(m.matrix)
      }
    }
    controls.mouseButtons.LEFT = state.tool === 'pan' ? T.MOUSE.PAN : T.MOUSE.ROTATE
    controls.touches.ONE = state.tool === 'pan' ? T.TOUCH.PAN : T.TOUCH.ROTATE
    canvas.style.cursor =
      state.tool === 'pan' ? 'grab' : state.tool === 'select' ? 'default' : 'crosshair'
    if (changed) {
      resize()
      if (!first) {
        const h = camera.top - camera.bottom
        // Match the selected region's previous screen size before easing into the close-up.
        camera.zoom = T.MathUtils.clamp(h / oldHeight, 0.15, 1.6)
        if (
          h > oldHeight ||
          center.distanceTo(controls.target) > oldHeight * 0.55 ||
          camera.zoom <= 0.15
        ) {
          camera.position.sub(controls.target).add(center)
          controls.target.copy(center)
        }
      }
      orient(defaultView(), first)
    }
    markers = []
    if (state.labels) {
      const ids = node.callouts
        ? visible.length
          ? Object.keys(node.callouts)
          : []
        : node.children.filter((id) => atlas.nodes[id].parts.some((p) => state.layers.includes(p.layer)))
      ids.forEach((id, i) => {
        const anchor = node.callouts?.[id] || anchors[node.id]?.[id]
        const point = anchor
          ? new T.Vector3(...anchor)
          : boxOf(atlas.nodes[id].parts).getCenter(new T.Vector3())
        const side = anchor?.[3] || (i % 2 ? 1 : -1)
        const label = el.querySelector(`[data-node="${id}"]`)
        if (label) markers.push({ label, point, side, offset: anchor?.[4] || 0 })
      })
    }
    for (const tag of el.querySelectorAll('[data-node]'))
      tag.hidden = !markers.some((m) => m.label === tag)
    invalidate()
  }
  function positionMarkers() {
    for (const m of markers) {
      const pt = m.point
        .clone()
        .sub(center)
        .multiplyScalar(1 + state.explode / 100)
        .add(center)
        .project(camera)
      m.x = (width * (1 + pt.x)) / 2
      m.y = (height * (1 - pt.y)) / 2
      m.target = m.y + m.offset * height
    }
    for (const side of [-1, 1]) {
      let last = 8
      const tags = markers.filter((m) => m.side === side).sort((a, b) => a.target - b.target)
      tags.forEach(({ label, x, y, target }, i) => {
        const narrow = width < 540
        const margin = Math.max(narrow ? 0 : 115, label.querySelector('button').offsetWidth + 5)
        const dist = Math.min(width * 0.5 - margin, height * (isBody() ? 0.267 : 0.39))
        const end = width / 2 + dist * side
        const line = end - x
        const top = Math.min(height - 24 - 40 * (tags.length - i - 1), Math.max(last + 19, target))
        last = top + 21
        label.hidden =
          x < 0 ||
          x > width ||
          y < 0 ||
          y > height ||
          state.cut < 100 ||
          ['measure', 'pin', 'edit'].includes(state.tool)
        label.style.transform = `translate(${end}px,${top}px)`
        const svg = label.querySelector('svg')
        svg.querySelector('path').setAttribute('d', `M0 0 H${-line * 0.56} L${-line} ${y - top}`)
        svg.querySelector('g').setAttribute('transform', `translate(${-line},${y - top})`)
        label.dataset.side = side
      })
    }
  }
  function positionPins() {
    const points = []
    for (const pin of el.querySelectorAll('[data-point]')) {
      const point = new T.Vector3(...JSON.parse(pin.dataset.point))
      const mesh = meshes.get(pin.dataset.part)
      if (mesh) mesh.localToWorld(point)
      point.project(camera)
      const x = (width * (1 + point.x)) / 2,
        y = (height * (1 - point.y)) / 2
      pin.hidden = x < 0 || x > width || y < 0 || y > height || mesh?.visible === false
      pin.style.left = x + 'px'
      pin.style.top = y + 'px'
      if (pin.classList.contains('endpoint')) points.push([x, y])
    }
    const line = el.querySelector('.distance')
    if (line && points.length === 2) line.setAttribute('d', `M${points[0]} L${points[1]}`)
  }
  function hitAt(x, y) {
    if (!state || animation || state.tool === 'pan') return
    const r = canvas.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2((2 * (x - r.x)) / width - 1, 1 - (2 * (y - r.y)) / height), camera)
    const axis = ['z', 'x', 'y'][state.axis]
    const candidates = state.simulation
      ? visible
      : visible.filter((m) => ray.ray.intersectsBox(m.userData.pickBounds))
    const hits = ray
      .intersectObjects(candidates, false)
      .filter((h) => h.point[axis] <= h.object.material.uniforms.section.value)
    const hit = hits.find((h) => h.object.material.uniforms.alpha.value >= 0.5) || hits[0]
    if (!hit) return
    const p = hit.object.userData.part
    const group = node.children.find((id) => atlas.nodes[id].parts.includes(p))
    const id = isBody() ? p.region : p.destination || group || p.id
    return {
      key: state.tool === 'edit' ? p.id : id,
      name: state.tool === 'edit' ? p.name : atlas.nodes[id].name,
      activate: () =>
        onPick(id, hit.point.toArray(), p.id, hit.object.worldToLocal(hit.point.clone()).toArray()),
    }
  }
  canvas.onpointerdown = (e) => {
    pointer = e.button === 0 ? { x: e.clientX, y: e.clientY } : null
  }
  canvas.onpointerup = (e) => {
    if (pointer && Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) <= 5)
      hitAt(e.clientX, e.clientY)?.activate()
  }
  controls.addEventListener('start', () => {
    animation = null
  })
  controls.addEventListener('change', () => {
    movingView()
    invalidate()
  })
  const observer = new ResizeObserver(resize)
  observer.observe(el)
  return {
    update,
    orient,
    hitAt,
    turn(dx, dy) {
      animation = null
      controls.rotateLeft((dx * Math.PI * 2) / height)
      controls.rotateUp((dy * Math.PI * 2) / height)
    },
    pan(dx, dy) {
      animation = null
      controls.pan(dx, dy)
    },
    partDelta(dx, dy) {
      const factor = (camera.top - camera.bottom) / (height * camera.zoom)
      const delta = new T.Vector3(dx, -dy, 0).applyQuaternion(camera.quaternion)
      return delta.multiplyScalar((factor * 100) / span)
    },
    highlight(id) {
      const selected = new Set(atlas.nodes[id]?.parts)
      for (const m of visible)
        m.material.uniforms.highlight.value = selected.has(m.userData.part) ? 0.39 : 0
      invalidate()
    },
    rotate(angle) {
      const dir = camera.position.clone().sub(controls.target).normalize()
      animation = {
        dir,
        rotation: new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), angle),
        start: performance.now(),
        from: controls.target.clone(),
        to: controls.target.clone(),
        zoom: camera.zoom,
        endZoom: camera.zoom,
      }
      invalidate()
    },
    zoom(amount) {
      animation = null
      camera.zoom = T.MathUtils.clamp(camera.zoom * amount, 0.25, 40)
      camera.updateProjectionMatrix()
      movingView()
      invalidate()
    },
    dispose() {
      observer.disconnect()
      clearTimeout(settle)
      controls.dispose()
      cancelAnimationFrame(frame)
      motion.dispose()
      for (const m of meshes.values()) {
        m.geometry.dispose()
        m.material.dispose()
      }
      renderer.dispose()
      canvas.remove()
    },
  }
}
