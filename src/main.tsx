import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { applySettings } from './settings'

applySettings()
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applySettings())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
