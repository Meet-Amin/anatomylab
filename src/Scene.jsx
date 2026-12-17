import React, { useMemo, useEffect, useRef } from 'react'
import { Canvas, useThree, useFrame } from '@react-three/fiber'
import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { makeHeart } from './heart'
import { parts, isCar, covers, ids } from './parts'
import { makeCar, makeShadow } from './car'

const labels = isCar
  ? [
      ['front_wing', -1.66, -1.15, 1, 1],
      ['cockpit', -0.16, 0.26, -1, -1],
      ['wheels', 1.82, -0.11, -1, 1],
      ['rear_wing', 1.64, 0.87, -1, -1],
    ]
  : [
      ['aorta', -0.29, 1.39, -1, -0.52],
      ['pulmonary_artery', 0.61, 1.16, 1, -0.55],
      ['right_atrium', -1.09, 0.2, -1, 0.51],
      ['left_ventricle', 0.88, -0.91, 1, 0.51],
    ]
function Model({ view, api, select, zoom, notify, arState, createControls }) {
  const heart = useMemo(isCar ? makeCar : makeHeart, [])
  const shadow = useMemo(() => (isCar ? makeShadow() : null), [])
  const { camera, gl, size, invalidate, scene } = useThree()
  useEffect(() => {
    if (!isCar) return
    const room = new RoomEnvironment()
    const generator = new T.PMREMGenerator(gl)
    const environment = generator.fromScene(room, 0.025, 0.1, 100, { size: 128 })
    scene.environment = environment.texture
    scene.environmentIntensity = 0.62
    generator.dispose()
    room.dispose()
    invalidate()
    return () => {
      scene.environment = null
      environment.dispose()
    }
  }, [gl, scene, invalidate])
  useEffect(() => {
    if (!isCar) return
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(size.height / 3600))
    camera.updateProjectionMatrix()
    invalidate()
  }, [camera, size.height, invalidate])
  const angle = useRef([0, 0]),
    xr = useRef(null)
  const offsets = useRef(new Map())
  const scale = isCar
    ? Math.min(size.height / 3.68, size.width / 6.18)
    : Math.min(size.height / 5.08, size.width / (size.width < 550 ? 4.65 : 5.85))
  useEffect(() => {
    invalidate()
  }, [view, invalidate])
  useEffect(() => {
    const el = gl.domElement
    const ray = new T.Raycaster()
    const visibleHit = () =>
      ray.intersectObjects(
        heart.children.filter((c) => c.visible),
        true,
      )[0]?.object.parent.name
    const pick = (x, y) => {
      if (xr.current?.eye) {
        ray.setFromCamera({ x: x / 500 - 1, y: 1 - y / 500 }, xr.current.eye)
        return visibleHit()
      }
      const b = el.getBoundingClientRect()
      ray.setFromCamera(
        { x: (2 * (x - b.left)) / b.width - 1, y: 1 - (2 * (y - b.top)) / b.height },
        camera,
      )
      return visibleHit()
    }
    let drag = null
    const down = (e) => {
      el.setPointerCapture(e.pointerId)
      drag = { x: e.clientX, y: e.clientY, a: [...angle.current] }
    }
    const move = (e) => {
      if (!drag) return
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y
      if (Math.hypot(dx, dy) > 4) drag.moved = true
      if (drag.moved)
        angle.current = [T.MathUtils.clamp(drag.a[0] + dy * 0.008, -1.55, 1.55), drag.a[1] + dx * 0.008]
      invalidate()
    }
    const up = (e) => {
      if (drag && !drag.moved) select(pick(e.clientX, e.clientY))
      drag = null
    }
    const wheel = (e) => {
      e.preventDefault()
      zoom(-Math.sign(e.deltaY) * 0.08)
    }
    const events = {
      pointerdown: down,
      pointermove: move,
      pointerup: up,
      pointercancel: () => (drag = null),
      wheel,
    }
    Object.entries(events).forEach(([name, cb]) => el.addEventListener(name, cb, { passive: false }))
    api.current = {
      pick,
      turn(dx, dy) {
        invalidate()
        angle.current = [
          T.MathUtils.clamp(angle.current[0] + dy * 0.009, -1.55, 1.55),
          angle.current[1] + dx * 0.009,
        ]
      },
      move(id, dx, dy) {
        invalidate()
        const delta = new T.Vector3(dx, -dy, 0)
        if (xr.current) {
          delta.multiplyScalar(0.00045).applyQuaternion(gl.xr.getCamera().quaternion)
        }
        if (!id) {
          heart.position.add(delta)
          if (!xr.current) {
            heart.position.x = T.MathUtils.clamp(
              heart.position.x,
              -el.clientWidth * 0.38,
              el.clientWidth * 0.38,
            )
            heart.position.y = T.MathUtils.clamp(
              heart.position.y,
              -el.clientHeight * 0.34,
              el.clientHeight * 0.34,
            )
          }
        } else {
          const local = delta
            .applyQuaternion(heart.quaternion.clone().invert())
            .divideScalar(heart.scale.x)
          const offset = offsets.current.get(id) || new T.Vector3()
          offsets.current.set(id, offset.add(local).clampLength(0, 3.6))
        }
      },
      clearMoves() {
        invalidate()
        offsets.current.clear()
        if (xr.current?.origin) heart.position.copy(xr.current.origin)
        else if (!xr.current) heart.position.set(0, 0, 0)
      },
      rotate: (x = 0, y = 0) => {
        invalidate()
        angle.current = [x, y]
      },
      ar: async () => {
        if (xr.current) return xr.current.session.end()
        let session
        try {
          if (!navigator.xr || !(await navigator.xr.isSessionSupported('immersive-ar')))
            return notify('ar')
          session = await navigator.xr.requestSession('immersive-ar', {
            requiredFeatures: ['hit-test'],
            optionalFeatures: ['dom-overlay', 'hand-tracking'],
            domOverlay: { root: document.querySelector('#overlay') },
          })
          api.current.clearMoves()
          const state = (xr.current = { session })
          session.addEventListener('end', () => {
            xr.current = null
            offsets.current.clear()
            heart.position.set(0, 0, 0)
            camera.position.set(0, 0, 1800)
            camera.near = isCar ? 100 : 0.01
            camera.quaternion.identity()
            camera.updateProjectionMatrix()
            heart.visible = true
            arState('')
          })
          gl.xr.setReferenceSpaceType('local')
          camera.near = 0.01
          camera.updateProjectionMatrix()
          await gl.xr.setSession(session)
          state.source = await session.requestHitTestSource({
            space: await session.requestReferenceSpace('viewer'),
          })
          arState('Scan a flat surface and tap to place')
          session.addEventListener('select', (e) => {
            if (!state.ready) return
            if (state.placed) {
              if (e.inputSource.hand) return
              const pose = e.frame.getPose(e.inputSource.targetRaySpace, gl.xr.getReferenceSpace())
              if (pose) {
                ray.ray.origin.copy(pose.transform.position)
                ray.ray.direction
                  .set(0, 0, -1)
                  .applyQuaternion(new T.Quaternion().copy(pose.transform.orientation))
                select(visibleHit())
              }
              return
            }
            state.placed = true
            state.origin = heart.position.clone()
            arState('Placed')
          })
          const controls = createControls(true)
          const names = [
            'wrist',
            'thumb-metacarpal',
            'thumb-phalanx-proximal',
            'thumb-phalanx-distal',
            'thumb-tip',
            ...['index', 'middle', 'ring', 'pinky'].flatMap((f) =>
              ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map(
                (j) => `${f}-finger-${j}`,
              ),
            ),
          ]
          state.point = (frame) => {
            const poses = []
            const eye = gl.xr.getCamera().cameras[0]
            if (!eye) return
            for (const source of session.inputSources) {
              if (!source.hand) continue
              const joints = names.map(
                (name) =>
                  frame.getJointPose(source.hand.get(name), gl.xr.getReferenceSpace())?.transform
                    .position,
              )
              if (joints.some((p) => !p)) continue
              poses.push(
                joints.map((p) => {
                  const v = new T.Vector3().copy(p).project(eye)
                  return { x: (v.x + 1) * 500, y: (1 - v.y) * 500 }
                }),
              )
            }
            state.eye = eye
            controls(poses, performance.now())
          }
        } catch {
          session?.end()
          notify('ar')
        }
      },
    }
    return () => Object.entries(events).forEach(([name, cb]) => el.removeEventListener(name, cb))
  }, [gl, camera, heart])
  useFrame((_, dt, frame) => {
    const state = xr.current
    if (frame && state?.source) {
      if (!state.placed) {
        const pose = frame.getHitTestResults(state.source)[0]?.getPose(gl.xr.getReferenceSpace())
        state.ready = heart.visible = !!pose
        if (pose) {
          heart.position.copy(pose.transform.position)
          heart.position.y += isCar ? 0.021 : 0.12
        }
      } else state.point?.(frame)
      heart.scale.setScalar(0.043 * view.zoom)
    } else if (!state) {
      const valveOnly =
        !isCar && view.hidden.length === ids.length - 1 && !view.hidden.includes('aortic_valve')
      heart.scale.setScalar(scale * view.zoom * (1 - 0.32 * view.spread) * (valveOnly ? 3.3 : 1))
    }
    if (isCar)
      heart.rotation.set(
        angle.current[0] + (state ? 0 : 0.415),
        angle.current[1] + (state ? 0 : 0.68),
        0,
        'XYZ',
      )
    else heart.rotation.set(...angle.current, 0, 'YXZ')
    if (shadow) {
      shadow.visible =
        !view.hidden.length &&
        !view.spread &&
        !offsets.current.size &&
        !state &&
        angle.current[0] > -0.36
      shadow.quaternion.copy(heart.quaternion)
      shadow.scale.copy(heart.scale)
      shadow.position.copy(heart.position)
    }
    for (const g of heart.children) {
      const id = g.name
      const cover = covers[id]
      const exposed =
        !cover ||
        view.hidden.includes(cover) ||
        offsets.current.has(cover) ||
        (view.spread > 0 && ['all', cover, id].includes(view.layer))
      g.visible = !view.hidden.includes(id) && exposed
      const active = view.active === id
      const target = new T.Vector3(...parts[id][2]).multiplyScalar(
        view.layer === 'all' || view.layer === id ? view.spread : 0,
      )
      if (id === 'aortic_valve' && active && view.hidden.length !== ids.length - 1) target.z = 1.7
      if (offsets.current.has(id)) target.add(offsets.current.get(id))
      g.position.lerp(target, 1 - Math.exp(-Math.min(0.05, dt) * 16))
      if (g.position.distanceToSquared(target) > 0.00001) invalidate()
      if (['wheels', 'radiators', 'brakes'].includes(id))
        for (const m of g.children)
          m.morphTargetInfluences[0] = view.layer === 'all' || view.layer === id ? view.spread : 0
      for (const mat of g.userData.materials || [g.userData.mat]) {
        mat.emissive?.setHex(active ? (isCar ? 0x0a504e : 0x74240b) : 0)
        mat.userData.base ??= mat.color.clone()
        mat.color.copy(mat.userData.base).multiplyScalar(view.active && !active ? 0.56 : 1)
      }
    }
    const overlay = document.getElementById('labels')
    if (overlay)
      overlay.style.visibility =
        offsets.current.size ||
        heart.position.lengthSq() > 0.01 ||
        angle.current.some((v) => Math.abs(v) > 0.08)
          ? 'hidden'
          : 'visible'
  })
  return (
    <>
      <hemisphereLight args={['#fffaff', '#c8adbb', isCar ? 0.32 : 1.75]} />
      <directionalLight position={[-4, 6, 5]} intensity={isCar ? 1.5 : 2.25} />
      <directionalLight position={[4, 2, -3]} color="#d2edff" intensity={isCar ? 2.2 : 3} />
      <directionalLight position={[3, -2, 3]} intensity={isCar ? 0.13 : 0.55} />
      <primitive object={heart} />
      {shadow && <primitive object={shadow} />}
    </>
  )
}
export default function Scene(props) {
  const { view, select } = props
  const pins = isCar
    ? [
        view.hidden.includes('nose') ? ['steering', -1.48, -0.39, -1, -1] : labels[0],
        view.hidden.includes('cockpit') ? ['seat', -0.075, 0.21, -1, -1] : labels[1],
        view.hidden.includes('wheels') ? ['brakes', 1.72, -0.015, -1, 1] : labels[2],
        view.hidden.includes('sidepods') ? ['engine', 0.65, 0.34, -1, -1] : labels[3],
      ]
    : labels
  return (
    <div className="stage">
      <Canvas
        orthographic={!isCar}
        camera={{ position: [0, 0, 1800], near: isCar ? 100 : 0.01, far: 5000 }}
        frameloop="demand"
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true, toneMapping: T.NoToneMapping }}
      >
        <Model {...props} />
      </Canvas>
      {view.labels && !view.spread && view.zoom <= 1.15 && (
        <div
          id="labels"
          style={{
            '--u': isCar
              ? `calc(min(100cqh / 3.68, 100cqw / 6.18) * ${view.zoom})`
              : `calc(min(100cqh / 5.08, 100cqw / var(--ratio)) * ${view.zoom})`,
          }}
        >
          {pins.map(
            ([id, x, y, dir, dy]) =>
              !view.hidden.includes(id) && (
                <div
                  key={id}
                  className={`pin ${id} ${dir < 0 ? 'left' : 'right'}`}
                  style={{ left: `calc(50% + var(--u) * ${x})`, top: `calc(50% - var(--u) * ${y})` }}
                >
                  <svg
                    viewBox="0 0 100 60"
                    preserveAspectRatio="none"
                    style={{ transform: `scale(${dir},${Math.sign(dy)})` }}
                  >
                    <path
                      d="M0 0 L37 60 H100"
                      stroke="currentColor"
                      fill="none"
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>
                  <i />
                  <button
                    className={view.active === id ? 'selected' : ''}
                    style={{ top: `calc(var(--u) * ${Math.sign(dy) * 0.48})` }}
                    onClick={() => select(id)}
                  >
                    {parts[id][0]}
                  </button>
                </div>
              ),
          )}
        </div>
      )}
    </div>
  )
}
