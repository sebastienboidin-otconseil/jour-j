import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { rpc, type Fiche } from '../lib/api'
import { Attente, Champ, dates, useAction, useCharge, useCompte } from '../lib/ui'
import { Connexion } from './Connexion'
/** Lien reçu par un responsable de catégorie, ou par un club invité à un tournoi. */
export default function Invitation({ type }: { type: 'club' | 'tournoi' }) {
  const { jeton } = useParams(), { session, compte, pret, recharger } = useCompte(), nav = useNavigate(), { occupe, lancer } = useAction(), [nom, setNom] = useState<string | null>(null), [club, setClub] = useState('')
  const { data, err } = useCharge(() => rpc<{ club?: string; categorie?: string | null; nom: string; tournoi?: Fiche } | null>(type === 'club' ? 'invitation_voir' : 'engagement_voir', { p_jeton: jeton }), [jeton, type]), [charge, setCharge] = useState(false)
  if (err) return <p className="err">{err}</p>
  if (!pret) return <Attente />
  if (!data) { if (!charge) setTimeout(() => setCharge(true), 2500); return charge ? <div className="st"><h1>Invitation introuvable</h1><p>Le lien a déjà servi, ou il a expiré. Demandez-en un nouveau.</p><Link className="b" to="/" style={{ justifySelf: 'start' }}>Accueil</Link></div> : <Attente /> }
  const t = data.tournoi, miens = t ? compte?.clubs.filter((c) => c.admin || c.cats.includes(t.cat)) ?? [] : [], c = miens.find((x) => x.id === club) ?? miens[0]
  const texte = t ? <><h1>{t.nom}</h1><p style={{ fontSize: 19 }}>{t.organisateur} invite <b>{data.nom}</b> à son tournoi {t.cat}, {dates(t)}{t.lieu && `, ${t.lieu}`}.</p></> : <><h1>{data.club}</h1><p style={{ fontSize: 19 }}>Vous êtes invité comme {data.categorie ? <b>responsable {data.categorie}</b> : <b>administrateur du club</b>}.</p></>
  if (!session) return <div className="st" style={{ gap: 28 }}><div className="st">{texte}<p>Connectez-vous ou créez votre compte pour accepter.</p></div><Connexion espace="club" /></div>
  return <div className="st" style={{ maxWidth: 620 }}>{texte}{t ? c ? <form className="st" onSubmit={(e) => { e.preventDefault(); lancer(async () => nav('/equipe/' + await rpc<string>('engagement_accepter', { p_jeton: jeton, p_club: c.id })), 'Invitation acceptée') }}><Champ l="Votre club"><select value={c.id} onChange={(e) => setClub(e.target.value)}>{miens.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</select></Champ><div><button className="b" disabled={occupe}>Accepter l’invitation</button></div></form> : <><p>Créez d’abord l’espace de votre club, puis rouvrez ce lien.</p><Link className="b" to="/club" style={{ justifySelf: 'start' }}>Créer l’espace de mon club</Link></>
    : <form className="st" onSubmit={(e) => { e.preventDefault(); lancer(async () => { const id = await rpc<string>('invitation_accepter', { p_jeton: jeton, p_nom: nom ?? data.nom }); await recharger(); nav('/club/' + id) }, 'Bienvenue dans l’espace du club') }}><Champ l="Votre prénom et votre nom"><input required minLength={2} maxLength={60} value={nom ?? data.nom} onChange={(e) => setNom(e.target.value)} /></Champ><div><button className="b" disabled={occupe}>Accepter l’invitation</button></div></form>}</div>
}
