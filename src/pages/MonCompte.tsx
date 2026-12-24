import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CONTACT } from '../config'
import { rpc, supabase } from '../lib/api'
import { Confirmer, useAction, useCompte } from '../lib/ui'
export default function MonCompte() {
  const { session, compte } = useCompte(), [sup, setSup] = useState(false), { occupe, lancer } = useAction(), nav = useNavigate()
  return <div className="st" style={{ gap: 26 }}><h1 style={{ textTransform: 'uppercase' }}>Mon compte</h1><p>Connecté avec <b>{session?.user.email}</b>.</p>{compte && compte.clubs.length > 0 && <div><h3>Mes clubs</h3><ul className="pl">{compte.clubs.map((c) => <li key={c.id}><Link to={'/club/' + c.id}>{c.nom}</Link><span className="sub">{c.admin ? 'Administrateur' : c.cats.join(', ')}</span></li>)}</ul></div>}
    <div className="row"><Link className="b o" to="/mot-de-passe">Changer de mot de passe</Link><button className="b" onClick={() => lancer(async () => { await supabase.auth.signOut(); nav('/') })}>Se déconnecter</button></div>
    <section className="st" style={{ borderTop: '1px solid var(--line)', paddingTop: 22 }}><h3>Mes données</h3><p>Pour une copie de vos données ou une question : <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p><div><button className="b o" onClick={() => setSup(true)}>Supprimer mon compte</button></div></section>
    {sup && <Confirmer titre="Supprimer votre compte ?" ok={occupe ? 'Suppression…' : 'Supprimer définitivement'} danger fermer={() => setSup(false)} valider={() => lancer(async () => { await rpc('compte_supprimer'); await supabase.auth.signOut({ scope: 'local' }); nav('/') }, 'Compte supprimé')}><p>Votre compte et les joueurs que vous y avez ajoutés sont effacés. Les noms sont retirés des équipes. C’est définitif.</p></Confirmer>}</div>
}
