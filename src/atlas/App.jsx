import React, { useState, useEffect, useLayoutEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Activity,
  ArrowLeft,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  Box,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Eye,
  EyeOff,
  Focus,
  Scan,
  Hand,
  Layers,
  LoaderCircle,
  Maximize,
  Minus,
  Mouse,
  MousePointer2,
  NotebookPen,
  PanelLeftClose,
  PencilLine,
  PersonStanding,
  Plus,
  RotateCcw,
  RotateCw,
  Ruler,
  ScanLine,
  Search,
  GraduationCap,
  Menu,
  SlidersHorizontal,
  Tags,
  Trash2,
  X,
  Minimize,
} from 'lucide-react'
import '@fontsource-variable/inter'
import { all, systems, loadAtlas, loadIndex } from './data'
import LearningPages from './LearningPages'
import { createViewer } from './viewer'
import './fonts.css'
import './atlas.css'
import HandControls from './HandControls'
import StudyLab, { Playback } from './StudyLab'
import { animations } from './models'
import StructureSearch from './StructureSearch'
import './editorial.css'
import './themes.css'
import {
  Button,
  Card,
  IconButton as Icon,
  Input,
  Textarea,
  enterContent,
  enterDialog,
  enterPanel,
} from '../ui/primitives'

const themes = [
  ['', 'Folio'],
  ['swiss', 'Swiss clinical'],
  ['nocturne', 'Nocturne museum'],
  ['blueprint', 'Blueprint'],
]
function themeFromUrl() {
  const theme = new URLSearchParams(location.search).get('theme') || ''
  return themes.some(([key]) => key === theme) ? theme : ''
}

const defaults = {
  id: 'body',
  layers: all,
  labels: true,
  opacity: 100,
  cut: 100,
  axis: 0,
  explode: 0,
  tint: '',
  tool: 'select',
  pulse: 72,
  speed: 1,
  playing: false,
  simulation: false,
  target: null,
  edits: {},
}
const cameras = ['Front', 'Back', 'Left', 'Right', 'Top', 'Oblique']
const conditions = {
  brain: [
    'Ischemic stroke',
    'A blocked artery interrupts blood flow to part of the brain. The effects depend on which brain region is deprived of oxygen.',
  ],
  frontal: [
    'Frontal lobe injury',
    'Damage can affect planning, judgment, speech or voluntary movement, depending on its location.',
  ],
  temporal: [
    'Temporal lobe epilepsy',
    'Seizures originating here can alter awareness or produce unusual sensations and memories.',
  ],
  parietal: [
    'Spatial neglect',
    'Injury to a parietal attention network can make a person unaware of objects on one side of space.',
  ],
  occipital: [
    'Visual field loss',
    'Injury to the visual cortex can cause loss of the opposite side of the visual field in both eyes.',
  ],
  cerebrum: [
    'Alzheimer’s disease',
    'Progressive loss of nerve cells affects memory and thinking. Changes often begin in networks that include the hippocampus.',
  ],
  heart: [
    'Tachycardia',
    'A fast heart rate can shorten filling time between beats. Compare the illustrative rhythm at 72 and 120 beats per minute.',
  ],
  lungs: [
    'Asthma',
    'Inflammation and tightening of airway muscles narrow the airways and can make breathing difficult.',
  ],
  liver: [
    'Cirrhosis',
    'Scarring changes liver architecture, impairs function and can obstruct blood flow through the liver.',
  ],
  kidneys: [
    'Kidney stones',
    'Minerals can form solid deposits in the urinary tract. A stone moving into a ureter can obstruct urine flow.',
  ],
  stomach: [
    'Gastric ulcer',
    'A sore forms in the stomach lining when its protective barrier is compromised.',
  ],
}

function Range({ label, value, max = 100, min = 0, change, unit = '%' }) {
  return (
    <label className="range">
      <span>
        {label}
        <b>
          {Math.round(value)}
          {unit}
        </b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => change(Number(e.target.value))}
        style={{ '--percent': `${((value - min) / (max - min)) * 100}%` }}
      />
    </label>
  )
}
function useStored(key, initial) {
  const [value, set] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('anatomylab-' + key)) ?? initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem('anatomylab-' + key, JSON.stringify(value))
    } catch {}
  }, [key, value])
  return [value, set]
}
function Logo() {
  return (
    <svg className="logo" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <circle cx="14" cy="14" r="12.4" stroke="currentColor" strokeWidth="1.2" />
      <path
        d="M14 3.4c.95 6.2 4.4 9.65 10.6 10.6-6.2.95-9.65 4.4-10.6 10.6-.95-6.2-4.4-9.65-10.6-10.6C9.6 13.05 13.05 9.6 14 3.4Z"
        fill="currentColor"
      />
    </svg>
  )
}

