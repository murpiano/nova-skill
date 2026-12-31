import { describe, expect, it, vi } from 'vitest'
import {
  BotError,
  extractEmail,
  formatReceivedAt,
  processUpdate,
  retryDelay,
  runBot,
  validEmail,
  type EmailRecord,
  type TelegramTransport,
  type Update,
} from './core.ts'
import { SHEET_HEADERS, SheetsStore, type SheetsRequest } from './sheets.ts'
import { Telegram } from './telegram.ts'

const signal = new AbortController().signal
const record: EmailRecord = {
  email: '+tag@example.com',
  receivedAt: '30.12.2026 18:25:00',
  updateId: '1234',
}
const update: Update = {
  update_id: 1234,
  message: {
    date: Date.UTC(2026, 11, 30, 15, 25) / 1_000,
    chat: { id: 4321, type: 'private' },
    text: '+tag@example.com',
  },
}

function fixture() {
  const state = {
    sheetExists: true,
    header: [...SHEET_HEADERS] as unknown[],
    entries: [] as unknown[][],
    requests: [] as SheetsRequest[],
    writeFailure: '' as '' | 'before' | 'after' | 'delayed',
    delayed: [] as (() => void)[],
    rowCapacity: 1_000,
  }
  const transport = vi.fn(async (request: SheetsRequest) => {
    state.requests.push(request)
    const url = decodeURIComponent(request.url)
    if (url.endsWith(':batchUpdate')) {
      const requestData = request.data as {
        requests: {
          updateSheetProperties?: {
            properties: { gridProperties: { rowCount: number } }
          }
        }[]
      }
      const rowCount =
        requestData.requests[0]?.updateSheetProperties?.properties
          .gridProperties.rowCount
      if (rowCount) state.rowCapacity = rowCount
      state.sheetExists = true
      return { data: {} }
    }
    if (!url.includes('/values/')) {
      return {
        data: {
          sheets: [
            { properties: { title: 'Задание №1' } },
            ...(state.sheetExists
              ? [
                  {
                    properties: {
                      title: 'Задача 2',
                      sheetId: 7,
                      gridProperties: { rowCount: state.rowCapacity },
                    },
                  },
                ]
              : []),
          ],
        },
      }
    }
    if (url.endsWith('A1:C1')) {
      if (request.method === 'PUT') state.header = [...SHEET_HEADERS]
      return { data: { values: [state.header] } }
    }
    if (request.method === 'PUT') {
      const failure = state.writeFailure
      state.writeFailure = ''
      if (failure === 'before') throw new Error('simulated outage')
      const row = Number(url.match(/!A(\d+):C\d+$/)![1])
      if (row > state.rowCapacity) throw { response: { status: 400 } }
      const write = () => {
        state.entries[row - 2] = (
          request.data as { values: unknown[][] }
        ).values[0]
      }
      if (failure === 'delayed') {
        state.delayed.push(write)
        throw new Error('timeout while the server is still writing')
      }
      write()
      if (failure === 'after')
        throw new Error('response lost after successful write')
      return { data: { updatedRows: 1 } }
    }
    return { data: { values: state.entries } }
  })
  return {
    state,
    transport,
    store: new SheetsStore('spreadsheet-id', transport),
  }
}

function transport(reply = vi.fn(async () => {})): TelegramTransport {
  return { updates: vi.fn(async () => []), reply }
}

