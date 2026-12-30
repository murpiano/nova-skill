export const periods = [
  { id: 'june', name: 'Июнь', warm: 92, hot: 9 },
  { id: 'july', name: 'Июль', warm: 127, hot: 14 },
  { id: 'august', name: 'Август', warm: 176, hot: 18 },
] as const

export const funnels = {
  warm: { name: 'Тёплые контакты', values: [100, 64, 18, 7] },
  hot: { name: 'Горячие заявки', values: [100, 82, 61, 43] },
} as const

export const stages = [
  'На входе',
  'Начали диалог',
  'Заказ или первый платёж',
  'Оплатили за 14 дней',
]
export const format = (value: number, digits = 0) =>
  new Intl.NumberFormat('ru-RU', { maximumFractionDigits: digits }).format(
    value,
  )