function Dialog({ title, close, children }) {
  const overlay = useRef()
  useLayoutEffect(() => {
    const previous = document.activeElement
    // Keep the body-level gesture keyboard available above the dialog.
    const background = overlay.current.parentElement.querySelectorAll(
      ':scope > header, :scope > main:not([inert])',
    )
    background.forEach((el) => (el.inert = true))
    return () => {
      background.forEach((el) => (el.inert = false))
      previous?.focus()
    }
  }, [])
  useLayoutEffect(() => {
    const el = overlay.current
    const target = el.querySelector('input,textarea') || el.querySelector('button')
    target.focus()
  }, [title])
  return (
    <div
      ref={overlay}
      className="overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <section
        key={title}
        ref={enterDialog}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="panel dialog"
      >
        <h2>
          {title}
          <Icon icon={X} name="Close" onClick={close} />
        </h2>
        {children}
      </section>
    </div>
  )
}

function LayersPanel({ state, patch, close }) {
  const toggle = (k) =>
    patch({
      layers: state.layers.includes(k) ? state.layers.filter((x) => x !== k) : [...state.layers, k],
    })
  return (
    <section className="panel layers" ref={enterPanel}>
      <h2>
        <Layers />
        Body systems
        <span className="count" title="Visible systems">
          {state.layers.length}/{all.length}
        </span>
        <Icon icon={PanelLeftClose} name="Collapse systems" onClick={close} />
      </h2>
      <div className="system-list">
        {all.map((k) => (
          <div key={k} className={'system ' + (state.layers.includes(k) ? '' : 'off')}>
            <button
              className="system-name"
              aria-pressed={state.layers.length === 1 && state.layers[0] === k}
              title={
                state.layers.length === 1 && state.layers[0] === k
                  ? 'Show all systems'
                  : `Isolate ${systems[k].toLowerCase()} system`
              }
              onClick={() =>
                patch({ layers: state.layers.length === 1 && state.layers[0] === k ? all : [k] })
              }
            >
              <span className="system-image">
                <img src={`/atlas/${k}.png`} alt="" />
              </span>
              {systems[k]}
            </button>
            <Icon
              icon={state.layers.includes(k) ? Eye : EyeOff}
              name={`${state.layers.includes(k) ? 'Hide' : 'Show'} ${systems[k].toLowerCase()} system`}
              onClick={() => toggle(k)}
            />
          </div>
        ))}
      </div>
      <div className="layer-foot">
        <Range
          label="Model opacity"
          value={state.opacity}
          min={10}
          change={(opacity) => patch({ opacity })}
        />
        <Button variant="outline" onClick={() => patch({ layers: all, opacity: 100 })}>
          <RotateCcw />
          Reset layers
        </Button>
      </div>
    </section>
  )
}
function Detail({ nodes, node, go, state, patch, save, saved, addNote, close, showLab }) {
  const [filter, setFilter] = useState('')
  const [showParts, setShowParts] = useState(!node.children.length)
  const disease = conditions[node.id]
  const links = [...node.children, ...(node.links || [])]
  const parts = node.parts.filter((p) => p.name.toLowerCase().includes(filter.toLowerCase()))
  const layer = systems[node.parts[0]?.layer] || systems[node.parts[0]?.system]
  return (
    <section className="panel detail" ref={enterPanel}>
      <h2>
        <Icon icon={ArrowLeft} name="Go up one level" onClick={() => go(node.parent)} />
        <span className="parent-name">{nodes[node.parent]?.name || 'Structure'}</span>
        <Icon icon={X} name="Close details" onClick={close} />
      </h2>
      <div className="detail-content">
        <div className="detail-kicker">
          <span>{layer ? `${layer} system` : 'Atlas entry'}</span>
          <span>{node.diagram ? 'Diagram' : 'Structure'}</span>
        </div>
        <h1>{node.name}</h1>
        <p className="detail-summary">{node.text}</p>
        <button className="study-link" onClick={() => showLab('Quiz')}>
          <GraduationCap />
          Practice quiz <ChevronRight />
        </button>
        <div className="actions">
          <Button variant="outline" aria-pressed={saved} onClick={save}>
            {saved ? <BookmarkCheck ref={enterContent} /> : <Bookmark />}
            {saved ? 'Saved' : 'Save'}
          </Button>
          <Button variant="outline" onClick={addNote}>
            <PencilLine />
            Add note
          </Button>
        </div>
        {state.simulation ? (
          <Playback {...{ state, patch }} />
        ) : (
          animations[node.id] && (
            <Button className="demo-link" onClick={() => showLab('Motion', node.id)}>
              <Activity />
              Play {animations[node.id].toLowerCase()}
            </Button>
          )
        )}
        {links.length > 0 && (
          <>
            <h3>Explore deeper</h3>
            {links.map((id) => (
              <button className="row" key={id} onClick={() => go(id)}>
                {nodes[id].name}
                <ChevronRight />
              </button>
            ))}
          </>
        )}
        {disease && (
          <Card className="condition">
            <h3>
              <Activity />
              Clinical connection
            </h3>
            <strong>{disease[0]}</strong>
            <p>{disease[1]}</p>
            {['brain', 'lungs', 'heart'].includes(node.id) && (
              <Button
                variant="outline"
                onClick={() =>
                  showLab('Motion', { brain: 'stroke', lungs: 'asthma', heart: 'heart' }[node.id])
                }
              >
                Compare {disease[0].toLowerCase()}
              </Button>
            )}
          </Card>
        )}
        {node.parts.length > 1 && (
          <>
            <button
              className="row parts-button"
              aria-expanded={showParts}
              onClick={() => setShowParts(!showParts)}
            >
              All parts ({node.parts.length}){showParts ? <ChevronDown /> : <ChevronRight />}
            </button>
            {showParts && (
              <>
                <Input
                  aria-label="Filter structures"
                  placeholder="Filter structures"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                />
                {parts.map((p) => (
                  <button className="row" key={p.id} onClick={() => go(p.id)}>
                    {p.name}
                    <ChevronRight />
                  </button>
                ))}
              </>
            )}
          </>
        )}
      </div>
    </section>
  )
}
const currentRoute = () => ({ target: location.hash.slice(1) || 'home' })
const destinations = {
  body: 'Explore',
  library: 'Library',
  study: 'Study',
  learning: 'My learning',
}
function push(target) {
  const url = location.pathname + location.search + (target === 'home' ? '' : '#' + target)
  if (currentRoute().target !== target) history.pushState(null, '', url)
}

