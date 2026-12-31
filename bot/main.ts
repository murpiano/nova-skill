import { mkdir, open, readFile, rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { GoogleAuth } from 'google-auth-library'
import { BotError, retryDelay, runBot } from './core.ts'
import { SheetsStore } from './sheets.ts'
import { Telegram } from './telegram.ts'

function config() {
  const token = process.env['TELEGRAM_BOT_TOKEN']?.trim()
  const spreadsheetId = process.env.GOOGLE_SHEET_ID?.trim()
  if (!token || !/^\d{5,}:[a-z\d_-]{20,}$/i.test(token)) {
    throw new BotError(
      'config-token',
      'Укажите TELEGRAM_BOT_TOKEN из BotFather в .env.bot.local. Не добавляйте токен в код или VITE-переменные.',
    )
  }
  if (!spreadsheetId || !/^[a-z\d_-]{20,}$/i.test(spreadsheetId)) {
    throw new BotError(
      'config-sheet',
      'Укажите GOOGLE_SHEET_ID той же Google Таблицы, в которую импортировано задание №1.',
    )
  }
  return {
    token,
    spreadsheetId,
    keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS,
  }
}

async function workerLock(): Promise<() => Promise<void>> {
  const directory = resolve(process.env.BOT_STATE_DIR ?? '.bot-state')
  await mkdir(directory, { recursive: true, mode: 0o700 })
  const path = resolve(directory, 'worker.lock')
  try {
    const file = await open(path, 'wx', 0o600)
    try {
      await file.writeFile(String(process.pid))
    } finally {
      await file.close()
    }
    return async () => {
      await rm(path, { force: true })
    }
  } catch (error) {
    if (
      !error ||
      typeof error !== 'object' ||
      !('code' in error) ||
      error.code !== 'EEXIST'
    ) {
      throw new BotError(
        'worker-lock',
        'Не удалось создать локальную блокировку. Проверьте права на BOT_STATE_DIR.',
      )
    }
    const pid = Number(await readFile(path, 'utf8').catch(() => ''))
    if (Number.isSafeInteger(pid) && pid > 0) {
      try {
        process.kill(pid, 0)
        throw new BotError(
          'worker-running',
          'Локальная копия бота уже запущена. Остановите её перед повторным запуском.',
        )
      } catch (error) {
        if (error instanceof BotError) throw error
      }
    }
    // Never auto-delete a stale lock: concurrent restarts could remove a new lock.
    throw new BotError(
      'worker-lock',
      'Осталась локальная блокировка. Убедитесь, что бот остановлен, и удалите worker.lock из BOT_STATE_DIR (по умолчанию .bot-state).',
    )
  }
}

async function main() {
  const checking = process.argv.includes('--check')
  if (process.argv.slice(2).some((argument) => argument !== '--check')) {
    throw new BotError(
      'arguments',
      'Допустимая команда: pnpm bot:start или pnpm bot:check.',
    )
  }
  const { token, spreadsheetId, keyFile } = config()
  const controller = new AbortController()
  const stop = () => controller.abort()
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
  const release = checking ? async () => {} : await workerLock()
  try {
    let client
    try {
      client = await new GoogleAuth({
        ...(keyFile ? { keyFile } : {}),
        scopes: ['https://www.googleapis.com/auth/spreadsheets'],
      }).getClient()
    } catch {
      throw new BotError(
        'google-credentials',
        'Не удалось загрузить учётные данные Google. Укажите GOOGLE_APPLICATION_CREDENTIALS с путём к JSON сервисного аккаунта или настройте Application Default Credentials.',
      )
    }
    const telegram = new Telegram(token)
    const store = new SheetsStore(spreadsheetId, (request) =>
      client.request(request),
    )
    let username = ''
    for (let attempt = 0; ; attempt++) {
      try {
        username = await telegram.check(controller.signal)
        await store.initialize(controller.signal, !checking)
        break
      } catch (error) {
        if (controller.signal.aborted) return
        if (!(error instanceof BotError) || !error.retryable || attempt >= 4)
          throw error
        console.error(error.message)
        await delay(retryDelay(attempt, error), undefined, {
          signal: controller.signal,
        })
      }
    }
    if (checking) {
      console.log(
        `Проверка пройдена: @${username}, лист «Задача 2». Сообщения не принимались, таблица не изменялась.`,
      )
      return
    }
    console.log(`Бот @${username} запущен. Для остановки нажмите Ctrl+C.`)
    await runBot(telegram, store, controller.signal, (error) =>
      console.error(error.message),
    )
  } finally {
    await release()
    process.removeListener('SIGINT', stop)
    process.removeListener('SIGTERM', stop)
  }
}

main().catch((error: unknown) => {
  if (
    error &&
    typeof error === 'object' &&
    'name' in error &&
    error.name === 'AbortError'
  )
    return
  console.error(
    error instanceof BotError
      ? error.message
      : 'Бот остановлен из-за внутренней ошибки. Проверьте конфигурацию и доступность сервисов.',
  )
  process.exitCode = 1
})
