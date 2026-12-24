import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import qrcode from 'qrcode-generator'
import { at, boards, brk, dayL, hh, live, prog, rules, short, stands, team, TOD } from '../moteur/moteur'
import { rpc, type DirectPublic, type Fiche } from '../lib/api'
import { Attente, Champ, Ecusson, Html, Onglets, dates, useCharge } from '../lib/ui'
import { DirectBase } from '../lib/base'
import { monter, restant, type Chrono } from '../lib/tournoi'

export function QR({ url }: { url: string }) { const demo = import.meta.env.MODE === 'demo', h = useMemo(() => { const q = qrcode(0, 'M'); q.addData(url); q.make(); return q.createSvgTag({ scalable: true, margin: 2 }) }, [url]); return demo ? <p className="sub">Dans la vraie version, le QR code à imprimer s’affiche ici.</p> : <div className="qr" role="img" aria-label="QR code de la page en direct" dangerouslySetInnerHTML={{ __html: h }} /> }
export default function Direct() { const { id } = useParams(); return id ? <Un /> : <Liste /> }
function Liste() {
  const { data, err } = useCharge(() => rpc<Fiche[]>('tournois_publics'), [])
  if (!data) return <Attente err={err} />
  const L = data.filter((t) => t.direct), A = L.filter((t) => t.fin >= TOD), B = L.filter((t) => t.fin < TOD).reverse(), li = (t: Fiche) => <div className="tcd" key={t.id}><div className="hdc"><Ecusson nom={t.organisateur} logo={t.logo} z={46} /><div><h3>{t.nom}</h3><span className="sub">{dates(t)}, {t.cat}</span></div></div><Link className="b" to={'/direct/' + t.id}>{t.debut <= TOD && t.fin >= TOD ? 'Suivre en direct' : t.fin < TOD ? 'Voir les résultats' : 'Voir le programme'}</Link></div>
  return <><h1 style={{ textTransform: 'uppercase', marginBottom: 24 }}>En direct</h1>{A.length ? <div className="tcs">{A.map(li)}</div> : <p className="pan">Aucun programme publié pour l’instant.</p>}{B.length > 0 && <section className="sec st"><h2>Terminés</h2><div className="tcs">{B.map(li)}</div></section>}</>
}
type O = 'live' | 'prog' | 'cl' | 'fin'
export function Un() {
  const { id = '' } = useParams(), base = useContext(DirectBase)
  const [d, setD] = useState<DirectPublic | null | undefined>(undefined), [err, setErr] = useState(''), [choix, setO] = useState<O | null>(null), [, setT] = useState(0), dec = useRef(0), cle = 'jourj-equipe-' + id, [fav, setFav] = useState(() => { try { return localStorage.getItem(cle) ?? '' } catch { return '' } })
  useEffect(() => { let fini = false; const lire = async () => { if (document.hidden) return; try { const x = await rpc<DirectPublic | null>('direct_public', { p_id: id }); if (fini) return; if (x?.heure) dec.current = +new Date(x.heure) - Date.now(); setD(x); setErr('') } catch (e) { if (!fini) setErr((e as Error).message) } }; lire(); const a = setInterval(lire, 10000), b = setInterval(() => setT((v) => v + 1), 1000); document.addEventListener('visibilitychange', lire); return () => { fini = true; clearInterval(a); clearInterval(b); document.removeEventListener('visibilitychange', lire) } }, [id])
  const L = useMemo(() => d?.publie && d.fige ? monter(d, d.fige, d.matchs ?? [], d.chrono, d.retard ?? 0, d.logos) : null, [d])
  const o: O = choix ?? (d && L && d.debut > TOD && L.ms.every((m) => m.st === 'next') ? 'prog' : 'live')
  if (d === undefined) return <Attente err={err} />
  if (!d) return <div className="st"><h1>Tournoi introuvable</h1><p>Il a peut-être été annulé.</p><Link className="b" to={base} style={{ justifySelf: 'start' }}>Voir les tournois en direct</Link></div>
  const tete = <div className="row" style={{ gap: 18, flexWrap: 'nowrap', marginBottom: 24 }}><Ecusson nom={d.organisateur} logo={d.logo} z={64} /><div><h1>{d.nom}</h1><p className="sub">{dates(d)}, {d.cat}{d.lieu && `, ${d.lieu}`}</p></div></div>
  if (!L) return <>{tete}<div className="lvb st" style={{ padding: 30 }}><h2>Programme pas encore publié</h2><p>L’organisateur ne l’a pas encore ouvert. Revenez un peu plus tard.</p></div></>
  const f = L.teams.indexOf(fav), k = L.ck as Chrono; L.fav = f
  const mes = f < 0 ? [] : L.ms.filter((m) => m.st !== 'done' && [team(L, m, 'h'), team(L, m, 'a')].includes(f)).sort((a, b) => a.sl - b.sl), vue = { ...L, ck: { ...k, s: restant(k, Date.now() + dec.current) } }
  return <>{tete}{err && <p className="err">Mise à jour interrompue : {err}</p>}<Champ l="Mon équipe" max={420}><select value={fav} onChange={(e) => { setFav(e.target.value); try { localStorage.setItem(cle, e.target.value) } catch { /* simple confort */ } }}><option value="">Toutes les équipes</option>{L.teams.map((x) => <option key={x}>{x}</option>)}</select></Champ>
    {mes[0] && <p className="pan" style={{ margin: '14px 0' }}>{mes[0].st === 'live' ? <b className="ok">{fav} joue en ce moment.</b> : <>Prochain match de <b>{fav}</b> : {L.days > 1 && dayL(L.c, Math.floor(mes[0].t / 1440)).toLowerCase() + ' '}à <b>{hh(at(L, mes[0]))}</b>, {short(L, mes[0], 'h')} – {short(L, mes[0], 'a')}.</>}</p>}{L.delay !== 0 && <p className="ko">Le programme a {L.delay} min de décalage. Les heures affichées en tiennent compte.</p>}
    <div style={{ marginTop: 22 }}><Onglets<O> liste={[['live', live(L).length ? 'En direct' : 'Maintenant'], ['prog', 'Programme'], ['cl', 'Classement'], ['fin', 'Finales']]} val={o} set={setO} /></div>
    {o === 'live' && <Html h={boards(vue)} />}{o === 'prog' && <Html h={prog(L)} />}{o === 'cl' && <><Html className="two st2" h={stands(L, 'pub')} /><p className="sm sub" style={{ marginTop: 12 }}>{rules(L)}</p></>}{o === 'fin' && <Html h={brk(L)} />}</>
}
