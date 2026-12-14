import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '../ui/theme.css'
import './sidepanel.css'
import App from './App'

const root = document.getElementById('root')!
createRoot(root).render(<App />)
