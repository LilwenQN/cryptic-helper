import { useState } from 'react'
import logo from '../../assets/logo.png'
import './Thesaurus.css'
import LargeTextField from '../../components/TextField/TextField'
import { loadData, loadGloss } from '../../lib/wordnet/data'
import {
  lookupExpanded,
  lookupRanked,
  lookupStrict,
  type Candidate,
  type GraphData,
  type Gloss,
  type Group as StrictGroup,
  type Pos,
} from '../../lib/wordnet/lookup'
import { filterWordsByLetterCount, filterWordsByStartingLetter } from '../../lib/wordnet/filter'

type LookupRange = 'strict' | 'expanded' | 'ranked'

interface DisplayResult {
  pos: Pos
  category: number
  definition: string
  candidates: Candidate[]
}

let graph_data_promise: Promise<GraphData> | undefined
let gloss_data_promise: Promise<Gloss> | undefined

function get_graph_data(): Promise<GraphData> {
  if (!graph_data_promise) {
    graph_data_promise = loadData().catch((error: unknown) => {
      graph_data_promise = undefined
      throw error
    })
  }
  return graph_data_promise
}

function get_gloss_data(): Promise<Gloss> {
  if (!gloss_data_promise) {
    gloss_data_promise = loadGloss().catch((error: unknown) => {
      gloss_data_promise = undefined
      throw error
    })
  }
  return gloss_data_promise
}

function strict_results(groups: StrictGroup[]): DisplayResult[] {
  return groups.map((group) => ({
    pos: group.pos,
    category: group.category,
    definition: group.definition,
    candidates: group.synonyms.map((word) => ({
      word,
      score: 1,
      kind: 'synonym',
      via: 'synset',
      synset: group.synset,
    })),
  }))
}

const pos_labels: Record<Pos, string> = {
  n: 'Noun',
  v: 'Verb',
  a: 'Adjective',
  r: 'Adverb',
}

function candidate_colour(score: number): { backgroundColor: string; color: string } {
  const strength = Math.max(0, Math.min(1, score))
  const closest = [165, 73, 22]
  const furthest = [246, 223, 211]
  const channels = closest.map((channel, index) =>
    Math.round(channel * strength + furthest[index] * (1 - strength)),
  )
  const backgroundColor = `#${channels.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`
  const luminance = channels
    .map((channel) => {
      const value = channel / 255
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
    })
    .reduce((total, channel, index) => total + channel * [0.2126, 0.7152, 0.0722][index], 0)
  const whiteContrast = 1.05 / (luminance + 0.05)
  const darkContrast = (luminance + 0.05) / 0.05

  return { backgroundColor, color: whiteContrast > darkContrast ? '#ffffff' : '#26160f' }
}

