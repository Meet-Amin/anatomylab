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

const pageMeta = {
  library: {
    eyebrow: 'AnatomyLab · Catalogue',
    title: 'Anatomy library',
    intro:
      'Every region, organ and structure in the atlas, indexed for quick reference — from the whole body down to individual parts.',
  },
  study: {
    eyebrow: 'AnatomyLab · Learning',
    title: 'Study lab',
    intro:
      'Four ways to move from recognition to recall: ask the tutor, watch physiology in motion, zoom into micro anatomy or test yourself.',
  },
  learning: {
    eyebrow: 'AnatomyLab · On this device',
    title: 'My learning',
    intro:
      'Recent structures, saved entries, pinned notes and practice results — kept privately in this browser.',
  },
}

const studyModes = [
  [
    MessageCircle,
    'Anatomy tutor',
    'Ask about the structure in front of you, or tell the tutor where to take the model next.',
    'Tutor/body',
  ],
  [
    Activity,
    'Physiology in motion',
    'Compare heart rates and follow breathing, circulation, nerve impulses and clinical examples.',
    'Motion/heart',
  ],
  [
    Microscope,
    'Microscopic anatomy',
    'Descend from organ to tissue to cell along three guided micro pathways.',
    'Micro/neuron',
  ],
  [
    GraduationCap,
    'Practice quiz',
    'Five questions with an explanation after every answer, plus a review of missed questions.',
    'Quiz/body',
  ],
]

function Systems({ visit }) {
  return (
    <div className="systems-index">
      {Object.entries(descriptions).map(([id, description], i) => (
        <button key={id} onClick={() => visit('system/' + id)}>
          <span className="system-meta">
            <span className="number" aria-hidden="true">
              {String(i + 1).padStart(2, '0')}
            </span>
            <ArrowUpRight aria-hidden="true" />
          </span>
          <span className="system-art">
            <img alt="" src={`/atlas/${id}.png`} />
          </span>
          <span className="system-copy">
            <b>{systems[id]}</b>
            <small>{description}</small>
          </span>
        </button>
      ))}
    </div>
  )
}

