import { MotionConfig } from 'motion/react'
import { StrictMode } from 'react'
import { BrowserRouter } from 'react-router'
import { createRoot } from 'react-dom/client'
import { Abertura } from './app/Abertura'
import { App } from './app/App'
import { aplicarTema, temaInicial } from './shared'
import '@fontsource-variable/inter'
import './shared/styles/tokens.css'

aplicarTema(temaInicial(window.matchMedia('(prefers-color-scheme: dark)').matches))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <App />
      </BrowserRouter>
      <Abertura />
    </MotionConfig>
  </StrictMode>,
)
