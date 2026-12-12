import { useState } from 'react'
import logo from './assets/logo.png'
import './Thesaurus.css'
import LargeTextField from './components/TextField'

function Thesaurus() {
  const [search_contents, set_search_contents] = useState<string>("")

  return (
    <>
      <section id="center">
        <div className="hero">
            <h1>
                <img src={logo} width="170" height="170" alt="logo"/>
                Thesaurus +
            </h1>
        </div>
        <div className="search-row">
          <LargeTextField 
            placeholder='Search for a word or phrase...'
            onChange={(event) => set_search_contents(event.target.value)}
            value={search_contents}
          />
          <button
            type="button"
            className="search-btn"
          >
            Search
          </button>
        </div>
      </section>
    </>
  )
}

export default Thesaurus
