import { useState } from 'react'
import logo from './assets/logo.png'
import './Thesaurus.css'
import LargeTextField from './components/TextField'

function Thesaurus() {
  const [search_contents, set_search_contents] = useState<string>("")
  const [number_of_letters, set_number_of_letters] = useState<number>(0)
  const [submitted_search, set_submitted_search] = useState<string>("")
  const [submitted_number, set_submitted_number] = useState<number>(0)

  const handle_int_input = (value: string, change_func: (n: number) => void) => {
    if (value === "") {
      change_func(0);
    } else if (/^\d+$/.test(value)) {
      change_func(parseInt(value, 10));
    }
  };

  const search = (search_contents: string, number_of_letters: number) => {
    set_submitted_search(search_contents)
    set_submitted_number(number_of_letters)
  }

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
            onClick={() => {
              search(search_contents, number_of_letters)
            }}
          >
            Search
          </button>
        </div>
        <div>
          <label>
            No. letters:
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              className="number-of-letters-input"
              value={number_of_letters > 0 ? number_of_letters : ""}
              onChange={(event) => handle_int_input(event.target.value, set_number_of_letters)}
            />
          </label>
        </div>

        {/* -- TESTING -- */}
        <div>
          <p>Search: {submitted_search}</p>
          <p>No. letters: {submitted_number}</p>
        </div>
      </section>
    </>
  )
}

export default Thesaurus