function App() {
  const [route, setRoute] = useState(currentRoute)
  const [theme, setTheme] = useState(themeFromUrl)
  const [themePicker] = useState(() => new URLSearchParams(location.search).get('themes') === '1')
  useEffect(() => {
    if (theme) document.documentElement.dataset.theme = theme
    else delete document.documentElement.dataset.theme
  }, [theme])
  useEffect(() => {
    const sync = () => setTheme(themeFromUrl())
    addEventListener('popstate', sync)
    return () => removeEventListener('popstate', sync)
  }, [])
  const chooseTheme = (next) => {
    const url = new URL(location.href)
    if (next) url.searchParams.set('theme', next)
    else url.searchParams.delete('theme')
    history.replaceState(null, '', url)
    setTheme(next)
  }
  const page = ['home', 'library', 'study', 'learning'].includes(route.target) ? route.target : null
  const [index, setIndex] = useState(null)
  const [recent, setRecent] = useStored('recent', [])
  const [started, setStarted] = useState(!page)
  function visit(target) {
    push(target)
    setRoute({ target })
    setMenu('')
    setModal('')
  }
  const [atlas, setAtlas] = useState(null)
  const [error, setError] = useState(false)
  const [progress, setProgress] = useState(0)
  const [state, setState] = useState(defaults)
  const [panel, setPanel] = useState(() => (innerWidth > 800 ? 'layers' : ''))
  const [tab, setTab] = useState('Tutor')
  const [modal, setModal] = useState('')
  const [menu, setMenu] = useState('')
  const [view, setView] = useState('Front')
  const [notes, setNotes] = useStored('notes', [])
  const [saved, setSaved] = useStored('saved', [])
  const [note, setNote] = useState('')
  const [point, setPoint] = useState(null)
  const [editKey, setEditKey] = useState(null)
  const [measure, setMeasure] = useState([])
  const [full, setFull] = useState(false)
  const [presenting, setPresenting] = useState(false)
  const host = useRef()
  const viewer = useRef()
  const pick = useRef()
  const patch = (values) => setState((prev) => ({ ...prev, ...values }))
  const nodes = atlas?.nodes
  const directory = nodes || index?.nodes
  const assessing = panel === 'lab' && tab === 'Quiz'
  const node = nodes?.[state.id]
  const body = state.id === 'body'
  const path = []
  for (let n = node; n; n = nodes[n.parent]) path.unshift(n)
  function go(id, options = {}) {
    setPresenting(false)
    if (page || !atlas) return visit(id)
    if (!nodes?.[id]) return
    push(id)
    const auto = !!(nodes[id].diagram && animations[id])
    setState({ ...defaults, id, labels: state.labels, simulation: auto, playing: auto, ...options })
    if (panel !== 'lab' || (assessing && modal))
      setPanel(id === 'body' ? (innerWidth > 800 ? 'layers' : '') : 'detail')
    else if (tab === 'Motion' && !options.simulation && !auto) setTab('Micro')
    setModal('')
    setMenu('')
    setMeasure([])
    if (id === state.id) viewer.current?.orient()
  }
  function showLab(name, id) {
    setPresenting(false)
    if (id) go(id, { simulation: true, playing: true, pulse: 72 })
    setTab(name)
    setPanel('lab')
  }
  function closeLab() {
    if (location.hash.includes('/' + state.id)) history.replaceState(null, '', '#' + state.id)
    patch({ focus: null })
    setPanel(body ? (innerWidth > 800 ? 'layers' : '') : 'detail')
  }
  function toggleFocus() {
    setMenu('')
    patch({ tool: 'select' })
    setPresenting(!presenting)
  }
  function toggleFullscreen() {
    setMenu('')
    if (full) document.exitFullscreen()
    else if (document.fullscreenEnabled && navigator.userActivation?.isActive)
      document.documentElement.requestFullscreen().catch(() => open('Fullscreen'))
    else open('Fullscreen')
  }
  pick.current = (id, pt, part, local) => {
    if (state.tool === 'measure') {
      if (!node.diagram) setMeasure((m) => (m.length === 1 ? [...m, pt] : [pt]))
    } else if (state.tool === 'pin') {
      setPoint({ part, local })
      setEditKey(null)
      setNote('')
      patch({ tool: 'select' })
      open('Add note')
    } else if (state.tool === 'edit') patch({ target: part })
    else go(id)
  }
  const edit = state.edits[state.target] || {}
  const adjust = (values) =>
    patch({ edits: { ...state.edits, [state.target]: { ...edit, ...values } } })
  function writeNote(existing) {
    setPoint(existing?.point || null)
    setEditKey(existing?.key || null)
    setNote(existing?.text || '')
    open(existing ? 'Edit note' : 'Add note')
  }
  function open(key) {
    setMenu('')
    setModal(key)
  }
  function tool(key) {
    setPresenting(false)
    setMenu('')
    setMeasure([])
    patch({
      tool: key === state.tool ? 'select' : key,
      simulation: false,
      playing: false,
      target: null,
    })
  }
  function reset() {
    setState({ ...defaults, id: state.id })
    setMeasure([])
    setMenu('')
    viewer.current?.orient()
  }
  const handActions = {
    viewer: viewer.current,
    modal,
    guide: () => open('Gesture guide'),
    back: () => {
      if (modal) setModal('')
      else if (menu) setMenu('')
      else if (state.tool !== 'select') tool('select')
      else if (node.parent) go(node.parent)
    },
    home: () => go('body'),
    reset,
    editing: state.tool === 'edit' && state.target,
    move: (dx, dy) => {
      const delta = viewer.current.partDelta(dx, dy)
      setState((prev) => {
        const part = prev.edits[prev.target] || {}
        const shift = (axis) => Math.min(50, Math.max(-50, (part[axis] || 0) + delta[axis]))
        return {
          ...prev,
          edits: {
            ...prev.edits,
            [prev.target]: { ...part, x: shift('x'), y: shift('y'), z: shift('z') },
          },
        }
      })
    },
    spread: (delta) =>
      setState((prev) => ({
        ...prev,
        simulation: false,
        playing: false,
        explode: Math.round(Math.min(100, Math.max(0, prev.explode + delta * 100))),
      })),
  }
  useEffect(() => {
    if (!page) setStarted(true)
    else if (state.playing) patch({ playing: false })
  }, [page])
  useEffect(() => {
    if (page === 'library' || page === 'learning' || modal === 'Search')
      loadIndex()
        .then(setIndex)
        .catch(() => setError(true))
  }, [page, modal])
  useEffect(() => {
    if (!started) return
    loadAtlas(setProgress)
      .then((data) => {
        viewer.current = createViewer(
          host.current,
          data,
          (...args) => pick.current(...args),
          setView,
        )
        setAtlas(data)
      })
      .catch((e) => {
        console.error(e)
        setError(true)
      })
  }, [started])
  useLayoutEffect(() => {
    setPresenting(false)
    if (page || !atlas) return
    const [mode, key] = route.target.split('/')
    const lab = ['Micro', 'Motion', 'Tutor', 'Quiz'].includes(mode)
    const id = Object.hasOwn(atlas.nodes, lab ? key : mode) ? (lab ? key : mode) : 'body'
    const auto = !!(animations[id] && (atlas.nodes[id].diagram || mode === 'Motion'))
    const layers = mode === 'system' && all.includes(key) ? [key] : all
    setState((prev) => ({
      ...defaults,
      id,
      layers,
      labels: prev.labels,
      simulation: auto,
      playing: auto,
    }))
    setMeasure([])
    setPanel(lab ? 'lab' : id !== 'body' ? 'detail' : innerWidth > 800 ? 'layers' : '')
    if (lab) setTab(mode)
  }, [route, atlas])
  useEffect(() => {
    const restore = () => {
      setModal('')
      setMenu('')
      setRoute(currentRoute())
    }
    window.addEventListener('popstate', restore)
    const keys = (e) => {
      if (e.key === 'Escape') {
        setPresenting(false)
        setMenu('')
        setModal('')
        patch({ tool: 'select' })
        if (!document.querySelector('.overlay,.popup,.tool-panel'))
          setPanel((p) => (p === 'lab' ? '' : p))
      }
      if (
        (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(e.target.tagName)) ||
        ((e.metaKey || e.ctrlKey) && e.key === 'k')
      ) {
        e.preventDefault()
        open('Search')
      }
    }
    const fullscreen = () => setFull(!!document.fullscreenElement)
    document.addEventListener('keydown', keys)
    document.addEventListener('fullscreenchange', fullscreen)
    return () => {
      viewer.current?.dispose()
      window.removeEventListener('popstate', restore)
      document.removeEventListener('keydown', keys)
      document.removeEventListener('fullscreenchange', fullscreen)
    }
  }, [])
  useEffect(() => {
    if (atlas)
      viewer.current.update(
        (assessing || page) && state.playing ? { ...state, playing: false } : state,
      )
  }, [atlas, state, notes, measure, assessing, page])
  useEffect(() => {
    if (node && !body)
      setRecent((prev) =>
        [{ id: node.id, name: node.name }, ...prev.filter((n) => n.id !== node.id)].slice(0, 5),
      )
  }, [node])
  const markers = node?.callouts ? Object.keys(node.callouts) : (node?.children ?? [])
  const showTools = ['cut', 'edit', 'measure', 'pin'].includes(state.tool)
  const chooseMenu = (key) => setMenu(menu === key ? '' : key)
  const toggleSave = () =>
    setSaved(
      saved.includes(state.id) ? saved.filter((id) => id !== state.id) : [state.id, ...saved],
    )
  const displayName = node?.name || 'Full body'
  return (
    <div
      className={'atlas ' + (page ? 'editorial' : 'workspace')}
      onClick={(e) => {
        if (!e.target.closest('.dropdown')) setMenu('')
      }}
    >
      <header>
        <button className="brand" aria-label="AnatomyLab home" onClick={() => visit('home')}>
          <Logo />
          <span>
            Anatomy<b>Lab</b>
          </span>
        </button>
        <nav className="dropdown" aria-label="Main">
          <Icon
            icon={Menu}
            name="Navigation"
            aria-expanded={menu === 'nav'}
            onClick={() => chooseMenu('nav')}
          />
          <div className={'destinations ' + (menu === 'nav' ? 'expanded' : '')}>
            {Object.entries(destinations).map(([target, title]) => (
              <button
                key={target}
                aria-current={(page || 'body') === target ? 'page' : undefined}
                onClick={() => visit(target)}
              >
                {title}
              </button>
            ))}
          </div>
        </nav>
        <button className="search" aria-label="Search anatomy" onClick={() => open('Search')}>
          <Search />
          <span>Search anatomy…</span>
          <kbd>/</kbd>
        </button>
        <div id="voice-control" />
        {!page && (
          <>
            <HandControls ready={!!atlas} actions={handActions} />
            <Icon icon={NotebookPen} name="My notes" onClick={() => open('My notes')} />
            <Icon
              icon={saved.length ? BookmarkCheck : Bookmark}
              name="Saved structures"
              onClick={() => open('Saved')}
            />
            <i />
            <Icon icon={CircleHelp} name="Help" onClick={() => open('Help')} />
          </>
        )}
      </header>
      {page && (
        <LearningPages
          key={page}
          {...{ page, visit, notes, saved, open, writeNote, recent, error }}
          nodes={directory}
        />
      )}
      <main
        className={'explorer ' + (presenting ? 'presenting' : panel ? 'has-panel' : '')}
        inert={!!page}
        aria-hidden={!!page}
      >
        <div className="backdrop" />
        <div className="stage" ref={host}>
          {node?.diagram && <span className="diagram-scale">Illustration · Not to scale</span>}
          <div className="ring" aria-hidden="true">
            <svg viewBox="0 0 720 220" fill="none">
              <path className="ring-axis" d="M18 110h684M360 22v176" />
              <ellipse cx="360" cy="110" rx="326" ry="82" />
              <ellipse className="ring-dash" cx="360" cy="110" rx="280" ry="68" />
              <ellipse cx="360" cy="110" rx="196" ry="47" />
              <ellipse cx="360" cy="110" rx="108" ry="26" />
              <circle cx="360" cy="110" r="2.6" />
            </svg>
          </div>
          {markers.map((id) => (
            <div
              data-node={id}
              className="marker"
              key={id}
              onPointerEnter={() => viewer.current?.highlight(id)}
              onPointerLeave={() => viewer.current?.highlight(null)}
            >
              <svg width="1" height="1">
                <path />
                <g onClick={() => go(id)}>
                  <circle r="8" />
                  <circle r="4" />
                </g>
              </svg>
              <button onClick={() => go(id)}>{nodes[id].name}</button>
            </div>
          ))}
          {notes
            .filter((n) => n.id === state.id && n.point && state.labels)
            .map((n) => (
              <button
                key={n.key}
                data-part={n.point.part}
                data-point={JSON.stringify(n.point.local)}
                className="pin"
                title={n.text}
                onClick={() => writeNote(n)}
              >
                <PencilLine />
              </button>
            ))}
          {state.tool === 'measure' && (
            <>
              {measure.map((pt, i) => (
                <span className="endpoint" key={i} data-point={JSON.stringify(pt)} />
              ))}
              <svg className="tape">
                <path className="distance" key={measure.length} />
              </svg>
            </>
          )}
          {!atlas && (
            <div className="loading" role="status">
              {error ? (
                <>
                  <p>Couldn’t load the 3D viewer.</p>
                  <Button variant="outline" onClick={() => location.reload()}>
                    Retry
                  </Button>
                </>
              ) : (
                <>
                  <LoaderCircle />
                  Loading anatomy · {Math.round(progress * 100)}%
                  <progress aria-label="Loading anatomy" value={progress} max="1" />
                </>
              )}
            </div>
          )}
          {atlas && !node.parts.some((p) => state.layers.includes(p.layer)) && (
            <div className="loading">
              No visible layers
              <Button variant="outline" onClick={() => patch({ layers: all })}>
                Show all systems
              </Button>
            </div>
          )}
        </div>
        <div className="trail dropdown">
          {!panel && (
            <Icon icon={Layers} name="Show body systems" onClick={() => setPanel('layers')} />
          )}
          {!body && <Icon icon={ChevronLeft} name="Back" onClick={() => go(node.parent)} />}
          {path.slice(-3, -1).map((n) => (
            <button className="crumb" key={n.id} onClick={() => go(n.id)}>
              {n.name}
              <ChevronRight />
            </button>
          ))}
          <button
            className="location"
            aria-expanded={menu === 'region'}
            onClick={() => chooseMenu('region')}
          >
            <PersonStanding />
            {displayName}
            <ChevronDown />
          </button>
          {!body && (
            <Icon
              icon={panel === 'detail' ? Layers : BookOpen}
              name={panel === 'detail' ? 'Body systems' : 'Show details'}
              onClick={() => setPanel(panel === 'detail' ? 'layers' : 'detail')}
            />
          )}
          {menu === 'region' && nodes && (
            <div className="popup" ref={enterContent}>
              {[...new Set([...path.map((n) => n.id), ...nodes.body.children])].map((id) => (
                <button key={id} onClick={() => go(id)}>
                  {nodes[id].name}
                  {id === state.id && <Check />}
                </button>
              ))}
            </div>
          )}
        </div>
        {panel && panel !== 'lab' && (
          <aside>
            {panel === 'layers' && (
              <LayersPanel state={state} patch={patch} close={() => setPanel('')} />
            )}
            {panel === 'detail' && node && (
              <Detail
                key={node.id}
                {...{ node, nodes, go, state, patch, showLab }}
                saved={saved.includes(node.id)}
                save={toggleSave}
                addNote={() => writeNote()}
                close={() => setPanel('')}
              />
            )}
          </aside>
        )}
        {!page && node && (
          <StudyLab
            {...{ tab, setTab, node, nodes, go, state, patch, reset, conditions, showLab }}
            open={panel === 'lab'}
            close={closeLab}
            viewer={viewer.current}
          />
        )}
        <button
          className="study-launch floating"
          aria-label="Study lab"
          aria-pressed={panel === 'lab'}
          disabled={!node}
          onClick={() => (panel === 'lab' ? closeLab() : showLab('Tutor'))}
        >
          <GraduationCap />
          <span>Study lab</span>
        </button>
        <button
          className="labels floating"
          aria-pressed={state.labels}
          onClick={() => patch({ labels: !state.labels })}
        >
          <Tags />
          Labels
          <span className="switch" />
        </button>
        <div className="tools" role="group" aria-label="Model tools">
          <div className="floating stack">
            <Icon
              icon={MousePointer2}
              name="Select"
              active={state.tool === 'select'}
              onClick={() => tool('select')}
            />
            <Icon
              icon={Hand}
              name="Pan"
              active={state.tool === 'pan'}
              onClick={() => tool('pan')}
            />
            <i />
            <Icon
              icon={ScanLine}
              name="Cross-section"
              active={state.tool === 'cut' || state.cut !== 100}
              onClick={() => tool('cut')}
            />
            <Icon
              icon={Ruler}
              name="Measure"
              active={state.tool === 'measure'}
              onClick={() => tool('measure')}
            />
            <Icon
              icon={PencilLine}
              name="Pin annotation"
              active={state.tool === 'pin'}
              onClick={() => tool('pin')}
            />
            <Icon
              icon={SlidersHorizontal}
              name="Edit model"
              active={state.tool === 'edit'}
              onClick={() => tool('edit')}
            />
          </div>
          <div className="floating stack">
            <Icon icon={Plus} name="Zoom in" onClick={() => viewer.current?.zoom(1.2)} />
            <Icon icon={Minus} name="Zoom out" onClick={() => viewer.current?.zoom(1 / 1.2)} />
            <i />
            <Icon icon={Focus} name="Reset view" onClick={reset} />
          </div>
        </div>
        {showTools && (
          <section className="tool-panel panel">
            <h2>
              {
                {
                  cut: 'Cross-section',
                  edit: 'Edit model',
                  measure: 'Measure',
                  pin: 'Pin annotation',
                }[state.tool]
              }
              <Icon icon={X} name="Close tool" onClick={() => tool('select')} />
            </h2>
            {state.tool === 'pin' && (
              <>
                <p>Select a point on the model to attach a note.</p>
                <Button
                  variant="outline"
                  onClick={() => {
                    tool('select')
                    writeNote()
                  }}
                >
                  Write without a pin
                </Button>
              </>
            )}
            {state.tool === 'cut' && (
              <>
                <select
                  aria-label="Section plane"
                  value={state.axis}
                  onChange={(e) => patch({ axis: +e.target.value })}
                >
                  {['Coronal', 'Sagittal', 'Axial'].map((x, i) => (
                    <option value={i} key={x}>
                      {x}
                    </option>
                  ))}
                </select>
                <Range label="Slice depth" value={state.cut} change={(cut) => patch({ cut })} />
                <Button variant="outline" onClick={() => patch({ cut: 100 })}>
                  Restore section
                </Button>
              </>
            )}
            {state.tool === 'edit' && (
              <>
                {state.target ? (
                  <>
                    <button className="row" onClick={() => patch({ target: null })}>
                      <ChevronLeft />
                      {nodes[state.target].name}
                    </button>
                    <Range
                      label="Size"
                      value={edit.scale ?? 100}
                      min={20}
                      max={200}
                      change={(scale) => adjust({ scale })}
                    />
                    <Range
                      label="Horizontal"
                      value={edit.x ?? 0}
                      min={-50}
                      max={50}
                      change={(x) => adjust({ x })}
                    />
                    <Range
                      label="Vertical"
                      value={edit.y ?? 0}
                      min={-50}
                      max={50}
                      change={(y) => adjust({ y })}
                    />
                    <Range
                      label="Rotation"
                      value={edit.angle ?? 0}
                      unit="°"
                      min={-180}
                      max={180}
                      change={(angle) => adjust({ angle })}
                    />
                    <label>
                      Part color
                      <input
                        type="color"
                        value={edit.tint || '#e4b263'}
                        onChange={(e) => adjust({ tint: e.target.value })}
                      />
                    </label>
                    <Button
                      variant="outline"
                      onClick={() => patch({ edits: { ...state.edits, [state.target]: {} } })}
                    >
                      Restore part
                    </Button>
                  </>
                ) : (
                  <>
                    <p>
                      Select a part on the model to move, resize or rotate it. Edits apply to this
                      view.
                    </p>
                    <Range
                      label="Separate parts"
                      value={state.explode}
                      change={(explode) => patch({ explode })}
                    />
                    <Range
                      label="Opacity"
                      min={10}
                      value={state.opacity}
                      change={(opacity) => patch({ opacity })}
                    />
                    <label>
                      Structure color
                      <input
                        type="color"
                        value={state.tint || '#e4b263'}
                        onChange={(e) => patch({ tint: e.target.value })}
                      />
                    </label>
                    <Button
                      variant="outline"
                      onClick={() => patch({ tint: '', explode: 0, opacity: 100, edits: {} })}
                    >
                      Restore model
                    </Button>
                  </>
                )}
              </>
            )}
            {state.tool === 'measure' && (
              <p>
                {node?.diagram
                  ? 'Measurements are available on life-size atlas structures only.'
                  : measure.length < 2
                    ? `Select ${measure.length ? 'a second' : 'a starting'} point on the model.`
                    : `${(1000 * Math.hypot(...measure[0].map((n, i) => n - measure[1][i]))).toFixed(1)} mm · straight line`}
              </p>
            )}
          </section>
        )}
        <div className="camera floating dropdown">
          <Icon
            icon={RotateCcw}
            name="Rotate left"
            onClick={() => viewer.current?.rotate(-Math.PI / 4)}
          />
          <i />
          <button aria-expanded={menu === 'camera'} onClick={() => chooseMenu('camera')}>
            <Box />
            {view} view
            <ChevronDown />
          </button>
          <i />
          <Icon
            icon={RotateCw}
            name="Rotate right"
            onClick={() => viewer.current?.rotate(Math.PI / 4)}
          />
          {menu === 'camera' && (
            <div className="popup" ref={enterContent}>
              {cameras.map((c) => (
                <button
                  key={c}
                  onClick={() => {
                    viewer.current?.orient(c)
                    setMenu('')
                  }}
                >
                  {c} view{view === c && <Check />}
                </button>
              ))}
              <div className="compact-display">
                <button onClick={toggleFocus}>
                  Focus mode <Scan />
                </button>
                <button onClick={toggleFullscreen}>
                  Fullscreen <Maximize />
                </button>
              </div>
            </div>
          )}
        </div>
        <div className="hint">
          <Mouse /> Drag to rotate <span>·</span> Scroll to zoom
        </div>
        <div className="fullscreen floating">
          <Icon
            icon={Scan}
            name={presenting ? 'Exit focus mode' : 'Focus mode'}
            active={presenting}
            onClick={toggleFocus}
          />
          <Icon icon={full ? Minimize : Maximize} name="Fullscreen" onClick={toggleFullscreen} />
        </div>
      </main>
      {modal && (
        <Dialog title={modal} close={() => setModal('')}>
          {['Search', 'Library'].includes(modal) && (
            <StructureSearch
              nodes={directory}
              go={go}
              library={modal === 'Library'}
              error={error}
            />
          )}
          {modal === 'Saved' && (
            <>
              <Button variant="outline" onClick={toggleSave}>
                <Bookmark />
                {saved.includes(state.id) ? 'Unsave' : 'Save'} {displayName}
              </Button>
              {!saved.length && <p>Save a structure here to return to it in one click.</p>}
              {saved.map(
                (id) =>
                  nodes?.[id] && (
                    <button className="row" key={id} onClick={() => go(id)}>
                      {nodes[id].name}
                      <ChevronRight />
                    </button>
                  ),
              )}
            </>
          )}
          {modal === 'My notes' && (
            <>
              <Button variant="outline" onClick={() => writeNote()}>
                <Plus />
                Add note to {displayName}
              </Button>
              {!notes.length && <p>Notes on structures will appear here.</p>}
              {notes.map((n) => (
                <article key={n.key}>
                  <button onClick={() => go(n.id)}>
                    {directory?.[n.id]?.name}
                    <p>{n.text}</p>
                  </button>
                  <Icon icon={PencilLine} name="Edit note" onClick={() => writeNote(n)} />
                  <Icon
                    icon={Trash2}
                    name="Delete note"
                    onClick={() => setNotes(notes.filter((t) => t.key !== n.key))}
                  />
                </article>
              ))}
            </>
          )}
          {['Add note', 'Edit note'].includes(modal) && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (!note.trim()) return
                setNotes(
                  editKey
                    ? notes.map((n) => (n.key === editKey ? { ...n, text: note.trim() } : n))
                    : [{ key: Date.now(), id: state.id, text: note.trim(), point }, ...notes],
                )
                if (point) patch({ labels: true })
                setNote('')
                open('My notes')
              }}
            >
              <p>
                {editKey
                  ? directory?.[notes.find((n) => n.key === editKey)?.id]?.name
                  : displayName}
              </p>
              <Textarea
                aria-label="Observation"
                placeholder="Write your observation..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <Button type="submit" disabled={!note.trim()}>
                Save note
              </Button>
            </form>
          )}
          {modal === 'Fullscreen' && (
            <p>
              Your browser requires a direct click or tap on the fullscreen button to enter
              fullscreen.
            </p>
          )}
          {modal === 'Gesture guide' && (
            <>
              <p>
                Turn on Hand tracking and allow camera access. Keep your hand inside the camera
                frame. Tracking runs locally.
              </p>
              <div className="hand-tips">
                <b>Point and hold</b>
                <span>
                  Fill the ring to choose a structure, button or slider. Move away to select again.
                </span>
                <b>Fist + drag</b>
                <span>Rotate the model.</span>
                <b>Pinch + drag</b>
                <span>
                  Pan, scroll a panel, or adjust a slider. In Edit model, move the selected part.
                </span>
                <b>Two pinches</b>
                <span>Move hands apart or together to zoom.</span>
                <b>Two open palms</b>
                <span>Separate or reassemble the parts.</span>
                <b>Hold V sign</b>
                <span>Go up one level or close a tool or dialog.</span>
                <b>Hold 3 fingers</b>
                <span>Raise index, middle and ring fingers to return to the full body.</span>
                <b>Hold one palm</b>
                <span>Reset the current view and edits.</span>
              </div>
              <p>
                Point at a text field to open the gesture keyboard. Point at a color or section
                plane to cycle through options. Lower your hands to pause.
              </p>
            </>
          )}
          {modal === 'Help' && (
            <>
              <h3>Explore the model</h3>
              <Button variant="outline" onClick={handActions.guide}>
                <Hand />
                Gesture guide
              </Button>
              <p>
                Drag to rotate, pinch or scroll to zoom, and use the hand to pan. Select a label or
                the body itself to explore deeper. Try Head → Brain → Cerebrum → Frontal lobe.
              </p>
              <p>
                Select a system name to isolate it, or use its eye to toggle visibility. Use the
                location menu to return to a region. Press / to search.
              </p>
              <p>
                Notes and saved structures stay in this browser. Measurements are approximate; use
                the assembled model for scale. The heart rhythm demonstration illustrates rate only.
              </p>
              <h3>Model credits</h3>
              <p>
                BodyParts3D © The Database Center for Life Science. Adult reference meshes adapted
                from versions 4.0 (CC BY 4.0) and 3.0 (CC BY-SA 2.1 Japan). Educational model with
                simplified geometry and approximate alignment.
              </p>
              <a href="/atlas/ATTRIBUTION.md" target="_blank" rel="noreferrer">
                Anatomy credits and licenses ↗
              </a>
              <p>
                <a href="/THIRD_PARTY_NOTICES.md" target="_blank" rel="noreferrer">
                  Interface credits and licenses ↗
                </a>
              </p>
            </>
          )}
        </Dialog>
      )}
      {themePicker && (
        <div className="theme-picker" role="group" aria-label="Preview design theme">
          <span>Theme</span>
          {themes.map(([key, label]) => (
            <button
              key={key || 'folio'}
              aria-pressed={theme === key}
              onClick={() => chooseTheme(key)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')).render(<App />)