function Plate({ visit }) {
  return (
    <figure className="plate">
      <span className="plate-index" aria-hidden="true">
        Plate I · Encephalon
      </span>
      <button className="specimen" aria-label="Explore brain in 3D" onClick={() => visit('brain')}>
        <img src="/brain.webp" alt="Left lateral view of the human brain" />
      </button>
      <svg viewBox="0 0 600 430" aria-hidden="true">
        <path d="M358 106 L408 56 H480 M397 298 L447 266 H497 M326 345 L265 370 H140" />
        <circle cx="358" cy="106" r="4.5" />
        <circle cx="397" cy="298" r="4.5" />
        <circle cx="326" cy="345" r="4.5" />
      </svg>
      {['Cerebrum', 'Cerebellum', 'Brainstem'].map((name) => (
        <button className={'callout ' + name} key={name} onClick={() => visit(name.toLowerCase())}>
          {name}
        </button>
      ))}
      <figcaption className="plate-caption">Fig. 01 — Left lateral view</figcaption>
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
    <section className="catalog lessons">
      <div className="section-head">
        <div>
          <span className="kicker">Guided pathways</span>
          <h2>From organ to cell</h2>
        </div>
        <span className="section-note">03 pathways</span>
      </div>
      <div className="pathways">
        {paths.map((track, i) => (
          <button
            className="entry pathway"
            key={track[0]}
            onClick={() => visit('Micro/' + (track.find((id) => !visited.has(id)) || track[0]))}
          >
            <span className="number" aria-hidden="true">
              0{i + 1}
            </span>
            <span className="pathway-title">
              {['From brain to DNA', 'Inside cardiac muscle', 'From lungs to alveoli'][i]}
            </span>
            <small>
              {track.filter((id) => visited.has(id)).length} / {track.length} visited
            </small>
            <ArrowRight aria-hidden="true" />
          </button>
        ))}
      </div>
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
    <section className="catalog library">
      <div className="library-tools">
        <Input
          type="search"
          placeholder="Find a structure across the atlas"
          aria-label="Search library"
          value={query}
          onChange={(e) => type(e.target.value)}
        />
      </div>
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
        <p className="empty-note">Loading library…</p>
      ) : (
        <>
          {term && (
            <p className="result-count" role="status">
              {entries.length
                ? `${entries.length} matches${entries.length > 150 ? ' · Showing first 150' : ''}`
                : 'No matches. Try a shorter term.'}
            </p>
          )}
          {!entries.length && !term && (
            <p className="empty-note">Nothing is indexed in this section yet.</p>
          )}
          {entries.length > 0 && (
            <div className="entry-list">
              {entries.slice(0, 150).map((n) => (
                <button key={n.id} className="entry" onClick={() => visit(n.id)}>
                  <span>{n.name}</span>
                  <small>{nodes[n.parent]?.name}</small>
                  <ChevronRight aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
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
  const meta = pageMeta[page]
  return (
    <main className="pages" ref={enterContent}>
      {page === 'home' ? (
        <>
          <section className="hero">
            <div className="wrap hero-grid">
              <div className="intro">
                <div className="eyebrow">Interactive 3D atlas</div>
                <h1>
                  The human body,
                  <br />
                  <em>in three</em>
                  <br />
                  <em>dimensions.</em>
                </h1>
                <p>
                  An interactive atlas of 2,248 structures — rotate, isolate, slice and study the
                  body from whole systems down to individual cells.
                </p>
                <div className="hero-actions">
                  <button className="cta-primary" onClick={() => visit('body')}>
                    <Box aria-hidden="true" />
                    Open the 3D atlas
                    <ArrowRight aria-hidden="true" />
                  </button>
                  <button className="cta-link" onClick={() => visit('library')}>
                    Browse the library <ArrowUpRight aria-hidden="true" />
                  </button>
                </div>
              </div>
              <Plate visit={visit} />
              <div className="hero-stats">
                <div>
                  <span className="stat-num">2,248</span>
                  <span className="stat-label">Rendered structures</span>
                </div>
                <div>
                  <span className="stat-num">08</span>
                  <span className="stat-label">Body systems</span>
                </div>
                <div>
                  <span className="stat-num">03</span>
                  <span className="stat-label">Guided pathways</span>
                </div>
              </div>
            </div>
          </section>
          <div className="wrap home-body">
            {recent.length > 0 && (
              <button className="resume" onClick={() => visit(recent[0].id)}>
                Continue studying <span>{recent[0].name}</span> <ArrowRight aria-hidden="true" />
              </button>
            )}
            <section className="catalog home-systems">
              <div className="section-head">
                <div>
                  <span className="kicker">Index · Body systems</span>
                  <h2>Explore by body system</h2>
                </div>
                <button className="text-link" onClick={() => visit('library')}>
                  View library <ArrowRight aria-hidden="true" />
                </button>
              </div>
              <Systems visit={visit} />
            </section>
            <Lessons visit={visit} />
          </div>
        </>
      ) : (
        <div className="wrap reading">
          <div className="page-head">
            <div className="eyebrow">{meta.eyebrow}</div>
            <h1>{meta.title}</h1>
            <p className="page-intro">{meta.intro}</p>
          </div>
          {error && !nodes && (
            <p className="load-error" role="alert">
              Could not load anatomy data. <button onClick={() => location.reload()}>Retry</button>
            </p>
          )}
          {page === 'library' && (!error || nodes) && <Library nodes={nodes} visit={visit} />}
          {page === 'study' && (
            <>
              <div className="modes">
                {studyModes.map(([Icon, label, description, to], i) => (
                  <button key={to} className="mode-card" onClick={() => visit(to)}>
                    <span className="mode-top">
                      <span className="number" aria-hidden="true">
                        0{i + 1}
                      </span>
                      <Icon aria-hidden="true" />
                    </span>
                    <strong>{label}</strong>
                    <p>{description}</p>
                    <span className="mode-go">
                      Open <ArrowRight aria-hidden="true" />
                    </span>
                  </button>
                ))}
              </div>
              <Lessons visit={visit} />
            </>
          )}
          {page === 'learning' && (
            <div className="learning-grid">
              <div className="learning-col">
                <section className="learn-block">
                  <h2>Recently viewed</h2>
                  <div className="plain-list">
                    {!recent.length && (
                      <button className="entry" onClick={() => visit('body')}>
                        <span>Explore your first structure</span>
                        <ArrowRight aria-hidden="true" />
                      </button>
                    )}
                    {recent.map((n) => (
                      <button className="entry" key={n.id} onClick={() => visit(n.id)}>
                        <span>{n.name}</span>
                        <ChevronRight aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </section>
                <section className="learn-block">
                  <h2>Saved structures</h2>
                  {!saved.length && (
                    <p className="empty-note">Use Save on a structure to find it here.</p>
                  )}
                  <div className="plain-list">
                    {saved.map(
                      (id) =>
                        nodes?.[id] && (
                          <button key={id} className="entry" onClick={() => visit(id)}>
                            <span>{nodes[id].name}</span>
                            <ChevronRight aria-hidden="true" />
                          </button>
                        ),
                    )}
                  </div>
                </section>
              </div>
              <div className="learning-col">
                <section className="learn-block">
                  <h2>
                    My notes{' '}
                    <button onClick={() => open('My notes')}>
                      Manage notes <BookOpen aria-hidden="true" />
                    </button>
                  </h2>
                  {!notes.length && (
                    <p className="empty-note">Notes pinned to the model will appear here.</p>
                  )}
                  <div className="plain-list">
                    {notes.map((note) => (
                      <button
                        className="entry note-entry"
                        key={note.key}
                        onClick={() => writeNote(note)}
                      >
                        <span>{note.text}</span>
                        <small>{nodes?.[note.id]?.name}</small>
                        <ChevronRight aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </section>
                <section className="learn-block">
                  <h2>Quiz progress</h2>
                  <div className="quiz-record">
                    <div className="score-line">
                      <span className="score-big">
                        {record.right}
                        <small>/{record.total}</small>
                      </span>
                      <span className="score-caption">
                        Answers correct
                        <br />
                        stored on this device
                      </span>
                    </div>
                    <p>
                      {record.total
                        ? 'Practice results carry across attempts in this browser.'
                        : 'You have not checked a practice answer yet.'}
                    </p>
                    <button className="text-link" onClick={() => visit('Quiz/body')}>
                      Start a practice quiz <ArrowRight aria-hidden="true" />
                    </button>
                  </div>
                </section>
              </div>
            </div>
          )}
        </div>
      )}
      <footer className="wrap">
        <span>AnatomyLab · Educational reference</span>
        <a href="/atlas/ATTRIBUTION.md">BodyParts3D credits ↗</a>
      </footer>
    </main>
  )
}
