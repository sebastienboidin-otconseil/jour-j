import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, Route, Routes, useNavigate } from 'react-router-dom'
import { TOD } from '../moteur/moteur'
import { rpc, type Fiche } from '../lib/api'
import { NOM } from '../config'
import { LOGO } from '../lib/logo'
import { Attente, Ecusson, Html, dates, useCharge, useCompte } from '../lib/ui'
import { DirectBase } from '../lib/base'
import { Un } from './Direct'
import Participant from './Participant'
import MonCompte from './MonCompte'
import { Connexion } from './Connexion'

const DEMO = import.meta.env.MODE === 'demo'
/** L'appli de poche : suivre un tournoi, ou ouvrir son espace participant. Installable depuis le navigateur. */
export default function Live() {
  const { session, pret } = useCompte(), prive = (x: ReactNode) => !pret ? <Attente /> : session ? x : <Connexion espace="participant" />
  return <DirectBase.Provider value="/live"><div className="app"><header className="apt"><Link to="/live" aria-label={`${NOM}, tournois en cours`} className="logo"><Html as="span" h={LOGO} /><span className="nm">JOUR<i>J</i></span></Link></header>
    <main className="apm"><Routes>
      <Route index element={<Accueil />} />
      <Route path="scanner" element={<Scanner />} />
      <Route path="moi" element={prive(<><Participant /><p style={{ marginTop: 36 }}><Link to="/live/compte">Mon compte et déconnexion</Link></p></>)} />
      <Route path="compte" element={prive(<MonCompte />)} />
      <Route path=":id" element={<Un />} />
    </Routes></main>
    <nav className="apn" aria-label="Menu de l’appli"><NavLink to="/live" end>En cours</NavLink><NavLink to="/live/scanner">Scanner</NavLink><NavLink to="/live/moi">Mon espace</NavLink></nav></div></DirectBase.Provider>
}
const Carte = ({ t, mot }: { t: Fiche; mot: string }) => <Link className="apc" to={'/live/' + t.id}><Ecusson nom={t.organisateur} logo={t.logo} z={62} /><span><b>{t.nom}</b><span>{t.cat}, {t.debut <= TOD && t.fin >= TOD ? t.lieu || t.organisateur : dates(t)}</span><strong>{mot}</strong></span></Link>
function Accueil() {
  const { data, err, recharger } = useCharge(() => rpc<Fiche[]>('tournois_publics'), [])
  useEffect(() => { const f = () => { if (!document.hidden) recharger() }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f) }, [recharger])
  const D = (data ?? []).filter((t) => t.direct), L = D.filter((t) => t.debut <= TOD && t.fin >= TOD), P = D.filter((t) => t.debut > TOD).slice(0, 2), F = D.filter((t) => t.fin < TOD).reverse().slice(0, 2)
  return <><h1>En ce moment</h1>
    {!data ? <Attente err={err} /> : L.length ? <div className="apl">{L.map((t) => <Carte key={t.id} t={t} mot="Suivre en direct" />)}</div> : <p className="pan">Aucun tournoi en cours aujourd’hui.</p>}
    <Link className="aps" to="/live/scanner"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M4 15V4h11M33 4h11v11M44 33v11H33M15 44H4V33" /><path d="M13 13h8v8h-8zM27 13h8v8h-8zM13 27h8v8h-8zM27 27h3v3h-3zM32 32h3v3h-3z" /></svg><span><b>Scanner le QR code</b><span>Il est affiché à la patinoire</span></span></Link>
    {data && !L.length && P.length > 0 && <section className="st"><h2>Bientôt</h2><div className="apl">{P.map((t) => <Carte key={t.id} t={t} mot="Voir le programme" />)}</div></section>}
    {data && !L.length && F.length > 0 && <section className="st"><h2>Terminés</h2><div className="apl">{F.map((t) => <Carte key={t.id} t={t} mot="Voir les résultats" />)}</div></section>}
    <Installer /></>
}
/** Accepte un lien de tournoi ou d'invitation de ce site, rien d'autre. */
export function cible(texte: string, origine = location.origin): string | null {
  let u: URL; try { u = new URL(texte.trim()) } catch { return null }
  if (u.origin !== origine) return null
  const m = u.pathname.match(/^\/(direct|live|invitation|engagement)\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/?$/i)
  return m ? (m[1] === 'direct' ? '/live/' : `/${m[1]}/`) + m[2] : null
}
type Lecteur = (v: HTMLVideoElement) => Promise<string | null>
const lecteur = async (): Promise<Lecteur> => {
  const B = (window as unknown as { BarcodeDetector?: { new(o: object): { detect(v: HTMLVideoElement): Promise<{ rawValue: string }[]> }; getSupportedFormats(): Promise<string[]> } }).BarcodeDetector
  try { if (B && (await B.getSupportedFormats()).includes('qr_code')) { const d = new B({ formats: ['qr_code'] }); return async (v) => (await d.detect(v))[0]?.rawValue ?? null } } catch { /* lecteur du téléphone absent */ }
  const { default: jsQR } = await import('jsqr'), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true })!
  return async (v) => { const k = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight)); c.width = v.videoWidth * k; c.height = v.videoHeight * k; if (!c.width) return null; x.drawImage(v, 0, 0, c.width, c.height); return jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height)?.data ?? null }
}
function Scanner() {
  const v = useRef<HTMLVideoElement>(null), nav = useNavigate(), [err, setErr] = useState(''), [mot, setMot] = useState(''), [essai, setEssai] = useState(0), { data } = useCharge(() => DEMO ? rpc<Fiche[]>('tournois_publics') : Promise.resolve([]), [])
  useEffect(() => {
    if (DEMO) return
    let fini = false, flux: MediaStream | null = null, t = 0; setErr('')
    const ouvrir = async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setErr('Ce navigateur ne donne pas accès à l’appareil photo.')
      try { flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }) } catch (e) { return setErr((e as Error).name === 'NotAllowedError' ? 'L’accès à l’appareil photo est refusé. Autorisez-le dans les réglages du navigateur, puis réessayez.' : 'L’appareil photo n’est pas disponible.') }
      const x = v.current; if (fini || !x) return flux.getTracks().forEach((k) => k.stop())
      x.srcObject = flux; await x.play().catch(() => {}); const lire = await lecteur()
      const tour = async () => { if (fini) return; try { const r = await lire(x); if (fini) return; if (r) { const c = cible(r); if (c) return nav(c, { replace: true }); setMot(`Ce QR code ne vient pas de ${NOM}.`) } } catch { /* image suivante */ } t = window.setTimeout(tour, 200) }
      tour()
    }
    ouvrir(); return () => { fini = true; clearTimeout(t); flux?.getTracks().forEach((k) => k.stop()) }
  }, [nav, essai])
  const d = data?.find((t) => t.direct && t.debut <= TOD && t.fin >= TOD)
  return <><h1>Scanner</h1><p>Visez le QR code affiché à la patinoire. Le tournoi s’ouvre tout seul.</p>
    {DEMO ? <div className="apv dm"><p>L’appareil photo s’ouvre ici dans la vraie appli.</p>{d && <button className="b y" onClick={() => nav('/live/' + d.id)}>Simuler un scan</button>}</div> : err ? <div className="pan st"><p role="alert">{err}</p><div className="row"><button className="b" onClick={() => setEssai(essai + 1)}>Réessayer</button><Link className="b o" to="/live">Voir les tournois en cours</Link></div></div> : <div className="apv"><video ref={v} muted playsInline aria-label="Image de l’appareil photo" /></div>}
    {mot && !err && <p role="status" className="ko">{mot}</p>}</>
}
// ---------- Installation sur l'écran d'accueil ----------
type Invite = Event & { prompt(): Promise<void> }
let invite: Invite | null = null
const ecoute = new Set<() => void>()
if (!DEMO) addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invite = e as Invite; ecoute.forEach((f) => f()) })
function Installer() {
  const [, voir] = useState(0), ios = /iPhone|iPad|iPod/.test(navigator.userAgent), pose = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone
  useEffect(() => { const f = () => voir((n) => n + 1); ecoute.add(f); return () => { ecoute.delete(f) } }, [])
  if (DEMO || pose || (!invite && !ios)) return null
  return <section className="pan st" style={{ gap: 10 }}><h3>Garder l’appli sous la main</h3>{invite ? <div><button className="b" onClick={async () => { await invite?.prompt(); invite = null; voir((n) => n + 1) }}>Installer l’appli</button></div> : <p>Dans Safari, touchez Partager, puis « Sur l’écran d’accueil ».</p>}</section>
}
