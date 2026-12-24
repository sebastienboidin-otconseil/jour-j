// Tout ce qui changerait avec le nom de la marque se trouve ici (et dans index.html).
export const NOM = 'Jour J'
export const CONTACT = 'olitom.sci@gmail.com'
export const EDITEUR = {
  nom: 'EI BOIDIN Sébastien, nom commercial OT Conseil', forme: 'Entreprise individuelle',
  adresse: '276 route de Pernes, 84210 Saint-Didier, France', siret: '102 133 527 00014', ape: '7022Z',
  tva: 'TVA non applicable, article 293 B du Code général des impôts', directeur: 'Sébastien Boidin',
}
export const CATS = ['U7', 'U9', 'U11', 'U13', 'U15', 'U18', 'U20', 'Loisir']
// Mêmes tarifs que dans la base (interne.frais_dus et interne.prix_direct), en euros
export const prixComplet = (joueurs: number) => joueurs * .2
export const prixDirect = (equipes: number) => equipes <= 8 ? 5 : Math.min(equipes * 2, 30)
export const detailDirect = (equipes: number) => equipes <= 8 ? 'forfait promotionnel jusqu’à 8 équipes' : equipes > 15 ? `prix plafonné, pour ${equipes} équipes` : `${equipes} équipes × 2 €`
