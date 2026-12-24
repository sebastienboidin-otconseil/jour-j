import { useContext, useState, type FormEvent } from 'react'
import { DirectBase } from '../lib/base'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/api'
import { Champ, say, useAction, useCompte } from '../lib/ui'

const FR: [RegExp, string][] = [[/invalid login/i, 'E-mail ou mot de passe incorrect'], [/not confirmed/i, 'Confirmez d’abord votre adresse avec le lien reçu par e-mail'], [/already registered/i, 'Un compte existe déjà avec cet e-mail'], [/rate limit|security purposes/i, 'Trop d’essais. Patientez une minute, puis réessayez.'], [/password.*(least|short|weak)|weak/i, 'Choisissez un mot de passe d’au moins 8 caractères'], [/different from the old/i, 'Choisissez un mot de passe différent de l’ancien']]
const enFr = (e: Error) => new Error(FR.find(([r]) => r.test(e.message))?.[1] ?? 'La connexion n’a pas abouti. Réessayez dans un instant.')

export function Connexion({ espace }: { espace: 'club' | 'participant' }) {
  const base = useContext(DirectBase)
  const [vue, setVue] = useState<'in' | 'new' | 'oubli'>('in'), [mail, setMail] = useState(''), [mdp, setMdp] = useState(''), [envoye, setEnvoye] = useState(''), { occupe, lancer } = useAction(), club = espace === 'club'
  const envoyer = (e: FormEvent) => {
    e.preventDefault()
    lancer(async () => {
      if (vue === 'oubli') { const { error } = await supabase.auth.resetPasswordForEmail(mail, { redirectTo: location.origin + '/mot-de-passe' }); if (error) throw enFr(error); setEnvoye('Si un compte existe, un lien vient d’être envoyé à cette adresse.'); return }
      if (vue === 'new') { const { data, error } = await supabase.auth.signUp({ email: mail, password: mdp, options: { emailRedirectTo: location.href } }); if (error) throw enFr(error); if (!data.session) setEnvoye('Compte créé. Ouvrez le lien reçu par e-mail pour confirmer votre adresse.'); return }
      const { error } = await supabase.auth.signInWithPassword({ email: mail, password: mdp }); if (error) throw enFr(error)
    })
  }
  return <div className="lgn"><section className="du k"><h1 style={{ fontSize: 'clamp(38px,5vw,62px)' }}>{club ? 'Espace club' : 'Espace participant'}</h1><p>{club ? 'Engagez vos équipes dans les tournois et organisez les vôtres.' : 'Retrouvez les tournois de votre club et suivez vos inscriptions, ou celles de votre enfant.'}</p>
    {envoye ? <div className="st" role="status"><p><b>{envoye}</b></p><p>Pensez à regarder dans les courriers indésirables.</p><button className="b y" style={{ justifySelf: 'start' }} onClick={() => { setEnvoye(''); setVue('in') }}>Revenir à la connexion</button></div> :
      <form className="st" style={{ gap: 16 }} onSubmit={envoyer}><h3>{{ in: 'Se connecter', new: 'Créer mon compte', oubli: 'Mot de passe oublié' }[vue]}</h3>
        <Champ l="E-mail"><input type="email" id="mail" autoComplete="email" required value={mail} onChange={(e) => setMail(e.target.value)} /></Champ>
        {vue !== 'oubli' && <Champ l={vue === 'new' ? 'Mot de passe, 8 caractères au moins' : 'Mot de passe'}><input type="password" id="mdp" autoComplete={vue === 'new' ? 'new-password' : 'current-password'} minLength={vue === 'new' ? 8 : 1} required value={mdp} onChange={(e) => setMdp(e.target.value)} /></Champ>}
        {vue === 'new' && <p className="sm">En créant un compte, vous acceptez les <Link to="/legal/cgv" style={{ color: '#fff' }}>conditions</Link> et la <Link to="/legal/confidentialite" style={{ color: '#fff' }}>politique de confidentialité</Link>.</p>}
        <div className="row"><button className="b y" disabled={occupe}>{{ in: 'Se connecter', new: 'Créer mon compte', oubli: 'Recevoir un lien' }[vue]}</button>{vue === 'in' ? <button type="button" className="lk" style={{ color: '#fff' }} onClick={() => setVue('oubli')}>Mot de passe oublié</button> : <button type="button" className="lk" style={{ color: '#fff' }} onClick={() => setVue('in')}>J’ai déjà un compte</button>}</div></form>}
  </section><section className="du"><h2>Première visite ?</h2>
    {club ? <p>Créez votre compte, puis l’espace de votre club. L’espace est gratuit, sans abonnement. Si vous organisez un tournoi, vous payez 0,20 € par joueur, ou 2 € par équipe en formule Direct (30 € au maximum), au plus tard le jour du tournoi.</p> : <ol style={{ paddingLeft: '1.2em', margin: 0, display: 'grid', gap: 8 }}><li>Créez votre compte et ajoutez le joueur, vous ou votre enfant.</li><li>Sa date de naissance donne sa catégorie.</li><li>Reliez-le à son club, qui confirme.</li></ol>}
    <div className="row"><button className="b" onClick={() => { setVue('new'); setEnvoye(''); scrollTo(0, 0); document.getElementById('mail')?.focus() }}>Créer mon compte</button></div>
    <h3 style={{ fontSize: 26, marginTop: 14 }}>{club ? 'Vous voulez d’abord comprendre ?' : 'Sans compte'}</h3><div className="row">{club ? <Link className="b o" to="/guide">Guide et tarifs</Link> : <Link className="b o" to={base}>Suivre un tournoi en direct</Link>}</div></section></div>
}
export function NouveauMotDePasse() {
  const { session, pret } = useCompte(), [mdp, setMdp] = useState(''), { occupe, lancer } = useAction(), nav = useNavigate()
  if (pret && !session) return <div className="st"><h1>Lien expiré</h1><p>Demandez un nouveau lien depuis la page de connexion.</p><Link className="b" to="/club" style={{ justifySelf: 'start' }}>Se connecter</Link></div>
  return <form className="st" style={{ maxWidth: 480 }} onSubmit={(e) => { e.preventDefault(); lancer(async () => { const { error } = await supabase.auth.updateUser({ password: mdp }); if (error) throw enFr(error); say('Mot de passe modifié'); nav('/compte') }) }}><h1>Nouveau mot de passe</h1><Champ l="Mot de passe, 8 caractères au moins"><input type="password" minLength={8} required autoComplete="new-password" value={mdp} onChange={(e) => setMdp(e.target.value)} /></Champ><div><button className="b" disabled={occupe}>Enregistrer</button></div></form>
}
