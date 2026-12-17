import React, { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Box,
  Hand,
  Eye,
  EyeOff,
  Layers,
  ScanLine,
  ChevronDown,
  Tags,
  Maximize,
  Minimize,
  Plus,
  Minus,
  RotateCcw,
  Mic,
  ArrowUp,
  X,
  CircleHelp,
  Mouse,
  Focus,
  Square,
  Move3d,
  LoaderCircle,
} from 'lucide-react'
import '@fontsource-variable/inter'
import './style.css'
import Scene from './Scene'
import { ids, parts, tool, isCar, covers, outerPanels } from './parts'
import { hands, voice, localAnswer } from './interaction'
import { controller, cues, drawTracking } from './gestures'
import './workshop.css'

const initial = {
  active: null,
  hidden: [],
  beforeIsolation: null,
  labels: true,
  spread: 0,
  layer: 'all',
  zoom: 1,
}
const dialogs = {
  help: [
    'Explore the model',
    'Drag to rotate and scroll to zoom. Select a part on the model or in the list. Use its eye icon to hide it.',
    'Point to select. Pinch and drag the selection, or close a fist and move to rotate. Pinch with both hands and change their distance to zoom. Spread two open palms apart to separate layers.',
    'Hold up your index, middle and ring fingers to remove the selected part. Hold a V sign to isolate or restore. Hold one open palm for 1.3 seconds to reset. Point at a control until the ring fills to activate it.',
    'Type a question or use the microphone for live tutoring. Try “What does this do?” or “Isolate the aortic valve.”',
  ],
  ar: [
    'View in AR',
    'Open AnatomyLab over HTTPS in a browser with immersive WebXR and surface detection, such as Chrome on an ARCore-enabled Android phone.',
    'Allow camera access, aim at a flat surface, and tap to place the model.',
  ],
  key: [
    'Connect voice tutoring',
    'Live voice needs an OpenAI API key. Add OPENAI_API_KEY to the server’s .env file and restart AnatomyLab.',
    'You can still type questions about the model or ask for a change like “Explode the model.”',
  ],
  camera: [
    'Hand tracking unavailable',
    'Check camera permissions and use localhost or HTTPS. Close other apps using the camera, then try again.',
  ],
  voice: [
    'Voice connection unavailable',
    'Check microphone access, your network, and the server’s Realtime API credentials, then try again.',
  ],
}
function Switch({ on }) {
  return <span className={'switch ' + (on ? 'on' : '')} />
}
function Logo() {
  return (
    <svg viewBox="0 0 40 40" width="38" height="38" fill="none" stroke="currentColor" strokeWidth="3.3">
      {[0, 60, 120].map((a) => (
        <ellipse key={a} cx="20" cy="20" rx="8.4" ry="17.5" transform={`rotate(${a} 20 20)`} />
      ))}
    </svg>
  )
}
function App() {
  const [view, set] = useState(initial),
    current = useRef(initial),
    api = useRef({})
  const [closed, collapse] = useState(innerWidth <= 800),
    [modal, show] = useState(''),
    [ar, setAr] = useState('')
  const [text, type] = useState(''),
    [answer, reply] = useState(''),
    [voiceState, status] = useState(''),
    [tracking, track] = useState('')
  const [full, fullscreen] = useState(false)
  useEffect(() => {
    const compact = matchMedia('(max-width: 800px)')
    const sync = () => collapse(compact.matches)
    compact.addEventListener('change', sync)
    return () => compact.removeEventListener('change', sync)
  }, [])
  const disconnect = useRef(),
    stopHands = useRef(),
    video = useRef(),
    skeleton = useRef(),
    gesture = useRef('')
  const [hud, display] = useState({ mode: 'idle', message: 'Raise a hand to begin' })
  function update(delta) {
    current.current = { ...current.current, ...delta }
    set(current.current)
  }
  function zoom(by) {
    update({ zoom: Math.min(2.3, Math.max(0.55, current.current.zoom + by)) })
  }
  function select(id) {
    const v = current.current
    if (v.active === id) return
    reply('')
    const hidden = new Set(v.beforeIsolation ?? v.hidden)
    hidden.delete(id)
    if (covers[id] && !v.spread) hidden.add(covers[id])
    update({ active: id || null, beforeIsolation: null, hidden: [...hidden] })
  }
  function createControls(immersive = false) {
    return controller({
      api: api.current,
      view: () => current.current,
      select,
      act,
      zoom,
      buttonAt: immersive
        ? null
        : ({ x, y }) =>
            document.elementFromPoint(x, y)?.closest('button:not(:disabled):not(.needsClick)'),
      feedback: (frame) => {
        if (!immersive) drawTracking(skeleton.current, frame)
        const { mode, message } = frame
        gesture.current = mode === 'idle' ? '' : `${mode}: ${message}`
        display((old) => (old.mode === mode && old.message === message ? old : { mode, message }))
      },
    })
  }
  function act({ action, target_component: id, explode_factor: f = 1 }) {
    if (
      !tool.parameters.properties.action.enum.includes(action) ||
      ![...ids, 'all'].includes(id) ||
      !Number.isFinite(f) ||
      f < 0 ||
      f > 1
    )
      return false
    if (action === 'reset_view') {
      api.current.clearMoves()
      api.current.rotate()
      reply('')
      update(initial)
    } else if (action === 'remove') {
      if (id === 'all') return false
      const v = current.current
      const hidden = new Set(v.beforeIsolation ?? v.hidden)
      hidden.add(id)
      reply('')
      update({ hidden: [...hidden], beforeIsolation: null, active: null })
    } else if (action === 'explode_layer') {
      api.current.clearMoves()
      update({
        spread: f,
        layer: id,
        hidden: current.current.beforeIsolation ?? current.current.hidden,
        beforeIsolation: null,
        active: id === 'all' ? null : id,
      })
    } else if (action === 'isolate') {
      api.current.clearMoves()
      update({
        active: id === 'all' ? null : id,
        beforeIsolation:
          id === 'all' ? null : (current.current.beforeIsolation ?? current.current.hidden),
        hidden: ids.filter((x) => id !== 'all' && id !== x),
        spread: 0,
      })
    } else {
      if (id === 'all') update({ active: null, hidden: [], beforeIsolation: null })
      else select(id)
      if (action === 'rotate_to')
        api.current.rotate(
          0,
          { left_atrium: 2.85, right_atrium: 0.72, left_ventricle: -0.7, vena_cava: 1.2 }[id] || 0,
        )
    }
    return true
  }
  async function toggleHands() {
    if (stopHands.current) {
      stopHands.current()
      stopHands.current = null
      gesture.current = ''
      track('')
      return
    }
    track('loading')
    try {
      stopHands.current = await hands(video.current, createControls(), () => {
        stopHands.current = null
        track('')
        show('camera')
      })
      track('on')
    } catch {
      track('')
      show('camera')
    }
  }
  async function speak() {
    if (disconnect.current) {
      disconnect.current()
      disconnect.current = null
      return
    }
    status('Connecting')
    const fail = (reason) => {
      status('')
      disconnect.current = null
      show(reason)
    }
    try {
      disconnect.current = await voice(
        () => {
          const v = current.current
          return `Model: ${isCar ? '2026 Red Bull Racing RB22 Formula One car' : 'human heart'}; components: ${ids.join(', ')}; ${gesture.current}; Selected: ${v.active || 'none'}; spread ${v.layer}: ${v.spread}; hidden: ${v.hidden.join(',')}`
        },
        act,
        reply,
        status,
        fail,
      )
    } catch {
      fail('voice')
    }
  }
  function submit(e) {
    e.preventDefault()
    if (!text.trim()) return
    if (voiceState === 'Listening' && disconnect.current) disconnect.current.ask(text)
    else reply(localAnswer(text, view, act))
    type('')
  }
  const active = view.active
  const inside = isCar && outerPanels.every((id) => view.hidden.includes(id))
  return (
    <main className={`${isCar ? 'car' : ''} ${ar ? 'ar' : tracking === 'on' ? 'workshop' : ''}`}>
      <header>
        <div className="brand">
          <Logo />
          AnatomyLab
        </div>
        <span className="subtitle">Spatial Tutor</span>
        <button
          className="tracking"
          aria-label="Hand tracking"
          disabled={tracking === 'loading'}
          onClick={toggleHands}
          aria-pressed={!!tracking}
        >
          {tracking === 'loading' ? <LoaderCircle className="spin" /> : <Hand />}
          <span>Hand tracking</span>
          <Switch on={!!tracking} />
        </button>
        <button
          className="arButton needsClick"
          disabled={tracking === 'loading'}
          onClick={() => {
            if (stopHands.current) toggleHands()
            api.current.ar()
          }}
        >
          <Box />
          View in AR
        </button>
      </header>
      <Scene
        view={view}
        api={api}
        select={select}
        zoom={zoom}
        notify={show}
        arState={(value) => {
          if (!value) gesture.current = ''
          setAr(value)
        }}
        createControls={createControls}
      />
      <aside>
        <div className="kicker">{isCar ? 'Formula 1 · 2026' : 'Anatomy'}</div>
        <h1>
          {isCar ? 'Red Bull RB22' : 'Human Heart'}
          <ChevronDown />
          <select
            aria-label="Choose model"
            value={isCar ? 'rb22' : 'heart'}
            onChange={(e) => (location.search = '?model=' + e.target.value)}
          >
            <option value="rb22">Red Bull RB22 · 2026</option>
            <option value="heart">Human Heart</option>
          </select>
        </h1>
        {tracking === 'on' && (
          <section className="gestures">
            <strong>
              <Hand />
              Gesture controls
            </strong>
            {cues.map(([id, pose, result]) => (
              <div key={id} className={hud.mode === id ? 'current' : ''}>
                <span>{pose}</span>
                {result}
              </div>
            ))}
            <small>Point at a button and hold to activate.</small>
          </section>
        )}
        <section className="panel">
          <button className="panelTitle" onClick={() => collapse(!closed)} aria-expanded={!closed}>
            <Layers />
            {isCar ? 'Components' : 'Structures'}
            <ChevronDown className={closed ? 'collapsed' : ''} />
          </button>
          {!closed && (
            <>
              <div className="list">
                {ids
                  .filter((id) => !covers[id])
                  .flatMap((id) => [
                    id,
                    ...ids.filter(
                      (child) =>
                        covers[child] === id &&
                        (view.hidden.includes(id) || view.spread || view.hidden.includes(child)),
                    ),
                  ])
                  .map((id) => {
                    const [name, color] = parts[id],
                      hidden = view.hidden.includes(id)
                    return (
                      <div
                        key={id}
                        className={`row ${covers[id] ? 'internal' : ''} ${active === id ? 'active' : ''} ${hidden ? 'muted' : ''}`}
                      >
                        <button
                          onClick={() => {
                            select(active === id ? null : id)
                            if (innerWidth <= 800) collapse(true)
                          }}
                        >
                          <i style={{ background: color }} />
                          {name}
                        </button>
                        <button
                          title={`${hidden ? 'Show' : 'Hide'} ${name}`}
                          onClick={() =>
                            hidden
                              ? update({
                                  hidden: view.hidden.filter((x) => x !== id),
                                  beforeIsolation: null,
                                })
                              : act({ action: 'remove', target_component: id })
                          }
                        >
                          {hidden ? <EyeOff /> : <Eye />}
                        </button>
                      </div>
                    )
                  })}
              </div>
              <div className="options">
                {isCar && (
                  <button
                    aria-pressed={inside}
                    onClick={() => {
                      reply('')
                      api.current.clearMoves()
                      update({
                        hidden: inside ? [] : outerPanels,
                        active: null,
                        beforeIsolation: null,
                        spread: 0,
                      })
                    }}
                  >
                    <ScanLine />
                    {inside ? 'Show exterior' : 'See inside'}
                    <Switch on={inside} />
                  </button>
                )}
                <button onClick={() => update({ labels: !view.labels })} aria-pressed={view.labels}>
                  <Tags />
                  Labels
                  <Switch on={view.labels} />
                </button>
                <button
                  onClick={() =>
                    act({
                      action: 'explode_layer',
                      target_component: 'all',
                      explode_factor: view.spread ? 0 : 1,
                    })
                  }
                  aria-pressed={!!view.spread}
                >
                  <Move3d />
                  Exploded view
                  <Switch on={!!view.spread} />
                </button>
              </div>
            </>
          )}
        </section>
      </aside>
      <div className="tools">
        <section>
          <button title="Zoom in" onClick={() => zoom(0.15)}>
            <Plus />
          </button>
          <button title="Zoom out" onClick={() => zoom(-0.15)}>
            <Minus />
          </button>
          <button
            title="Reset view"
            onClick={() => act({ action: 'reset_view', target_component: 'all' })}
          >
            <RotateCcw />
          </button>
        </section>
        <section>
          <button
            className="needsClick"
            title={full ? 'Exit fullscreen' : 'Fullscreen'}
            onClick={async () => {
              if (document.fullscreenElement) await document.exitFullscreen()
              else await document.documentElement.requestFullscreen()
              fullscreen(!!document.fullscreenElement)
              document.onfullscreenchange = () => fullscreen(!!document.fullscreenElement)
            }}
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
        </section>
      </div>
      <div className="tutor">
        {answer ? (
          <section className="answer">
            <button title="Close" onClick={() => reply('')}>
              <X />
            </button>
            <strong>AnatomyLab</strong>
            {answer}
          </section>
        ) : null}
        {active ? (
          <section className="focus">
            {parts[active][0]}
            <button
              onClick={() =>
                act({ action: 'isolate', target_component: view.beforeIsolation ? 'all' : active })
              }
            >
              <Focus />
              {view.beforeIsolation ? 'Show all' : 'Isolate'}
            </button>
            <button
              className="remove"
              onClick={() => act({ action: 'remove', target_component: active })}
            >
              <EyeOff />
              Remove
            </button>
            <button title="Clear selection" onClick={() => select()}>
              <X />
            </button>
          </section>
        ) : view.hidden.length ? (
          <section className="focus">
            {view.hidden.length} hidden
            <button
              onClick={() => {
                reply('')
                act({ action: 'highlight', target_component: 'all' })
              }}
            >
              <Eye />
              Show all
            </button>
          </section>
        ) : (
          !answer && (
            <div className="hint">
              {tracking ? (
                <>
                  <Hand />
                  {tracking === 'loading' ? 'Starting camera…' : 'Point and hold to select'}
                </>
              ) : (
                <>
                  <Mouse />
                  Drag to rotate
                  <span />
                  Scroll to zoom
                </>
              )}
            </div>
          )
        )}
        <form onSubmit={submit}>
          <div className={'wave ' + (voiceState ? 'live' : '')}>
            {[6, 13, 23, 15, 30, 20, 11, 17, 7].map((n, i) => (
              <i key={i} style={{ height: n, animationDelay: `${i * -0.2}s` }} />
            ))}
          </div>
          <input
            aria-label="Ask AnatomyLab"
            placeholder={voiceState ? voiceState + '…' : 'Ask AnatomyLab anything…'}
            value={text}
            onChange={(e) => type(e.target.value)}
          />
          {text.trim() ? (
            <button title="Send" key="send">
              <ArrowUp />
            </button>
          ) : (
            <button
              type="button"
              key="mic"
              title={voiceState ? 'Stop voice' : 'Start voice chat'}
              onClick={speak}
              disabled={voiceState === 'Connecting'}
            >
              {voiceState ? <Square /> : <Mic />}
            </button>
          )}
        </form>
      </div>
      <button className="guide" onClick={() => show('help')}>
        <CircleHelp />
        Controls
      </button>
      <video hidden ref={video} muted playsInline />
      <canvas hidden={tracking !== 'on'} className="skeleton" ref={skeleton} />
      {tracking === 'on' && (
        <div className="readout">
          <i />
          {hud.message}
        </div>
      )}
      <div id="overlay">
        {ar && (
          <button className="arButton" onClick={() => api.current.ar()}>
            {ar === 'Placed' && hud.mode !== 'idle' ? hud.message : ar} · Exit AR
          </button>
        )}
      </div>
      {modal && (
        <div className="scrim" onClick={() => show('')}>
          <section role="dialog" onClick={(e) => e.stopPropagation()}>
            <button title="Close" onClick={() => show('')}>
              <X />
            </button>
            <h2>{dialogs[modal][0]}</h2>
            {dialogs[modal].slice(1).map((s) => (
              <p key={s}>{s}</p>
            ))}
          </section>
        </div>
      )}
    </main>
  )
}
createRoot(document.getElementById('root')).render(<App />)
