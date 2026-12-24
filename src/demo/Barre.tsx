import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import App from '../App'
import { choisir, recommencer, role } from './client'
import { ROLES } from './donnees'
/** Bandeau de la démonstration : changer de point de vue, tout remettre à zéro. */
export default function Demo() {
  const [v, setV] = useState(0), nav = useNavigate(), r = ROLES.find((x) => x.id === role())
  const aller = (f: () => void, vers: string) => { f(); nav(vers); setV(v + 1) }
  return <><aside className="dmo" aria-label="Démonstration"><div className="w"><b>Démonstration</b><div className="dmr" role="group" aria-label="Voir le site comme">{ROLES.map((x) => <button key={x.nom} aria-pressed={x === r} onClick={() => aller(() => choisir(x.id), x.vers)}>{x.nom}</button>)}</div><span>Vous êtes {r?.qui ?? 'un nouveau compte'}. Joueurs, tournois et scores inventés, rien n’est envoyé.</span><button className="lk" onClick={() => aller(recommencer, '/')}>Recommencer</button></div></aside><App key={v} /></>
}
