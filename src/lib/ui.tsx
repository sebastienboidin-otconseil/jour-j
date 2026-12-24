import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { crest, dfr } from '../moteur/moteur'
import { rpc, supabase, type Compte, type Fiche } from './api'

// ---------- Messages courts ----------
let dire: (m: string) => void = () => {}
export const say = (m: string) => dire(m)
export function Toast() {
  const [m, setM] = useState('')
  useEffect(() => { let t = 0; dire = (x) => { setM(x); clearTimeout(t); t = window.setTimeout(() => setM(''), 5000) }; return () => clearTimeout(t) }, [])
  return <div id="toast" role="status">{m}</div>
}

// ---------- Session ----------
interface Ctx { session: Session | null; pret: boolean; compte: Compte | null; recharger: () => Promise<void> }
const C = createContext<Ctx>({ session: null, pret: false, compte: null, recharger: async () => {} })
export const useCompte = () => useContext(C)
export function CompteProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null), [pret, setPret] = useState(false), [compte, setCompte] = useState<Compte | null>(null)
  const id = session?.user.id
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); if (!data.session) setPret(true) })
    const { data } = supabase.auth.onAuthStateChange((_e, s) => { setSession(s); if (!s) { setCompte(null); setPret(true) } })
    return () => data.subscription.unsubscribe()
  }, [])
  const recharger = useCallback(async () => { if (id) setCompte(await rpc<Compte>('mon_compte')) }, [id])
  useEffect(() => { if (id) { setPret(false); recharger().catch((e) => say(e.message)).finally(() => setPret(true)) } }, [id, recharger])
  return <C.Provider value={{ session, pret, compte, recharger }}>{children}</C.Provider>
}

// ---------- Chargement et envoi ----------
export function useCharge<T>(f: () => Promise<T>, dep: unknown[]) {
  const [data, setData] = useState<T | null>(null), [err, setErr] = useState('')
  const n = useRef(0)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const recharger = useCallback(async () => { const k = ++n.current; try { const d = await f(); if (k === n.current) { setData(d); setErr('') } } catch (e) { if (k === n.current) setErr((e as Error).message) } }, dep)
  useEffect(() => { setData(null); recharger() }, [recharger])
  return { data, err, recharger, setData }
}
export const Attente = ({ err }: { err?: string }) => err ? <p className="err" role="alert">{err}</p> : <p className="att">Chargement…</p>
/** Lance une action une seule fois à la fois, et affiche le refus s'il y en a un. */
export function useAction() {
  const [occupe, setOccupe] = useState(false), v = useRef(false)
  const lancer = useCallback(async (f: () => Promise<unknown>, ok?: string) => {
    if (v.current) return false
    v.current = true; setOccupe(true)
    try { await f(); if (ok) say(ok); return true } catch (e) { say((e as Error).message); return false } finally { v.current = false; setOccupe(false) }
  }, [])
  return { occupe, lancer }
}

