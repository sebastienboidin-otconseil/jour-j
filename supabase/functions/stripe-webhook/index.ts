// Reçoit la confirmation signée de Stripe (à déployer sans vérification JWT).
// Événements à cocher : checkout.session.completed, checkout.session.async_payment_succeeded.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { verifyWebhook } from '../_commun/stripe.ts'

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
Deno.serve(async (req) => {
  const corps = await req.text(), secret = Deno.env.get('STRIPE_WEBHOOK_SECRET')
  if (!secret || !(await verifyWebhook(corps, req.headers.get('Stripe-Signature'), secret))) return new Response('signature invalide', { status: 400 })
  const evt = JSON.parse(corps), s = evt.data.object
  // le même compte Stripe sert à d'autres applications : on ne traite que les paiements de Jour J
  if (!/^checkout\.session\.(completed|async_payment_succeeded)$/.test(evt.type) || !s.metadata?.paiement || s.payment_status !== 'paid') return new Response('ignoré')
  const { error } = await db.rpc('frais_encaisser', { p_paiement: s.metadata.paiement, p_session: s.id, p_centimes: s.amount_total })
  if (error) { console.error(error.message); return new Response('erreur', { status: 500 }) }
  return new Response('ok')
})
