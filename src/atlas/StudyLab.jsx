import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { listen } from './listener'
import {
  Activity,
  ArrowUp,
  Brain,
  Check,
  ChevronRight,
  CircleCheck,
  CircleX,
  GraduationCap,
  Mic,
  MicOff,
  Microscope,
  Pause,
  Play,
  MessageCircle,
  Volume2,
  X,
} from 'lucide-react'
import { voice } from '../interaction'
import { animations } from './models'
import { askAI, command, findNode, localQuiz, paths } from './study'
import { Button, Card, IconButton, Textarea, enterPanel, enterContent } from '../ui/primitives'
import NumberTicker from '../ui/NumberTicker'
import './study.css'

const tabs = { Tutor: MessageCircle, Motion: Activity, Micro: Microscope, Quiz: GraduationCap }
const speak = (text) => {
  if (!window.speechSynthesis) return
  speechSynthesis.cancel()
  speechSynthesis.speak(new SpeechSynthesisUtterance(text))
}

export function Playback({ state, patch }) {
  if (!state.simulation) return null
  return (
    <div className="playback">
      <Button onClick={() => patch({ playing: !state.playing })}>
        {state.playing ? <Pause /> : <Play />}
        {state.playing ? 'Pause' : 'Resume'} {animations[state.id].toLowerCase()}
      </Button>
      {state.id === 'heart' && (
        <div className="actions">
          {[72, 120].map((pulse) => (
            <Button
              key={pulse}
              variant="outline"
              aria-pressed={state.pulse === pulse}
              onClick={() => patch({ pulse, playing: true })}
            >
              {pulse} bpm
            </Button>
          ))}
        </div>
      )}
      <div className="actions">
        {[0.5, 1, 2].map((speed) => (
          <Button
            key={speed}
            variant="outline"
            aria-pressed={state.speed === speed}
            onClick={() => patch({ speed })}
          >
            {speed}×
          </Button>
        ))}
      </div>
    </div>
  )
}

