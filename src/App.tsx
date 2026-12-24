import { lazy, Suspense, useEffect } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { NOM } from './config'
import { LOGO } from './lib/logo'
import { Attente, CompteProvider, Html, Toast, useCompte } from './lib/ui'
import Accueil from './pages/Accueil'
import { Connexion, NouveauMotDePasse } from './pages/Connexion'
const Club = lazy(() => import('./pages/Club')), Participant = lazy(() => import('./pages/Participant')), Equipe = lazy(() => import('./pages/Equipe'))
const Tournoi = lazy(() => import('./pages/Tournoi')), Creation = lazy(() => import('./pages/Creation')), Direct = lazy(() => import('./pages/Direct'))
const Invitation = lazy(() => import('./pages/Invitation')), Guide = lazy(() => import('./pages/Guide')), Legal = lazy(() => import('./pages/Legal')), MonCompte = lazy(() => import('./pages/MonCompte')), Live = lazy(() => import('./pages/Live'))

function Tete() {
  const { pathname: p } = useLocation(), { session } = useCompte()
  const club = /^\/(club|tournoi|equipe|engager|guide|engagement|invitation)/.test(p), part = /^\/(participant|direct)/.test(p)
  return <header><div className="w"><Link className="logo" to="/" aria-label={`${NOM}, accueil`}><Html as="span" h={LOGO} /><span className="nm">JOUR<i>J</i></span></Link>
    <nav aria-label="Menu"><NavLink to="/" end>Accueil</NavLink><Link to="/club" className="es p1" aria-current={club ? 'page' : undefined}>Espace club</Link><Link to="/participant" className="es" aria-current={part ? 'page' : undefined}>Espace participant</Link>{session && <NavLink to="/compte" className="es">Compte</NavLink>}</nav></div></header>
}
/** Demande la connexion, puis revient exactement où l'on était. */
export function Prive({ children }: { children: React.ReactNode }) {
  const { session, pret } = useCompte(), l = useLocation()
  if (!pret) return <Attente />
  return session ? children : <Connexion espace={l.pathname.startsWith('/participant') ? 'participant' : 'club'} />
}
export default function App() {
  const { pathname } = useLocation()
  useEffect(() => { scrollTo(0, 0) }, [pathname])
  if (/^\/live(\/|$)/.test(pathname)) return <CompteProvider><Suspense fallback={<Attente />}><Routes><Route path="/live/*" element={<Live />} /></Routes></Suspense><Toast /></CompteProvider>
  return <CompteProvider><Tete /><main><div className="w" id="app"><Suspense fallback={<Attente />}><Routes>
    <Route path="/" element={<Accueil />} />
    <Route path="/engager" element={<Accueil seul />} />
    <Route path="/club" element={<Prive><Club /></Prive>} />
    <Route path="/club/:id" element={<Prive><Club /></Prive>} />
    <Route path="/club/:id/nouveau-tournoi" element={<Prive><Creation /></Prive>} />
    <Route path="/tournoi/:id" element={<Prive><Tournoi /></Prive>} />
    <Route path="/tournoi/:id/regles" element={<Prive><Creation /></Prive>} />
    <Route path="/equipe/:id" element={<Prive><Equipe /></Prive>} />
    <Route path="/participant" element={<Prive><Participant /></Prive>} />
    <Route path="/direct" element={<Direct />} />
    <Route path="/direct/:id" element={<Direct />} />
    <Route path="/invitation/:jeton" element={<Invitation type="club" />} />
    <Route path="/engagement/:jeton" element={<Invitation type="tournoi" />} />
    <Route path="/mot-de-passe" element={<NouveauMotDePasse />} />
    <Route path="/compte" element={<Prive><MonCompte /></Prive>} />
    <Route path="/guide" element={<Guide />} />
    <Route path="/legal/:page" element={<Legal />} />
    <Route path="*" element={<div className="st"><h1>Page introuvable</h1><p>Cette adresse ne mène nulle part.</p><Link className="b" to="/">Revenir à l’accueil</Link></div>} />
  </Routes></Suspense></div></main>
    <footer className="pied"><div className="w row"><Link to="/guide">Guide et tarifs</Link><Link to="/legal/mentions">Mentions légales</Link><Link to="/legal/confidentialite">Confidentialité</Link><Link to="/legal/cgv">Conditions</Link></div></footer><Toast /></CompteProvider>
}
