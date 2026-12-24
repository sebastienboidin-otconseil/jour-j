import { etatPropre, mk, nettoyer, setLogos, synchro, live, type Config, type Tournoi } from '../moteur/moteur'
import type { EtatMatch, Fiche } from './api'
export interface Chrono { per: number; s: number; run: boolean; depuis: number }
/** Équipes placées dans le planning : les acceptées, puis des noms provisoires. */
export const nomsEquipes = (places: number, noms: string[]) => { const n = noms.slice(0, places); while (n.length < places) n.push('Équipe ' + (n.length + 1)); return n }
export const reglages = (t: Fiche, orga: unknown): Config => synchro(nettoyer(orga, t.cat, t.places, t.debut, t.fin), t.places)
/** Ce qu'on enregistre : les dates viennent toujours du tournoi. */
export const aEnregistrer = (c: Config) => { const { d0: _d, nd: _n, ld: _l, ...x } = c; return x }
export const lireChrono = (o: Record<string, unknown> | undefined, dur: number, pers: number): Chrono => { const n = (v: unknown, d: number) => Number.isFinite(Number(v)) ? Number(v) : d; return { per: Math.min(pers, Math.max(1, Math.round(n(o?.per, 1)))), s: Math.min(3600, Math.max(0, n(o?.s, dur * 60))), run: o?.run === true, depuis: n(o?.depuis, 0) } }
export const restant = (k: Chrono, maintenant: number) => Math.max(0, Math.ceil(k.run ? k.s - (maintenant - k.depuis) / 1000 : k.s))
/** Reconstruit le tournoi en cours à partir de ce qui a été figé à l'ouverture du direct. */
export function monter(t: Fiche, fige: Record<string, unknown>, matchs: EtatMatch[], chrono: Record<string, unknown> | undefined, retard: number, logos?: Record<string, string>): Tournoi {
  const eq = (Array.isArray(fige.equipes) ? fige.equipes : []).slice(0, 64).map((x) => String(x).slice(0, 60)), n = Math.max(2, eq.length)
  const L = mk(t.nom, t.lieu, nomsEquipes(n, eq), synchro(nettoyer(fige.c, t.cat, n, t.debut, t.fin), n))
  matchs.forEach((m) => { if (L.ms[m.i]) etatPropre(L.ms[m.i], m.etat) })
  L.delay = Number(retard) || 0; L.ck = lireChrono(chrono, L.c.dur, L.c.per)
  L.nums = (Array.isArray(fige.nums) ? fige.nums : []).map((a) => (Array.isArray(a) ? a : []).map(Number).filter((x) => x > 0 && x < 100))
  if (logos) setLogos(logos)
  return L
}
export const enCours = (L: Tournoi) => live(L).length > 0
