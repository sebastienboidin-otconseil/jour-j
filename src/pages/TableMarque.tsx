import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { at, bd, boards, brk, checkTL, etatDe, field, goal, hh, live, mk, mmss, needW, nextSl, perL, pl, prog, rules, short, stands, sum, evs, team, type Tournoi } from '../moteur/moteur'
import { rpc, type DirectPublic, type Gestion } from '../lib/api'
import { Html, copier, lien, say, useAction } from '../lib/ui'
import { aEnregistrer, monter, nomsEquipes, reglages, restant, type Chrono } from '../lib/tournoi'
import { dossier } from '../lib/equipe'
import { QR } from './Direct'

export default function TableMarque({ t, recharger, aller }: { t: Gestion; recharger: () => Promise<void>; aller: (v: 'ins' | 'orga') => void }) {
  const { occupe, lancer } = useAction(), E = t.equipes.filter((e) => e.statut === 'acceptee'), inc = E.filter((e) => dossier(t, e).length), vides = t.places - E.length
  if (!t.ouvert) return <p className="pan">La table de marque et le direct s’ouvrent après le règlement des frais Jour J. <button className="lk" onClick={() => aller('ins')}>Voir les frais</button></p>
  const ouvrir = () => lancer(async () => {
    const c = reglages(t, t.orga), noms = nomsEquipes(t.places, E.map((e) => e.nom)), L = mk(t.nom, t.lieu, noms, c), x = checkTL(L).ls
    if (x.length) throw new Error('Replacez d’abord les matchs signalés en rouge dans Organisation')
    await rpc('direct_ouvrir', { p_id: t.id, p_fige: { c: aEnregistrer(c), equipes: noms, nums: noms.map((_, i) => E[i]?.inscrits.map((y) => y.numero).filter(Boolean) ?? []) }, p_matchs: L.ms.map(etatDe) }); await recharger()
  }, 'Programme publié')
  if (!t.fige) return <div className="pan st" style={{ maxWidth: 'none' }}><h2>Publier le programme</h2><p>Le programme devient visible du public, avec le nom des équipes. Vous pouvez encore modifier l’organisation jusqu’au premier match : il suffira de publier à nouveau.</p>{vides > 0 && <p className="ko"><b>Il manque {pl(vides, 'équipe')}.</b> Réduisez le nombre d’équipes dans les règles du tournoi, sinon des noms provisoires apparaîtront.</p>}{inc.length > 0 && <p className="ko">Listes à compléter : {inc.map((e) => e.nom).join(', ')}.</p>}<div className="row"><button className="b" disabled={occupe} onClick={ouvrir}>Publier le programme</button><button className="b o" onClick={() => aller('orga')}>Revoir le planning</button></div></div>
  return <Marque t={t} republier={t.commence ? undefined : ouvrir} />
}
type Pick = { i: number; k: number; t: 'but' | 'pen' } | null
function Marque({ t, republier }: { t: Gestion; republier?: () => void }) {
  const L = useRef<Tournoi>(monter(t, t.fige!, t.matchs, t.chrono, t.retard)), [, setV] = useState(0), [pick, setPick] = useState<Pick>(null), [ter, setTer] = useState(-1), [retardEnvoi, setRE] = useState(false), aEnv = useRef(new Set<number>()), ckEnv = useRef(false), envoi = useRef(false), dec = useRef(0), M = L.current, ck = M.ck as Chrono, tic = () => Date.now() + dec.current
  const voir = () => setV((v) => v + 1)
  // Les scores sont gardés sur l'appareil tant que le serveur ne les a pas reçus (réseau faible à la patinoire).
  const cle = 'jourj-attente-' + t.id
  const envoyer = useCallback(async () => {
    if (envoi.current || (!aEnv.current.size && !ckEnv.current)) return
    envoi.current = true; const I = [...aEnv.current], c = ckEnv.current; aEnv.current.clear(); ckEnv.current = false
    try { if (I.length) await rpc('match_enregistrer', { p_tournoi: t.id, p_matchs: I.map((i) => ({ i, etat: etatDe(L.current.ms[i]) })) }); if (c) await rpc('chrono_enregistrer', { p_tournoi: t.id, p_chrono: L.current.ck, p_retard: L.current.delay }); setRE(false) }
    catch { I.forEach((i) => aEnv.current.add(i)); ckEnv.current ||= c; setRE(true) }
    envoi.current = false; try { if (aEnv.current.size) localStorage.setItem(cle, JSON.stringify([...aEnv.current].map((i) => ({ i, etat: etatDe(L.current.ms[i]) })))); else localStorage.removeItem(cle) } catch { /* stockage indisponible */ }
  }, [t.id, cle])
  useEffect(() => {
    try { const x = JSON.parse(localStorage.getItem(cle) ?? '[]') as Gestion['matchs']; if (x.length) { L.current = monter(t, t.fige!, [...t.matchs, ...x], t.chrono, t.retard); x.forEach((m) => aEnv.current.add(m.i)); envoyer(); voir() } } catch { /* rien à reprendre */ }
    // reprend les scores saisis sur les autres appareils, quand rien n'attend ici
    const lire = async () => { if (aEnv.current.size || ckEnv.current || envoi.current) return envoyer(); try { const d = await rpc<DirectPublic>('direct_public', { p_id: t.id }); if (d.heure) dec.current = +new Date(d.heure) - Date.now(); if (!aEnv.current.size && !ckEnv.current && !envoi.current && d.publie && d.fige) { const x = monter(d, d.fige, d.matchs ?? [], d.chrono, d.retard ?? 0); if (JSON.stringify(x.ms) !== JSON.stringify(L.current.ms) || JSON.stringify(x.ck) !== JSON.stringify(L.current.ck) || x.delay !== L.current.delay) { L.current = x; voir() } } } catch { /* prochain passage */ } }
    lire(); const a = setInterval(lire, 6000), b = setInterval(() => { const k = L.current.ck as Chrono; if (k.run) { if (!restant(k, Date.now() + dec.current)) { k.s = 0; k.run = false; ckEnv.current = true; envoyer() } voir() } }, 500)
    return () => { clearInterval(a); clearInterval(b) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t.id])
  const maj = (I: number[], c = false) => { I.forEach((i) => aEnv.current.add(i)); if (c) ckEnv.current = true; voir(); envoyer() }
  const l = live(M), n = nextSl(M), minute = () => Math.min(M.c.per * M.c.dur, (ck.per - 1) * M.c.dur + Math.floor((M.c.dur * 60 - restant(ck, tic())) / 60) + 1)
  const chrono = (x: Partial<Chrono>) => { Object.assign(ck, { s: restant(ck, tic()), depuis: tic() }, x); maj([], true) }
  const demarrer = () => { const I = M.ms.map((m, i) => m.sl === n ? i : -1).filter((i) => i >= 0); I.forEach((i) => { M.ms[i].st = 'live' }); Object.assign(ck, { per: 1, s: M.c.dur * 60, run: false, depuis: tic() }); setTer(-1); maj(I, true) }
  const terminer = () => { ck.run = false; setPick(null); setTer(-1); l.forEach((i) => { const m = M.ms[i]; if (sum(m, 0) === sum(m, 1) && needW(M, m)) m.tie = true; else m.st = 'done' }); maj(l, true) }
  const rouvrir = (i: number) => { const m = M.ms[i]; if (M.ms.some((x) => x.st !== 'next' && x.p == null && (m.p != null || (['rh', 'ra'] as const).some((r) => { const y = (x as unknown as Record<string, [string, number] | undefined>)[r]; return y && 'WL'.includes(y[0]) && y[1] === i })))) return say('Un match qui dépend de ce résultat est déjà joué'); m.st = 'live'; m.so = null; Object.assign(ck, { per: M.c.per, s: 0, run: false }); maj([i], true) }
  const nums = (i: number, k: number) => { const e = team(M, M.ms[i], k ? 'a' : 'h'), x = e == null ? [] : M.nums?.[e] ?? []; return x.length ? x : Array.from({ length: 30 }, (_, q) => q + 1) }
  return <div>{retardEnvoi && <p className="err" role="alert">Réseau absent : vos scores sont gardés sur cet appareil et partiront dès le retour du réseau. Ne fermez pas la page.</p>}
    <div className="row sp" style={{ marginBottom: 18 }}><p className="sub">{pl(M.c.zn.length, 'terrain')}, {M.teams.length} équipes, {M.c.per} × {M.c.dur} min.</p><div className="row"><button className="b o" onClick={() => { M.delay += 5; maj([], true) }}>Décaler la suite de 5 min</button>{M.delay !== 0 && <button className="b o" onClick={() => { M.delay = 0; maj([], true) }}>Revenir à l’heure</button>}{republier && <button className="b o" onClick={republier}>Publier à nouveau</button>}<Link className="b o" to={'/direct/' + t.id}>Page publique</Link></div></div>
    <div className="cols"><div>{l.length ? <>{M.c.zn.length > 1 && <div className="tabs" role="tablist"><button role="tab" aria-selected={ter < 0} onClick={() => setTer(-1)}>Tous les terrains</button>{M.c.zn.map((_, f) => <button key={f} role="tab" aria-selected={ter === f} onClick={() => setTer(f)}>{field(M.c, f)}</button>)}</div>}
      <div className="lvb"><div className="row sp"><span className="ck">{mmss(restant(ck, tic()))}</span><div className="row">{M.c.per > 1 && Array.from({ length: M.c.per }, (_, i) => <button key={i} className={`b ${ck.per === i + 1 ? 'y' : 'o w'}`} onClick={() => ck.per !== i + 1 && chrono({ per: i + 1, s: M.c.dur * 60, run: false })}>{perL(M.c, i)}</button>)}<button className="b y" onClick={() => restant(ck, tic()) ? chrono({ run: !ck.run }) : say('La période est terminée')}>{ck.run ? 'Arrêter' : 'Lancer le chrono'}</button></div></div></div>
      <div className="scg">{l.filter((i) => ter < 0 || M.ms[i].f === ter).map((i) => { const m = M.ms[i], pk = pick?.i === i ? pick : null; return <div className="scb" key={i}><Html h={bd(M, i)} /><div className="act">{[0, 1].map((k) => <button className="b" key={k} onClick={() => { goal(M, m, k, ck.per - 1, 0, minute()); m.tie = false; setPick({ i, k, t: 'but' }); maj([i]) }}>But {short(M, m, k ? 'a' : 'h')}</button>)}{[0, 1].map((k) => <button className="b o" key={'p' + k} aria-label={`Pénalité ${short(M, m, k ? 'a' : 'h')}`} onClick={() => { m.ev.push({ t: 'pen', s: k, no: 0, min: minute(), p: ck.per - 1 }); setPick({ i, k, t: 'pen' }); maj([i]) }}>Pénalité</button>)}</div>
        {pk && <div style={{ marginTop: 12 }}><b>{pk.t === 'but' ? 'Qui a marqué' : 'Qui est sanctionné'} ({short(M, m, pk.k ? 'a' : 'h')}) ?</b><div className="chips" style={{ marginTop: 8 }}>{nums(i, pk.k).map((x) => <button key={x} onClick={() => { m.ev[m.ev.length - 1].no = x; setPick(null); maj([i]) }}>{x}</button>)}<button style={{ padding: '0 12px' }} onClick={() => setPick(null)}>Sans numéro</button></div></div>}
        {m.tie && <div style={{ marginTop: 12 }}><b>Égalité : qui gagne aux tirs au but ?</b><div className="row" style={{ marginTop: 8 }}>{(['h', 'a'] as const).map((k) => <button className="b" key={k} onClick={() => { m.so = k; m.tie = false; m.st = 'done'; maj([i]) }}>{short(M, m, k)}</button>)}</div></div>}
        {m.ev.length > 0 && <button className="lk" onClick={() => { const e = m.ev.pop()!; if (e.t === 'but') m.ps[e.p][e.s] = Math.max(0, m.ps[e.p][e.s] - 1); setPick(null); m.tie = false; maj([i]) }}>Annuler la dernière action</button>}<Html h={`<ul class="pl">${evs(M, m, 3)}</ul>`} /></div> })}</div><div className="row" style={{ marginTop: 16 }}><button className="b r" onClick={terminer}>{l.length > 1 ? `Terminer les ${l.length} matchs` : 'Terminer le match'}</button></div></>
      : <><Html h={boards(M)} />{n >= 0 && <div className="row" style={{ marginTop: 14 }}><button className="b" onClick={demarrer}>Lancer le créneau de {hh(at(M, M.ms.find((m) => m.sl === n)!))}</button></div>}</>}
      <Html className="two st2" h={stands(M, 'tv')} /><p className="sm sub" style={{ marginTop: 12 }}>{rules(M)}</p><h2 style={{ margin: '36px 0 14px' }}>Phase finale</h2><Html h={brk(M)} /></div>
      <div className="st"><div className="pan st" style={{ gap: 12 }}><h3>À afficher à la patinoire</h3><QR url={lien('/direct/' + t.id)} /><div className="row"><button className="b o" onClick={() => copier(lien('/direct/' + t.id))}>Copier le lien</button></div></div><h3>Programme</h3>{M.delay !== 0 && <p className="ko">Suite décalée de {M.delay} min, le public le voit.</p>}<div onClick={(e) => { const b = (e.target as Element).closest('[data-a="reopen"]'); if (b) rouvrir(+b.getAttribute('data-v')!) }}><Html h={prog(M, { adm: 1 })} /></div></div></div></div>
}