export default function StudyLab({
  tab,
  setTab,
  close,
  go,
  node,
  nodes,
  state,
  patch,
  viewer,
  reset,
  conditions,
  open,
  showLab,
}) {
  const [ai, setAi] = useState(false)
  const [status, setStatus] = useState('')
  const [warning, setWarning] = useState('')
  const [question, setQuestion] = useState('')
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)
  const [quiz, setQuiz] = useState(null)
  const [record, setRecord] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('anatomylab-study')) || { total: 0, right: 0 }
    } catch {
      return { total: 0, right: 0 }
    }
  })
  const [visited, setVisited] = useState(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem('anatomylab-lessons')))
    } catch {
      return new Set()
    }
  })
  useEffect(() => {
    if (!paths.some((path) => path.includes(node.id)) || visited.has(node.id)) return
    const updated = new Set(visited).add(node.id)
    setVisited(updated)
    try {
      localStorage.setItem('anatomylab-lessons', JSON.stringify([...updated]))
    } catch {}
  }, [node.id, visited])
  const active = useRef()
  const request = useRef()
  const latest = useRef()
  const links = [...node.children, ...(node.links || [])]
  const context = `Current selection: ${node.name}. ${node.text} Explore: ${links.map((k) => nodes[k].name).join(', ')}. Parts: ${node.parts
    .slice(0, 10)
    .map((p) => p.name)
    .join(', ')}. ${state.playing ? 'Playing ' + animations[node.id] : ''}`
  const replyTopic = useRef(node.id)
  const respond = (text) => {
    replyTopic.current = latest.current.node.id
    setReply(text)
  }
  const play = (id, fast = false) =>
    go(id, { simulation: true, playing: true, pulse: fast ? 120 : 72 })
  function stop(remember = false) {
    if (remember === true) {
      try {
        localStorage.setItem('anatomylab-voice', 'off')
      } catch {}
    }
    active.current?.abort()
    active.current = null
    setStatus('')
    window.speechSynthesis?.cancel()
  }
  useEffect(() => {
    let disposed = false
    fetch('/api/status')
      .then((r) => r.json())
      .catch(() => ({ voice: false }))
      .then(async (d) => {
        if (disposed) return
        setAi(d.voice)
        try {
          const pref = localStorage.getItem('anatomylab-voice')
          if (pref === 'off') return
          const allowed = await navigator.permissions
            ?.query({ name: 'microphone' })
            .catch(() => null)
          if (
            !disposed &&
            !active.current &&
            localStorage.getItem('anatomylab-voice') !== 'off' &&
            (allowed?.state === 'granted' || (!allowed && pref === 'on'))
          )
            microphone(d.voice)
        } catch {}
      })
    window.addEventListener('pagehide', stop)
    return () => {
      stop()
      request.current?.abort()
      window.removeEventListener('pagehide', stop)
    }
  }, [])
  useEffect(() => {
    if (node.id !== replyTopic.current) setReply('')
  }, [node.id])
  useEffect(() => {
    if (!state.focus) return
    const timeout = setTimeout(() => patch({ focus: null }), 3000)
    return () => clearTimeout(timeout)
  }, [state.focus, node.id])
  function execute({ action, id, fast }) {
    if (!nodes[id]) return false
    switch (action) {
      case 'show':
        go(id, { focus: id })
        break
      case 'highlight':
        if (nodes[id].parts.some((p) => node.parts.includes(p))) patch({ focus: id })
        else go(id, { focus: id })
        break
      case 'play':
        if (!animations[id]) return false
        play(id, fast)
        setTab('Motion')
        break
      case 'pause':
        patch({ playing: false })
        break
      case 'rotate':
        viewer.rotate(Math.PI / 4)
        break
      case 'separate':
        patch({ explode: 75, simulation: false, playing: false })
        break
      case 'zoom in':
        viewer.zoom(1.3)
        break
      case 'zoom out':
        viewer.zoom(1 / 1.3)
        break
      case 'reset':
        reset()
        break
      case 'back':
        go(node.parent || 'body')
        break
      case 'quiz':
        showLab('Quiz')
        startQuiz(false, id)
        break
      default:
        return false
    }
    return true
  }
  async function ask(text, spoken = false) {
    const q = text.trim()
    if (!q) return
    if (
      spoken &&
      /^(stop listening|mute( microphone| mic| voice)?|turn off (voice|microphone))[.!?]?$/i.test(q)
    )
      return stop(true)
    if (!spoken) setQuestion('')
    if (active.current?.ask && status === 'Listening') {
      active.current.ask(q)
      return
    }
    const cmd = command(q, nodes, node.id)
    const target = nodes[cmd.id]
    let answer
    if (cmd.action === 'explain') {
      if (busy) return
      execute({ ...cmd, action: 'highlight' })
      const condition = conditions[target.id]
      answer =
        condition && /disease|condition|clinical|injury|disorder/i.test(q)
          ? condition.join(' · ')
          : `${target.name} — ${target.text}`
      if (ai) {
        setBusy(true)
        const session = (request.current = new AbortController())
        try {
          answer = await askAI(context, q, false, session.signal)
        } catch {
          if (session.signal.aborted) return
          answer = `Built-in overview: ${answer}`
        } finally {
          setBusy(false)
        }
      }
    } else if (execute(cmd)) {
      answer =
        cmd.action === 'show' || cmd.action === 'highlight'
          ? `${target.name} — ${target.text}`
          : {
              play: target.text,
              pause: 'Animation paused.',
              quiz: 'Your quiz is ready.',
              back: 'Moved up one level.',
              reset: 'View reset.',
              separate: 'Parts separated.',
              rotate: 'Rotated by 45 degrees.',
            }[cmd.action] || 'Zoom adjusted.'
    }
    replyTopic.current =
      cmd.action === 'show' ||
      cmd.action === 'play' ||
      (cmd.action === 'explain' && !target.parts.some((p) => node.parts.includes(p)))
        ? target.id
        : node.id
    setReply(answer)
    if (spoken && cmd.action === 'explain') active.current?.read?.(answer)
  }
  latest.current = { context, ask, execute, node }
  async function microphone(useAI = ai) {
    if (active.current) return stop(true)
    setWarning('')
    try {
      localStorage.setItem('anatomylab-voice', 'on')
    } catch {}
    const session = (active.current = new AbortController())
    const { signal } = session
    const fail = (message) => {
      if (signal.aborted) return
      stop()
      respond(message)
      setWarning(message)
    }
    window.speechSynthesis?.cancel()
    if (useAI) {
      setStatus('Connecting')
      try {
        const link = await voice(
          () => latest.current.context,
          ({ action, target }) => {
            const match = target ? findNode(target, nodes) : latest.current.node
            return !!match && latest.current.execute({ action, id: match.id })
          },
          (text) => {
            if (!signal.aborted) respond(text)
          },
          (label) => {
            if (!signal.aborted) setStatus(label)
          },
          () => fail('Live voice disconnected. Try again or type a question.'),
          { signal },
        )
        if (link && !signal.aborted) session.ask = link.ask
      } catch {
        fail('Could not connect. Check microphone permissions.')
      }
      return
    }
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Recognition)
      return fail('This browser has no speech recognition. Try Chrome or type a command.')
    session.read = listen(Recognition, signal, {
      onText: (text) => latest.current.ask(text, true),
      status: setStatus,
      fail,
    })
  }
  async function startQuiz(generate, id = node.id) {
    let items = localQuiz(nodes, id)
    let source = 'Atlas review'
    if (generate) {
      const session = (request.current = new AbortController())
      setBusy(true)
      try {
        items = await askAI(context, 'Quiz me on this anatomy.', true, session.signal)
        source = 'AI · ' + node.name
      } catch {
        if (session.signal.aborted) return
        source = 'AI unavailable · Atlas review'
      } finally {
        setBusy(false)
      }
    }
    setQuiz({ items, source, index: 0, score: 0, chosen: null, answers: [] })
  }
  const item = quiz?.items[quiz.index]
  const nextQuestion = useRef()
  useEffect(() => {
    // The feedback and next action can be below the fold on a phone.
    if (quiz?.chosen != null) nextQuestion.current?.scrollIntoView({ block: 'nearest' })
  }, [quiz?.chosen])
  function answer(i) {
    if (quiz.chosen !== null) return
    const right = Number(i === item.correct)
    setQuiz({ ...quiz, chosen: i, score: quiz.score + right, answers: [...quiz.answers, i] })
    const next = { total: record.total + 1, right: record.right + right }
    setRecord(next)
    try {
      localStorage.setItem('anatomylab-study', JSON.stringify(next))
    } catch {}
  }
  return (
    <>
      {createPortal(
        <Button
          variant="ghost"
          size="icon"
          className="mic-toggle"
          aria-pressed={!!status}
          title={status ? `${status} · Mute microphone` : 'Enable continuous voice commands'}
          aria-label={status ? 'Mute microphone' : 'Enable voice commands'}
          onClick={() => microphone()}
        >
          {status ? <Mic /> : <MicOff />}
          {status && <span>{status}</span>}
        </Button>,
        document.getElementById('voice-control'),
      )}
      {warning && !open && (
        <div role="alert" className="voice-warning panel">
          {warning}
          <IconButton icon={X} name="Dismiss" onClick={() => setWarning('')} />
        </div>
      )}
      {open && (
        <aside className={tab === 'Quiz' ? 'assessment' : ''}>
          <section className="panel study-panel" ref={enterPanel}>
            <h2>
              <GraduationCap />
              {tab === 'Quiz' ? 'Practice quiz' : 'Study lab'}
              <IconButton
                icon={X}
                name={tab === 'Quiz' ? 'Exit quiz' : 'Close study lab'}
                onClick={close}
              />
            </h2>
            <div className="study-tabs" role="group" aria-label="Study modes">
              {Object.entries(tabs).map(([title, Icon]) => (
                <button key={title} aria-pressed={title === tab} onClick={() => setTab(title)}>
                  <Icon />
                  {title}
                </button>
              ))}
            </div>
            {status && (
              <Button variant="outline" className="live-mic" onClick={() => stop(true)}>
                <MicOff />
                {status} · Stop mic
              </Button>
            )}
            <div
              ref={enterContent}
              key={`${tab}-${node.id}-${tab === 'Quiz' ? quiz?.index : ''}`}
              className="study-content"
            >
              {tab === 'Tutor' && (
                <>
                  <div className="study-kicker">
                    {ai ? 'AI tutor' : 'Built-in guide'} · {node.name}
                  </div>
                  <Card className="response" aria-live="polite">
                    {busy
                      ? 'Thinking…'
                      : reply ||
                        'Choose a structure, then ask what it does. You can also tell me where to go.'}
                    {reply && window.speechSynthesis && (
                      <IconButton
                        icon={Volume2}
                        name="Read aloud"
                        onClick={() => (active.current?.read || speak)(reply)}
                      />
                    )}
                  </Card>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      ask(question)
                    }}
                  >
                    <Textarea
                      rows="2"
                      aria-label="Question for the tutor"
                      placeholder="Ask about anatomy…"
                      maxLength="800"
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault()
                          ask(question)
                        }
                      }}
                    />
                    <div className="actions">
                      <Button variant="outline" onClick={() => microphone()}>
                        <Mic />
                        {status ? 'Stop mic' : ai ? 'Live voice' : 'Speak'}
                      </Button>
                      <Button
                        type="submit"
                        disabled={busy || !question.trim()}
                        aria-label="Ask tutor"
                      >
                        <ArrowUp />
                      </Button>
                    </div>
                  </form>
                  <h3>Try asking</h3>
                  {[
                    'What does this do?',
                    'Show me the brain',
                    'Play blood flow',
                    'Show a stroke',
                    'Quiz me',
                  ].map((q) => (
                    <button className="row" key={q} onClick={() => ask(q)}>
                      {q}
                      <ChevronRight />
                    </button>
                  ))}
                  {!ai && (
                    <p>
                      Using atlas explanations and browser voice commands. Live AI needs a server
                      API key.
                    </p>
                  )}
                </>
              )}
              {tab === 'Motion' && (
                <>
                  {state.simulation && (
                    <>
                      <div className="study-kicker playback-status">
                        <Activity /> {state.playing ? 'Playing' : 'Paused'} · {state.speed}×
                      </div>
                      <h1>{animations[node.id]}</h1>
                      <p>{node.id === 'heart' ? conditions.heart[1] : node.text}</p>
                      <Playback {...{ state, patch }} />
                    </>
                  )}
                  <h3>Living anatomy</h3>
                  {Object.entries(animations).map(([id, name]) => (
                    <button
                      className={'row ' + (state.simulation && id === node.id ? 'current' : '')}
                      key={id}
                      onClick={() => play(id)}
                    >
                      {name}
                      <Play />
                    </button>
                  ))}
                  <p>
                    Illustrative motion and disease comparisons. Playback speed changes the
                    demonstration only.
                  </p>
                </>
              )}
              {tab === 'Micro' && (
                <>
                  <div className="study-kicker">
                    {node.diagram ? 'Enlarged diagram' : 'Atlas'} · {node.name}
                  </div>
                  <p>{node.text}</p>
                  <Playback {...{ state, patch }} />
                  {paths.map((track, i) => {
                    const title = ['Neural pathway', 'Cardiac tissue', 'Airways'][i]
                    const complete = track.filter((id) => visited.has(id)).length
                    return (
                      <section className="lesson-track" key={title}>
                        <h3>
                          {title}
                          <span>
                            {complete}/{track.length}
                          </span>
                        </h3>
                        <progress
                          aria-label={`${title} progress`}
                          value={complete}
                          max={track.length}
                        />
                        {track.map((id) => (
                          <button
                            key={id}
                            className={'row ' + (id === node.id ? 'current' : '')}
                            onClick={() => go(id)}
                          >
                            {nodes[id].name}
                            {visited.has(id) ? <Check /> : <ChevronRight />}
                          </button>
                        ))}
                      </section>
                    )
                  })}
                </>
              )}
              {tab === 'Quiz' && (
                <>
                  {record.total > 0 && (
                    <div className="study-kicker">
                      Lifetime · {record.right} / {record.total} correct
                    </div>
                  )}
                  {item ? (
                    <>
                      <Question quiz={quiz} item={item} answer={answer} />
                      {quiz.chosen !== null && (
                        <>
                          <Card className="feedback" role="status" ref={enterContent}>
                            {quiz.chosen === item.correct ? (
                              <h3>
                                <CircleCheck /> Correct
                              </h3>
                            ) : (
                              <h3 className="wrong">
                                <CircleX /> Not quite
                              </h3>
                            )}
                            {quiz.chosen !== item.correct && (
                              <p>Correct answer: {item.options[item.correct]}</p>
                            )}
                            <p>{item.explanation}</p>
                          </Card>
                          {item.id && (
                            <button
                              className="row"
                              onClick={() => {
                                go(item.id)
                                setTab('Tutor')
                              }}
                            >
                              View {nodes[item.id].name}
                              <ChevronRight />
                            </button>
                          )}
                          <Button
                            ref={nextQuestion}
                            onClick={() =>
                              setQuiz({ ...quiz, index: quiz.index + 1, chosen: null })
                            }
                          >
                            {quiz.index === 4 ? 'See results' : 'Next question'}
                          </Button>
                        </>
                      )}
                    </>
                  ) : (
                    <>
                      {quiz ? (
                        <Card className="score" role="status">
                          <GraduationCap />
                          Quiz complete
                          <span className="sr-only">Score: {quiz.score} out of 5</span>
                          <strong aria-hidden="true">
                            <NumberTicker value={quiz.score} /> / 5
                          </strong>
                        </Card>
                      ) : (
                        <h3>
                          <Brain /> Test your knowledge
                        </h3>
                      )}
                      {quiz && quiz.score < quiz.items.length ? (
                        <section className="review">
                          <h3>Review missed questions</h3>
                          {quiz.items.map(
                            (q, i) =>
                              quiz.answers[i] !== q.correct && (
                                <details key={i}>
                                  <summary>{q.prompt}</summary>
                                  <p>Your answer: {q.options[quiz.answers[i]]}</p>
                                  <strong>Correct answer: {q.options[q.correct]}</strong>
                                  <p>{q.explanation}</p>
                                </details>
                              ),
                          )}
                        </section>
                      ) : (
                        <p>
                          Five questions, with an explanation after every answer. Your progress
                          stays in this browser.
                        </p>
                      )}
                      <Button disabled={busy} onClick={() => startQuiz(false)}>
                        {quiz ? 'Try again' : 'Start atlas quiz'}
                      </Button>
                      {ai && (
                        <Button variant="outline" disabled={busy} onClick={() => startQuiz(true)}>
                          {busy ? 'Generating…' : `AI quiz · ${node.name}`}
                        </Button>
                      )}
                    </>
                  )}
                </>
              )}
              {tab === 'Tutor' && links.length > 0 && (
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
            </div>
          </section>
        </aside>
      )}
    </>
  )
}

function Question({ quiz, item, answer }) {
  const [choice, select] = useState(quiz.chosen)
  const heading = useRef()
  useEffect(() => {
    heading.current.focus()
  }, [])
  const checked = quiz.chosen !== null
  return (
    <>
      <div className="quiz-step">
        {quiz.source}
        <span>
          Question {quiz.index + 1} of {quiz.items.length}
        </span>
      </div>
      <progress aria-label="Quiz question" value={quiz.index + 1} max={quiz.items.length} />
      <h1 tabIndex={-1} ref={heading}>
        {item.prompt}
      </h1>
      {item.options.map((opt, i) => {
        const correct = checked && i === item.correct
        const wrong = checked && i === quiz.chosen && !correct
        return (
          <button
            key={i}
            disabled={checked}
            aria-pressed={i === choice}
            className={'row answer ' + (correct ? 'right' : wrong ? 'wrong' : '')}
            onClick={() => select(i)}
          >
            <span>{'ABCD'[i]}</span>
            {opt}
            {correct && <Check />}
            {wrong && <X />}
          </button>
        )
      })}
      {!checked && (
        <Button disabled={choice === null} onClick={() => answer(choice)}>
          Check answer
        </Button>
      )}
    </>
  )
}
