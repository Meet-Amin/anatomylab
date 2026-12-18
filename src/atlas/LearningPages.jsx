import React, { useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Box,
  ChevronRight,
  BookOpen,
  GraduationCap,
  MessageCircle,
  Microscope,
  Activity,
} from 'lucide-react'
import { systems } from './data'
import { paths } from './study'
import { Input, enterContent } from '../ui/primitives'

const descriptions = {
  skeletal: 'Bones and joints',
  muscular: 'Muscles and tendons',
  nervous: 'Brain and nerves',
  circulatory: 'Heart and vessels',
  respiratory: 'Lungs and airways',
  digestive: 'Digestive tract',
  urinary: 'Kidneys and bladder',
  lymphatic: 'Lymph nodes and vessels',
}

function Systems({ visit }) {
  return (
    <div className="systems-index">
      {Object.entries(descriptions).map(([id, description]) => (
        <button key={id} onClick={() => visit('system/' + id)}>
          <img alt="" src={`/atlas/${id}.png`} />
          <span>
            {systems[id]}
            <small>{description}</small>
          </span>
          <ChevronRight />
        </button>
      ))}
    </div>
  )
}

function Plate({ visit }) {
  return (
    <figure className="plate">
      <button className="specimen" aria-label="Explore brain in 3D" onClick={() => visit('brain')}>
        <img src="/brain.webp" alt="Left lateral view of the human brain" />
      </button>
      <svg viewBox="0 0 600 430" aria-hidden="true">
        <path d="M358 106 L408 56 H480 M397 298 L447 266 H497 M326 345 L265 370 H140" />
        <circle cx="358" cy="106" r="5" />
        <circle cx="397" cy="298" r="5" />
        <circle cx="326" cy="345" r="5" />
      </svg>
      {['Cerebrum', 'Cerebellum', 'Brainstem'].map((name) => (
        <button className={'callout ' + name} key={name} onClick={() => visit(name.toLowerCase())}>
          {name}
        </button>
      ))}
    </figure>
  )
}

function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('anatomylab-' + key)) ?? fallback
  } catch {
    return fallback
  }
}

function Lessons({ visit }) {
  const visited = new Set(read('lessons', []))
  return (
    <section className="catalog">
      <h2>Guided learning</h2>
      {paths.map((track, i) => (
        <button
          className="entry"
          key={track[0]}
          onClick={() => visit('Micro/' + (track.find((id) => !visited.has(id)) || track[0]))}
        >
          <span className="number">0{i + 1}</span>
          {['From brain to DNA', 'Inside cardiac muscle', 'From lungs to alveoli'][i]}
          <small>
            {track.filter((id) => visited.has(id)).length} / {track.length} visited
          </small>
          <ArrowRight />
        </button>
      ))}
    </section>
  )
}

