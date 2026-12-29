// AI guidance is off. The app now builds guidance in the browser from fixed rules.
// This endpoint stays deployed so an older cached copy of the app gets a clear
// refusal, and so nothing it sends is read or passed to a model provider.
const configuredOrigins = (Deno.env.get('ALLOWED_ORIGINS') ?? '').split(',').map((origin) => origin.trim()).filter(Boolean)
const allowedOrigins = new Set(['http://localhost:4173', 'http://localhost:5173', 'https://mr-devlinder.github.io', ...configuredOrigins])

Deno.serve((request) => {
  const origin = request.headers.get('Origin')
  if (origin && !allowedOrigins.has(origin)) return new Response('Origin not allowed', { status: 403 })

  const headers = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, idempotency-key',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Origin': origin ?? 'https://mr-devlinder.github.io',
    'Content-Type': 'application/json',
    Vary: 'Origin',
  }
  if (request.method === 'OPTIONS') return new Response('ok', { headers })
  return new Response(JSON.stringify({ error: 'AI guidance is turned off. Refresh the app to continue.' }), { status: 410, headers })
})
