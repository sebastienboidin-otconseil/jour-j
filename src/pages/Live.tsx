import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, Route, Routes, useNavigate, useSearchParams } from 'react-router-dom'
import { at, field, hh, pl, plus, short, team, TOD, type Match } from '../moteur/moteur'
import { rpc, type DirectPublic, type Fiche } from '../lib/api'
import { NOM } from '../config'
import { LOGO } from '../lib/logo'
import { monter } from '../lib/tournoi'
import { Attente, Ecusson, Html, Maj, dates, useCharge, useCompte } from '../lib/ui'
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
    <nav className="apn" aria-label="Menu de l’appli"><NavLink to="/live" end>Matchs</NavLink><NavLink to="/live/scanner">Scanner</NavLink><NavLink to="/live/moi">Mon espace</NavLink></nav></div></DirectBase.Provider>
}
const Carte = ({ t, mot }: { t: Fiche; mot: string }) => <Link className="apc" to={'/live/' + t.id}><Ecusson nom={t.organisateur} logo={t.logo} z={62} /><span><b>{t.nom}</b><span>{t.cat}, {t.debut <= TOD && t.fin >= TOD ? t.lieu || t.organisateur : dates(t)}</span><strong>{mot}</strong></span></Link>
const jours = (t: Fiche) => { const L: string[] = []; for (let d = t.debut; d <= t.fin; d = plus(d, 1)) L.push(d); return L }
const mots = (d: string) => { const x = new Date(d + 'T12:00'), f = (o: Intl.DateTimeFormatOptions) => x.toLocaleDateString('fr-FR', o).replace('.', ''); return { j: f({ weekday: 'short' }), n: x.getDate(), m: f({ month: 'short' }), long: Maj(f({ weekday: 'long', day: 'numeric', month: 'long' })) } }
/** Les matchs d'un tournoi pour un jour donné, lus dans le programme publié. */
function MatchsDuJour({ t, jour }: { t: Fiche; jour: string }) {
  const { data: d, err } = useCharge(() => rpc<DirectPublic | null>('direct_public', { p_id: t.id }), [t.id])
  const L = useMemo(() => d?.publie && d.fige ? monter(d, d.fige, d.matchs ?? [], d.chrono, d.retard ?? 0) : null, [d])
  if (!L) return d ? null : <Attente err={err} />
  const M = L.ms.filter((m) => plus(t.debut, Math.floor(m.t / 1440)) === jour).sort((a, b) => a.t - b.t || a.f - b.f), nom = (m: Match, k: 'h' | 'a') => { const n = short(L, m, k); return team(L, m, k) == null ? <span className="sub">{n}</span> : <span className="apq"><Ecusson nom={n} logo={d?.logos?.[n]} z={28} /><b>{n}</b></span> }
  return M.length ? <ul className="apx">{M.map((m, i) => <li key={i}><b className="num">{hh(at(L, m))}</b><div>{nom(m, 'h')}{nom(m, 'a')}</div>{L.c.zn.length > 1 && <span className="sub">{field(L.c, m.f)}</span>}</li>)}</ul> : <p className="sub">Aucun match ce jour-là.</p>
}
function Accueil() {
  const { data, err, recharger } = useCharge(() => rpc<Fiche[]>('tournois_publics'), []), [q, setQ] = useSearchParams()
  useEffect(() => { const f = () => { if (!document.hidden) recharger() }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f) }, [recharger])
  const D = (data ?? []).filter((t) => t.direct), futurs = [...new Set(D.flatMap(jours))].filter((d) => d > TOD).sort(), sur = (d: string) => D.filter((t) => t.debut <= d && t.fin >= d)
  const demande = q.get('jour') ?? '', jour = demande === TOD || futurs.includes(demande) ? demande : sur(TOD).length || !futurs.length ? TOD : futurs[0], L = sur(jour), auj = jour === TOD, F = D.filter((t) => t.fin < TOD).reverse().slice(0, 2)
  return <><h1>{auj ? 'En ce moment' : mots(jour).long}</h1>
    {data && futurs.length > 0 && <div className="apd" role="group" aria-label="Choisir un jour">{[TOD, ...futurs].map((d) => { const x = mots(d), n = sur(d).length; return <button key={d} aria-pressed={d === jour} aria-label={`${d === TOD ? 'Aujourd’hui' : x.long}, ${n ? pl(n, 'tournoi') : 'aucun tournoi'}`} onClick={() => setQ(d === TOD ? { jour: TOD } : { jour: d }, { replace: true })}><span>{d === TOD ? 'Auj.' : x.j}</span><b>{x.n}</b><span>{x.m}</span></button> })}</div>}
    {!data ? <Attente err={err} /> : L.length ? auj ? <div className="apl">{L.map((t) => <Carte key={t.id} t={t} mot="Suivre en direct" />)}</div> : <div className="apl">{L.map((t) => <section key={t.id} className="apj"><Carte t={t} mot="Tout le programme" /><MatchsDuJour t={t} jour={jour} /></section>)}</div> : <p className="pan">Aucun tournoi en cours aujourd’hui.</p>}
    {auj && <Link className="aps" to="/live/scanner"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M4 15V4h11M33 4h11v11M44 33v11H33M15 44H4V33" /><path d="M13 13h8v8h-8zM27 13h8v8h-8zM13 27h8v8h-8zM27 27h3v3h-3zM32 32h3v3h-3z" /></svg><span><b>Scanner le QR code</b><span>Il est affiché à la patinoire</span></span></Link>}
    {data && !futurs.length && <p className="sub">Les prochains matchs s’affichent ici dès qu’un club publie son programme.</p>}
    {auj && data && !L.length && F.length > 0 && <section className="st"><h2>Terminés</h2><div className="apl">{F.map((t) => <Carte key={t.id} t={t} mot="Voir les résultats" />)}</div></section>}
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
