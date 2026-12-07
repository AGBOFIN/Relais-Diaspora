import { createHmac, timingSafeEqual } from 'node:crypto'
import { createServer } from 'node:http'

const PORT = Number(process.env.PORT ?? 3000)
const WEBHOOK_SECRET = process.env.PSP_WEBHOOK_SECRET ?? 'dev-secret'
const WEBHOOK_URL = process.env.PSP_WEBHOOK_URL ?? 'http://api:8000/api/v1/webhooks/psp'

// Scénarios simulés : success | failure | delayed | replay
const SCENARIOS = ['success', 'failure', 'delayed', 'replay']

function sign(payload) {
  return createHmac('sha256', WEBHOOK_SECRET).update(payload).digest('hex')
}

async function sendWebhook(event) {
  const body = JSON.stringify(event)
  const res = await fetch(WEBHOOK_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-psp-signature': sign(body),
      'x-psp-timestamp': String(Date.now()),
    },
    body,
  })
  console.log(`[webhook] ${event.type} -> ${res.status}`)
}

function pickScenario(req) {
  const forced = new URL(req.url, 'http://x').searchParams.get('scenario')
  if (SCENARIOS.includes(forced)) return forced
  return SCENARIOS[Math.floor(Math.random() * SCENARIOS.length)]
}

const server = createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/healthz') {
    res.writeHead(200).end('ok')
    return
  }
  if (req.method !== 'POST' || !req.url?.startsWith('/charge')) {
    res.writeHead(404).end()
    return
  }

  let raw = ''
  req.on('data', (c) => (raw += c))
  req.on('end', async () => {
    const scenario = pickScenario(req)
    const payment = JSON.parse(raw || '{}')
    const event = {
      id: `evt_${Date.now()}`,
      payment_id: payment.payment_id ?? 'unknown',
      idempotency_key: payment.idempotency_key ?? null,
      scenario,
      status: scenario === 'failure' ? 'failed' : 'succeeded',
      occurred_at: new Date().toISOString(),
    }

    // Le PSP acquitte la demande AVANT d'appeler le webhook : comme un
    // vrai prestataire, la notification est asynchrone. Sans cela, le
    // webhook rappellerait l'API pendant que celle-ci attend la réponse
    // de /charge (délai de garde mutuel).
    res.writeHead(202, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ accepted: true, scenario }))

    if (scenario === 'delayed') {
      setTimeout(() => sendWebhook(event), 15_000)
    } else {
      sendWebhook(event) // succès/échec : webhook immédiat, non bloquant
      if (scenario === 'replay') sendWebhook(event) // rejeu volontaire
    }
  })
})

server.listen(PORT, () => console.log(`psp-simulator on :${PORT}`))
