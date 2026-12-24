/* Démonstration : remplace Supabase par une petite base en mémoire. Rien n'est envoyé, tout repart de zéro au rechargement.
   Les règles suivent celles de supabase/migrations/…_fonctions.sql, qui restent la seule référence. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { TOD } from '../moteur/moteur'
import { semer, uid, type O } from './donnees'
let D = semer(), moi: string | null = 'camille', mail = 'camille@exemple.fr'
const RG = ['U7', 'U9', 'U11', 'U13', 'U15', 'U18', 'U20', 'Seniors'], rang = (c: string) => RG.indexOf(c === 'Loisir' ? 'Seniors' : c)
const categorie = (n: string, d = TOD) => { const a = +d.slice(0, 4) - (+d.slice(5, 7) < 7 ? 1 : 0) - +n.slice(0, 4); return a < 7 ? 'U7' : a < 9 ? 'U9' : a < 11 ? 'U11' : a < 13 ? 'U13' : a < 15 ? 'U15' : a < 18 ? 'U18' : a < 20 ? 'U20' : 'Seniors' }
class Refus extends Error {}
const refus = (m: string): never => { throw new Refus(m) }
const par = (L: O[], id: any) => L.find((x) => x.id === id), club = (id: any) => par(D.clubs, id), eqs = (t: O) => D.equipes.filter((e) => e.tournoi_id === t.id), ins = (e: O) => D.inscrits.filter((i) => i.equipe_id === e.id && i.statut === 'inscrit'), min = (s: string) => s.trim().toLowerCase()
const mesR = (c: any) => D.membres.filter((m) => m.club_id === c && m.user_id === moi), admin = (c: any) => mesR(c).some((m) => !m.categorie), gere = (c: any, k: string) => mesR(c).some((m) => !m.categorie || m.categorie === k)
const tour = (id: any) => { const t = par(D.tournois, id); return t && gere(t.club_id, t.cat) ? t : refus('Tournoi introuvable dans votre espace') }
const equi = (id: any) => { const e = par(D.equipes, id), t = e && par(D.tournois, e.tournoi_id); return e && e.club_id && gere(e.club_id, t!.cat) ? e : refus('Équipe introuvable dans votre espace') }
const trn = (e: O) => par(D.tournois, e.tournoi_id)!, nj = (t: O) => eqs(t).filter((e) => e.statut === 'acceptee').reduce((a, e) => a + ins(e).length, 0)
const dus = (t: O) => { const p = t.frais_payes, n = nj(t) * 20; return t.formule === 'direct' ? Math.max((Math.min(600 + 200 * Math.max(0, t.places - 8), 3000)) - p, 0) : p > 0 && n - p <= 100 ? 0 : Math.max(n - p, 0) }
const commence = (t: O) => t.matchs.some((m: O) => m.etat.st !== 'next'), ouvert = (t: O) => commence(t) || (!dus(t) && (nj(t) > 0 || t.formule === 'direct')), prises = (t: O) => eqs(t).filter((e) => ['acceptee', 'invitee'].includes(e.statut)).length
const fiche = (t: O) => { const c = club(t.club_id)!; return { id: t.id, formule: t.formule, nom: t.nom, cat: t.cat, debut: t.debut, fin: t.fin, lieu: t.lieu, places: t.places, prises: prises(t), validation: t.validation, date_limite: t.date_limite, date_desistement: t.date_desistement, regles: t.regles, club_id: t.club_id, organisateur: c.nom, logo: c.logo, annule: t.annule, direct: !!t.fige && ouvert(t) } }
const resume = (e: O) => { const L = ins(e), c = club(e.club_id); return { id: e.id, nom: e.nom, statut: e.statut, club_id: e.club_id, club: c?.nom ?? null, logo: c?.logo ?? e.logo ?? null, par_orga: !!e.par_orga, acompte: e.acompte, regle: e.regle, retrait: e.retrait, n: L.length, g: L.filter((i) => i.gardien).length, lic: L.filter((i) => i.licence).length, sc: L.filter((i) => i.surclasse).length, rf: L.filter((i) => i.renfort).length, dispo: D.inscrits.filter((i) => i.equipe_id === e.id && i.statut === 'propose').length, st: D.encadrants.filter((x) => x.equipe_id === e.id).length } }
const tri = (L: O[], f: (x: O) => string) => L.sort((a, b) => f(a).localeCompare(f(b), 'fr')), oter = (k: keyof typeof D, f: (x: O) => boolean) => { D[k] = D[k].filter((x) => !f(x)) }
const libre = (t: O, m = 'Le tournoi est complet') => { if (prises(t) >= t.places) refus(m) }, pris = (t: O, n: string) => { if (eqs(t).some((e) => min(e.nom) === min(n) && e.statut !== 'refusee')) refus('Une équipe porte déjà ce nom dans ce tournoi') }
const neuve = (t: O, o: O) => { const e = { id: uid(), tournoi_id: t.id, club_id: null, email: '', statut: 'acceptee', jeton: uid(), acompte: false, regle: false, retrait: null, ...o }; D.equipes.push(e); return e }
const age = (n: string, t: O) => { const k = categorie(n, t.debut), d = rang(t.cat) - rang(k); if (d < 0) refus(`Trop âgé : ce joueur est ${k}, le tournoi est ${t.cat}`); if (d > 1) refus(`Trop jeune : ce joueur est ${k}, il ne peut monter que d’une catégorie`); return d === 1 ? k : null }
const inscrire = (e: O, j: string | null, nom: string, numero: number | null, licence: string, gardien: boolean, surclasse: string | null, renfort: string | null) => {
  const r = trn(e).regles, L = ins(e); nom = (nom ?? '').trim()
  if (e.statut !== 'acceptee') refus('L’équipe n’a pas encore sa place dans le tournoi'); if (trn(e).fin < TOD) refus('Le tournoi est terminé'); if (nom.length < 2) refus('Indiquez le prénom et le nom')
  if (L.some((i) => min(i.nom) === min(nom) || (j && i.joueur_id === j))) refus(`${nom} est déjà dans l’équipe`); if (L.length >= r.max) refus(`La liste est complète, ${r.max} joueurs au maximum`)
  if (gardien && L.filter((i) => i.gardien).length >= r.gmax) refus('Le nombre maximum de gardiens est atteint'); if (renfort && r.rf != null && L.filter((i) => i.renfort).length >= r.rf) refus(`L’organisateur accepte ${r.rf} renfort(s) au maximum par équipe`)
  const x = j && D.inscrits.find((i) => i.equipe_id === e.id && i.joueur_id === j); if (x) return void Object.assign(x, { statut: 'inscrit', surclasse, renfort })
  D.inscrits.push({ id: uid(), equipe_id: e.id, joueur_id: j, nom, numero, licence: licence ?? '', gardien: !!gardien, surclasse, renfort, statut: 'inscrit' })
}
const lot = (L: O[], f: (x: O) => 'a' | 'm') => { let ajoutes = 0, maj = 0; const ignores: string[] = []; for (const x of L) try { if (f(x) === 'a') ajoutes++; else maj++ } catch { ignores.push(x.nom) } return { ajoutes, maj, ignores } }
const F: Record<string, (p: O) => unknown> = {
  mon_compte: () => ({ clubs: tri(D.clubs.filter((c) => mesR(c.id).length).map((c) => ({ ...c, admin: admin(c.id), cats: mesR(c.id).map((m) => m.categorie).filter(Boolean) })), (c) => c.nom), joueurs: D.joueurs.filter((j) => j.user_id === moi).length }),
  compte_supprimer: () => { oter('joueurs', (j) => j.user_id === moi); oter('membres', (m) => m.user_id === moi) },
  clubs_liste: () => tri(D.clubs.map(({ id, nom, commune }) => ({ id, nom, commune })), (c) => c.nom),
  club_creer: (p) => { if (D.clubs.some((c) => min(c.nom) === min(p.p_nom) && min(c.commune) === min(p.p_commune))) refus('Ce club a déjà un espace. Demandez une invitation à son administrateur.'); const id = uid(); D.clubs.push({ id, nom: p.p_nom.trim(), commune: p.p_commune.trim(), logo: null }); D.membres.push({ id: uid(), club_id: id, user_id: moi, categorie: null, nom: p.p_responsable }); return id },
  club_modifier: (p) => { if (!admin(p.p_club)) refus('Seul un administrateur du club peut modifier l’espace'); Object.assign(club(p.p_club)!, { nom: p.p_nom, commune: p.p_commune, logo: p.p_logo || null }) },
  club_detail: ({ p_club: c }) => {
    const a = admin(c), ks = mesR(c).map((m) => m.categorie).filter(Boolean), vu = (k: string) => a || ks.includes(k) || (k === 'Seniors' && ks.includes('Loisir')); if (!mesR(c).length) refus('Club introuvable dans vos espaces')
    const nb = (j: O, ici: boolean) => D.inscrits.filter((i) => i.joueur_id === j.id && i.statut === 'inscrit' && (par(D.equipes, i.equipe_id)!.club_id === c) === ici).length
    return { admin: a, cats: ks, membres: D.membres.filter((m) => m.club_id === c).map((m) => ({ id: m.id, nom: m.nom, categorie: m.categorie, moi: m.user_id === moi })), invitations: a ? D.invitations.filter((i) => i.club_id === c) : [],
      joueurs: tri(D.joueurs.filter((j) => j.club_id === c && j.statut !== 'refuse').map((j) => ({ id: j.id, nom: j.nom, cat: categorie(j.naissance), annee: +j.naissance.slice(0, 4), gardien: j.gardien, statut: j.statut, tournois: nb(j, true), renforts: nb(j, false) })).filter((j) => vu(j.cat)), (j) => rang(j.cat) + j.nom),
      organises: tri(D.tournois.filter((t) => t.club_id === c && vu(t.cat)), (t) => t.debut).map((t) => ({ ...fiche(t), confirmees: eqs(t).filter((e) => e.statut === 'acceptee').length, demandes: eqs(t).filter((e) => e.statut === 'demande').length, joueurs: nj(t), dus: dus(t), payes: t.frais_payes })),
      engagees: tri(D.equipes.filter((e) => e.club_id === c && vu(trn(e).cat)), (e) => trn(e).debut).map((e) => ({ equipe: resume(e), tournoi: fiche(trn(e)) })) }
  },
  membre_inviter: (p) => { const jeton = uid(); D.invitations.push({ id: uid(), club_id: p.p_club, nom: p.p_nom, email: p.p_email, categorie: p.p_categorie, jeton }); return jeton },
  invitation_annuler: (p) => oter('invitations', (i) => i.id === p.p_id),
  invitation_voir: (p) => { const i = D.invitations.find((x) => x.jeton === p.p_jeton); return i ? { club: club(i.club_id)!.nom, categorie: i.categorie, nom: i.nom } : null },
  invitation_accepter: (p) => { const i = D.invitations.find((x) => x.jeton === p.p_jeton) ?? refus('Cette invitation n’est plus valable'); D.membres.push({ id: uid(), club_id: i.club_id, user_id: moi, categorie: i.categorie, nom: p.p_nom }); oter('invitations', (x) => x === i); return i.club_id },
  membre_retirer: (p) => { const m = par(D.membres, p.p_id)!; if (!m.categorie && D.membres.filter((x) => x.club_id === m.club_id && !x.categorie).length < 2) refus('Le club doit garder au moins un administrateur'); oter('membres', (x) => x === m) },
  joueur_enregistrer: (p) => {
    if (!p.p_naissance || p.p_naissance > `${+TOD.slice(0, 4) - 3}${TOD.slice(4)}` || p.p_naissance < '1930') refus('Vérifiez la date de naissance'); if (p.p_moi && p.p_naissance > `${+TOD.slice(0, 4) - 15}${TOD.slice(4)}`) refus('Avant 15 ans, un parent crée le compte')
    const o = { nom: p.p_nom.trim(), naissance: p.p_naissance, licence: p.p_licence ?? '', gardien: !!p.p_gardien, club_id: p.p_club }, j = par(D.joueurs, p.p_id)
    if (!j) { const id = uid(); D.joueurs.push({ id, user_id: moi, statut: 'attente', ...o }); return id } const same = j.club_id === o.club_id && j.naissance === o.naissance && j.nom === o.nom && j.statut === 'ok'; Object.assign(j, o, { statut: same ? 'ok' : 'attente' }); return j.id
  },
  joueur_supprimer: (p) => { D.inscrits.forEach((i) => { if (i.joueur_id === p.p_id) i.nom = 'Joueur retiré' }); oter('joueurs', (j) => j.id === p.p_id) },
  joueur_decision: (p) => { par(D.joueurs, p.p_id)!.statut = p.p_ok ? 'ok' : 'refuse' },
  espace_participant: () => D.joueurs.filter((j) => j.user_id === moi).map((j) => { const c = club(j.club_id); return { ...j, cat: categorie(j.naissance), club: c?.nom ?? null, logo: c?.logo ?? null,
    tournois: tri(D.equipes.filter((e) => { const t = trn(e); return t.fin >= TOD && !t.annule && ['acceptee', 'demande'].includes(e.statut) && (D.inscrits.some((i) => i.equipe_id === e.id && i.joueur_id === j.id) || (j.statut === 'ok' && e.club_id === j.club_id && rang(categorie(j.naissance, t.debut)) === rang(t.cat))) }), (e) => trn(e).debut).map((e) => { const i = D.inscrits.find((x) => x.equipe_id === e.id && x.joueur_id === j.id); return { equipe_id: e.id, equipe: e.nom, statut: e.statut, regle: e.regle, inscrit: i?.statut ?? null, inscrit_id: i?.id ?? null, surclasse: i?.surclasse ?? null, renfort: !!i?.renfort, tournoi: fiche(trn(e)) } }) } }),
  presence_proposer: (p) => { const j = par(D.joueurs, p.p_joueur)!, e = par(D.equipes, p.p_equipe)!; if (e.statut !== 'acceptee' || trn(e).formule === 'direct') refus('Cette équipe n’est pas ouverte à ce joueur'); D.inscrits.push({ id: uid(), equipe_id: e.id, joueur_id: j.id, nom: j.nom, numero: null, licence: j.licence, gardien: j.gardien, surclasse: null, renfort: null, statut: 'propose' }) },
  presence_retirer: (p) => oter('inscrits', (i) => i.id === p.p_inscrit),
  tournoi_enregistrer: ({ p_id, p_club, p }) => {
    const t = p_id && tour(p_id), o = { nom: p.nom.trim(), debut: p.debut, fin: p.fin || p.debut, lieu: p.lieu ?? '', places: p.places, validation: p.validation, date_limite: p.date_limite, date_desistement: p.date_desistement, regles: { fix: 0, price: 0, gmin: 0, smin: 0, sp: 0, ac: 0, ap: 'date', dr: 'pct', dp: 50, dj: 'transf', pol: 'orga', lic: 'opt', ...p.regles } }
    if (t) { if (commence(t)) refus('Le tournoi a commencé, ses règles ne changent plus'); if (o.places < prises(t)) refus(`${prises(t)} équipes ont déjà une place`); Object.assign(t, o); return t.id }
    const id = uid(); D.tournois.push({ id, formule: p.formule, club_id: p_club, cat: p.cat, orga: {}, fige: null, chrono: {}, retard: 0, matchs: [], frais_payes: 0, frais_par: [], annule: false, ...o }); return id
  },
  tournoi_annuler: (p) => { const t = tour(p.p_id); if (commence(t)) refus('Un tournoi commencé ne peut pas être annulé'); t.annule = true; t.fige = null },
  tournois_publics: () => tri(D.tournois.filter((t) => !t.annule), (t) => t.debut + t.nom).map(fiche),
  tournoi_gestion: (p) => {
    const t = tour(p.p_id), o = ouvert(t), b = !o && TOD >= t.debut
    return { ...fiche(t), ouvert: o, bloque: b, commence: commence(t), joueurs: nj(t), dus: dus(t), payes: t.frais_payes, payes_par: t.frais_par, orga: b ? null : t.orga, fige: b ? null : t.fige, chrono: t.chrono, retard: t.retard, matchs: b ? [] : t.matchs, equipes: eqs(t).map((e) => ({ ...resume(e), jeton: e.club_id ? null : e.jeton, email: e.email, inscrits: b ? [] : ins(e), encadrants: b ? [] : D.encadrants.filter((x) => x.equipe_id === e.id) })) }
  },
  orga_enregistrer: (p) => { const t = tour(p.p_id); if (commence(t)) refus('Le tournoi a commencé, le planning est figé'); Object.assign(t, { orga: p.p_orga, fige: null, matchs: [] }) },
  equipe_engager: (p) => { const t = par(D.tournois, p.p_tournoi)!; libre(t); pris(t, p.p_nom); return neuve(t, { club_id: p.p_club, nom: p.p_nom.trim(), statut: t.validation && t.club_id !== p.p_club ? 'demande' : 'acceptee' }).id },
  equipe_inviter: (p) => { const t = tour(p.p_tournoi); libre(t, 'Toutes les places sont prises'); pris(t, p.p_nom); return neuve(t, { nom: p.p_nom.trim(), email: p.p_email ?? '', statut: 'invitee' }).jeton },
  equipes_poser: (p) => {
    const t = tour(p.p_tournoi), L = (p.p_equipes as O[]).map((x) => ({ nom: x.nom.trim(), club_id: club(x.club) ? x.club : null, par_orga: !!club(x.club), logo: x.logo || null })), d = t.formule === 'direct'
    if (commence(t)) refus('Le tournoi a commencé, les équipes ne changent plus'); if (L.some((x) => x.nom.length < 2 || x.nom.length > 60)) refus('Un nom d’équipe contient de 2 à 60 caractères'); if (new Set(L.map((x) => min(x.nom))).size < L.length) refus('Deux équipes portent le même nom')
    if (d) { if (L.length > t.places) refus(`Le tournoi compte ${t.places} équipes. Augmentez d’abord ce nombre.`); const av = eqs(t); oter('equipes', (e) => e.tournoi_id === t.id); L.forEach((x) => { const e = av.find((y) => min(y.nom) === min(x.nom)); if (e) D.equipes.push(Object.assign(e, x)); else neuve(t, x) }) }
    else { if (prises(t) + L.length > t.places) refus('Il ne reste pas assez de places'); L.forEach((x) => { pris(t, x.nom); neuve(t, { ...x, statut: x.club_id ? 'acceptee' : 'invitee' }) }) }
  },
  equipe_logo: (p) => { const e = par(D.equipes, p.p_id)!; tour(e.tournoi_id); e.logo = p.p_logo || null },
  equipe_delier: (p) => { Object.assign(equi(p.p_id), { club_id: null, par_orga: false }) },
  engagement_voir: (p) => { const e = D.equipes.find((x) => x.jeton === p.p_jeton && !x.club_id && x.statut === 'invitee'); return e ? { nom: e.nom, tournoi: fiche(trn(e)) } : null },
  engagement_accepter: (p) => { const e = D.equipes.find((x) => x.jeton === p.p_jeton && x.statut === 'invitee') ?? refus('Cette invitation n’est plus valable'); Object.assign(e, { club_id: p.p_club, statut: 'acceptee' }); return e.id },
  equipe_decision: (p) => { const e = par(D.equipes, p.p_id)!; if (p.p_ok) libre(tour(e.tournoi_id)); e.statut = p.p_ok ? 'acceptee' : 'refusee' },
  equipe_pointer: (p) => { const e = par(D.equipes, p.p_id)!; e[p.p_champ] = p.p_valeur; if (p.p_champ === 'regle' && p.p_valeur) e.acompte = true },
  equipe_retirer: (p) => { const e = par(D.equipes, p.p_id)!, t = trn(e); if (commence(t)) refus('Le tournoi a commencé'); if (['invitee', 'demande'].includes(e.statut)) oter('equipes', (x) => x === e); else Object.assign(e, { statut: 'retiree', retrait: { par: gere(t.club_id, t.cat) ? 'orga' : 'club', le: TOD } }) },
  equipe_reintegrer: (p) => { const e = par(D.equipes, p.p_id)!; libre(trn(e)); Object.assign(e, { statut: 'acceptee', retrait: null }) },
  equipe_detail: (p) => { const e = equi(p.p_id), t = trn(e); return { equipe: resume(e), tournoi: { ...fiche(t), commence: commence(t) }, inscrits: D.inscrits.filter((i) => i.equipe_id === e.id).map((i) => ({ ...i, relie: !!i.joueur_id })), encadrants: D.encadrants.filter((x) => x.equipe_id === e.id),
    choix: D.joueurs.filter((j) => j.club_id === e.club_id && j.statut === 'ok').map((j) => ({ id: j.id, nom: j.nom, cat: categorie(j.naissance, t.debut), gardien: j.gardien, ecart: rang(t.cat) - rang(categorie(j.naissance, t.debut)) })).filter((j) => [0, 1].includes(j.ecart) && !ins(e).some((i) => i.joueur_id === j.id)).sort((a, b) => a.ecart - b.ecart || a.nom.localeCompare(b.nom)),
    precedentes: D.equipes.filter((x) => x.club_id === e.club_id && x !== e && trn(x).cat === t.cat && ins(x).length).map((x) => ({ id: x.id, nom: trn(x).nom })) } },
  inscrit_ajouter: (p) => { const e = equi(p.p_equipe); if (!p.p_joueur) { inscrire(e, null, p.p_nom, null, '', p.p_gardien, null, null); return null } const j = par(D.joueurs, p.p_joueur)!; inscrire(e, j.id, j.nom, null, j.licence, j.gardien, age(j.naissance, trn(e)), null); const c = D.inscrits.find((i) => i.joueur_id === j.id && i.statut === 'inscrit' && i.equipe_id !== e.id && trn(par(D.equipes, i.equipe_id)!).debut === trn(e).debut); return c ? trn(par(D.equipes, c.equipe_id)!).nom : null },
  renfort_ajouter: (p) => { const e = equi(p.p_equipe); if (!p.p_naissance) refus('Vérifiez la date de naissance'); if ((p.p_club ?? '').trim().length < 2) refus('Indiquez son club'); if (min(club(e.club_id)!.nom) === min(p.p_club)) refus('Ce joueur est de votre club, choisissez-le parmi vos joueurs'); inscrire(e, null, p.p_nom, null, p.p_licence, p.p_gardien, age(p.p_naissance, trn(e)), p.p_club.trim()); return null },
  inscrits_coller: (p) => { const e = equi(p.p_equipe); return lot(p.p_liste, (x) => { const i = ins(e).find((y) => min(y.nom) === min(x.nom)); if (i) { if (x.numero) i.numero = +x.numero; if (x.licence) i.licence = x.licence; return 'm' } inscrire(e, null, x.nom, +x.numero || null, x.licence, x.gardien, null, null); return 'a' }) },
  effectif_reprendre: (p) => { const e = equi(p.p_equipe); return lot(ins(equi(p.p_source)), (x) => { const j = par(D.joueurs, x.joueur_id); inscrire(e, x.joueur_id, x.nom, x.numero, x.licence, x.gardien, j ? age(j.naissance, trn(e)) : x.surclasse, x.renfort); return 'a' }) },
  inscrit_modifier: (p) => { Object.assign(par(D.inscrits, p.p_id)!, { numero: p.p_numero, licence: p.p_licence ?? '' }) },
  inscrit_retirer: (p) => oter('inscrits', (i) => i.id === p.p_id),
  presence_decision: (p) => { const i = par(D.inscrits, p.p_id)!; if (p.p_ok) inscrire(equi(i.equipe_id), i.joueur_id, i.nom, i.numero, i.licence, i.gardien, i.surclasse, i.renfort); else oter('inscrits', (x) => x === i) },
  encadrant_ajouter: (p) => { const e = equi(p.p_equipe); if (D.encadrants.filter((x) => x.equipe_id === e.id).length >= trn(e).regles.smax) refus('Le nombre maximum d’encadrants est atteint'); D.encadrants.push({ id: uid(), equipe_id: e.id, nom: p.p_nom, role: p.p_role, licence: p.p_licence ?? '' }) },
  encadrant_retirer: (p) => oter('encadrants', (x) => x.id === p.p_id),
  direct_ouvrir: (p) => { const t = tour(p.p_id); if (commence(t)) refus('Le tournoi a déjà commencé'); if (!ouvert(t)) refus('Réglez d’abord les frais Jour J'); Object.assign(t, { fige: p.p_fige, chrono: {}, retard: 0, matchs: p.p_matchs.map((etat: O, i: number) => ({ i, etat })) }) },
  match_enregistrer: (p) => { const t = tour(p.p_tournoi); p.p_matchs.forEach((x: O) => { t.matchs[x.i] = x }) },
  chrono_enregistrer: (p) => { Object.assign(tour(p.p_tournoi), { chrono: p.p_chrono, retard: p.p_retard }) },
  direct_public: (p) => { const t = par(D.tournois, p.p_id); if (!t || t.annule) return null; return { ...fiche(t), ...(t.fige && ouvert(t) ? { publie: true, fige: t.fige, chrono: t.chrono, retard: t.retard, heure: new Date().toISOString(), logos: Object.fromEntries(eqs(t).map((e) => [e.nom, club(e.club_id)?.logo ?? e.logo]).filter((x) => x[1])), matchs: t.matchs } : { publie: false }) } },
}
const copie = (x: unknown) => x === undefined ? null : JSON.parse(JSON.stringify(x))
const ecoute = new Set<(e: string, s: any) => void>(), session = () => moi ? { user: { id: moi, email: mail } } : null, bon = { data: {}, error: null }
const entrer = (id: string | null, m = '') => { moi = id; mail = m; ecoute.forEach((f) => f(id ? 'SIGNED_IN' : 'SIGNED_OUT', session())) }
export const choisir = (id: string) => { moi = id || null; mail = id ? `${id}@exemple.fr` : '' }
export const role = () => moi ?? ''
export const recommencer = () => { D = semer(); choisir('camille') }
export const supabase: any = {
  rpc: async (nom: string, args: O = {}) => { try { return { data: copie(F[nom](copie(args))), error: null } } catch (e) { return { data: null, error: e instanceof Refus ? { code: 'P0001', message: e.message } : (console.error(nom, e), { message: String(e) }) } } },
  auth: {
    getSession: async () => ({ data: { session: session() } }),
    onAuthStateChange: (f: (e: string, s: any) => void) => { ecoute.add(f); return { data: { subscription: { unsubscribe: () => ecoute.delete(f) } } } },
    signInWithPassword: async ({ email }: O) => { entrer('camille', email); return bon },
    signUp: async ({ email }: O) => { entrer(uid(), email); return { data: { session: session() }, error: null } },
    signOut: async () => { entrer(null); return bon }, resetPasswordForEmail: async () => bon, updateUser: async () => bon,
  },
  functions: { invoke: async (_n: string, { body }: O) => { const t = tour(body.tournoi), d = dus(t), m = mesR(t.club_id)[0]; t.frais_payes += d; const q = `${m.nom}${m.categorie ? ', espace ' + m.categorie : ', administrateur du club'}`; if (!t.frais_par.includes(q)) t.frais_par.push(q); return { data: { interne: `/tournoi/${t.id}?paiement=ok` }, error: null } } },
}
