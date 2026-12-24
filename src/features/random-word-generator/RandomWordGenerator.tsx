import { useState } from 'react'
import getRandomWord from '../../lib/random-word/random-word'
import './RandomWordGenerator.css'

function RandomWordGenerator() {
  const [word, set_word] = useState('')
  const [error, set_error] = useState('')
  const [is_generating, set_is_generating] = useState(false)

  const generate_word = async () => {
    set_is_generating(true)
    set_error('')

    try {
      set_word(await getRandomWord())
    } catch (generation_error) {
      set_word('')
      set_error(
        generation_error instanceof Error
          ? generation_error.message
          : 'Unable to generate a random word.',
      )
    } finally {
      set_is_generating(false)
    }
  }

  return (
    <main className="random-word-generator">
      <button
        className="random-word-generator__button"
        type="button"
        onClick={generate_word}
        disabled={is_generating}
        aria-busy={is_generating}
      >
        <svg
          aria-hidden="true"
          className="random-word-generator__icon"
          viewBox="0 0 24 24"
          fill="none"
        >
          <path
            d="M17 3h4v4M21 3l-5.5 5.5M7 7H5a3 3 0 0 0 0 6h2m10 0h2v-2m-2 2 4 4m-4-4-3 3M7 13h2a3 3 0 0 0 2.1-.9l2.8-2.8"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M17 17h4v4m0-4-4-4"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        Generate a Random Word
      </button>
      {word && <p className="random-word-generator__word" aria-live="polite">{word}</p>}
      {error && <p className="random-word-generator__error" role="alert">{error}</p>}
    </main>
  )
}

export default RandomWordGenerator