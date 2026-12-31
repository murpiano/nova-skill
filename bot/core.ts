import { domainToASCII } from 'node:url'
import { isIP } from 'node:net'
import { setTimeout as delay } from 'node:timers/promises'

export class BotError extends Error {
  readonly code: string
  readonly retryable: boolean
  readonly retryAfterMs: number

  constructor(
    code: string,
    message: string,
    retryable = false,
    retryAfterMs = 0,
  ) {
    super(message)
    this.name = 'BotError'
    this.code = code
    this.retryable = retryable
    this.retryAfterMs = retryAfterMs
  }
}

export type EmailEntity = { type: string; offset: number; length: number }
export type Update = {
  update_id: number
  message?: {
    date: number
    chat: { id: number; type: string }
    text?: string
    entities?: EmailEntity[]
  }
}

export type EmailRecord = {
  email: string
  receivedAt: string
  updateId: string
}

export interface EmailStore {
  save(record: EmailRecord, signal: AbortSignal): Promise<void>
}

export interface TelegramTransport {
  updates(offset: number | undefined, signal: AbortSignal): Promise<Update[]>
  reply(chatId: number, text: string, signal: AbortSignal): Promise<void>
}

export function validEmail(value: string): boolean {
  const at = value.lastIndexOf('@')
  if (
    at < 1 ||
    [...value].some((character) => {
      const code = character.codePointAt(0)!
      return code < 32 || code === 127
    })
  )
    return false
  const local = value.slice(0, at)
  if (Buffer.byteLength(local, 'utf8') > 64) return false
  const quoted = /^"(?:[^"\\\r\n]|\\[\x20-\x7e])+"$/u.test(local)
  const atom = /^[\p{L}\p{N}\p{M}!#$%&'*+\-/=?^_`{|}~.]+$/u.test(local)
  if (
    !quoted &&
    (!atom ||
      local.startsWith('.') ||
      local.endsWith('.') ||
      local.includes('..'))
  ) {
    return false
  }

  const domain = value.slice(at + 1)
  if (domain.startsWith('[') && domain.endsWith(']')) {
    const literal = domain.slice(1, -1).replace(/^IPv6:/i, '')
    return isIP(literal) !== 0 && Buffer.byteLength(value, 'utf8') <= 254
  }
  if (/[\s/%?#:@[\]\\]/u.test(domain)) return false
  const ascii = domainToASCII(domain)
  if (!ascii || Buffer.byteLength(`${local}@${ascii}`, 'utf8') > 254)
    return false
  const labels = ascii.split('.')
  return (
    labels.length >= 2 &&
    labels.every((label) => /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/i.test(label))
  )
}

export function extractEmail(
  text: string,
  entities: EmailEntity[] = [],
): string | null {
  const trimmed = text.trim()
  if (validEmail(trimmed)) return trimmed
  const emails = entities.filter((entity) => entity.type === 'email')
  if (emails.length > 1) return null
  if (emails.length === 1) {
    const entity = emails[0]
    const value = text.slice(entity.offset, entity.offset + entity.length)
    return validEmail(value) ? value : null
  }
  const candidates = trimmed
    .split(/\s+/u)
    .filter((value) => value.includes('@'))
  if (candidates.length !== 1) return null
  const value = candidates[0].replace(/^[<(]+|[>),;.]+$/g, '')
  return validEmail(value) ? value : null
}

const moscowTime = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Moscow',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

export function formatReceivedAt(unixSeconds: number): string {
  return moscowTime.format(new Date(unixSeconds * 1_000)).replace(', ', ' ')
}

export async function processUpdate(
  update: Update,
  telegram: TelegramTransport,
  store: EmailStore,
  signal: AbortSignal,
): Promise<void> {
  const message = update.message
  if (!message || message.chat.type !== 'private') return
  const text = message.text ?? ''
  if (/^\/(?:start|help)(?:@[a-z\d_]+)?(?:\s|$)/i.test(text.trim())) {
    await telegram.reply(
      message.chat.id,
      'Пришлите один email. Я сохраню его в Google Таблице на листе «Задача 2».\n\n' +
        'В таблице будут email и время получения. Таблица доступна по публичной ссылке. Для проверки используйте вымышленный адрес, например name@example.com.',
      signal,
    )
    return
  }
  const email = extractEmail(text, message.entities)
  if (!email) {
    await telegram.reply(
      message.chat.id,
      'Пришлите один корректный email, например name@example.com.',
      signal,
    )
    return
  }
  await store.save(
    {
      email,
      receivedAt: formatReceivedAt(message.date),
      updateId: String(update.update_id),
    },
    signal,
  )
  await telegram.reply(
    message.chat.id,
    'Email сохранён на листе «Задача 2».',
    signal,
  )
}

export function retryDelay(attempt: number, error: BotError): number {
  return Math.max(
    Math.min(30_000, 1_000 * 2 ** Math.min(attempt, 5)),
    error.retryAfterMs,
  )
}

export type Wait = (milliseconds: number, signal: AbortSignal) => Promise<void>
const wait: Wait = async (milliseconds, signal) => {
  await delay(milliseconds, undefined, { signal })
}

export async function runBot(
  telegram: TelegramTransport,
  store: EmailStore,
  signal: AbortSignal,
  onRetry: (error: BotError) => void,
  sleep: Wait = wait,
): Promise<void> {
  let offset: number | undefined
  let attempt = 0
  while (!signal.aborted) {
    try {
      const updates = await telegram.updates(offset, signal)
      for (const update of updates) {
        if (signal.aborted) return
        if (offset !== undefined && update.update_id < offset) continue
        await processUpdate(update, telegram, store, signal)
        // Telegram confirms these messages only on the next getUpdates request.
        offset = update.update_id + 1
      }
      attempt = 0
    } catch (error) {
      if (signal.aborted) return
      if (!(error instanceof BotError) || !error.retryable) throw error
      onRetry(error)
      try {
        await sleep(retryDelay(attempt++, error), signal)
      } catch (error) {
        if (signal.aborted) return
        throw error
      }
    }
  }
}
