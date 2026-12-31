import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'

const required = [
  'TELEGRAM_BOT_TOKEN',
  'TELEGRAM_WEBHOOK_SECRET',
  'GOOGLE_SHEET_ID',
  'GOOGLE_SERVICE_ACCOUNT_JSON',
]
const secrets = Object.fromEntries(
  required.map((name) => [name, process.env[name]]),
)
if (required.some((name) => !secrets[name]))
  throw Error('Missing bot deployment secrets')
const { TELEGRAM_WEBHOOK_SECRET: webhookSecret } = secrets
const origin = process.env.BOT_PUBLIC_URL
if (!origin || new URL(origin).protocol !== 'https:')
  throw Error('BOT_PUBLIC_URL must be HTTPS')
const revision = process.env.GITHUB_SHA ?? 'manual'
const command = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm'
function wrangler(args, input) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, ['exec', 'wrangler', ...args], {
      stdio: ['pipe', 'inherit', 'inherit'],
    })
    child.on('error', () => reject(Error('Could not start deployment')))
    child.on('exit', (code) =>
      code === 0 ? resolve() : reject(Error('Cloudflare deployment failed')),
    )
    child.stdin.end(input)
  })
}
async function telegram(method, body) {
  const response = await fetch(
    `https://api.telegram.org/bot${secrets.TELEGRAM_BOT_TOKEN}/${method}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    },
  )
  const data = await response.json()
  if (!response.ok || !data.ok) throw Error(`Telegram ${method} failed`)
  return data.result
}
// Do not switch a running local writer to webhook underneath its pending write.
const localPid = await readFile('.bot-state/worker.lock', 'utf8').catch(
  () => '',
)
if (localPid) {
  let alive = false
  try {
    process.kill(Number(localPid), 0)
    alive = true
  } catch {
    /* no local writer */
  }
  if (alive) throw Error('Stop the local bot before deploying its webhook')
}
await wrangler(['deploy', '--var', `BUILD_SHA:${revision}`])
await wrangler(['secret', 'bulk'], JSON.stringify(secrets))
let ready = false
for (let attempt = 0; attempt < 12; attempt++) {
  try {
    const health = await fetch(`${origin}/health`, {
      signal: AbortSignal.timeout(10000),
    })
    const data = await health.json()
    const check = await fetch(`${origin}/ready`, {
      method: 'POST',
      headers: {
        'X-Telegram-Bot-Api-Secret-Token': webhookSecret,
      },
      signal: AbortSignal.timeout(30000),
    })
    if (health.ok && data.revision === revision && check.ok) {
      ready = true
      break
    }
  } catch {
    /* allow propagation */
  }
  await new Promise((resolve) => setTimeout(resolve, 5000))
}
if (!ready)
  throw Error('Deployed bot did not pass readiness checks. Webhook unchanged.')
const url = `${origin}/telegram`
await telegram('setWebhook', {
  url,
  secret_token: webhookSecret,
  allowed_updates: ['message'],
  max_connections: 1,
  drop_pending_updates: false,
})
const info = await telegram('getWebhookInfo', {})
if (info.url !== url) throw Error('Telegram webhook verification failed')
console.log('Bot deployed. Google Sheets access and Telegram webhook verified.')
