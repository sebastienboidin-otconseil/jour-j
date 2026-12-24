import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import '../styles.css'
import './demo.css'
import { poserLogos } from '../moteur/clubs'
import Demo from './Barre'
const L = import.meta.glob<string>('../../public/clubs/*.webp', { eager: true, query: '?inline', import: 'default' })
poserLogos(Object.fromEntries(Object.entries(L).map(([k, u]) => [k.split('/').pop()!.replace('.webp', ''), u])))
createRoot(document.getElementById('root')!).render(<MemoryRouter><Demo /></MemoryRouter>)
