import process from 'node:process'
import console from 'node:console'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'

if (!existsSync('.env.bot.local')) {
  console.error(
    'Создайте .env.bot.local по bot/env.example. Только страницу можно запустить командой pnpm dev:web.',
  )
  process.exit(1)
}
const children = []
let stopping = false
function stop(code = 0) {
  if (stopping) return
  stopping = true
  process.exitCode = code
  for (const child of children) child.kill('SIGTERM')
}
for (const args of [
  ['--env-file=.env.bot.local', 'bot/main.ts'],
  ['node_modules/vite/bin/vite.js', '--host', '0.0.0.0'],
]) {
  const child = spawn(process.execPath, args, { stdio: 'inherit' })
  children.push(child)
  child.on('error', () => stop(1))
  child.on('exit', (code) => stop(code ?? 1))
}
process.on('SIGINT', () => stop())
process.on('SIGTERM', () => stop())
