import { createClient } from '@supabase/supabase-js'
const url = import.meta.env.VITE_SUPABASE_URL as string, cle = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string
export const supabase = createClient(url || 'http://localhost', cle || 'manquante')

/** Appelle une fonction de la base. Les refus arrivent en français, prêts à afficher. */
export async function rpc<T = unknown>(nom: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.rpc(nom, args)
  if (!error) return data as T
  if (error.code === 'P0001') throw new Error(error.message)
  if (error.code === '23514') throw new Error('Une information est trop courte, trop longue ou hors limites')
  console.error(nom, error)
  throw new Error(/fetch|network/i.test(error.message) ? 'Pas de connexion. Vérifiez votre réseau, puis réessayez.' : 'Le serveur n’a pas pu répondre. Réessayez dans un instant.')
}

export interface Regles { fix: number; price: number; min: number; max: number; gmin: number; gmax: number; smin: number; smax: number; sp: number; ac: number; ap: string; dr: string; dp: number; dj: string; pol: string; lic: 'opt' | 'obl' | 'non'; rf: number | null }
export interface Fiche { id: string; formule: 'complet' | 'direct'; nom: string; cat: string; debut: string; fin: string; lieu: string; places: number; prises: number; validation: boolean; date_limite: string; date_desistement: string; regles: Regles; club_id: string; organisateur: string; logo: string | null; annule: boolean; direct: boolean }
export interface Resume { id: string; nom: string; statut: 'invitee' | 'demande' | 'acceptee' | 'refusee' | 'retiree'; club_id: string | null; club: string | null; logo: string | null; acompte: boolean; regle: boolean; retrait: { par: string; le: string } | null; n: number; g: number; lic: number; sc: number; rf: number; dispo: number; st: number }
export interface MonClub { id: string; nom: string; commune: string; logo: string | null; admin: boolean; cats: string[] }
export interface Compte { clubs: MonClub[]; joueurs: number }
export interface JoueurClub { id: string; nom: string; cat: string; annee: number; gardien: boolean; statut: 'attente' | 'ok'; tournois: number; renforts: number }
export interface ClubDetail {
  admin: boolean; cats: string[]
  membres: { id: string; nom: string; categorie: string | null; moi: boolean }[]
  invitations: { id: string; nom: string; email: string; categorie: string | null; jeton: string }[]
  joueurs: JoueurClub[]
  organises: (Fiche & { confirmees: number; demandes: number; joueurs: number; dus: number; payes: number })[]
  engagees: { equipe: Resume; tournoi: Fiche }[]
}
export interface Inscrit { id: string; nom: string; numero: number | null; licence: string; gardien: boolean; surclasse: string | null; renfort: string | null; statut: 'propose' | 'inscrit'; relie: boolean }
export interface EquipeDetail {
  equipe: Resume; tournoi: Fiche & { commence: boolean }; inscrits: Inscrit[]
  encadrants: { id: string; nom: string; role: string; licence: string }[]
  choix: { id: string; nom: string; cat: string; gardien: boolean; ecart: number }[]
  precedentes: { id: string; nom: string }[]
}
export interface EtatMatch { i: number; etat: unknown }
export interface Gestion extends Fiche {
  ouvert: boolean; bloque: boolean; commence: boolean; joueurs: number; dus: number; payes: number; payes_par: string[]
  orga: Record<string, unknown> | null; fige: Record<string, unknown> | null; chrono: Record<string, unknown>; retard: number; matchs: EtatMatch[]
  equipes: (Resume & { jeton: string | null; email: string; inscrits: Omit<Inscrit, 'id' | 'statut' | 'relie'>[]; encadrants: { nom: string; role: string; licence: string }[] })[]
}
export interface DirectPublic extends Fiche { publie: boolean; fige?: Record<string, unknown>; chrono?: Record<string, unknown>; retard?: number; heure?: string; logos?: Record<string, string>; matchs?: EtatMatch[] }
export interface Participant {
  id: string; nom: string; naissance: string; licence: string; gardien: boolean; cat: string; club_id: string | null; club: string | null; logo: string | null; statut: 'attente' | 'ok' | 'refuse'
  tournois: { equipe_id: string; equipe: string; statut: string; regle: boolean; inscrit: 'propose' | 'inscrit' | null; inscrit_id: string | null; surclasse: string | null; renfort: boolean; tournoi: Fiche }[]
}
