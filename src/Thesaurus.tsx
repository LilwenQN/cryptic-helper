import { useState } from 'react'
import logo from './assets/logo.png'
import './Thesaurus.css'

function Thesaurus() {
  const [count, setCount] = useState(0)

  return (
    <>
      <section id="center">
        <div className="hero">
            <h1>
                <img src={logo} width="170" height="179" alt="logo"/>
                Thesaurus +
            </h1>
        </div>
        <div>
          <h1>Get started</h1>
          <p>
            Edit <code>src/App.tsx</code> and save to test <code>HMR</code>
          </p>
        </div>
        <button
          type="button"
          className="counter"
          onClick={() => setCount((count) => count + 1)}
        >
          Count is {count}
        </button>
      </section>
    </>
  )
}

export default Thesaurus
