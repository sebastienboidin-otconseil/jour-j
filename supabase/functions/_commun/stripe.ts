// Appels à l'API Stripe sans SDK (formulaire encodé) et vérification de signature des webhooks.
// Secrets : STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET.

type Params = Record<string, unknown>
function encode(obj: Params, prefix = '', out: string[] = []): string[] {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue
    const key = prefix ? `${prefix}[${k}]` : k
    if (Array.isArray(v)) v.forEach((x, i) => (typeof x === 'object' ? encode(x as Params, `${key}[${i}]`, out) : out.push(`${encodeURIComponent(`${key}[${i}]`)}=${encodeURIComponent(String(x))}`)))
    else if (typeof v === 'object') encode(v as Params, key, out)
    else out.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`)
  }
  return out
}

export async function stripe(path: string, params?: Params, method = params ? 'POST' : 'GET') {
  const key = Deno.env.get('STRIPE_SECRET_KEY')
  if (!key) throw new Error('STRIPE_SECRET_KEY manquant')
  const qs = method === 'GET' && params ? '?' + encode(params).join('&') : ''
  const r = await fetch(`https://api.stripe.com/v1${path}${qs}`, {
    method, headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: method === 'GET' ? undefined : encode(params ?? {}).join('&'),
  })
  const body = await r.json()
  if (!r.ok) throw new Error(`Stripe ${r.status} : ${body?.error?.message ?? 'erreur'}`)
  return body
}

/** Vérifie l'en-tête Stripe-Signature (HMAC SHA-256, tolérance 5 minutes). */
export async function verifyWebhook(payload: string, header: string | null, secret: string) {
  if (!header) return false
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=') as [string, string]))
  const t = Number(parts.t)
  if (!t || Math.abs(Date.now() / 1000 - t) > 300) return false
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(`${t}.${payload}`)))
  const hex = [...sig].map((b) => b.toString(16).padStart(2, '0')).join('')
  const given = header.split(',').filter((p) => p.startsWith('v1=')).map((p) => p.slice(3))
  return given.some((g) => g.length === hex.length && [...g].reduce((a, c, i) => a | (c.charCodeAt(0) ^ hex.charCodeAt(i)), 0) === 0)
}
