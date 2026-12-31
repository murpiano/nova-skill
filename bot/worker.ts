import { GoogleAuth } from 'google-auth-library'
import { BotError, processUpdate, type Update } from './core.ts'
import { SheetsStore } from './sheets.ts'
import { isUpdate, Telegram } from './telegram.ts'

export interface Env {
  BUILD_SHA?: string
  BOT_QUEUE: DurableObjectNamespace
  TELEGRAM_BOT_TOKEN: string
  TELEGRAM_WEBHOOK_SECRET: string
  GOOGLE_SHEET_ID: string
  GOOGLE_SERVICE_ACCOUNT_JSON: string
}

// One object owns the sheet writer. Incoming requests only persist work.
// Acknowledgement to Telegram happens after durable enqueue, not after an
// in-memory background task. Alarms retry the same head before later emails.
export class BotQueue {
  private readonly ctx: DurableObjectState
  private readonly env: Env
  private store: SheetsStore | undefined

  constructor(ctx: DurableObjectState, env: Env) {
    this.ctx = ctx
    this.env = env
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS queue (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      update_id INTEGER UNIQUE NOT NULL,
      payload TEXT NOT NULL
    )`)
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS completed (
      update_id INTEGER PRIMARY KEY,
      completed_at INTEGER NOT NULL
    )`)
  }

  private async sheets(signal: AbortSignal) {
    if (!this.store) {
      const client = await new GoogleAuth({
        credentials: JSON.parse(this.env.GOOGLE_SERVICE_ACCOUNT_JSON),
        scopes: ['https://www.googleapis.com/auth/spreadsheets'],
      }).getClient()
      const store = new SheetsStore(this.env.GOOGLE_SHEET_ID, (request) =>
        client.request(request),
      )
      await store.initialize(signal, false)
      this.store = store
    }
    return this.store
  }

  async fetch(request: Request): Promise<Response> {
    if (new URL(request.url).pathname === '/ready') {
      try {
        await this.sheets(AbortSignal.timeout(25000))
        return Response.json({ ready: true })
      } catch (error) {
        console.error(
          'Readiness:',
          error instanceof BotError
            ? error.code
            : error instanceof Error
              ? error.name
              : 'internal',
        )
        return Response.json({ ready: false }, { status: 503 })
      }
    }
    const update = (await request.json()) as Update
    const sql = this.ctx.storage.sql
    sql.exec(
      'DELETE FROM completed WHERE completed_at < ?',
      Date.now() - 7 * 86400000,
    )
    const known = sql
      .exec(
        'SELECT update_id FROM completed WHERE update_id = ?',
        update.update_id,
      )
      .toArray()
    if (!known.length) {
      const count = sql
        .exec<{ count: number }>('SELECT COUNT(*) AS count FROM queue')
        .one().count
      if (count >= 1000) return new Response('Queue full', { status: 503 })
      sql.exec(
        'INSERT OR IGNORE INTO queue (update_id, payload) VALUES (?, ?)',
        update.update_id,
        JSON.stringify(update),
      )
      if ((await this.ctx.storage.getAlarm()) === null) {
        await this.ctx.storage.setAlarm(Date.now() + 100)
      }
    }
    return new Response('OK')
  }

  async alarm() {
    const sql = this.ctx.storage.sql
    const item = sql
      .exec<{ seq: number; update_id: number; payload: string }>(
        'SELECT seq, update_id, payload FROM queue ORDER BY seq LIMIT 1',
      )
      .toArray()[0]
    if (!item) return
    // Persist a retry before external I/O, including unexpected termination.
    await this.ctx.storage.setAlarm(Date.now() + 60000)
    try {
      const signal = AbortSignal.timeout(40000)
      const store = await this.sheets(signal)
      await processUpdate(
        JSON.parse(item.payload),
        new Telegram(this.env.TELEGRAM_BOT_TOKEN),
        store,
        signal,
      )
      this.ctx.storage.transactionSync(() => {
        sql.exec(
          'INSERT OR REPLACE INTO completed VALUES (?, ?)',
          item.update_id,
          Date.now(),
        )
        sql.exec('DELETE FROM queue WHERE seq = ?', item.seq)
      })
      // A harmless empty alarm also closes the enqueue/finish race.
      await this.ctx.storage.setAlarm(Date.now() + 100)
    } catch (error) {
      console.error(
        'Bot queue retry:',
        error instanceof BotError ? error.code : 'internal',
      )
      await this.ctx.storage.setAlarm(
        Date.now() +
          Math.max(60000, error instanceof BotError ? error.retryAfterMs : 0),
      )
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const path = new URL(request.url).pathname
    if (path === '/health' && request.method === 'GET') {
      return Response.json({
        service: 'novaskill-bot',
        status: 'ok',
        revision: env.BUILD_SHA ?? 'local',
      })
    }
    if (!['/telegram', '/ready'].includes(path) || request.method !== 'POST') {
      return new Response('Not found', { status: 404 })
    }
    if (
      !env.TELEGRAM_WEBHOOK_SECRET ||
      request.headers.get('X-Telegram-Bot-Api-Secret-Token') !==
        env.TELEGRAM_WEBHOOK_SECRET
    ) {
      return new Response('Forbidden', { status: 403 })
    }
    if (path === '/telegram') {
      const body = await request.text()
      if (body.length > 65536) return new Response('Too large', { status: 413 })
      let update: unknown
      try {
        update = JSON.parse(body)
      } catch {
        return new Response('Invalid JSON', { status: 400 })
      }
      if (!isUpdate(update))
        return new Response('Invalid update', { status: 400 })
      // Never retain group conversations or irrelevant update metadata.
      if (!update.message || update.message.chat.type !== 'private')
        return new Response('OK')
      const message = update.message
      const sanitized: Update = {
        update_id: update.update_id,
        message: {
          date: message.date,
          chat: { id: message.chat.id, type: message.chat.type },
          text: message.text,
          entities: message.entities,
        },
      }
      const id = env.BOT_QUEUE.idFromName('sheet-writer')
      return env.BOT_QUEUE.get(id).fetch(
        new Request('https://queue/telegram', {
          method: 'POST',
          body: JSON.stringify(sanitized),
        }),
      )
    }
    const id = env.BOT_QUEUE.idFromName('sheet-writer')
    return env.BOT_QUEUE.get(id).fetch(
      new Request('https://queue/ready', { method: 'POST' }),
    )
  },
} satisfies ExportedHandler<Env>
