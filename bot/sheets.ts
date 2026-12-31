import { BotError, type EmailRecord, type EmailStore } from './core.ts'

export const SHEET_TITLE = 'Задача 2'
export const SHEET_HEADERS = ['Email', 'Получено (МСК)', 'Telegram update ID']

export type SheetsRequest = {
  url: string
  method: 'GET' | 'POST' | 'PUT'
  params?: Record<string, string>
  data?: unknown
  retry: false
  timeout: number
  signal: AbortSignal
}
export type SheetsTransport = (
  request: SheetsRequest,
) => Promise<{ data: unknown }>

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function rows(data: unknown): unknown[][] {
  if (!object(data))
    throw new BotError(
      'sheets-response',
      'Google Таблицы вернули некорректный ответ.',
      true,
    )
  if (data.values === undefined) return []
  if (!Array.isArray(data.values) || !data.values.every(Array.isArray)) {
    throw new BotError(
      'sheets-response',
      'Google Таблицы вернули некорректные данные.',
      true,
    )
  }
  return data.values
}

export class SheetsStore implements EmailStore {
  readonly #base: string
  readonly #transport: SheetsTransport
  readonly #saved = new Set<string>()
  #sheetId = -1
  #rowCapacity = 0
  #pending: { updateId: string; row: number } | null = null

  constructor(spreadsheetId: string, transport: SheetsTransport) {
    this.#base = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}`
    this.#transport = transport
  }

