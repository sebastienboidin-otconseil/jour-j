/* Données de la démonstration : clubs réels, tout le reste est inventé (personnes, tournois, scores). */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { defC, etatDe, goal, mk, needW, nettoyer, nextSl, plus, sum, synchro, TOD } from '../moteur/moteur'
export type O = Record<string, any>
export interface Base { clubs: O[]; membres: O[]; invitations: O[]; joueurs: O[]; tournois: O[]; equipes: O[]; inscrits: O[]; encadrants: O[] }
let n = 0
export const uid = () => crypto.randomUUID?.() ?? `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`
export const ROLES = [
  { id: 'camille', nom: 'Club', qui: 'Camille Roux, administratrice des Castors d’Avignon', vers: '/club' },
  { id: 'julie', nom: 'Parent', qui: 'Julie Martin, maman de Léo et Zoé', vers: '/participant' },
  { id: 'julie', nom: 'Appli', qui: 'Julie, avec l’appli de suivi sur son téléphone', vers: '/live' },
  { id: '', nom: 'Public', qui: 'un spectateur, sans compte', vers: '/direct' },
]
const CL: [string, string, string][] = [['avi', 'Castors d’Avignon', 'Avignon'], ['nim', 'Krokos de Nîmes', 'Nîmes'], ['mar', 'Spartiates de Marseille', 'Marseille'], ['tln', 'Boucaniers de Toulon', 'Toulon'], ['nic', 'Aigles de Nice', 'Nice'], ['gap', 'Rapaces de Gap', 'Gap'], ['bri', 'Diables Rouges de Briançon', 'Briançon'], ['val', 'Lynx de Valence', 'Valence'], ['tls', 'Bélougas de Toulouse-Blagnac', 'Toulouse'], ['vil', 'Ours de Villard-de-Lans', 'Villard-de-Lans']]
const PR = 'Tom Hugo Noah Lina Adam Jules Maël Emma Nolan Sacha Axel Eliott Chloé Robin Théo Inès Malo Timéo Louis Gabin Lucie Ethan Naël Rayan Alix Oscar Martin Paul Simon Enzo'.split(' ')
const NO = 'Garnier Faure Blanc Morel Fabre Roche Vidal Colin Meyer Perrin Lopez Rey Masson Brun Leroy Aubert Giraud Renaud Carpentier Dupuis Marchand Picard Barbier Moulin Caron Guérin Boyer Royer Gauthier Arnaud Olivier'.split(' ')
const REG = { fix: 0, price: 25, min: 10, max: 16, gmin: 1, gmax: 2, smin: 1, smax: 3, sp: 0, ac: 100, ap: 'date', dr: 'pct', dp: 50, dj: 'transf', pol: 'orga', lic: 'opt', rf: 3 }
const AGE: Record<string, number> = { U7: 5, U9: 7, U11: 9, U13: 11, U15: 13, U18: 16, U20: 18, Loisir: 28 }
const an = (d: string) => +d.slice(0, 4) - (+d.slice(5, 7) < 7 ? 1 : 0)
const samedi = (j: number) => { const d = plus(TOD, j); return plus(d, (6 - new Date(d + 'T12:00').getDay() + 7) % 7) }

