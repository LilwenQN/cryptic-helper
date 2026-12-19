import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import Thesaurus from '../features/thesaurus/Thesaurus'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Thesaurus />
  </StrictMode>,
)