  async #request(
    signal: AbortSignal,
    path: string,
    method: SheetsRequest['method'] = 'GET',
    data?: unknown,
    params?: Record<string, string>,
  ): Promise<unknown> {
    try {
      const response = await this.#transport({
        url: `${this.#base}${path}`,
        method,
        ...(data === undefined ? {} : { data }),
        ...(params === undefined ? {} : { params }),
        retry: false,
        timeout: 20_000,
        signal,
      })
      return response.data
    } catch (error) {
      const response =
        object(error) && object(error.response) ? error.response : null
      const status = response ? Number(response.status) : 0
      if (status === 401 || status === 403) {
        throw new BotError(
          'sheets-access',
          'Нет доступа к Google Таблице. Проверьте учётные данные, включение Sheets API и права редактора для сервисного аккаунта.',
        )
      }
      if (status === 404) {
        throw new BotError(
          'sheets-missing',
          'Google Таблица не найдена. Проверьте GOOGLE_SHEET_ID и доступ к файлу.',
        )
      }
      if (status === 400) {
        throw new BotError(
          'sheets-request',
          'Google Таблицы отклонили запрос. Проверьте структуру листа «Задача 2».',
        )
      }
      if (status !== 0 && status !== 429 && status < 500) {
        throw new BotError('sheets-request', 'Google Таблицы отклонили запрос.')
      }
      throw new BotError(
        'sheets-network',
        'Google Таблицы временно недоступны. Сообщение будет обработано повторно.',
        true,
      )
    }
  }

  #range(range: string): string {
    return `/values/${encodeURIComponent(`'${SHEET_TITLE}'!${range}`)}`
  }

  async #metadata(signal: AbortSignal): Promise<boolean> {
    const data = await this.#request(signal, '', 'GET', undefined, {
      fields: 'sheets(properties(title,sheetId,gridProperties(rowCount)))',
    })
    if (!object(data) || !Array.isArray(data.sheets)) {
      throw new BotError(
        'sheets-response',
        'Не удалось проверить листы Google Таблицы.',
        true,
      )
    }
    const titles = data.sheets.flatMap((sheet: unknown) =>
      object(sheet) &&
      object(sheet.properties) &&
      typeof sheet.properties.title === 'string'
        ? [sheet.properties.title]
        : [],
    )
    if (!titles.includes('Задание №1')) {
      throw new BotError(
        'sheets-wrong-file',
        'В Google Таблице не найден лист «Задание №1». Укажите ID файла, куда импортировано задание №1. Запись не выполнялась.',
      )
    }
    const sheet = data.sheets.find(
      (sheet: unknown) =>
        object(sheet) &&
        object(sheet.properties) &&
        sheet.properties.title === SHEET_TITLE,
    )
    if (!sheet) return false
    const properties = sheet.properties
    if (
      !Number.isSafeInteger(properties.sheetId) ||
      properties.sheetId < 0 ||
      !object(properties.gridProperties) ||
      !Number.isSafeInteger(properties.gridProperties.rowCount) ||
      Number(properties.gridProperties.rowCount) < 1
    ) {
      throw new BotError(
        'sheets-response',
        'Не удалось определить размер листа «Задача 2».',
        true,
      )
    }
    this.#sheetId = properties.sheetId
    this.#rowCapacity = Number(properties.gridProperties.rowCount)
    return true
  }

  async initialize(signal: AbortSignal, create = true): Promise<void> {
    const exists = await this.#metadata(signal)
    if (!exists) {
      if (!create)
        throw new BotError(
          'sheets-uninitialized',
          'Лист «Задача 2» ещё не создан. Запустите pnpm bot:start для его создания.',
        )
      await this.#request(signal, ':batchUpdate', 'POST', {
        requests: [{ addSheet: { properties: { title: SHEET_TITLE } } }],
      })
      if (!(await this.#metadata(signal))) {
        throw new BotError(
          'sheets-response',
          'Google Таблицы не подтвердили создание листа «Задача 2».',
          true,
        )
      }
    }
    const header =
      rows(await this.#request(signal, this.#range('A1:C1')))[0] ?? []
    if (header.every((cell) => cell === '' || cell === null)) {
      if (!create)
        throw new BotError(
          'sheets-uninitialized',
          'Заголовки листа «Задача 2» ещё не созданы. Запустите pnpm bot:start.',
        )
      const existing = rows(await this.#request(signal, this.#range('A:C')))
      if (
        existing.some((row) => row.some((cell) => cell !== '' && cell !== null))
      ) {
        throw new BotError(
          'sheets-header',
          'На листе «Задача 2» уже есть данные без ожидаемых заголовков. Автоматическая запись остановлена.',
        )
      }
      await this.#request(
        signal,
        this.#range('A1:C1'),
        'PUT',
        {
          values: [SHEET_HEADERS],
        },
        { valueInputOption: 'RAW' },
      )
    } else if (SHEET_HEADERS.some((title, index) => header[index] !== title)) {
      throw new BotError(
        'sheets-header',
        'Заголовки листа «Задача 2» отличаются от ожидаемых. Нужны: Email, Получено (МСК), Telegram update ID. Существующие данные не изменены.',
      )
    }
    await this.#readRecords(signal)
  }

  async #readRecords(signal: AbortSignal): Promise<unknown[][]> {
    const values = rows(
      await this.#request(signal, this.#range('A2:C'), 'GET', undefined, {
        valueRenderOption: 'UNFORMATTED_VALUE',
      }),
    )
    for (const row of values) {
      if (/^\d+$/.test(String(row[2]))) this.#saved.add(String(row[2]))
    }
    return values
  }

  async #ensureCapacity(row: number, signal: AbortSignal): Promise<void> {
    if (row <= this.#rowCapacity) return
    if (!(await this.#metadata(signal))) {
      throw new BotError(
        'sheets-missing',
        'Лист «Задача 2» больше не существует. Запись остановлена.',
      )
    }
    if (row <= this.#rowCapacity) return
    const rowCount = Math.max(this.#rowCapacity, Math.ceil(row / 1_000) * 1_000)
    await this.#request(signal, ':batchUpdate', 'POST', {
      requests: [
        {
          updateSheetProperties: {
            properties: {
              sheetId: this.#sheetId,
              gridProperties: { rowCount },
            },
            fields: 'gridProperties.rowCount',
          },
        },
      ],
    })
    this.#rowCapacity = rowCount
  }

  async save(record: EmailRecord, signal: AbortSignal): Promise<void> {
    if (this.#saved.has(record.updateId)) return
    // One writer owns this data range. An unconfirmed Telegram update stays first
    // in the queue, so a restart selects the same empty row after a failed PUT.
    const existing = await this.#readRecords(signal)
    if (this.#saved.has(record.updateId)) {
      this.#pending = null
      return
    }
    if (this.#pending && this.#pending.updateId !== record.updateId) {
      throw new BotError(
        'sheets-pending',
        'Предыдущая запись ещё не подтверждена. Обработка остановлена.',
      )
    }
    this.#pending ??= { updateId: record.updateId, row: existing.length + 2 }
    const row = this.#pending.row
    const occupied = existing[row - 2]?.some(
      (cell) => cell !== '' && cell !== null,
    )
    if (occupied) {
      throw new BotError(
        'sheets-row-conflict',
        'Строка для записи была изменена извне. Обработка остановлена, существующие данные сохранены.',
      )
    }
    await this.#ensureCapacity(row, signal)
    try {
      const result = await this.#request(
        signal,
        this.#range(`A${row}:C${row}`),
        'PUT',
        {
          values: [[record.email, record.receivedAt, record.updateId]],
        },
        { valueInputOption: 'RAW' },
      )
      if (!object(result) || result.updatedRows !== 1) {
        throw new BotError(
          'sheets-response',
          'Google Таблицы не подтвердили запись строки. Проверяю результат.',
          true,
        )
      }
      this.#saved.add(record.updateId)
      this.#pending = null
    } catch (error) {
      if (signal.aborted) throw error
      if (!(error instanceof BotError) || !error.retryable) throw error
      // Repeating a PUT targets the same row even if the first write arrives late.
      await this.#readRecords(signal)
      if (!this.#saved.has(record.updateId)) throw error
      this.#pending = null
    }
  }
}
