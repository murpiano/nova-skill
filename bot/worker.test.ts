import { DatabaseSync } from 'node:sqlite'
import { afterEach, describe, expect, it, vi } from 'vitest'
import worker, { BotQueue, type Env } from './worker.ts'

const mocks = vi.hoisted(() => ({ save: vi.fn(), reply: vi.fn() }))
vi.mock('google-auth-library', () => ({
  GoogleAuth: class {
    async getClient() {
      return { request: vi.fn() }
    }
  },
}))
vi.mock('./sheets.ts', () => ({
  SheetsStore: class {
    async initialize() {}
    save = mocks.save
  },
}))
vi.mock('./telegram.ts', async (original) => ({
  ...(await original<typeof import('./telegram.ts')>()),
  Telegram: class {
    reply = mocks.reply
  },
}))

const databases: DatabaseSync[] = []
afterEach(() => {
  for (const db of databases.splice(0)) db.close()
  vi.resetAllMocks()
})
function fixture() {
  const db = new DatabaseSync(':memory:')
  databases.push(db)
  let alarm: number | null = null
  const storage = {
    sql: {
      exec(query: string, ...args: (string | number)[]) {
        const rows = db.prepare(query).all(...args)
        return {
          toArray: () => rows,
          one: () => {
            if (rows.length !== 1) throw Error('Expected one row')
            return rows[0]
          },
        }
      },
    },
    getAlarm: async () => alarm,
    setAlarm: async (time: number) => {
      alarm = time
    },
    transactionSync(fn: () => void) {
      db.exec('BEGIN')
      try {
        fn()
        db.exec('COMMIT')
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    },
  }
  const ctx = { storage } as unknown as DurableObjectState
  const env = {
    TELEGRAM_WEBHOOK_SECRET: 'test-secret',
    GOOGLE_SERVICE_ACCOUNT_JSON: '{}',
    GOOGLE_SHEET_ID: 'test-sheet',
    TELEGRAM_BOT_TOKEN: 'test-token',
  } as Env
  let queue = new BotQueue(ctx, env)
  env.BOT_QUEUE = {
    idFromName: () => 'one',
    get: () => ({ fetch: (r: Request) => queue.fetch(r) }),
  } as unknown as DurableObjectNamespace
  return {
    db,
    env,
    alarm: async () => {
      alarm = null
      await queue.alarm()
    },
    restart: () => {
      queue = new BotQueue(ctx, env)
    },
    scheduled: () => alarm,
  }
}
function request(
  id: number,
  text = `person${id}@example.com`,
  secret = 'test-secret',
) {
  return new Request('https://bot/telegram', {
    method: 'POST',
    headers: { 'X-Telegram-Bot-Api-Secret-Token': secret },
    body: JSON.stringify({
      update_id: id,
      message: { date: 1798700000, chat: { id: 1, type: 'private' }, text },
    }),
  })
}

describe('webhook queue', () => {
  it('rejects unauthenticated and malformed updates before enqueue', async () => {
    const f = fixture()
    expect(
      (await worker.fetch(request(1, 'a@example.com', 'wrong'), f.env)).status,
    ).toBe(403)
    const bad = new Request('https://bot/telegram', {
      method: 'POST',
      headers: { 'X-Telegram-Bot-Api-Secret-Token': 'test-secret' },
      body: '{}',
    })
    expect((await worker.fetch(bad, f.env)).status).toBe(400)
    expect(f.db.prepare('SELECT * FROM queue').all()).toHaveLength(0)
  })
  it('persists before acknowledgement and processes a duplicate only once after restart', async () => {
    const f = fixture()
    expect((await worker.fetch(request(1), f.env)).status).toBe(200)
    await worker.fetch(request(1), f.env)
    expect(mocks.save).not.toHaveBeenCalled()
    expect(f.db.prepare('SELECT * FROM queue').all()).toHaveLength(1)
    expect(f.scheduled()).not.toBeNull()
    f.restart()
    await f.alarm()
    expect(mocks.save).toHaveBeenCalledTimes(1)
    expect(mocks.save.mock.calls[0][0].email).toBe('person1@example.com')
    expect(mocks.reply).toHaveBeenCalledTimes(1)
    await worker.fetch(request(1), f.env)
    await f.alarm()
    expect(mocks.save).toHaveBeenCalledTimes(1)
  })
  it('keeps failed work at the head across restart and never confirms a failed save', async () => {
    const f = fixture()
    await worker.fetch(request(1), f.env)
    await worker.fetch(request(2), f.env)
    mocks.save.mockRejectedValueOnce(Error('temporary'))
    await f.alarm()
    expect(mocks.reply).not.toHaveBeenCalled()
    expect(f.db.prepare('SELECT * FROM queue').all()).toHaveLength(2)
    expect(f.scheduled()).not.toBeNull()
    f.restart()
    await f.alarm()
    await f.alarm()
    expect(mocks.save.mock.calls.map(([r]) => r.email)).toEqual([
      'person1@example.com',
      'person1@example.com',
      'person2@example.com',
    ])
    expect(f.db.prepare('SELECT * FROM queue').all()).toHaveLength(0)
  })
})
