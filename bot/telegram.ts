import { BotError, type TelegramTransport, type Update } from './core.ts'

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function isUpdate(value: unknown): value is Update {
  if (!object(value) || !Number.isSafeInteger(value.update_id)) return false
  if (value.message === undefined) return true
  const message = value.message
  if (
    !object(message) ||
    !Number.isSafeInteger(message.date) ||
    !object(message.chat) ||
    !Number.isSafeInteger(message.chat.id) ||
    typeof message.chat.type !== 'string' ||
    (message.text !== undefined && typeof message.text !== 'string')
  ) {
    return false
  }
  return (
    message.entities === undefined ||
    (Array.isArray(message.entities) &&
      message.entities.every(
        (entity: unknown) =>
          object(entity) &&
          typeof entity.type === 'string' &&
          Number.isSafeInteger(entity.offset) &&
          Number(entity.offset) >= 0 &&
          Number.isSafeInteger(entity.length) &&
          Number(entity.length) > 0,
      ))
  )
}

export class Telegram implements TelegramTransport {
  readonly #token: string
  readonly #fetch: typeof fetch

  constructor(token: string, fetcher: typeof fetch = fetch) {
    this.#token = token
    this.#fetch = fetcher
  }

  async #call(
    method: string,
    body: unknown,
    signal: AbortSignal,
  ): Promise<unknown> {
    let response: Response
    let data: unknown
    try {
      response = await this.#fetch(
        `https://api.telegram.org/bot${this.#token}/${method}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: AbortSignal.any([signal, AbortSignal.timeout(45_000)]),
        },
      )
      data = await response.json()
    } catch {
      throw new BotError(
        'telegram-network',
        'Telegram временно недоступен.',
        true,
      )
    }
    if (object(data) && data.ok === true && response.ok) return data.result
    const code =
      object(data) && typeof data.error_code === 'number'
        ? data.error_code
        : response.status
    const retryAfter =
      object(data) && object(data.parameters)
        ? Number(data.parameters.retry_after)
        : 0
    if (code === 401) {
      throw new BotError(
        'telegram-token',
        'Telegram отклонил токен. Проверьте TELEGRAM_BOT_TOKEN.',
      )
    }
    if (code === 409) {
      throw new BotError(
        'telegram-conflict',
        'У бота уже работает другой polling-процесс или webhook. Остановите его перед запуском.',
      )
    }
    if (code === 403 || code === 400) {
      throw new BotError(
        `telegram-${code}`,
        'Telegram не разрешил выполнить запрос.',
      )
    }
    if (code === 429 || code >= 500) {
      throw new BotError(
        `telegram-${code}`,
        code === 429
          ? 'Telegram просит уменьшить частоту запросов.'
          : 'Telegram временно недоступен.',
        true,
        Number.isFinite(retryAfter) && retryAfter > 0
          ? Math.min(retryAfter, 3_600) * 1_000
          : 0,
      )
    }
    throw new BotError(
      'telegram-response',
      'Telegram вернул некорректный ответ.',
      true,
    )
  }

  async check(signal: AbortSignal): Promise<string> {
    const me = await this.#call('getMe', {}, signal)
    if (!object(me) || me.is_bot !== true || typeof me.username !== 'string') {
      throw new BotError(
        'telegram-identity',
        'Не удалось проверить имя Telegram-бота.',
      )
    }
    if (!/^iloyou[a-z\d_]*bot$/i.test(me.username)) {
      throw new BotError(
        'telegram-name',
        'По заданию username должен начинаться с iloyou и заканчиваться на bot. Создайте нового бота с таким именем через BotFather.',
      )
    }
    const webhook = await this.#call('getWebhookInfo', {}, signal)
    if (!object(webhook) || typeof webhook.url !== 'string') {
      throw new BotError(
        'telegram-webhook',
        'Не удалось проверить webhook Telegram.',
      )
    }
    if (webhook.url) {
      throw new BotError(
        'telegram-webhook',
        'У бота подключён webhook. Отключите прежнюю интеграцию перед локальным запуском.',
      )
    }
    return me.username
  }

  async updates(
    offset: number | undefined,
    signal: AbortSignal,
  ): Promise<Update[]> {
    const result = await this.#call(
      'getUpdates',
      {
        ...(offset === undefined ? {} : { offset }),
        timeout: 30,
        limit: 100,
        allowed_updates: ['message'],
      },
      signal,
    )
    if (!Array.isArray(result) || !result.every(isUpdate)) {
      throw new BotError(
        'telegram-updates',
        'Telegram вернул некорректный список сообщений.',
        true,
      )
    }
    return result.sort((first, second) => first.update_id - second.update_id)
  }

  async reply(
    chatId: number,
    text: string,
    signal: AbortSignal,
  ): Promise<void> {
    try {
      await this.#call('sendMessage', { chat_id: chatId, text }, signal)
    } catch (error) {
      // A user can block the bot or remove the conversation after sending an email.
      // The email remains saved and this message must not block later updates.
      if (
        error instanceof BotError &&
        ['telegram-403', 'telegram-400'].includes(error.code)
      )
        return
      throw error
    }
  }
}
