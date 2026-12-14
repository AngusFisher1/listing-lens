import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '../ui/theme.css'
import './options.css'
import Options from './Options'

const root = document.getElementById('root')!
createRoot(root).render(<Options />)
