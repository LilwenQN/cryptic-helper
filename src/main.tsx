import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import Thesaurus from './Thesaurus.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Thesaurus />
  </StrictMode>,
)
