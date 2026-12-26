import { useRef, useState, type KeyboardEvent } from 'react'
import { DecodeTab } from './DecodeTab'
import { EncodeTab } from './EncodeTab'
import { ThemeToggle } from './ThemeToggle'

const TABS = [
  { id: 'encode', name: 'Encode', Panel: EncodeTab },
  { id: 'decode', name: 'Decode', Panel: DecodeTab },
]

export function App() {
  const [selected, setSelected] = useState('encode')
  const tabList = useRef<HTMLDivElement>(null)

  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    const next = TABS.findIndex((tab) => tab.id !== selected) // with two tabs, either arrow goes to the other
    setSelected(TABS[next].id)
    tabList.current?.querySelectorAll('button')[next].focus()
  }

  return (
    <>
      <header className="masthead">
        <div>
          <h1>PGN Storage</h1>
          <p>Stores text in the moves of legal chess games, entirely in your browser.</p>
        </div>
        <ThemeToggle />
        <div
          className="tabs"
          role="tablist"
          aria-label="Direction"
          ref={tabList}
          onKeyDown={onKeyDown}
        >
          {TABS.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`${id}-tab`}
              aria-controls={`${id}-panel`}
              aria-selected={id === selected}
              tabIndex={id === selected ? 0 : -1}
              onClick={() => setSelected(id)}
            >
              {name}
            </button>
          ))}
        </div>
      </header>
      <main>
        {/* Both panels stay mounted, so each keeps its text and its place in the replay. */}
        {TABS.map(({ id, Panel }) => (
          <section
            key={id}
            role="tabpanel"
            id={`${id}-panel`}
            aria-labelledby={`${id}-tab`}
            hidden={id !== selected}
          >
            <Panel active={id === selected} />
          </section>
        ))}
      </main>
    </>
  )
}
