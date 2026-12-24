import { useState } from 'react'
import RandomWordGenerator from '../features/random-word-generator/RandomWordGenerator'
import Thesaurus from '../features/thesaurus/Thesaurus'

function App() {
  const [active_page, set_active_page] = useState<'thesaurus' | 'random-word'>('thesaurus')

  return (
    <div className="app-shell">
      <div className="app-page">
        {active_page === 'thesaurus' ? <Thesaurus /> : <RandomWordGenerator />}
      </div>
      <nav className="bottom-nav" aria-label="Main navigation">
        <button
          className="bottom-nav__item"
          type="button"
          aria-current={active_page === 'thesaurus' ? 'page' : undefined}
          onClick={() => set_active_page('thesaurus')}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
            <path
              d="M5 3.75h11.5A2.5 2.5 0 0 1 19 6.25v14H7.5A2.5 2.5 0 0 1 5 17.75v-14ZM5 17.75a2.5 2.5 0 0 1 2.5-2.5H19M9 8h6m-6 3h6"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>Thesaurus</span>
        </button>
        <button
          className="bottom-nav__item"
          type="button"
          aria-current={active_page === 'random-word' ? 'page' : undefined}
          onClick={() => set_active_page('random-word')}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
            <path
              d="M16 3h5v5m0-5-6.5 6.5a5 5 0 0 1-7.07 0L3 6.07M16 21h5v-5m0 5-6.5-6.5a5 5 0 0 0-7.07 0L3 17.93"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>Random word</span>
        </button>
      </nav>
    </div>
  )
}

export default App