function Library({ nodes, visit }) {
  const [category, choose] = useState('Systems')
  const [query, type] = useState('')
  const term = query.trim().toLowerCase()
  const entries = Object.values(nodes || {}).filter((n) => {
    if (term) return n.name.toLowerCase().includes(term)
    if (category === 'Regions') return n.parent === 'body'
    if (category === 'Micro') return paths.some((path) => path.includes(n.id))
    return !n.diagram && !n.component && n.parts.length > 1 && n.parent && n.parent !== 'body'
  })
  return (
    <section className="catalog">
      <Input
        type="search"
        placeholder="Find a structure across the atlas"
        aria-label="Search library"
        value={query}
        onChange={(e) => type(e.target.value)}
      />
      <div className="categories">
        {['Systems', 'Regions', 'Structures', 'Micro'].map((name) => (
          <button
            key={name}
            aria-pressed={!term && category === name}
            onClick={() => {
              type('')
              choose(name)
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {!term && category === 'Systems' ? (
        <Systems visit={visit} />
      ) : !nodes ? (
        <p>Loading library…</p>
      ) : (
        <>
          {term && (
            <p>
              {entries.length
                ? `${entries.length} matches${entries.length > 150 ? ' · Showing first 150' : ''}`
                : 'No matches. Try a shorter term.'}
            </p>
          )}
          {entries.slice(0, 150).map((n) => (
            <button key={n.id} className="entry" onClick={() => visit(n.id)}>
              {n.name}
              <small>{nodes[n.parent]?.name}</small>
              <ChevronRight />
            </button>
          ))}
        </>
      )}
    </section>
  )
}

export default function LearningPages({
  page,
  visit,
  nodes,
  saved,
  notes,
  open,
  writeNote,
  recent,
  error,
}) {
  const record = read('study', { total: 0, right: 0 })
  return (
    <main className="pages" ref={enterContent}>
      {page === 'home' ? (
        <>
          <section className="hero">
            <div className="wrap">
              <div className="intro">
                <div className="eyebrow">Interactive 3D atlas</div>
                <h1>
                  Explore anatomy.
                  <br />
                  <em>Understand function.</em>
                </h1>
                <p>
                  Discover the human body in three dimensions, from entire body systems to
                  individual cells.
                </p>
                <div className="hero-actions">
                  <button onClick={() => visit('body')}>
                    <Box />
                    Open 3D atlas
                    <ArrowRight />
                  </button>
                  <button onClick={() => visit('library')}>
                    Browse library <ArrowUpRight />
                  </button>
                </div>
              </div>
              <Plate visit={visit} />
            </div>
          </section>
          <div className="wrap">
            {recent.length > 0 && (
              <button className="resume" onClick={() => visit(recent[0].id)}>
                Continue studying · {recent[0].name} <ArrowRight />
              </button>
            )}
            <section className="catalog">
              <h2>
                Explore by body system{' '}
                <button onClick={() => visit('library')}>
                  View library <ArrowRight />
                </button>
              </h2>
              <Systems visit={visit} />
            </section>
            <Lessons visit={visit} />
          </div>
        </>
      ) : (
        <div className="wrap reading">
          <div className="eyebrow">AnatomyLab</div>
          <h1>
            {{ library: 'Anatomy library', study: 'Study lab', learning: 'My learning' }[page]}
          </h1>
          {error && !nodes && (
            <p role="alert">
              Could not load anatomy data. <button onClick={() => location.reload()}>Retry</button>
            </p>
          )}
          {page === 'library' && (!error || nodes) && <Library nodes={nodes} visit={visit} />}
          {page === 'study' && (
            <>
              <section className="catalog">
                {[
                  [MessageCircle, 'Anatomy tutor', 'Tutor/body'],
                  [Activity, 'Physiology in motion', 'Motion/heart'],
                  [Microscope, 'Microscopic anatomy', 'Micro/neuron'],
                  [GraduationCap, 'Practice quiz', 'Quiz/body'],
                ].map(([Icon, label, to]) => (
                  <button key={to} className="entry" onClick={() => visit(to)}>
                    <Icon />
                    {label}
                    <small />
                    <ArrowRight />
                  </button>
                ))}
              </section>
              <Lessons visit={visit} />
            </>
          )}
          {page === 'learning' && (
            <>
              <section className="catalog">
                <h2>Recently viewed</h2>
                {!recent.length && (
                  <button className="entry" onClick={() => visit('body')}>
                    Explore your first structure <ArrowRight />
                  </button>
                )}
                {recent.map((n) => (
                  <button className="entry" key={n.id} onClick={() => visit(n.id)}>
                    {n.name}
                    <small />
                    <ChevronRight />
                  </button>
                ))}
                <h2>Saved structures</h2>
                {!saved.length && <p>Use Save on a structure to find it here.</p>}
                {saved.map(
                  (id) =>
                    nodes?.[id] && (
                      <button key={id} className="entry" onClick={() => visit(id)}>
                        {nodes[id].name}
                        <small />
                        <ChevronRight />
                      </button>
                    ),
                )}
                <h2>
                  My notes{' '}
                  <button onClick={() => open('My notes')}>
                    Manage notes <BookOpen />
                  </button>
                </h2>
                {!notes.length && <p>Notes pinned to the model will appear here.</p>}
                {notes.map((note) => (
                  <button className="entry" key={note.key} onClick={() => writeNote(note)}>
                    {note.text}
                    <small>{nodes?.[note.id]?.name}</small>
                    <ChevronRight />
                  </button>
                ))}
                <h2>Quiz progress</h2>
                <button className="entry" onClick={() => visit('Quiz/body')}>
                  {record.right} of {record.total} answers correct <small>Practice</small>
                  <ArrowRight />
                </button>
              </section>
              <Lessons visit={visit} />
            </>
          )}
        </div>
      )}
      <footer className="wrap">
        AnatomyLab · Educational reference <a href="/atlas/ATTRIBUTION.md">BodyParts3D credits</a>
      </footer>
    </main>
  )
}
