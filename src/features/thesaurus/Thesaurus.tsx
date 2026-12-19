import { useState } from 'react'
import logo from '../../assets/logo.png'
import './Thesaurus.css'
import LargeTextField from '../../components/TextField/TextField'
import { lookup, type Data, type Pos } from '../../lib/wordnet/lookup'
import { filterByLetterCount } from '../../lib/wordnet/filter'

let wordnet_data_promise: Promise<Data> | undefined

async function fetch_wordnet_file<T>(filename: string): Promise<T> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${filename}`)
  if (!response.ok) {
    throw new Error(`Failed to load ${filename}: ${response.status} ${response.statusText}`)
  }
  return response.json() as Promise<T>
}

function load_wordnet_data(): Promise<Data> {
  if (!wordnet_data_promise) {
    wordnet_data_promise = Promise.all([
      fetch_wordnet_file<Data['synsets']>('synsets.json'),
      fetch_wordnet_file<Data['index']>('index.json'),
      fetch_wordnet_file<Data['exc']>('exc.json'),
    ])
      .then(([synsets, index, exc]) => ({ synsets, index, exc }))
      .catch((error: unknown) => {
        wordnet_data_promise = undefined
        throw error
      })
  }
  return wordnet_data_promise
}

const pos_labels: Record<Pos, string> = {
  n: 'Noun',
  v: 'Verb',
  a: 'Adjective',
  r: 'Adverb',
}

function Thesaurus() {
  const [search_contents, set_search_contents] = useState<string>("")
  const [number_of_letters, set_number_of_letters] = useState<number>(0)
  const [submitted_search, set_submitted_search] = useState<string>("")
  const [submitted_number, set_submitted_number] = useState<number>(0)
  const [results, set_results] = useState<ReturnType<typeof lookup> | null>(null)
  const [is_loading, set_is_loading] = useState(false)
  const [lookup_error, set_lookup_error] = useState<string | null>(null)

  const handle_int_input = (value: string, change_func: (n: number) => void) => {
    if (value === "") {
      change_func(0);
    } else if (/^\d+$/.test(value)) {
      change_func(parseInt(value, 10));
    }
  };

  const search = async () => {
    const query = search_contents.trim()
    set_submitted_search(query)
    set_submitted_number(number_of_letters)
    set_results(null)
    set_lookup_error(null)

    if (!query) {
      set_lookup_error('Enter a word or phrase to search.')
      return
    }

    set_is_loading(true)
    try {
      const data = await load_wordnet_data()
      set_results(lookup(data, query))
    } catch (error) {
      set_lookup_error(error instanceof Error ? error.message : 'An unexpected error occurred during lookup.')
    } finally {
      set_is_loading(false)
    }
  }

  const displayed_results = results === null
    ? null
    : filterByLetterCount(results, submitted_number)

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
            onClick={search}
            disabled={is_loading}
          >
            {is_loading ? 'Searching...' : 'Search'}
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
        {is_loading && <p role="status">Loading WordNet data...</p>}
        {lookup_error && <p className="lookup-error" role="alert">{lookup_error}</p>}
        {displayed_results && !lookup_error && (
          <section className="lookup-results" aria-label="Lookup results">
            <h2>Results for "{submitted_search}"</h2>
            {displayed_results.length === 0 ? (
              <p>
                {results?.length === 0
                  ? 'No results found.'
                  : `No synonyms found${submitted_number > 0 ? ` with ${submitted_number} letters` : ''}.`}
              </p>
            ) : (
              displayed_results.map((group, index) => (
                <article className="lookup-result" key={`${group.pos}-${group.category}-${index}`}>
                  <h3>{pos_labels[group.pos]}: {group.definition}</h3>
                  <ul>
                    {group.synonyms.map((synonym) => <li key={synonym}>{synonym}</li>)}
                  </ul>
                </article>
              ))
            )}
          </section>
        )}
      </section>
    </>
  )
}

export default Thesaurus