function jsonResponse(result: unknown): Response {
  return new Response(JSON.stringify({ ok: true, result }), {
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('validEmail', () => {
  it.each([
    'name@example.com',
    'Mixed.Case+tag@sub.example.co.uk',
    '=hello@example.com',
    '+hello@example.com',
    'почта@пример.рф',
    'name@xn--e1afmkfd.xn--p1ai',
    '"quoted name"@example.com',
    'user@[127.0.0.1]',
  ])('accepts %s', (email) => expect(validEmail(email)).toBe(true))

  it.each([
    'name',
    'name@',
    'a@localhost',
    '.name@example.com',
    'name..last@example.com',
    'name.@example.com',
    'name@-example.com',
    'name@example-.com',
    'name@exam_ple.com',
    'name@example.com/path',
    'name@example.com#fragment',
    'name@example.com\nBcc: other@example.com',
    `${'a'.repeat(65)}@example.com`,
    `name@${'a'.repeat(64)}.com`,
  ])('rejects %s', (email) => expect(validEmail(email)).toBe(false))
})

describe('extractEmail', () => {
  it('trims a standalone email and preserves its casing', () => {
    expect(extractEmail('  Mixed+Tag@Example.com  ')).toBe(
      'Mixed+Tag@Example.com',
    )
  })

  it('extracts one Telegram email entity using UTF-16 offsets', () => {
    const text = '📬 name@example.com'
    expect(extractEmail(text, [{ type: 'email', offset: 3, length: 16 }])).toBe(
      'name@example.com',
    )
  })

  it('accepts one uncomplicated email in a sentence', () => {
    expect(extractEmail('Моя почта: name@example.com.')).toBe(
      'name@example.com',
    )
  })

  it('asks for one email when the message contains several', () => {
    expect(extractEmail('a@example.com b@example.com')).toBeNull()
  })
})

describe('processUpdate', () => {
  it('writes the email and Moscow receipt time before acknowledging it', async () => {
    const operations: string[] = []
    const save = vi.fn(async () => {
      operations.push('save')
    })
    const reply = vi.fn(async () => {
      operations.push('reply')
    })
    await processUpdate(update, transport(reply), { save }, signal)
    expect(save).toHaveBeenCalledWith(record, signal)
    expect(operations).toEqual(['save', 'reply'])
    expect(reply.mock.calls[0]).toEqual([
      4321,
      'Email сохранён на листе «Задача 2».',
      signal,
    ])
  })

  it('does not send a success response when the database write fails', async () => {
    const reply = vi.fn(async () => {})
    const save = vi.fn(async () => {
      throw new BotError('sheets', 'offline', true)
    })
    await expect(
      processUpdate(update, transport(reply), { save }, signal),
    ).rejects.toThrow('offline')
    expect(reply).not.toHaveBeenCalled()
  })

  it.each(['/start', '/help', 'not-an-email', ''])(
    'explains %s without writing a row',
    async (text) => {
      const save = vi.fn(async () => {})
      const reply = vi.fn(async () => {})
      await processUpdate(
        { ...update, message: { ...update.message!, text } },
        transport(reply),
        { save },
        signal,
      )
      expect(save).not.toHaveBeenCalled()
      expect(reply).toHaveBeenCalledOnce()
    },
  )

  it('ignores group messages and unsupported updates', async () => {
    const save = vi.fn(async () => {})
    const reply = vi.fn(async () => {})
    await processUpdate(
      {
        ...update,
        message: { ...update.message!, chat: { id: -10, type: 'group' } },
      },
      transport(reply),
      { save },
      signal,
    )
    await processUpdate({ update_id: 1235 }, transport(reply), { save }, signal)
    expect(save).not.toHaveBeenCalled()
    expect(reply).not.toHaveBeenCalled()
  })

  it('formats the date with the Moscow day rollover', () => {
    expect(formatReceivedAt(Date.UTC(2026, 11, 30, 22, 30) / 1_000)).toBe(
      '31.12.2026 01:30:00',
    )
  })
})

describe('SheetsStore', () => {
  it('refuses another spreadsheet before creating any sheets or headers', async () => {
    const requests: SheetsRequest[] = []
    const store = new SheetsStore('wrong-sheet', async (request) => {
      requests.push(request)
      return { data: { sheets: [{ properties: { title: 'Unrelated' } }] } }
    })
    await expect(store.initialize(signal)).rejects.toMatchObject({
      code: 'sheets-wrong-file',
    })
    expect(requests).toHaveLength(1)
    expect(requests[0].method).toBe('GET')
  })

  it('creates only the missing task-2 sheet and writes RAW headers', async () => {
    const { state, store } = fixture()
    state.sheetExists = false
    state.header = []
    await store.initialize(signal)
    const writes = state.requests.filter((request) => request.method !== 'GET')
    expect(writes).toHaveLength(2)
    expect(writes[0].data).toEqual({
      requests: [{ addSheet: { properties: { title: 'Задача 2' } } }],
    })
    expect(decodeURIComponent(writes[1].url)).toContain("'Задача 2'!A1:C1")
    expect(writes[1].params).toEqual({ valueInputOption: 'RAW' })
    expect(writes[1].data).toEqual({ values: [SHEET_HEADERS] })
    expect(state.requests.every((request) => request.retry === false)).toBe(
      true,
    )
  })

  it('performs no writes during the configuration check', async () => {
    const { state, store } = fixture()
    await store.initialize(signal, false)
    expect(state.requests.every((request) => request.method === 'GET')).toBe(
      true,
    )
    state.sheetExists = false
    await expect(store.initialize(signal, false)).rejects.toThrow(
      'ещё не создан',
    )
    expect(state.requests.every((request) => request.method === 'GET')).toBe(
      true,
    )
  })

  it('refuses to overwrite a conflicting header or an occupied headerless sheet', async () => {
    const { state, store } = fixture()
    state.header = ['Existing data']
    await expect(store.initialize(signal)).rejects.toThrow('Заголовки')
    state.header = []
    state.entries.push(['Keep me'])
    await expect(store.initialize(signal)).rejects.toThrow('уже есть данные')
    expect(state.requests.every((request) => request.method === 'GET')).toBe(
      true,
    )
  })

  it('writes email as RAW text and deduplicates delivery IDs across restarts', async () => {
    const { state, store, transport } = fixture()
    await store.initialize(signal)
    await store.save(record, signal)
    await store.save(record, signal)
    const restarted = new SheetsStore('spreadsheet-id', transport)
    await restarted.initialize(signal)
    await restarted.save(record, signal)
    expect(state.entries).toEqual([
      [record.email, record.receivedAt, record.updateId],
    ])
    const write = state.requests.find((request) => request.method === 'PUT')!
    expect(write.params).toEqual({
      valueInputOption: 'RAW',
    })
    expect(decodeURIComponent(write.url)).toContain("'Задача 2'!A2:C2")
    await restarted.save({ ...record, updateId: '1235' }, signal)
    expect(state.entries).toHaveLength(2)
  })

  it('reconciles a write whose successful response was lost', async () => {
    const { state, store } = fixture()
    await store.initialize(signal)
    state.writeFailure = 'after'
    await store.save(record, signal)
    await store.save(record, signal)
    expect(state.entries).toHaveLength(1)
    expect(
      state.requests.filter((request) => request.method === 'PUT'),
    ).toHaveLength(1)
  })

  it('retries a failed write without recording a false success', async () => {
    const { state, store } = fixture()
    await store.initialize(signal)
    state.writeFailure = 'before'
    await expect(store.save(record, signal)).rejects.toMatchObject({
      retryable: true,
    })
    expect(state.entries).toHaveLength(0)
    await store.save(record, signal)
    expect(state.entries).toHaveLength(1)
  })

  it.each([false, true])(
    'uses the same row for a late commit, restart=%s',
    async (restart) => {
      const { state, store, transport } = fixture()
      await store.initialize(signal)
      state.writeFailure = 'delayed'
      await expect(store.save(record, signal)).rejects.toMatchObject({
        retryable: true,
      })
      expect(state.entries).toEqual([])
      const worker = restart
        ? new SheetsStore('spreadsheet-id', transport)
        : store
      if (restart) await worker.initialize(signal)
      await worker.save(record, signal)
      state.delayed[0]()
      expect(state.entries).toEqual([
        [record.email, record.receivedAt, record.updateId],
      ])
      const writes = state.requests.filter(
        (request) => request.method === 'PUT',
      )
      expect(writes).toHaveLength(2)
      expect(writes[0].url).toBe(writes[1].url)
      await worker.save({ ...record, updateId: '1235' }, signal)
      state.delayed[0]()
      expect(state.entries.map((row) => row[2])).toEqual(['1234', '1235'])
    },
  )

  it('enlarges a full sheet before writing without touching the first sheet', async () => {
    const { state, store } = fixture()
    state.entries = Array.from({ length: 999 }, (_, index) => [
      'old@example.com',
      'old',
      String(index + 1),
    ])
    await store.initialize(signal)
    await store.save(record, signal)
    expect(state.rowCapacity).toBe(2000)
    expect(state.entries[999][2]).toBe(record.updateId)
    const resize = state.requests.find((request) =>
      request.url.endsWith(':batchUpdate'),
    )!
    expect(resize.data).toEqual({
      requests: [
        {
          updateSheetProperties: {
            properties: { sheetId: 7, gridProperties: { rowCount: 2000 } },
            fields: 'gridProperties.rowCount',
          },
        },
      ],
    })
    expect(state.requests.indexOf(resize)).toBeLessThan(
      state.requests.findIndex((request) => request.method === 'PUT'),
    )
  })

  it('stops if an external writer occupies the reserved row during retry', async () => {
    const { state, store } = fixture()
    await store.initialize(signal)
    state.writeFailure = 'before'
    await expect(store.save(record, signal)).rejects.toMatchObject({
      retryable: true,
    })
    state.entries.push(['keep@example.com', 'date', '5678'])
    await expect(store.save(record, signal)).rejects.toMatchObject({
      code: 'sheets-row-conflict',
    })
    expect(state.entries).toEqual([['keep@example.com', 'date', '5678']])
  })

  it('reports denied Google access without leaking the underlying request', async () => {
    const store = new SheetsStore('sheet', async () => {
      throw { response: { status: 403 }, message: 'Bearer sensitive-token' }
    })
    await expect(store.initialize(signal)).rejects.toMatchObject({
      code: 'sheets-access',
      retryable: false,
    })
    await expect(store.initialize(signal)).rejects.not.toThrow(
      'sensitive-token',
    )
  })
})

describe('runBot', () => {
  it('does not advance the Telegram offset until a failed Sheet write succeeds', async () => {
    const controller = new AbortController()
    const offsets: (number | undefined)[] = []
    const save = vi
      .fn()
      .mockRejectedValueOnce(new BotError('sheets', 'offline', true))
      .mockResolvedValue(undefined)
    const reply = vi.fn(async () => {})
    const telegram: TelegramTransport = {
      reply,
      updates: async (offset) => {
        offsets.push(offset)
        if (offset === 1235) {
          controller.abort()
          return []
        }
        return [update]
      },
    }
    const sleeps: number[] = []
    await runBot(
      telegram,
      { save },
      controller.signal,
      () => {},
      async (ms) => {
        sleeps.push(ms)
      },
    )
    expect(offsets).toEqual([undefined, undefined, 1235])
    expect(save).toHaveBeenCalledTimes(2)
    expect(reply).toHaveBeenCalledOnce()
    expect(sleeps).toEqual([1000])
  })

  it('does not rewrite when Telegram reply fails after the row is saved', async () => {
    const { state, store } = fixture()
    await store.initialize(signal)
    const controller = new AbortController()
    const reply = vi
      .fn()
      .mockRejectedValueOnce(new BotError('telegram', 'offline', true))
      .mockResolvedValue(undefined)
    const telegram: TelegramTransport = {
      reply,
      updates: async (offset) => {
        if (offset === 1235) {
          controller.abort()
          return []
        }
        return [update]
      },
    }
    await runBot(
      telegram,
      store,
      controller.signal,
      () => {},
      async () => {},
    )
    expect(state.entries).toHaveLength(1)
    expect(reply).toHaveBeenCalledTimes(2)
  })

  it('stops during retry backoff when shutdown is requested', async () => {
    const controller = new AbortController()
    const telegram = transport()
    telegram.updates = vi.fn(async () => {
      throw new BotError('network', 'offline', true)
    })
    await runBot(
      telegram,
      { save: vi.fn() },
      controller.signal,
      () => {},
      async () => {
        controller.abort()
        throw new DOMException('Aborted', 'AbortError')
      },
    )
    expect(telegram.updates).toHaveBeenCalledOnce()
  })

  it('caps exponential backoff and respects Telegram retry-after', () => {
    expect(retryDelay(100, new BotError('network', 'offline', true))).toBe(
      30000,
    )
    expect(retryDelay(0, new BotError('rate', 'wait', true, 45000))).toBe(45000)
  })
})

describe('Telegram', () => {
  it('checks the required name and refuses to replace an active webhook', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({ is_bot: true, username: 'iloyou_nova_bot' }),
      )
      .mockResolvedValueOnce(
        jsonResponse({ url: 'https://previous.example/webhook' }),
      )
    await expect(new Telegram('secret', fetcher).check(signal)).rejects.toThrow(
      'подключён webhook',
    )
    expect(
      fetcher.mock.calls.map(([url]) => String(url).split('/').at(-1)),
    ).toEqual(['getMe', 'getWebhookInfo'])
  })

  it('uses long polling and validates malformed updates', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse([update]))
      .mockResolvedValueOnce(jsonResponse([{ update_id: 'wrong' }]))
    const telegram = new Telegram('secret', fetcher)
    expect(await telegram.updates(1230, signal)).toEqual([update])
    expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toEqual({
      offset: 1230,
      timeout: 30,
      limit: 100,
      allowed_updates: ['message'],
    })
    await expect(telegram.updates(1235, signal)).rejects.toMatchObject({
      code: 'telegram-updates',
      retryable: true,
    })
  })

  it('sanitizes network failures and respects rate limits', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(
        new Error('https://api.telegram.org/botVERY_SECRET/getUpdates'),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: false,
            error_code: 429,
            parameters: { retry_after: 12 },
          }),
          { status: 429 },
        ),
      )
    const telegram = new Telegram('VERY_SECRET', fetcher)
    await expect(telegram.updates(undefined, signal)).rejects.not.toThrow(
      'VERY_SECRET',
    )
    await expect(telegram.updates(undefined, signal)).rejects.toMatchObject({
      retryable: true,
      retryAfterMs: 12000,
    })
  })

  it('treats a blocked private reply as terminal without dropping the saved row', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ ok: false, error_code: 403 }), {
        status: 403,
      }),
    )
    await expect(
      new Telegram('secret', fetcher).reply(4321, 'saved', signal),
    ).resolves.toBeUndefined()
  })
})