function Thesaurus_v2() {
  const [search_contents, set_search_contents] = useState('')
  const [number_of_letters, set_number_of_letters] = useState(0)
  const [starting_letter, set_starting_letter] = useState('')
  const [submitted_search, set_submitted_search] = useState('')
  const [submitted_number, set_submitted_number] = useState(0)
  const [submitted_starting_letter, set_submitted_starting_letter] = useState('')
  const [lookup_range, set_lookup_range] = useState<LookupRange>('strict')
  const [results, set_results] = useState<DisplayResult[] | null>(null)
  const [is_loading, set_is_loading] = useState(false)
  const [lookup_error, set_lookup_error] = useState<string | null>(null)

  const handle_int_input = (value: string) => {
    if (value === '') {
      set_number_of_letters(0)
    } else if (/^\d+$/.test(value)) {
      set_number_of_letters(parseInt(value, 10))
    }
  }

  const handle_starting_letter_input = (value: string) => {
    if (value === '') {
      set_starting_letter('')
    } else if (/^[a-z]$/i.test(value)) {
      set_starting_letter(value.toLowerCase())
    }
  }

  const handle_range_change = (value: string) => {
    if (value === 'strict' || value === 'expanded' || value === 'ranked') {
      set_lookup_range(value)
    }
  }

  const search = async () => {
    const query = search_contents.trim()
    const selected_range = lookup_range
    set_submitted_search(query)
    set_submitted_number(number_of_letters)
    set_submitted_starting_letter(starting_letter)
    set_results(null)
    set_lookup_error(null)

    if (!query) {
      set_lookup_error('Enter a word or phrase to search.')
      return
    }

    set_is_loading(true)
    try {
      const data = await get_graph_data()
      let found: DisplayResult[]

      if (selected_range === 'strict') {
        found = strict_results(lookupStrict(data, query))
      } else if (selected_range === 'expanded') {
        found = lookupExpanded(data, query).map((result) => ({
          pos: result.pos,
          category: result.category,
          definition: result.definition,
          candidates: result.candidates,
        }))
      } else {
        const gloss = await get_gloss_data()
        found = lookupRanked({ ...data, gloss }, query).map((result) => ({
          pos: result.pos,
          category: result.category,
          definition: result.definition,
          candidates: result.candidates,
        }))
      }

      set_results(found)
    } catch (error) {
      set_lookup_error(error instanceof Error ? error.message : 'An unexpected error occurred during lookup.')
    } finally {
      set_is_loading(false)
    }
  }

  const displayed_results = results?.map((result) => ({
    ...result,
    candidates: filterWordsByStartingLetter(
      filterWordsByLetterCount(result.candidates, submitted_number),
      submitted_starting_letter,
    )
      .sort((a, b) => b.score - a.score),
  })).filter((result) => result.candidates.length > 0)

  return (
    <section id="center">
      <div className="hero">
        <h1>
          <img src={logo} width="170" height="170" alt="logo" />
          Thesaurus+
        </h1>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void search()
        }}
      >
        <div className="search-row">
          <LargeTextField
            placeholder="Search for a word or phrase..."
            onChange={(event) => set_search_contents(event.target.value)}
            value={search_contents}
          />
          <button
            type="submit"
            className="search-btn"
            disabled={is_loading}
          >
            {is_loading ? 'Searching...' : 'Search'}
          </button>
        </div>
        <div className="lookup-range-row">
          <label>
            Lookup range:
            <select
              className="lookup-range-select"
              value={lookup_range}
              onChange={(event) => handle_range_change(event.target.value)}
              disabled={is_loading}
            >
              <option value="strict">Narrow (strict synonyms)</option>
              <option value="expanded">Medium</option>
              <option value="ranked">Wide</option>
            </select>
          </label>
          <label>
            No. letters:
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              className="number-of-letters-input"
              value={number_of_letters > 0 ? number_of_letters : ''}
              onChange={(event) => handle_int_input(event.target.value)}
            />
          </label>
          <label>
            Starting letter:
            <input
              type="text"
              maxLength={1}
              pattern="[A-Za-z]"
              className="number-of-letters-input"
              value={starting_letter}
              onChange={(event) => handle_starting_letter_input(event.target.value)}
            />
          </label>
        </div>
      </form>
      {is_loading && <p role="status">Loading WordNet data...</p>}
      {lookup_error && <p className="lookup-error" role="alert">{lookup_error}</p>}
      {displayed_results && !lookup_error && (
        <section className="lookup-results" aria-label="Lookup results">
          <h2>Results for "{submitted_search}"</h2>
          {displayed_results.length === 0 ? (
            <p>
              {results?.length === 0
                ? 'No results found.'
                : `No synonyms found${submitted_number > 0 ? ` with ${submitted_number} letters` : ''}${submitted_starting_letter ? ` starting with "${submitted_starting_letter}"` : ''}.`}
            </p>
          ) : (
            displayed_results.map((result, index) => (
              <article className="lookup-result" key={`${result.pos}-${result.category}-${index}`}>
                <h3>{pos_labels[result.pos]}: {result.definition}</h3>
                <ul>
                  {result.candidates.map((candidate) => (
                    <li
                      key={`${candidate.word}-${candidate.synset}`}
                      style={candidate_colour(candidate.score)}
                    >
                      {candidate.word}
                    </li>
                  ))}
                </ul>
              </article>
            ))
          )}
        </section>
      )}
    </section>
  )
}

export default Thesaurus_v2
