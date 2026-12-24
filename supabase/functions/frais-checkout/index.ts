// Ouvre la page de paiement Stripe pour les frais Jour J d'un tournoi.
// Le montant et le droit de payer sont décidés par la base (frais_preparer), jamais par le navigateur.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { stripe } from '../_commun/stripe.ts'

const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Content-Type': 'application/json' }
const rep = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: H })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: H })
  try {
    const { tournoi } = await req.json(), origine = req.headers.get('Origin') ?? ''
    if (!/^[0-9a-f-]{36}$/.test(String(tournoi))) return rep({ erreur: 'Tournoi inconnu' }, 400)
    if (!/^https:\/\/|^http:\/\/localhost/.test(origine)) return rep({ erreur: 'Origine refusée' }, 400)
    if (!Deno.env.get('STRIPE_SECRET_KEY')) return rep({ erreur: 'Le paiement en ligne n’est pas encore activé sur ce site.' }, 503)
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } }, auth: { persistSession: false } })
    const { data: p, error } = await db.rpc('frais_preparer', { p_tournoi: tournoi })
    if (error) return rep({ erreur: error.code === 'P0001' ? error.message : 'Paiement impossible pour le moment' }, 400)
    const { data: u } = await db.auth.getUser(), direct = p.formule === 'direct'
    // complet : n × 0,20 € ; direct : n × 2 €, ou un forfait (5 €, le plafond de 30 €, ou un complément)
    const pas = direct ? 200 : 20, exact = direct ? p.centimes === p.places * 200 : p.centimes % 20 === 0
    const s = await stripe('/checkout/sessions', {
      mode: 'payment', locale: 'fr', client_reference_id: p.id, customer_email: u.user?.email,
      line_items: [{ quantity: exact ? p.centimes / pas : 1, price_data: { currency: 'eur', unit_amount: exact ? pas : p.centimes, product_data: { name: `Frais Jour J : ${p.nom}`, description: direct ? (exact ? 'Formule Direct, 2 € par équipe' : `Formule Direct, ${p.places} équipes`) : '0,20 € par joueur inscrit' } } }],
      metadata: { paiement: p.id, tournoi }, payment_intent_data: { description: `Frais Jour J : ${p.nom}`, metadata: { paiement: p.id, tournoi } },
      success_url: `${origine}/tournoi/${tournoi}?paiement=ok`, cancel_url: `${origine}/tournoi/${tournoi}`,
    })
    return rep({ url: s.url })
  } catch (e) { console.error((e as Error).message); return rep({ erreur: 'Paiement impossible pour le moment. Réessayez dans quelques minutes.' }, 500) }
})
