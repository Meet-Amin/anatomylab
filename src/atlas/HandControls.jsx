import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Hand, LoaderCircle, X, Delete, CaseSensitive } from 'lucide-react'
import { hands } from '../interaction'
import { drawTracking } from '../gestures'
import { atlasMotion } from './motion'
import './hands.css'

// Use the same React input handlers as a physical keyboard or pointer.
function inputValue(input, value) {
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value').set
  setter.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}
function setRange(input, x) {
  const box = input.getBoundingClientRect()
  const f = Math.max(0, Math.min(1, (x - box.left) / box.width))
  inputValue(input, Math.round(+input.min + f * (input.max - input.min)))
}
function Keyboard({ input, close }) {
  const [upper, setUpper] = useState(false)
  const [text, setText] = useState(input.value)
  function type(key) {
    const next = key === 'backspace' ? text.slice(0, -1) : text + key
    inputValue(input, next)
    setText(next)
  }
  return (
    <div className="air-overlay">
      <section className="panel air-keys" role="dialog" aria-label="Gesture keyboard">
        <h2>
          {input.placeholder || 'Type'}
          <button className="icon" aria-label="Close keyboard" onClick={close}>
            <X />
          </button>
        </h2>
        <output>{text || 'Point at a key and hold'}</output>
        {['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm.,?'].map((row) => (
          <div key={row}>
            {[...(upper ? row.toUpperCase() : row)].map((k) => (
              <button key={k} onClick={() => type(k)}>
                {k}
              </button>
            ))}
          </div>
        ))}
        <div>
          <button aria-label="Change case" onClick={() => setUpper(!upper)}>
            <CaseSensitive />
          </button>
          <button aria-label="Backspace" onClick={() => type('backspace')}>
            <Delete />
          </button>
          <button className="space" onClick={() => type(' ')}>
            Space
          </button>
          <button onClick={close}>Done</button>
        </div>
      </section>
    </div>
  )
}
function cameraError(error) {
  if (!window.isSecureContext) return 'Hand tracking requires HTTPS or localhost.'
  if (error?.name === 'NotAllowedError')
    return 'Camera access blocked. Allow camera access in site settings, then try again.'
  if (error?.name === 'NotFoundError' || !navigator.mediaDevices)
    return 'No camera found. Connect a camera and try again.'
  return 'Could not start hand tracking. Check that the camera is available and try again.'
}
export default function HandControls({ actions, ready }) {
  const [status, setStatus] = useState('off')
  const [error, setError] = useState('')
  const [keyboard, setKeyboard] = useState(null)
  const [notice, setNotice] = useState('Raise a hand to begin')
  const current = useRef()
  const video = useRef()
  const overlay = useRef()
  const active = status !== 'off'
  function stop() {
    setStatus('off')
    setKeyboard(null)
    setNotice('Raise a hand to begin')
  }
  current.current = { ...actions, keyboard }
  useEffect(() => {
    if (!active) return
    const cam = video.current
    const session = new AbortController()
    let hover
    const modal = () => current.current.keyboard || current.current.modal
    const elementAt = ({ x, y }) => document.elementFromPoint(x, y)
    function hitAt(point) {
      const el = elementAt(point)
      if (!el) return
      if (el.matches('.stage canvas')) return current.current.viewer.hitAt(point.x, point.y)
      const element =
        el.closest('button,input,textarea,select,.range') ||
        el.closest('.marker')?.querySelector('button')
      if (!element || element.disabled) return
      const range = element.closest('.range')?.querySelector('input')
      const key = range || element
      const name = element.getAttribute('aria-label') || element.innerText?.trim() || element.placeholder
      function activate() {
        if (range) return setRange(range, point.x)
        if (element.matches('select')) {
          element.selectedIndex = (element.selectedIndex + 1) % element.options.length
          element.dispatchEvent(new Event('change', { bubbles: true }))
        } else if (element.matches('input[type=color]')) {
          const colors = ['#43e0cd', '#e7bb61', '#d45e56', '#9088ec', '#ed9fc5', '#f5f5f5', '#528ce0']
          inputValue(element, colors[(colors.indexOf(element.value) + 1) % colors.length])
        } else if (element.matches('input,textarea')) setKeyboard(element)
        else element.click()
      }
      return {
        key,
        element: range?.parentElement || element,
        name: range ? 'Set slider' : name?.slice(0, 34) || 'Activate',
        delay: element.closest('.air-keys') ? 450 : name === 'Delete note' ? 1450 : 650,
        activate,
      }
    }
    function dragAt(point) {
      let el = elementAt(point)
      const range = el?.closest('.range')?.querySelector('input')
      if (range) return { name: 'Adjust slider', move: (_dx, _dy, p) => setRange(range, p.x) }
      while (el && el !== document.body) {
        if (
          el.scrollHeight > el.clientHeight + 1 &&
          /auto|scroll/.test(getComputedStyle(el).overflowY)
        ) {
          const panel = el
          return { name: 'Scroll', move: (_, dy) => panel.scrollBy(0, -dy * 1.65) }
        }
        el = el.parentElement
      }
      if (modal()) return
      if (current.current.editing)
        return { name: 'Move part', move: (dx, dy) => current.current.move(dx, dy) }
      return { name: 'Pan', move: (dx, dy) => current.current.viewer.pan(dx, dy) }
    }
    const motion = atlasMotion({
      hitAt,
      dragAt,
      back: () => (current.current.keyboard ? setKeyboard(null) : current.current.back()),
      home: () => {
        if (!modal()) current.current.home()
      },
      reset: () => {
        if (!modal()) current.current.reset()
      },
      turn: (x, y) => {
        if (!modal()) current.current.viewer.turn(x, y)
      },
      zoom: (factor) => {
        if (!modal()) current.current.viewer.zoom(factor)
      },
      spread: (delta) => {
        if (!modal()) current.current.spread(delta)
      },
      feedback: (frame) => {
        if (hover !== frame.element) {
          hover?.removeAttribute('data-aim')
          hover = frame.element
          hover?.setAttribute('data-aim', '')
        }
        setNotice(frame.message)
        if (overlay.current) drawTracking(overlay.current, frame, '#44f3da')
      },
    })
    function fail(e) {
      if (session.signal.aborted) return
      stop()
      setError(cameraError(e))
    }
    hands(
      cam,
      (frames, time) => {
        if (!session.signal.aborted && !document.hidden)
          motion(frames, time, {
            width: innerWidth,
            height: innerHeight,
            aspect: cam.videoWidth / cam.videoHeight || 4 / 3,
          })
      },
      fail,
      session.signal,
    )
      .then(() => {
        if (!session.signal.aborted) setStatus('on')
      })
      .catch(fail)
    const escape = (e) => {
      if (e.key === 'Escape' && current.current.keyboard) {
        e.stopPropagation()
        setKeyboard(null)
      }
    }
    window.addEventListener('keydown', escape, true)
    window.addEventListener('pagehide', stop)
    return () => {
      session.abort()
      hover?.removeAttribute('data-aim')
      window.removeEventListener('keydown', escape, true)
      window.removeEventListener('pagehide', stop)
    }
  }, [active])
  return (
    <>
      <button
        className="hand-toggle"
        disabled={!ready}
        aria-pressed={active}
        aria-label="Hand tracking"
        title={active ? 'Turn off hand tracking' : 'Control with hand gestures'}
        onClick={() => {
          setError('')
          if (active) stop()
          else setStatus('starting')
        }}
      >
        {status === 'starting' ? <LoaderCircle /> : <Hand />}
        <span>Hand tracking</span>
        <span className="switch" />
      </button>
      {createPortal(
        <>
          {active && (
            <>
              <video hidden muted playsInline ref={video} />
              <canvas className="hand-overlay" aria-hidden="true" ref={overlay} />
              <div className="hand-status panel">
                <span className="hand-live" />
                <span>{status === 'starting' ? 'Starting camera…' : notice}</span>
                {!keyboard && !actions.modal && <button onClick={actions.guide}>Guide</button>}
                <button className="icon" aria-label="Stop tracking" onClick={stop}>
                  <X />
                </button>
              </div>
            </>
          )}
          {error && (
            <div role="alert" className="hand-error panel">
              {error}
              <button className="icon" aria-label="Dismiss" onClick={() => setError('')}>
                <X />
              </button>
            </div>
          )}
          {keyboard && <Keyboard input={keyboard} close={() => setKeyboard(null)} />}
        </>,
        document.body,
      )}
    </>
  )
}