// ---------- Petits éléments ----------
export const Html = ({ h, className, as: T = 'div' }: { h: string; className?: string; as?: 'div' | 'span' }) => <T className={className} dangerouslySetInnerHTML={{ __html: h }} />
export const Ecusson = ({ nom, logo, z = 38 }: { nom: string; logo?: string | null; z?: number }) => <Html as="span" className="ecu" h={crest(nom, z, logo)} />
export const Champ = ({ l, children, max }: { l: string; children: ReactNode; max?: number }) => <label className="f" style={max ? { maxWidth: max } : undefined}>{l}{children}</label>
export function Onglets<T extends string>({ liste, val, set }: { liste: [T, string][]; val: T; set: (v: T) => void }) {
  return <div className="tabs" role="tablist">{liste.map(([k, l]) => <button key={k} role="tab" aria-selected={k === val} onClick={() => set(k)}>{l}</button>)}</div>
}
export function Choix<T extends string>({ titre, nom, liste, val, set }: { titre: string; nom: string; liste: [T, string, string?][]; val: T; set: (v: T) => void }) {
  return <fieldset><legend>{titre}</legend>{liste.map(([k, l, h]) => <label className="ra" key={k}><input type="radio" name={nom} id={`${nom}-${k}`} checked={val === k} onChange={() => set(k)} /><span><b>{l}</b>{h && <><br /><span className="sub sm">{h}</span></>}</span></label>)}</fieldset>
}
export function Confirmer({ titre, children, ok, danger, fermer, valider }: { titre: string; children: ReactNode; ok: string; danger?: boolean; fermer: () => void; valider: () => void }) {
  const r = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = r.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  return <dialog ref={r} onCancel={fermer} className="st"><h3>{titre}</h3><div className="st">{children}</div><div className="row" style={{ marginTop: 18 }}><button className={`b ${danger ? 'r' : ''}`} onClick={valider}>{ok}</button><button className="b o" onClick={fermer}>Annuler</button></div></dialog>
}
export const copier = (t: string, ok = 'Lien copié') => navigator.clipboard?.writeText(t).then(() => say(ok), () => say('Copie bloquée, sélectionnez le texte à la main'))
export const dates = (t: { debut: string; fin: string }) => t.debut === t.fin ? dfr(t.debut) : `du ${t.debut.slice(0, 7) === t.fin.slice(0, 7) ? (+t.debut.slice(8) === 1 ? '1er' : +t.debut.slice(8)) : dfr(t.debut).replace(t.debut.slice(0, 4) === t.fin.slice(0, 4) ? / \d{4}$/ : /$^/, '')} au ${dfr(t.fin)}`
export const Maj = (s: string) => s ? s[0].toUpperCase() + s.slice(1) : s
export const lien = (p: string) => location.origin + p
export const rfT = (n: number | null) => n == null ? 'sans limite' : n ? `${n} au maximum par équipe` : 'non acceptés'
export const conditions = (t: Fiche) => {
  const r = t.regles, d = dfr(t.date_desistement)
  const A = r.ac ? `Acompte de ${r.ac} € : ${{ date: `remboursé en cas de désistement jusqu’au ${d}, conservé ensuite`, deg: `remboursé jusqu’au ${d}, puis à 50 %, puis non remboursé dans les 7 jours avant le tournoi`, non: 'non remboursé en cas de désistement', oui: 'remboursé en cas de désistement, même tardif' }[r.ap]}. ` : ''
  return `${A}Désistement jusqu’au ${d} : remboursement intégral${r.ac && r.ap === 'non' ? ', sauf l’acompte' : ''}. Après cette date : ${{ rien: 'remboursement intégral aussi', fixe: 'la part fixe est conservée, les joueurs sont remboursés', pct: `${r.dp} % de l’inscription est conservé`, tout: 'aucun remboursement' }[r.dr]}. Si l’organisateur retire l’équipe, tout est remboursé.`
}
export const tarif = (t: Fiche) => { const r = t.regles; return (r.fix ? `${r.fix} € par équipe + ` : '') + `${r.price} € par joueur` + (r.ac ? `, dont ${r.ac} € d’acompte par équipe` : '') }
/** Les équipes d'une liste avec leur écusson. */
export const Reconnues = ({ noms }: { noms: string[] }) => noms.length ? <div className="rcn">{noms.map((n, i) => <span key={i}><Ecusson nom={n} z={34} />{n}</span>)}</div> : null
/** Réduit l'image choisie dans le navigateur avant de l'envoyer. */
export const lireLogo = (f: File) => new Promise<string>((ok, non) => {
  const I = new Image(), u = URL.createObjectURL(f)
  I.onerror = () => { URL.revokeObjectURL(u); non(new Error('Ce fichier n’est pas une image lisible')) }
  I.onload = () => { const z = 160, c = document.createElement('canvas'); c.width = c.height = z; const k = z / Math.max(I.width || z, I.height || z), w = I.width * k, h = I.height * k; c.getContext('2d')!.drawImage(I, (z - w) / 2, (z - h) / 2, w, h); URL.revokeObjectURL(u); ok(c.toDataURL('image/png')) }
  I.src = u
})
