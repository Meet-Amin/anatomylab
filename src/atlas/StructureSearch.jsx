import React, { useState } from 'react'
import { ArrowUpRight, Search, SearchX } from 'lucide-react'
import { Input } from '../ui/primitives'

const shortcuts = [
  ['brain', 'nervous'],
  ['heart', 'circulatory'],
  ['lungs', 'respiratory'],
  ['skull', 'skeletal'],
]

export default function StructureSearch({ nodes, go, library, error }) {
  const [query, setQuery] = useState('')
  const term = query.trim().toLowerCase()
  const results = Object.values(nodes || {}).filter((n) =>
    term ? n.name.toLowerCase().includes(term) : !n.component && !/^F(J|MA)\d/.test(n.id),
  )
  if (term) {
    // Favor exact and prefix matches over parts that happen to contain the term.
    const rank = (name) => (name === term ? 0 : name.startsWith(term) ? 1 : 2)
    results.sort((a, b) => rank(a.name.toLowerCase()) - rank(b.name.toLowerCase()))
  }

  function navigate(e) {
    if (e.nativeEvent.isComposing || !results.length) return
    const input = e.currentTarget.querySelector('input')
    if (e.key === 'Enter' && e.target === input) go(results[0].id)
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const items = [input, ...e.currentTarget.querySelectorAll('.scroll-list button')]
    const index = items.indexOf(e.target)
    const step = e.key === 'ArrowDown' ? 1 : -1
    items[(Math.max(0, index) + step + items.length) % items.length].focus()
  }

  return (
    <div className="structure-search" onKeyDown={navigate}>
      <div className="search-field">
        <Search />
        <Input
          aria-label="Search anatomy"
          placeholder="Search regions, organs or structures…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {!term && !library && nodes && (
        <div className="shortcuts">
          {shortcuts.map(([id, image]) => (
            <button key={id} onClick={() => go(id)}>
              <img src={`/atlas/${image}.png`} alt="" />
              {nodes[id].name}
            </button>
          ))}
        </div>
      )}
      <p role="status">
        {term
          ? `${results.length > 150 ? 'Top 150 of ' : ''}${results.length} ${results.length === 1 ? 'match' : 'matches'}`
          : 'Regions and structures'}
        <small>↑ ↓ Navigate　↵ Open</small>
      </p>
      <div className="scroll-list" key={term}>
        {!results.length && (
          <div className="empty-search">
            <SearchX />
            {error
              ? 'Anatomy data unavailable.'
              : nodes
                ? 'Try a shorter name, like “lung” or “lobe”.'
                : 'Loading anatomy…'}
          </div>
        )}
        {results.slice(0, 150).map((n) => (
          <button className="row" key={n.id} onClick={() => go(n.id)}>
            {n.name}
            <small>{nodes[n.parent]?.name}</small>
            <ArrowUpRight />
          </button>
        ))}
      </div>
    </div>
  )
}