export function semer(): Base {
  let q = 0, h = 7; const al = () => (h = (h * 1103515245 + 12345) % 2147483648) / 2147483648
  const nom = () => { const i = q++; return `${PR[(i * 7) % PR.length]} ${NO[(i * 11 + Math.floor(i / 30)) % NO.length]}` }
  const D: Base = { clubs: CL.map(([id, nom, commune]) => ({ id, nom, commune, logo: null })), membres: [], invitations: [], joueurs: [], tournois: [], equipes: [], inscrits: [], encadrants: [] }
  D.membres.push({ id: uid(), club_id: 'avi', user_id: 'camille', categorie: null, nom: 'Camille Roux' }, { id: uid(), club_id: 'avi', user_id: 'x1', categorie: 'U9', nom: 'Marc Vidal' }, { id: uid(), club_id: 'avi', user_id: 'x2', categorie: 'U13', nom: 'Sonia Perrin' })
  D.invitations.push({ id: uid(), club_id: 'avi', nom: 'Karim Benali', email: 'karim@exemple.fr', categorie: 'U15', jeton: uid() })
  const jou = (cat: string, i: number, o: O = {}) => { const j = { id: uid(), user_id: 'x', nom: nom(), naissance: `${an(TOD) - AGE[cat] - (i % 2)}-0${1 + i % 9}-1${i % 9}`, licence: String(410000 + q * 37), gardien: i < 2, club_id: 'avi', statut: 'ok', ...o }; D.joueurs.push(j); return j }
  const leo = jou('U11', 3, { nom: 'Léo Martin', user_id: 'julie', gardien: false }); jou('U9', 4, { nom: 'Zoé Martin', user_id: 'julie', gardien: false })
  const U11 = [...Array(12)].map((_, i) => jou('U11', i)); for (let i = 0; i < 5; i++) jou('U9', i); const U13 = [...Array(13)].map((_, i) => jou('U13', i))
  jou('U11', 5, { statut: 'attente' }); jou('U9', 6, { statut: 'attente' })
  const trn = (club_id: string, nom: string, cat: string, debut: string, places: number, lieu: string, o: O = {}) => { const t: O = { id: uid(), formule: 'complet', club_id, nom, cat, debut, fin: debut, lieu, places, validation: true, date_limite: plus(debut, -14) < TOD && debut > TOD ? TOD : plus(debut, -14), date_desistement: plus(debut, -14) < TOD && debut > TOD ? TOD : plus(debut, -14), regles: { ...REG }, orga: {}, fige: null, chrono: {}, retard: 0, matchs: [], frais_payes: 0, frais_par: [], annule: false, ...o }; D.tournois.push(t); return t }
  const eq = (t: O, c: string, o: O = {}, liste: O[] | number = 0) => {
    const e: O = { id: uid(), tournoi_id: t.id, club_id: c, nom: CL.find((x) => x[0] === c)![2], email: '', statut: 'acceptee', jeton: uid(), acompte: true, regle: true, retrait: null, ...o }; D.equipes.push(e)
    const L: O[] = typeof liste === 'number' ? [...Array(liste)].map((_, i) => ({ nom: nom(), licence: String(410000 + q * 37), gardien: i < 1 })) : liste
    L.forEach((j, i) => D.inscrits.push({ id: uid(), equipe_id: e.id, joueur_id: j.id ?? null, nom: j.nom, numero: j.gardien && !i ? 1 : 3 + i * 2 + (i % 3), licence: j.licence, gardien: j.gardien, surclasse: null, renfort: null, statut: 'inscrit' }))
    if (L.length) D.encadrants.push({ id: uid(), equipe_id: e.id, nom: nom(), role: 'Coach', licence: '' })
    return e
  }
  /** Joue une partie du tournoi, puis laisse le créneau suivant en cours. */
  const jouer = (t: O, part: number) => {
    const E = D.equipes.filter((e) => e.tournoi_id === t.id), noms = E.map((e) => e.nom), c = synchro(nettoyer(defC(t.cat, noms.length), t.cat, noms.length, t.debut, t.fin), noms.length), L = mk(t.nom, t.lieu, noms, c), tot = Math.max(...L.ms.map((m) => m.sl)) + 1, nums = E.map((e) => D.inscrits.filter((i) => i.equipe_id === e.id).map((i) => i.numero))
    const marquer = (m: any, pmax: number) => { for (let p = 0; p < pmax; p++) for (const k of [0, 1]) for (let b = Math.floor(al() * 3.2); b > 0; b--) { const x = nums[(k ? m.a : m.h) ?? 0]; goal(L, m, k, p, x[Math.floor(al() * x.length)], p * L.c.dur + 1 + Math.floor(al() * (L.c.dur - 1))) } m.ev.sort((a: any, b: any) => a.min - b.min) }
    let s: number; while (part >= 0 && (s = nextSl(L)) >= 0) { const M = L.ms.filter((m) => m.sl === s); if (s >= tot * part) { M.forEach((m) => { m.st = 'live'; marquer(m, 1) }); L.ck = { per: 2, s: Math.min(L.c.dur * 60 - 25, 400), run: true, depuis: Date.now() }; break } M.forEach((m) => { marquer(m, L.c.per); if (sum(m, 0) === sum(m, 1) && needW(L, m)) m.so = al() < .5 ? 'h' : 'a'; m.st = 'done' }) }
    const { d0: _d, nd: _n, ld: _l, ...x } = c; t.orga = x; t.fige = { c: x, equipes: noms, nums }; t.matchs = L.ms.map((m, i) => ({ i, etat: JSON.parse(JSON.stringify(etatDe(m))) })); t.chrono = L.ck
    if (part < 0) t.chrono = {}
    t.frais_payes = t.formule === 'direct' ? 600 : D.inscrits.filter((i) => E.some((e) => e.id === i.equipe_id)).length * 20; t.frais_par = ['Camille Roux, administrateur du club']
  }
  // aujourd'hui : en direct
  const a = trn('avi', 'Tournoi U11 des Castors', 'U11', TOD, 8, 'Patinoire d’Avignon'); eq(a, 'avi', {}, U11); for (const c of ['nim', 'mar', 'tln', 'nic', 'gap', 'bri', 'val']) eq(a, c, {}, 12); jouer(a, .45)
  // à préparer
  const b = trn('avi', 'Trophée du Pont', 'U13', samedi(38), 8, 'Patinoire d’Avignon'); b.fin = plus(b.debut, 1)
  eq(b, 'avi', {}, U13); eq(b, 'nim', { regle: false }, 12); eq(b, 'gap', {}, 14); eq(b, 'mar', { regle: false }, 7); eq(b, 'tln', { statut: 'demande', acompte: false, regle: false }); eq(b, 'vil', { statut: 'demande', acompte: false, regle: false }); eq(b, 'val', { statut: 'invitee', club_id: null, email: 'hockey@exemple.fr', acompte: false, regle: false })
  const p = trn('avi', 'Plateau des Petits Castors', 'U9', samedi(24), 6, 'Patinoire d’Avignon', { formule: 'direct', regles: { ...REG, price: 0, ac: 0, min: 1, max: 30, gmin: 0, smin: 0, rf: null } }); for (const c of ['avi', 'nim', 'val', 'mar', 'tln', 'nic']) eq(p, c, { club_id: null })
  // chez les autres clubs
  const v = trn('vil', 'Trophée des Ours', 'U11', samedi(17), 8, 'Patinoire de Villard-de-Lans'), ev = eq(v, 'avi', { regle: false }, U11.slice(0, 8)); D.inscrits.push({ id: uid(), equipe_id: ev.id, joueur_id: U11[9].id, nom: U11[9].nom, numero: null, licence: U11[9].licence, gardien: false, surclasse: null, renfort: null, statut: 'propose' }); for (const c of ['gap', 'bri', 'val', 'tls']) eq(v, c)
  const autres: [string, string, string, number, number, string[]][] = [['tls', 'Challenge du Béluga', 'U15', 52, 10, ['tls', 'mar', 'nim']], ['mar', 'Coupe des Spartiates', 'U11', 66, 12, ['mar', 'nic', 'tln', 'nim', 'gap', 'val']], ['nic', 'Tournoi des Aigles', 'U13', 80, 8, ['nic', 'mar', 'tln']], ['tln', 'Coupe des Boucaniers', 'U9', 45, 8, ['tln', 'nic', 'mar', 'nim']], ['val', 'Nuit du Lynx', 'Loisir', 59, 6, ['val', 'gap', 'vil']]]
  for (const [c, nm, k, j, pl, L] of autres) { const t = trn(c, nm, k, samedi(j), pl, `Patinoire de ${CL.find((x) => x[0] === c)![2]}`); L.forEach((x) => eq(t, x)) }
  // programmes déjà publiés : le week-end prochain, puis plus tard
  const dir = { formule: 'direct', regles: { ...p.regles } }, k = trn('nim', 'Tournoi des Krokos', 'U13', samedi(1), 6, 'Patinoire de Nîmes', dir); k.fin = plus(k.debut, 1); for (const c of ['nim', 'avi', 'val', 'tls', 'mar', 'tln']) eq(k, c, { par_orga: true }); jouer(k, -1)
  const g = trn('gap', 'Challenge des Rapaces', 'U18', samedi(31), 6, 'Patinoire de Gap', dir); for (const c of ['gap', 'avi', 'bri', 'nic', 'vil', 'mar']) eq(g, c, { par_orga: true }); jouer(g, -1)
  const f = trn('bri', 'Coupe des Diables Rouges', 'U11', samedi(-26), 6, 'Patinoire de Briançon'); eq(f, 'bri', {}, 11); eq(f, 'avi', {}, [...U11.slice(0, 10), leo]); for (const c of ['gap', 'nic', 'mar', 'vil']) eq(f, c, {}, 11); jouer(f, 2)
  return D
}
