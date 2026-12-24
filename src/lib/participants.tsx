import { logoConnu } from '../moteur/clubs'
import { rpc } from './api'
import { Ecusson, lireLogo, say, useCharge } from './ui'
export interface ClubCourt { id: string; nom: string; commune: string }
/** Ce que l'organisateur a précisé pour une équipe. club vide = il a choisi de ne pas la relier. */
export type Precis = Record<string, { club?: string; logo?: string }>
const cle = (n: string) => n.trim().toLowerCase(), mots = (n: string) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter((x) => x && !/^(les?|la|l|de|du|des|d|hc|hockey|club|sur|glace|equipe|u?\d{1,2}|[a-h])$/.test(x))
export const lignes = (s: string) => s.split(/\r?\n/).map((x) => x.trim()).filter(Boolean)
export const useClubs = () => useCharge(() => rpc<ClubCourt[]>('clubs_liste'), []).data ?? []
/** Le club inscrit sur le site qui correspond à ce nom d'équipe, s'il n'y en a qu'un. */
export function trouverClub(nom: string, clubs: ClubCourt[]): ClubCourt | undefined {
  const m = mots(nom), s = m.join(' '); if (!s) return
  const exact = clubs.filter((c) => mots(c.nom).join(' ') === s); if (exact.length === 1) return exact[0]
  const l = logoConnu(nom), L = clubs.filter((c) => { const v = mots(c.commune); return v.length > 0 && v.every((x) => m.includes(x)) || (l && logoConnu(c.nom) === l) })
  return L.length === 1 ? L[0] : undefined
}
export const resoudre = (noms: string[], p: Precis, clubs: ClubCourt[]) => noms.map((nom) => { const x = p[cle(nom)] ?? {}; return { nom, club: (x.club ?? trouverClub(nom, clubs)?.id) || null, logo: x.logo || null } })
/** Sous la liste des noms : le logo et le club de chaque équipe. */
export function Participants({ noms, precis, setPrecis, clubs, fige }: { noms: string[]; precis: Precis; setPrecis: (p: Precis) => void; clubs: ClubCourt[]; fige?: boolean }) {
  if (!noms.length) return null
  const L = resoudre(noms, precis, clubs), poser = (n: string, x: Precis[string]) => setPrecis({ ...precis, [cle(n)]: { ...precis[cle(n)], ...x } }), manque = L.filter((x) => !x.club && !x.logo && !logoConnu(x.nom)).length
  return <div className="st" style={{ gap: 10 }}><p>{manque ? <><b>{manque > 1 ? `${manque} logos inconnus.` : '1 logo inconnu.'}</b> Ajoutez-les si vous les avez, sinon un écusson avec les initiales s’affiche.</> : 'Tous les logos sont trouvés.'}</p><ul className="ptc">{L.map((x, i) => { const c = clubs.find((k) => k.id === x.club), connu = !!(c || x.logo || logoConnu(x.nom)); return <li key={i}><Ecusson nom={c?.nom ?? x.nom} logo={c ? null : x.logo} z={40} /><b>{x.nom}</b>
    <label><span className="sub">{c ? 'Ajoutée à l’espace de' : 'Club sur le site'}</span><select disabled={fige} aria-label={`Club de ${x.nom}`} value={x.club ?? ''} onChange={(e) => poser(x.nom, { club: e.target.value })}><option value="">Aucun</option>{clubs.map((k) => <option key={k.id} value={k.id}>{k.nom}</option>)}</select></label>
    {!c && !fige && <span className="row" style={{ gap: 10 }}><label className={`b lb ${connu ? 'o' : ''}`}>{connu ? 'Changer le logo' : 'Ajouter le logo'}<input type="file" accept="image/*" aria-label={`Logo de ${x.nom}`} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) lireLogo(f).then((l) => poser(x.nom, { logo: l }), (r) => say(r.message)) }} /></label>{x.logo && <button type="button" className="lk" onClick={() => poser(x.nom, { logo: '' })}>Retirer</button>}</span>}</li> })}</ul></div>
}
