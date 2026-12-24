import { pl } from '../moteur/moteur'
import type { Fiche, Resume } from './api'
/** Où en est l'équipe : [couleur, phrase]. Une équipe est confirmée avec assez de joueurs et son règlement reçu. */
export function statutEquipe(t: Fiche, e: Resume): ['ok' | 'ko' | 'wa', string] {
  const r = t.regles
  if (t.formule === 'direct') return ['ok', 'Dans le tournoi']
  if (e.statut === 'invitee') return ['wa', 'Invitation envoyée']
  if (e.statut === 'demande') return ['wa', 'Réponse de l’organisateur attendue']
  if (e.statut === 'refusee') return ['ko', 'Demande refusée']
  if (e.statut === 'retiree') return ['ko', e.retrait?.par === 'club' ? 'Désistée' : 'Retirée par l’organisateur']
  if (r.ac && !e.acompte) return ['ko', 'Acompte à régler']
  if (e.n < r.min) return ['ko', `Il manque ${pl(r.min - e.n, 'joueur')}`]
  if (e.g < r.gmin) return ['ko', `Il manque ${pl(r.gmin - e.g, 'gardien')}`]
  if (!e.regle && (r.fix || r.price)) return ['ko', 'Règlement attendu']
  return ['ok', 'Confirmée']
}
/** Ce qui manque au dossier pour le jour du tournoi. */
export function dossier(t: Fiche, e: Resume): string[] {
  const r = t.regles, m: string[] = []
  if (t.formule === 'direct') return m
  if (e.n < r.min) m.push(pl(r.min - e.n, 'joueur') + ' à déclarer')
  if (e.g < r.gmin) m.push(pl(r.gmin - e.g, 'gardien') + ' à déclarer')
  if (e.st < r.smin) m.push(pl(r.smin - e.st, 'encadrant') + ' à déclarer')
  if (r.lic === 'obl' && e.lic < e.n) m.push(pl(e.n - e.lic, 'licence') + ' à compléter')
  return m
}
export const montant = (t: Fiche, e: { n: number; st: number }) => t.regles.fix + t.regles.price * e.n + t.regles.sp * e.st
